"use client";

import { useRouter } from "next/navigation";
import { LinkButton } from "@/components/ui/Button";
import { ContactRow } from "@/components/ui/CallButton";
import { Divider, SoftPanel } from "@/components/ui/Layout";
import { Pill } from "@/components/ui/Pill";
import { useAreaLabel } from "@/hooks/useAreaLabel";
import { useFormatTime } from "@/hooks/useFormatTime";
import { useLanguage } from "@/hooks/useLanguage";
import { useNow } from "@/hooks/useNow";
import { useSelectedSubstationId } from "@/hooks/useSelectedSubstation";
import { useSubstation } from "@/hooks/useSubstation";
import type { FeederId } from "@/lib/types";

/** Fault details for one feeder: the open fault (or the latest resolved one) and reporting links. */
export function FaultDetailScreen({ feederId }: { feederId: FeederId }) {
  const { lang, t } = useLanguage();
  const fmt = useFormatTime();
  const router = useRouter();
  const place = useAreaLabel();
  const nowMs = useNow();
  const { state } = useSubstation(useSelectedSubstationId());
  const feeder = state.feeders[feederId];

  const back = () => {
    if (typeof window !== "undefined" && window.history.length > 1) router.back();
    else router.push("/faults");
  };

  const nav = (
    <div className="flex flex-wrap items-start gap-2">
      <button type="button" onClick={back} className="t-control flex min-h-11 items-center py-[5px] text-ink">
        {t("common.back")}
      </button>
      <LinkButton href="/" variant="outline" className="!min-h-0 !px-[11px] !py-2">
        {t("today.title")}
      </LinkButton>
    </div>
  );

  if (feeder === undefined || nowMs === null) {
    return (
      <div className="flex flex-col gap-4 px-5 pt-6 md:px-10 md:pt-8">
        {nav}
        <p className="t-body text-muted">{nowMs === null ? t("common.loading") : t("detail.notFound")}</p>
      </div>
    );
  }

  const history = state.faults
    .filter((f) => f.feederId === feederId)
    .sort((a, b) => b.outageStartMs - a.outageStartMs);
  const fault = history.find((f) => !f.resolved) ?? history[0];
  const open = fault !== undefined && !fault.resolved;
  const name = feeder.name[lang];

  let body = t("faultDetail.noFault", { feeder: name });
  if (fault !== undefined) {
    if (fault.resolved) body = t("faultDetail.restoredText", { feeder: name });
    else if (fault.category === "KNOWN" && fault.reason !== undefined)
      body = t("faultDetail.offKnown", { feeder: name, reason: fault.reason });
    else body = t("faultDetail.offUnknown", { feeder: name });
  }

  const reported =
    fault !== undefined ? `${fmt.formatDay(fault.outageStartMs)} · ${fmt.formatTime(fault.outageStartMs)}` : "—";
  const estimate =
    fault !== undefined && !fault.resolved && fault.category === "KNOWN" && fault.etaMs !== undefined
      ? fmt.formatTime(fault.etaMs)
      : t("faultDetail.notConfirmed");

  return (
    <div className="flex min-w-0 flex-col gap-4 px-5 pt-6 pb-5 md:gap-6 md:px-10 md:pt-8 md:pb-7">
      <div className="flex flex-col items-start gap-2">
        {nav}
        <p className="t-label text-muted">{t("faultDetail.eyebrow")}</p>
        <h1 className="t-title break-words text-ink">{t("faultDetail.title")}</h1>
        <p className="t-body break-words text-muted">{t("shell.area", { place: `${name} · ${place}` })}</p>
        <LinkButton href={`/feeders/${encodeURIComponent(feederId)}`} variant="outline" className="!min-h-0 !px-3.5 !py-2">
          {t("faultDetail.timetable")}
        </LinkButton>
        <LinkButton href={`/schedule?feeder=${encodeURIComponent(feederId)}`} variant="outline" className="!min-h-0 !px-[11px] !py-2">
          {t("faultDetail.compare")}
        </LinkButton>
      </div>

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <section className="flex min-w-0 flex-1 flex-col gap-[18px] rounded-[14px] border border-line bg-panel p-5 md:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="t-section min-w-0 break-words text-ink">{t("faultDetail.unplanned")}</h2>
            <Pill>{t(open ? "faultDetail.open" : "faultDetail.closed")}</Pill>
          </div>
          <p className="t-body text-muted">{body}</p>
          <Divider />
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6">
            <div className="flex min-w-0 flex-col gap-1.5">
              <dt className="t-label text-muted">{t("faultDetail.reported")}</dt>
              <dd className="t-row break-words text-ink">{reported}</dd>
            </div>
            <div className="flex min-w-0 flex-col gap-1.5">
              <dt className="t-label text-muted">{t("faultDetail.estimated")}</dt>
              <dd className="t-row break-words text-ink">{estimate}</dd>
            </div>
          </dl>
          <Divider />
          <ContactRow name={feeder.lineman.name} role={t("detail.lineman")} phone={feeder.lineman.phone} />
          <Divider />
          <LinkButton href={`/report?feeder=${encodeURIComponent(feederId)}`} className="self-start">
            {t("faults.reportAction")}
          </LinkButton>
        </section>

        <aside className="w-full shrink-0 lg:w-80">
          <SoftPanel className="!gap-2.5 !p-5">
            <h2 className="t-section text-ink">{t("faultDetail.reportsTitle")}</h2>
            <p className="t-small text-muted">{t("faultDetail.reportsBody")}</p>
            <LinkButton href="/reports" variant="ghost" className="!min-h-0 !px-0 !py-[5px]">
              {t("faultDetail.viewReports")}
            </LinkButton>
          </SoftPanel>
        </aside>
      </div>
    </div>
  );
}

