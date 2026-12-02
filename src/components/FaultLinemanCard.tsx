"use client";

import { useState } from "react";
import { ContactSheet } from "@/components/ContactSheet";
import { LinemanIcon, MakeUpPowerIcon } from "@/components/icons";
import { ReportDrawer } from "@/components/reports/ReportDrawer";
import { StatusBadge } from "@/components/StatusBadge";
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

/** Fault details, make-up window and a Contact Lineman button (phone is in the sheet). */
export function FaultLinemanCard({ feeder, fault, compensation }: FaultLinemanCardProps) {
  const { lang, t } = useLanguage();
  const { formatTime } = useFormatTime();
  const [contactOpen, setContactOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportSaved, setReportSaved] = useState(false);
  const known = fault.category === "KNOWN";

  return (
    <section
      aria-label={t("fault.title", { feeder: feeder.name[lang] })}
      className="relative overflow-hidden rounded-xl border-2 border-border bg-surface py-3 pl-5 pr-4"
    >
      <span
        aria-hidden="true"
        data-testid="status-accent-bar"
        className="absolute inset-y-0 left-0 w-2 bg-status-fault"
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xl font-bold">{t("fault.title", { feeder: feeder.name[lang] })}</h3>
        <StatusBadge status="FAULT" />
      </div>

      <p data-testid="fault-category" className="mt-2 text-lg font-bold text-status-fault">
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
              <dd data-testid="fault-eta" className="font-semibold tabular-nums">
                {formatTime(fault.etaMs)}
              </dd>
            </div>
          )}
        </dl>
      ) : (
        <p data-testid="fault-investigation" className="mt-1 text-base font-semibold">
          {t("fault.underInvestigation")}
        </p>
      )}

      {compensation && (
        <p
          data-testid="fault-compensation"
          className="mt-2 inline-flex flex-wrap items-center gap-1.5 rounded-full border-2 border-status-compensation px-3 py-0.5 text-base font-semibold text-status-compensation"
        >
          <MakeUpPowerIcon size={20} aria-hidden="true" />
          <span>{t("feeder.makeUp")}:</span>
          <span className="tabular-nums">
            {formatTime(compensation.startMs)} - {formatTime(compensation.endMs)}
          </span>
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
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
          className="min-h-12 rounded-lg border-2 border-accent bg-accent px-4 text-base font-bold text-on-accent"
        >
          {t("contact.button")}
        </button>
      </div>

      <div className="mt-3">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setReportSaved(false);
            setReportOpen(true);
          }}
          className="flex min-h-12 w-full items-center justify-center rounded-lg border-2 border-danger bg-danger px-4 text-lg font-bold text-on-accent"
        >
          {t("report.button")}
        </button>
        {reportSaved && (
          <p role="status" className="mt-2 text-base font-semibold text-status-active">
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
