"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { CameraIcon, FaultIcon, FeederIcon } from "@/components/icons";
import { useFormatTime } from "@/hooks/useFormatTime";
import { useLanguage } from "@/hooks/useLanguage";
import { useReports, type StoredFieldReport } from "@/hooks/useReports";
import { useSelectedSubstationId } from "@/hooks/useSelectedSubstation";
import { formatDateTime } from "@/lib/format-time";
import { reportsForFeeder, reportsNewestFirst, type IssueTag } from "@/lib/reports";
import { WALL_CLOCK_OFFSET_MS } from "@/lib/schedule-engine";
import { getSubstation } from "@/lib/seed";
import { t as translate, type Language, type TranslationKey } from "@/lib/translate";
import type { FeederId } from "@/lib/types";

const TAG_KEYS: Record<IssueTag, TranslationKey> = {
  FALLEN_POLE: "report.tag.fallenPole",
  TREE_ON_LINE: "report.tag.treeTouchingLine",
  SPARKING_TRANSFORMER: "report.tag.sparkingTransformer",
  BROKEN_WIRE: "report.tag.brokenWire",
  OTHER: "report.tag.other",
};

const TZ_OFFSET_MIN = WALL_CLOCK_OFFSET_MS / 60_000;

export interface ReportListProps {
  /** Show only this feeder's reports. */
  feederId?: FeederId;
  /** Use these reports instead of loading from the repository. */
  reports?: StoredFieldReport[];
  /** Show the feeder name on each card (for lists that span feeders). */
  showFeederName?: boolean;
  /** Force a language (for example English-only operator panel). */
  lang?: Language;
  /** Extra per-report controls, for example a Mark as Known button. */
  actions?: (report: StoredFieldReport) => ReactNode;
  className?: string;
}

function feederName(substationId: string, id: FeederId, lang: Language): string {
  return getSubstation(substationId)?.feeders.find((f) => f.id === id)?.name[lang] ?? id;
}

interface ReportCardProps {
  report: StoredFieldReport;
  tr: (key: TranslationKey, params?: Record<string, string | number>) => string;
  lang: Language;
  substationId: string;
  formatDateTimeMs: (ms: number) => string;
  showFeederName: boolean;
  actions?: ReactNode;
}

function ReportCard({ report, tr, lang, substationId, formatDateTimeMs, showFeederName, actions }: ReportCardProps) {
  const { meta, media } = report;
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  // One object URL per stored blob, revoked on change or unmount.
  useEffect(() => {
    if (!media) return;
    const created = URL.createObjectURL(media);
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      setUrl(created);
      setFailed(false);
    });
    return () => {
      active = false;
      URL.revokeObjectURL(created);
    };
  }, [media]);

  const tag = tr(TAG_KEYS[meta.tag]);
  const name = feederName(substationId, meta.feederId, lang);
  const type = media?.type || meta.media?.type || "";
  const isVideo = type.startsWith("video/");

  return (
    <li
      data-testid="report-card"
      className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-3"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-foreground px-3 py-0.5 text-base font-bold">
          <FaultIcon size={18} aria-hidden="true" />
          {tag}
        </span>
        {meta.faultResolved && (
          <span
            data-testid="report-resolved"
            className="inline-flex items-center rounded-full border border-border px-3 py-0.5 text-base font-semibold text-foreground"
          >
            {tr("reports.resolved")}
          </span>
        )}
      </div>

      <p className="flex flex-wrap items-center gap-x-3 text-base text-muted">
        {showFeederName && (
          <span className="inline-flex items-center gap-1">
            <FeederIcon size={18} aria-hidden="true" />
            {name}
          </span>
        )}
        <time dateTime={new Date(meta.createdAtMs).toISOString()} className="tabular-nums">
          {formatDateTimeMs(meta.createdAtMs)}
        </time>
      </p>

      {meta.notes && <p className="whitespace-pre-wrap break-words text-base">{meta.notes}</p>}

      {media &&
        (failed ? (
          <p
            role="status"
            data-testid="report-media-error"
            className="inline-flex items-center gap-2 text-base text-muted"
          >
            <CameraIcon size={20} aria-hidden="true" />
            {tr("reports.mediaError")}
          </p>
        ) : url ? (
          isVideo ? (
            <video
              src={url}
              controls
              preload="metadata"
              onError={() => setFailed(true)}
              className="max-h-64 w-full rounded-lg bg-black"
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={url}
              alt={tr("reports.image.alt", { tag, feeder: name })}
              onError={() => setFailed(true)}
              className="max-h-64 w-full rounded-lg object-contain"
            />
          )
        ) : null)}

      {actions}
    </li>
  );
}

/** Field reports, newest first, with inline media. */
export function ReportList({
  feederId,
  reports,
  showFeederName = false,
  lang: langOverride,
  actions,
  className = "",
}: ReportListProps) {
  const language = useLanguage();
  const fmt = useFormatTime();
  const loaded = useReports();
  const substationId = useSelectedSubstationId();

  const lang = langOverride ?? language.lang;
  const tr = useMemo(
    () => (key: TranslationKey, params?: Record<string, string | number>) =>
      translate(key, lang, params),
    [lang],
  );
  const formatDateTimeMs = useMemo(
    () =>
      langOverride
        ? (ms: number) => formatDateTime(ms, fmt.timeFormat, langOverride, TZ_OFFSET_MIN)
        : fmt.formatDateTime,
    [langOverride, fmt],
  );

  const source = reports ?? loaded.reports;
  const ordered = useMemo(() => {
    const byId = new Map(source.map((r) => [r.meta.id, r]));
    const metas = source.map((r) => r.meta);
    const sorted = feederId ? reportsForFeeder(metas, feederId) : reportsNewestFirst(metas);
    return sorted.flatMap((m) => {
      const r = byId.get(m.id);
      return r ? [r] : [];
    });
  }, [source, feederId]);

  if (ordered.length === 0) {
    if (!reports && loaded.loading) return null;
    return (
      <p data-testid="reports-empty" className={`text-base text-muted ${className}`}>
        {tr("reports.empty")}
      </p>
    );
  }

  return (
    <ul className={`flex flex-col gap-3 ${className}`}>
      {ordered.map((r) => (
        <ReportCard
          key={r.meta.id}
          report={r}
          tr={tr}
          lang={lang}
          substationId={substationId}
          formatDateTimeMs={formatDateTimeMs}
          showFeederName={showFeederName}
          actions={actions?.(r)}
        />
      ))}
    </ul>
  );
}
