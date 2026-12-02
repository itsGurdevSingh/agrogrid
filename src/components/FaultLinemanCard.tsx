"use client";

import { StatusBadge } from "@/components/StatusBadge";
import { useLanguage } from "@/hooks/useLanguage";
import { formatTimeHHMM, localizeNumerals } from "@/lib/clock";
import { buildTelHref } from "@/lib/tel";
import type { CompensationWindow, Fault, Feeder } from "@/lib/types";

export { buildTelHref };

export interface FaultLinemanCardProps {
  feeder: Feeder;
  fault: Fault;
  compensation?: CompensationWindow;
}

/** Fault details, lineman contact, compensation window, and a Call Lineman link. */
export function FaultLinemanCard({ feeder, fault, compensation }: FaultLinemanCardProps) {
  const { lang, t } = useLanguage();
  const known = fault.category === "KNOWN";
  const phone = localizeNumerals(feeder.lineman.phone, lang);

  return (
    <section
      aria-label={t("fault.title", { feeder: feeder.name[lang] })}
      className="rounded-xl border-2 border-red-400 bg-surface p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-2xl font-bold">{t("fault.title", { feeder: feeder.name[lang] })}</h3>
        <StatusBadge status="FAULT" />
      </div>

      <p data-testid="fault-category" className="mt-2 text-xl font-bold text-red-300">
        {t(known ? "fault.category.KNOWN" : "fault.category.UNKNOWN")}
      </p>

      {known ? (
        <dl className="mt-2 text-lg">
          <div>
            <dt className="text-muted">{t("fault.reason")}</dt>
            <dd data-testid="fault-reason" className="font-semibold">
              {fault.reason}
            </dd>
          </div>
          {fault.etaMs !== undefined && (
            <div className="mt-1">
              <dt className="text-muted">{t("fault.eta")}</dt>
              <dd data-testid="fault-eta" className="font-semibold">
                {formatTimeHHMM(fault.etaMs, lang)}
              </dd>
            </div>
          )}
        </dl>
      ) : (
        <p data-testid="fault-investigation" className="mt-2 text-lg font-semibold">
          {t("fault.underInvestigation")}
        </p>
      )}

      {compensation && (
        <p data-testid="fault-compensation" className="mt-3 text-lg">
          <span className="text-muted">{t("fault.compensationWindow")}: </span>
          <span className="font-semibold text-fuchsia-300">
            {formatTimeHHMM(compensation.startMs, lang)} - {formatTimeHHMM(compensation.endMs, lang)}
          </span>
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="text-lg">
          <p className="text-muted">{t("lineman.title")}</p>
          <p className="font-semibold">{feeder.lineman.name}</p>
          <p>{phone}</p>
        </div>
        <a
          href={buildTelHref(feeder.lineman.phone)}
          aria-label={t("lineman.call.aria", { name: feeder.lineman.name, phone })}
          className="inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-lg border-2 border-accent bg-accent px-4 text-xl font-bold text-background"
        >
          <span aria-hidden="true">📞</span>
          <span>{t("lineman.call")}</span>
        </a>
      </div>
    </section>
  );
}
