"use client";

import { useState } from "react";
import { ContactSheet } from "@/components/ContactSheet";
import { LinemanIcon, MakeUpPowerIcon } from "@/components/icons";
import { ReportDrawer } from "@/components/reports/ReportDrawer";
import { StatusPill } from "@/components/StatusPill";
import { useLanguage } from "@/hooks/useLanguage";
import { useFormatTime } from "@/hooks/useFormatTime";
import { buildTelHref } from "@/lib/tel";
import type { CompensationWindow, Fault, Feeder } from "@/lib/types";

export { buildTelHref };

export interface FaultLinemanCardProps {
  feeder: Feeder;
  fault: Fault;
  compensation?: CompensationWindow;
}

export interface FaultDetailsProps {
  fault: Fault;
  compensation?: CompensationWindow;
}

/** Fault body without the Lineman part: category, reason and ETA (or investigation note), lost time, make-up window. */
export function FaultDetails({ fault, compensation }: FaultDetailsProps) {
  const { t } = useLanguage();
  const { formatTime } = useFormatTime();
  const known = fault.category === "KNOWN";

  return (
    <div>
      <p data-testid="fault-category" className="mt-2 text-lg font-bold">
        {t(known ? "fault.causeKnown" : "fault.causeUnknown")}
      </p>

      {known ? (
        <dl className="mt-1 text-base">
          <div>
            <dt className="text-muted">{t("fault.reason")}</dt>
            <dd data-testid="fault-reason" className="font-semibold">
              {fault.reason}
            </dd>
          </div>
          {fault.etaMs !== undefined && (
            <div className="mt-1">
              <dt className="text-muted">{t("fault.eta")}</dt>
              <dd
                data-testid="fault-eta"
                className="font-semibold tabular-nums"
              >
                {formatTime(fault.etaMs)}
              </dd>
            </div>
          )}
        </dl>
      ) : (
        <p
          data-testid="fault-investigation"
          className="mt-1 text-base font-semibold"
        >
          {t("fault.underInvestigation")}
        </p>
      )}

      {compensation && (
        <p
          data-testid="fault-compensation"
          className="mt-2 inline-flex flex-wrap items-center gap-1.5 rounded-full border border-border bg-surface-2 px-3 py-0.5 text-base font-semibold text-foreground"
        >
          <MakeUpPowerIcon size={20} aria-hidden="true" />
          <span>{t("feeder.makeUp")}:</span>
          <span className="tabular-nums">
            {formatTime(compensation.startMs)} -{" "}
            {formatTime(compensation.endMs)}
          </span>
          <span className="tabular-nums text-muted">
            (
            {t("time.remainingFormat", {
              h: Math.floor(fault.lostMinutes / 60),
              m: fault.lostMinutes % 60,
            })}
            )
          </span>
        </p>
      )}
    </div>
  );
}

/** Fault details, make-up window and a Contact Lineman button (phone is in the sheet). */
export function FaultLinemanCard({
  feeder,
  fault,
  compensation,
}: FaultLinemanCardProps) {
  const { lang, t } = useLanguage();
  const [contactOpen, setContactOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportSaved, setReportSaved] = useState(false);

  return (
    <section
      aria-label={t("fault.title", { feeder: feeder.name[lang] })}
      className="rounded-lg border border-border bg-surface p-4 md:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold">
          {t("fault.title", { feeder: feeder.name[lang] })}
        </h3>
        <StatusPill status="FAULT" />
      </div>

      <FaultDetails fault={fault} compensation={compensation} />

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex min-w-0 items-center gap-1.5 text-base">
          <LinemanIcon size={20} aria-hidden="true" />
          <span className="truncate font-semibold">{feeder.lineman.name}</span>
        </p>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setContactOpen(true);
          }}
          className="min-h-12 rounded-lg border border-foreground bg-primary px-4 text-base font-bold text-on-primary"
        >
          {t("contact.button")}
        </button>
      </div>

      <div className="mt-4">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setReportSaved(false);
            setReportOpen(true);
          }}
          className="flex min-h-12 w-full items-center justify-center rounded-lg border border-primary bg-primary px-4 text-[15px] font-semibold text-on-primary"
        >
          {t("report.button")}
        </button>
        {reportSaved && (
          <p
            role="status"
            className="mt-2 text-base font-semibold text-foreground"
          >
            {t("report.saved")}
          </p>
        )}
        {/* Portaled, but React still bubbles its events to any clickable wrapper. */}
        <div onClick={(e) => e.stopPropagation()}>
          <ReportDrawer
            open={reportOpen}
            onClose={() => setReportOpen(false)}
            feederId={feeder.id}
            feederName={feeder.name[lang]}
            linemanPhone={feeder.lineman.phone}
            onSaved={() => setReportSaved(true)}
          />
        </div>
      </div>

      {/* The sheet is portaled, but React still bubbles its events to ancestors. */}
      <div onClick={(e) => e.stopPropagation()}>
        <ContactSheet
          open={contactOpen}
          onClose={() => setContactOpen(false)}
          name={feeder.lineman.name}
          phone={feeder.lineman.phone}
        />
      </div>
    </section>
  );
}
