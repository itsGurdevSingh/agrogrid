"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  CameraIcon,
  CloseIcon,
  FaultIcon,
  LinemanIcon,
  MapPinIcon,
  PhoneIcon,
  PowerLineIcon,
  TransformerIcon,
} from "@/components/icons";
import { useLanguage } from "@/hooks/useLanguage";
import { usePreviewUrl } from "@/hooks/usePreviewUrl";
import { validateMedia } from "@/lib/media";
import {
  ISSUE_TAGS,
  MAX_NOTES_LENGTH,
  validateReportDraft,
  type FieldReportMeta,
  type IssueTag,
} from "@/lib/reports";
import { buildTelHref } from "@/lib/tel";
import type { TranslationKey } from "@/lib/translate";
import type { FeederId } from "@/lib/types";
import { getReportRepository } from "@/services/report-repository";

export interface ReportDrawerProps {
  open: boolean;
  onClose: () => void;
  feederId: FeederId;
  /** Localized feeder name shown in the title. */
  feederName: string;
  /** Assigned lineman phone number for the Call lineman link. */
  linemanPhone: string;
  /** Called after the report was saved, just before the drawer closes. */
  onSaved?: () => void;
}

const TAG_LABEL: Record<IssueTag, TranslationKey> = {
  FALLEN_POLE: "report.tag.fallenPole",
  TREE_ON_LINE: "report.tag.treeTouchingLine",
  SPARKING_TRANSFORMER: "report.tag.sparkingTransformer",
  BROKEN_WIRE: "report.tag.brokenWire",
  OTHER: "report.tag.other",
};

const TAG_ICON: Record<IssueTag, typeof FaultIcon> = {
  FALLEN_POLE: MapPinIcon,
  TREE_ON_LINE: PowerLineIcon,
  SPARKING_TRANSFORMER: TransformerIcon,
  BROKEN_WIRE: FaultIcon,
  OTHER: LinemanIcon,
};

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Id at submit time. Kept here so src/lib stays free of randomness. */
function newReportId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Field report drawer: right-side drawer on lg, bottom sheet on mobile.
 * The form mounts only while open, so closing discards the draft and revokes
 * the preview URL. It does not depend on the feeder's fault state, so it
 * stays open if the fault clears while the farmer is typing.
 * Requirements: 29.2-29.15, 30.6, 30.7
 */
export function ReportDrawer(props: ReportDrawerProps) {
  if (!props.open || typeof document === "undefined") return null;
  return <ReportDrawerForm {...props} />;
}

