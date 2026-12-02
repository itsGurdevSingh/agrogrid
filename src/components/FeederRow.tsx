"use client";

import { BellToggle } from "@/components/BellToggle";
import { ChevronRightIcon, MakeUpPowerIcon } from "@/components/icons";
import { StatusPill } from "@/components/StatusPill";
import { useFormatTime } from "@/hooks/useFormatTime";
import { useLanguage } from "@/hooks/useLanguage";
import { localizeNumerals } from "@/lib/clock";
import type { FeederRowData } from "@/lib/feeder-row";
import type { Feeder, FeederId } from "@/lib/types";

export interface FeederRowProps {
  /** Only id and name are read: the row never shows lineman or transformer data. */
  feeder: Pick<Feeder, "id" | "name">;
  /** Presentation data from `deriveFeederRow`. */
  row: FeederRowData;
  /** Opens the detail drawer for this feeder. */
  onSelect: (feederId: FeederId) => void;
}

/**
 * Compact list row (R50). The row body is one native button, so pointer,
 * touch, Enter and Space all open the drawer. The bell is a sibling of that
 * button (never nested in it), so it keeps valid HTML and cannot open the
 * drawer. The chevron is decorative.
 */
export function FeederRow({ feeder, row, onSelect }: FeederRowProps) {
  const { lang, t } = useLanguage();
  const { formatTime, formatDuration } = useFormatTime();

  const name = feeder.name[lang];
  const windowText = row.blockWindow
    ? `${formatTime(row.blockWindow.startMs)} - ${formatTime(row.blockWindow.endMs)}`
    : t("overview.restDay");

  const chip = row.timeChip;
  let chipText: string | null = null;
  switch (chip.kind) {
    case "remaining":
      chipText = `${t("feeder.timer.left")} ${formatDuration(chip.minutes)}`;
      break;
    case "startsIn":
      chipText = `${t("feeder.timer.startsIn")} ${formatDuration(chip.minutes)}`;
      break;
    case "faultCategory":
      chipText = t(`fault.category.${chip.category}`);
      break;
    case "restDay":
      chipText = null; // The rest-day label already replaces the shift window.
      break;
  }

  const makeUpText = row.makeUpBadge
    ? `${t("feeder.makeUp")} ${formatDuration(row.makeUpBadge.durationMin)}`
    : null;

  const turnText = t("feeder.turn", {
    n: localizeNumerals(String(row.queuePosition), lang),
  });

  const accessibleName = [name, t(`status.${row.status}`), windowText, chipText]
    .filter((part): part is string => part !== null)
    .join(", ");

  return (
    <li
      data-status={row.status}
      className="relative h-[100px] max-[359px]:h-[120px] bg-surface hover:bg-surface-2 focus-within:bg-surface-2"
    >
      <button
        type="button"
        aria-label={accessibleName}
        onClick={() => onSelect(feeder.id)}
        className="flex h-full w-full min-w-0 flex-col justify-center gap-1 py-3 pl-4 pr-20 text-left text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-foreground md:pl-5"
      >
        <span className="flex min-w-0 items-baseline justify-between gap-2">
          <span className="min-w-0 truncate text-[15px] font-semibold leading-tight">
            {name}
          </span>
          <span className="shrink-0 whitespace-nowrap text-sm tabular-nums text-muted">
            {turnText}
          </span>
        </span>
        <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <StatusPill status={row.status} />
          {makeUpText !== null && (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-surface-2 px-2 py-0.5 text-sm font-semibold tabular-nums">
              <MakeUpPowerIcon size={16} aria-hidden="true" />
              <span>{makeUpText}</span>
            </span>
          )}
        </span>
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5 text-sm tabular-nums">
          <span
            data-testid="row-window"
            className="whitespace-nowrap font-semibold text-foreground"
          >
            {windowText}
          </span>
          {chipText !== null && (
            <span
              data-testid="row-chip"
              className="min-w-0 break-words text-muted"
            >
              {chipText}
            </span>
          )}
        </span>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-2 top-1/2 inline-flex -translate-y-1/2 text-muted"
        >
          <ChevronRightIcon size={20} />
        </span>
      </button>
      <div className="absolute right-8 top-1/2 -translate-y-1/2">
        <BellToggle compact feederId={feeder.id} feederName={feeder.name} />
      </div>
    </li>
  );
}
