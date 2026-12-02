"use client";

import { useMemo } from "react";
import { Icon, type IconProps } from "@/components/icons";
import { useFormatTime } from "@/hooks/useFormatTime";
import { useLanguage } from "@/hooks/useLanguage";
import { localizeNumerals } from "@/lib/clock";
import {
  blockWindowForDay,
  fairnessSchedule,
  rotationDayFor,
  rotationDayStartMs,
} from "@/lib/schedule-engine";
import type { BlockId, FeederId, RotationSequence } from "@/lib/types";

const DAYS = 7;

type Kind = "day" | "night" | "idle";

function kindOf(block: BlockId): Kind {
  if (block === "IDLE") return "idle";
  return block === "C" ? "night" : "day";
}

function SunIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </Icon>
  );
}

function MoonIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
    </Icon>
  );
}

function PauseIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M9 5v14M15 5v14" />
    </Icon>
  );
}

const KIND_ICON: Record<Kind, (props: IconProps) => React.JSX.Element> = {
  day: SunIcon,
  night: MoonIcon,
  idle: PauseIcon,
};

export interface FairnessWeekProps {
  feederId: FeederId;
  rotation: RotationSequence;
  /** Current time, epoch ms. Pass null before the clock is available. */
  nowMs: number | null;
}

/** Seven Rotation_Days of one feeder's turns, starting today. */
export function FairnessWeek({ feederId, rotation, nowMs }: FairnessWeekProps) {
  const { t } = useLanguage();
  const { formatTime, lang } = useFormatTime();

  const startDay = nowMs === null ? null : rotationDayFor(nowMs);

  const schedule = useMemo(
    () => (startDay === null ? [] : fairnessSchedule(rotation, startDay, DAYS)),
    [rotation, startDay],
  );

  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(lang === "pa" ? "pa-IN" : "en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      }),
    [lang],
  );

  if (startDay === null) {
    return <p className="text-base text-muted">{t("fairness.loading")}</p>;
  }

  return (
    <section aria-label={t("fairness.tableLabel")} className="flex flex-col gap-2">
      <ul className="flex flex-col gap-2">
        {schedule.map(({ day, assignments }) => {
          const block = assignments[feederId] ?? "IDLE";
          const kind = kindOf(block);
          const KindIcon = KIND_ICON[kind];
          const isToday = day === startDay;
          const dateText = localizeNumerals(
            dateFormatter.format(new Date(rotationDayStartMs(day))),
            lang,
          );
          const dayLabel = isToday ? `${t("fairness.today")}, ${dateText}` : dateText;
          const window =
            block === "IDLE" ? null : blockWindowForDay(day, block);
          return (
            <li
              key={day}
              data-testid="fairness-week-row"
              data-block={block}
              data-kind={kind}
              data-today={isToday}
              aria-current={isToday ? "date" : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-lg border bg-surface px-3 py-2 ${
                isToday ? "border-foreground" : "border-border"
              }`}
            >
              <KindIcon size={24} className="shrink-0 text-foreground" />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="text-base font-semibold text-foreground">{dayLabel}</span>
                <span className="text-base text-muted">
                  {t(`block.short.${block}`)}
                  {" · "}
                  {t(`block.kind.${kind}`)}
                </span>
              </div>
              {window !== null && (
                <span className="shrink-0 text-base font-semibold tabular-nums text-foreground">
                  {formatTime(window.startMs)}
                  {" – "}
                  {formatTime(window.endMs)}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
