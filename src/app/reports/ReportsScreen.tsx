"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { Button, LinkButton } from "@/components/ui/Button";
import { SoftPanel } from "@/components/ui/Layout";
import { Pill } from "@/components/ui/Pill";
import { Sheet } from "@/components/ui/Sheet";
import { useFormatTime } from "@/hooks/useFormatTime";
import { useLanguage } from "@/hooks/useLanguage";
import { usePreviewUrl } from "@/hooks/usePreviewUrl";
import { useReports, type StoredFieldReport } from "@/hooks/useReports";
import { useSelectedSubstationId } from "@/hooks/useSelectedSubstation";
import { useSubstation } from "@/hooks/useSubstation";
import { reportsNewestFirst } from "@/lib/reports";
import type { TranslationKey } from "@/lib/translate";

const TAG_KEY: Record<string, TranslationKey> = {
  FALLEN_POLE: "report.tag.fallenPole",
  TREE_ON_LINE: "report.tag.treeTouchingLine",
  SPARKING_TRANSFORMER: "report.tag.sparkingTransformer",
  BROKEN_WIRE: "report.tag.brokenWire",
  OTHER: "report.tag.other",
};

/** Short reference such as "AG-R4F2A" derived from the report id. */
function referenceOf(id: string): string {
  return `AG-${id.replace(/[^a-z0-9]/gi, "").slice(-5).toUpperCase()}`;
}

function Banner() {
  const { t } = useLanguage();
  const sent = useSearchParams().get("sent") === "1";
  if (!sent) return null;
  return (
    <SoftPanel className="!rounded-[10px] !p-4">
      <p role="status" className="t-row text-ink">
        {t("reps.sent")}
      </p>
    </SoftPanel>
  );
}

/** My reports: problems the farmer reported on this device, with their status. */
export function ReportsScreen() {
  const { lang, t } = useLanguage();
  const fmt = useFormatTime();
  const { reports, loading } = useReports();
  const { state } = useSubstation(useSelectedSubstationId());
  const [open, setOpen] = useState<StoredFieldReport | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const previewUrl = usePreviewUrl(open?.media);

  const metaIds = new Set(Object.keys(state.feeders));
  const own = reports.filter((r) => metaIds.has(r.meta.feederId));
  const order = reportsNewestFirst(own.map((r) => r.meta));
  const byId = new Map(own.map((r) => [r.meta.id, r]));
  const rows = order.flatMap((m) => {
    const r = byId.get(m.id);
    return r === undefined ? [] : [r];
  });

  const feederName = (id: string): string => state.feeders[id]?.name[lang] ?? id;

  return (
    <div className="flex min-w-0 flex-col gap-6 px-5 pt-6 pb-5 md:px-10 md:pt-8 md:pb-7">
      <header className="flex flex-col items-start gap-[7px]">
        <Link href="/faults" className="t-control flex min-h-11 items-center py-1 text-ink">
          {t("rep.backFaults")}
        </Link>
        <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-3">
          <h1 className="t-title min-w-0 break-words text-ink">{t("reps.title")}</h1>
          <LinkButton href="/report" className="!min-h-11 !px-3.5 !py-2.5">
            {t("rep.title")}
          </LinkButton>
        </div>
        <p className="t-body text-muted">{t("reps.subtitle")}</p>
      </header>

      <Banner />

      {loading ? (
        <p role="status" className="t-small text-muted">
          {t("common.loading")}
        </p>
      ) : rows.length === 0 ? (
        <div className="flex max-w-xl flex-col gap-2">
          <p className="t-row text-ink">{t("reps.empty")}</p>
          <p className="t-small text-muted">{t("reps.emptyHint")}</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((r) => {
            const resolved = r.meta.faultResolved === true;
            return (
              <li key={r.meta.id}>
                <button
                  type="button"
                  onClick={(e) => {
                    openerRef.current = e.currentTarget;
                    setOpen(r);
                  }}
                  className="flex w-full min-w-0 flex-col items-start gap-2 rounded-[11px] border border-line bg-panel px-4 py-[15px] text-left"
                >
                  <span className="flex w-full items-center justify-between gap-3">
                    <span className="t-label text-muted">{referenceOf(r.meta.id)}</span>
                    <Pill>{t(resolved ? "reps.resolved" : "reps.submitted")}</Pill>
                  </span>
                  <span className="t-row break-words text-ink">{t(TAG_KEY[r.meta.tag] ?? "report.tag.other")}</span>
                  <span className="t-small break-words text-muted">
                    {t("reps.at", {
                      feeder: feederName(r.meta.feederId),
                      when: `${fmt.formatDay(r.meta.createdAtMs)} · ${fmt.formatTime(r.meta.createdAtMs)}`,
                    })}
                  </span>
                  <span className="t-small break-words text-ink">
                    {t(resolved ? "reps.updateResolved" : "reps.updateSubmitted")}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <Sheet
        open={open !== null}
        onClose={() => setOpen(null)}
        title={t("reps.detailTitle")}
        returnFocusRef={openerRef}
      >
        {open !== null && (
          <>
            <p className="t-row break-words text-ink">
              {t(TAG_KEY[open.meta.tag] ?? "report.tag.other")} · {feederName(open.meta.feederId)}
            </p>
            <p className="t-small whitespace-pre-wrap break-words text-muted">{open.meta.notes}</p>
            {open.meta.location !== undefined && (
              <p className="t-small break-words text-muted">{t("reps.detailLocation", { value: open.meta.location })}</p>
            )}
            {open.meta.startedAtMs !== undefined && (
              <p className="t-small text-muted">
                {t("reps.detailStarted", {
                  value: `${fmt.formatDay(open.meta.startedAtMs)} · ${fmt.formatTime(open.meta.startedAtMs)}`,
                })}
              </p>
            )}
            {previewUrl !== null && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previewUrl} alt={t("rep.photoAlt")} className="max-h-56 w-fit max-w-full rounded-lg border border-line object-contain" />
            )}
            <Button variant="panel" className="w-full" onClick={() => setOpen(null)}>
              {t("common.close")}
            </Button>
          </>
        )}
      </Sheet>
    </div>
  );
}