function ReportDrawerForm({
  onClose,
  feederId,
  feederName,
  linemanPhone,
  onSaved,
}: ReportDrawerProps) {
  const { t } = useLanguage();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const [tag, setTag] = useState<IssueTag | undefined>(undefined);
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [tagError, setTagError] = useState(false);
  const [mediaError, setMediaError] = useState<TranslationKey | null>(null);
  const [saveError, setSaveError] = useState<TranslationKey | null>(null);
  const [saving, setSaving] = useState(false);
  const previewUrl = usePreviewUrl(file);
  const isVideo = file?.type.toLowerCase().startsWith("video/") ?? false;

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Move focus in, restore it to the trigger on close.
  useEffect(() => {
    const trigger = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => {
      if (trigger && trigger.isConnected) trigger.focus();
    };
  }, []);

  const onKeyDown = useCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      onCloseRef.current();
      return;
    }
    if (event.key !== "Tab") return;
    const root = dialogRef.current;
    if (!root) return;
    const items = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (items.length === 0) {
      event.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || !root.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !root.contains(active))) {
      event.preventDefault();
      first.focus();
    }
  }, []);

  const onPickFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0];
    // Reset so choosing the same file again still fires onChange.
    event.target.value = "";
    if (!picked) return;
    const result = validateMedia({ type: picked.type, size: picked.size });
    if (!result.ok) {
      setMediaError(
        result.reason === "too-large" ? "report.media.tooLarge" : "report.media.wrongType",
      );
      return;
    }
    setMediaError(null);
    setFile(picked);
  };

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    const draft = validateReportDraft({ tag, notes });
    if (!draft.ok) {
      if (draft.field === "tag") setTagError(true);
      return;
    }
    setSaving(true);
    setSaveError(null);
    const meta: FieldReportMeta = {
      id: newReportId(),
      feederId,
      tag: tag as IssueTag,
      notes,
      createdAtMs: Date.now(),
      ...(file ? { media: { type: file.type, size: file.size } } : {}),
    };
    try {
      await getReportRepository().add(meta, file ?? undefined);
    } catch (e) {
      setSaving(false);
      setSaveError(e === "quota" ? "storage.full" : "storage.saveFailed");
      return;
    }
    onSaved?.();
    onCloseRef.current();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center lg:items-stretch lg:justify-end"
      onKeyDown={onKeyDown}
    >
      <div
        className="absolute inset-0 bg-black/60"
        data-testid="report-backdrop"
        aria-hidden="true"
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-drawer-title"
        className="relative z-10 flex max-h-[92vh] w-full flex-col rounded-t-2xl border-2 border-border bg-surface text-foreground shadow-lg lg:max-h-none lg:max-w-md lg:rounded-none lg:rounded-l-2xl"
      >
        <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-start justify-between gap-2 p-4 pb-2">
            <h2 id="report-drawer-title" className="text-xl font-bold">
              {t("report.title", { feeder: feederName })}
            </h2>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label={t("report.close")}
              className="flex min-h-12 min-w-12 items-center justify-center rounded-lg border-2 border-border"
            >
              <CloseIcon size={24} />
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto p-4 pt-2">
            <fieldset aria-describedby={tagError ? "report-tag-error" : undefined}>
              <legend className="mb-2 text-lg font-semibold">{t("report.tag.label")}</legend>
              <div className="grid grid-cols-2 gap-3">
                {ISSUE_TAGS.map((value) => {
                  const TagIcon = TAG_ICON[value];
                  const selected = tag === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setTag(value);
                        setTagError(false);
                      }}
                      className={`flex min-h-20 flex-col items-center justify-center gap-1 rounded-xl border-2 p-3 text-center text-base font-semibold ${
                        selected
                          ? "border-accent bg-accent text-on-accent"
                          : "border-border bg-background text-foreground"
                      }`}
                    >
                      <TagIcon size={28} />
                      <span>{t(TAG_LABEL[value])}</span>
                    </button>
                  );
                })}
              </div>
              {tagError && (
                <p id="report-tag-error" role="alert" className="mt-2 text-base font-semibold text-danger">
                  {t("report.tag.required")}
                </p>
              )}
            </fieldset>

            <div>
              <label htmlFor="report-notes" className="mb-2 block text-lg font-semibold">
                {t("report.notes.label")}
              </label>
              <textarea
                id="report-notes"
                value={notes}
                maxLength={MAX_NOTES_LENGTH}
                rows={4}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-lg border-2 border-border bg-background p-3 text-lg text-foreground"
              />
              <p className="mt-1 text-sm text-muted">{t("report.notes.count", { n: notes.length })}</p>
            </div>

            <div>
              <p className="mb-2 text-lg font-semibold">{t("report.media.label")}</p>
              {file && previewUrl ? (
                <div className="space-y-2">
                  {isVideo ? (
                    <video
                      src={previewUrl}
                      controls
                      aria-label={t("report.media.preview")}
                      className="max-h-64 w-full rounded-lg border-2 border-border"
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={previewUrl}
                      alt={t("report.media.preview")}
                      className="max-h-64 w-full rounded-lg border-2 border-border object-contain"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setFile(null);
                      setMediaError(null);
                    }}
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border-2 border-border px-4 text-lg font-semibold"
                  >
                    <CloseIcon size={20} />
                    {t("report.media.remove")}
                  </button>
                </div>
              ) : (
                <label className="flex min-h-36 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border p-4 text-center focus-within:outline focus-within:outline-2 focus-within:outline-accent">
                  <CameraIcon size={40} />
                  <span className="text-base font-semibold">{t("report.media.hint")}</span>
                  <input
                    type="file"
                    accept="image/*,video/*"
                    onChange={onPickFile}
                    className="sr-only"
                  />
                </label>
              )}
              {mediaError && (
                <p role="alert" className="mt-2 text-base font-semibold text-danger">
                  {t(mediaError)}
                </p>
              )}
            </div>

            <p className="text-sm text-muted">{t("report.deviceOnly")}</p>
          </div>

          <div className="sticky bottom-0 space-y-3 border-t-2 border-border bg-surface p-4">
            {saveError && (
              <p role="alert" className="text-base font-semibold text-danger">
                {t(saveError)}
              </p>
            )}
            <button
              type="submit"
              disabled={saving}
              className="flex min-h-14 w-full items-center justify-center rounded-lg border-2 border-accent bg-accent px-4 text-lg font-bold text-on-accent disabled:opacity-60"
            >
              {saving ? t("report.sending") : t("report.submit")}
            </button>
            <a
              href={buildTelHref(linemanPhone)}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border-2 border-accent px-4 text-lg font-semibold text-accent"
            >
              <PhoneIcon size={22} />
              {t("report.urgent")}
            </a>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
