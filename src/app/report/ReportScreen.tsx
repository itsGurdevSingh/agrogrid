"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { SoftPanel } from "@/components/ui/Layout";
import { useLanguage } from "@/hooks/useLanguage";
import { useNow } from "@/hooks/useNow";
import { usePreviewUrl } from "@/hooks/usePreviewUrl";
import { useSelectedSubstationId } from "@/hooks/useSelectedSubstation";
import { useSubstation } from "@/hooks/useSubstation";
import { validateMedia } from "@/lib/media";
import {
  ISSUE_TAGS,
  MAX_LOCATION_LENGTH,
  MAX_NOTES_LENGTH,
  type FieldReportMeta,
  type IssueTag,
} from "@/lib/reports";
import type { TranslationKey } from "@/lib/translate";
import { getReportRepository } from "@/services/report-repository";

const TAG_KEY: Record<IssueTag, TranslationKey> = {
  FALLEN_POLE: "report.tag.fallenPole",
  TREE_ON_LINE: "report.tag.treeTouchingLine",
  SPARKING_TRANSFORMER: "report.tag.sparkingTransformer",
  BROKEN_WIRE: "report.tag.brokenWire",
  OTHER: "report.tag.other",
};

const FIELD =
  "t-small w-full min-w-0 rounded-lg border bg-panel px-3 py-2.5 text-ink outline-none placeholder:text-muted focus:border-ink";

function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `r-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`;
}

function Field({
  label,
  error,
  htmlFor,
  children,
}: {
  label: string;
  error?: string | undefined;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-[5px]">
      <label htmlFor={htmlFor} className="t-control text-ink">
        {label}
      </label>
      {children}
      {error !== undefined && (
        <p role="alert" className="t-small text-ink">
          ! {error}
        </p>
      )}
    </div>
  );
}

/** Report a problem: feeder, problem type, optional place, time and photo, and a description. */
export function ReportScreen() {
  const { lang, t } = useLanguage();
  const router = useRouter();
  const params = useSearchParams();
  const nowMs = useNow();
  const { state } = useSubstation(useSelectedSubstationId());
  const feeders = Object.values(state.feeders);

  const initialFeeder = params.get("feeder");
  const [feederId, setFeederId] = useState<string>(
    initialFeeder !== null && state.feeders[initialFeeder] !== undefined ? initialFeeder : "",
  );
  const [tag, setTag] = useState<IssueTag | "">("");
  const [location, setLocation] = useState("");
  const [started, setStarted] = useState("");
  const [notes, setNotes] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const previewUrl = usePreviewUrl(photo);

  const errors = {
    feeder: feederId === "" ? t("rep.errFeeder") : undefined,
    tag: tag === "" ? t("rep.errType") : undefined,
    notes:
      notes.trim() === ""
        ? t("rep.errDescription")
        : notes.length > MAX_NOTES_LENGTH
          ? t("rep.errDescriptionLong")
          : undefined,
  };
  const invalid = errors.feeder !== undefined || errors.tag !== undefined || errors.notes !== undefined;

  const pickPhoto = (file: File | undefined) => {
    if (file === undefined) return;
    const result = validateMedia({ type: file.type, size: file.size });
    if (!result.ok) {
      setPhotoError(t(result.reason === "too-large" ? "rep.photoTooLarge" : "rep.photoWrongType"));
      return;
    }
    setPhotoError(null);
    setPhoto(file);
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    setSaveError(null);
    if (invalid || tag === "" || saving) return;
    const startedAtMs = started === "" ? NaN : new Date(started).getTime();
    const meta: FieldReportMeta = {
      id: newId(),
      feederId,
      tag,
      notes: notes.trim(),
      createdAtMs: nowMs ?? 0,
    };
    if (location.trim() !== "") meta.location = location.trim().slice(0, MAX_LOCATION_LENGTH);
    if (Number.isFinite(startedAtMs)) meta.startedAtMs = startedAtMs;
    if (photo !== null) meta.media = { type: photo.type, size: photo.size };
    setSaving(true);
    try {
      await getReportRepository().add(meta, photo ?? undefined);
      router.push("/reports?sent=1");
    } catch (e) {
      setSaving(false);
      setSaveError(t(e === "quota" ? "rep.errStorageFull" : "rep.errSave"));
    }
  };

  const showErrors = submitted && invalid;

  return (
    <div className="flex min-w-0 flex-col gap-6 px-5 pt-6 pb-5 md:px-10 md:pt-8 md:pb-7">
      <header className="flex flex-col items-start gap-[7px]">
        <Link href="/faults" className="t-control flex min-h-11 items-center py-1 text-ink">
          {t("rep.backFaults")}
        </Link>
        <h1 className="t-title break-words text-ink">{t("rep.title")}</h1>
        <p className="t-body text-muted">{t("rep.subtitle")}</p>
      </header>

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <form
          onSubmit={onSubmit}
          noValidate
          className="flex min-w-0 flex-1 flex-col gap-3.5 rounded-xl border border-line bg-panel px-5 py-[22px] md:px-6"
        >
          <div className="flex flex-col gap-3 sm:flex-row">
            <Field label={t("rep.feeder")} htmlFor="rep-feeder" error={showErrors ? errors.feeder : undefined}>
              <select
                id="rep-feeder"
                value={feederId}
                onChange={(e) => setFeederId(e.target.value)}
                aria-invalid={showErrors && errors.feeder !== undefined}
                className={`${FIELD} ${showErrors && errors.feeder ? "border-ink" : "border-line"}`}
              >
                <option value="">{t("rep.feederPlaceholder")}</option>
                {feeders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name[lang]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("rep.type")} htmlFor="rep-type" error={showErrors ? errors.tag : undefined}>
              <select
                id="rep-type"
                value={tag}
                onChange={(e) => setTag(e.target.value as IssueTag | "")}
                aria-invalid={showErrors && errors.tag !== undefined}
                className={`${FIELD} ${showErrors && errors.tag ? "border-ink" : "border-line"}`}
              >
                <option value="">{t("rep.typePlaceholder")}</option>
                {ISSUE_TAGS.map((value) => (
                  <option key={value} value={value}>
                    {t(TAG_KEY[value])}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Field label={t("rep.location")} htmlFor="rep-location">
              <input
                id="rep-location"
                value={location}
                maxLength={MAX_LOCATION_LENGTH}
                onChange={(e) => setLocation(e.target.value)}
                placeholder={t("rep.locationPlaceholder")}
                className={`${FIELD} border-line`}
              />
            </Field>
            <Field label={t("rep.started")} htmlFor="rep-started">
              <input
                id="rep-started"
                type="datetime-local"
                value={started}
                onChange={(e) => setStarted(e.target.value)}
                className={`${FIELD} border-line`}
              />
            </Field>
          </div>

          <Field label={t("rep.description")} htmlFor="rep-notes" error={showErrors ? errors.notes : undefined}>
            <textarea
              id="rep-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
              aria-invalid={showErrors && errors.notes !== undefined}
              placeholder={t("rep.descriptionPlaceholder")}
              className={`${FIELD} min-h-[88px] resize-y ${showErrors && errors.notes ? "border-ink" : "border-line"}`}
            />
            <p className="t-small text-muted">
              {notes.length}/{MAX_NOTES_LENGTH}
            </p>
          </Field>

          <div className="flex flex-col gap-[5px]">
            <p className="t-control text-ink">{t("rep.photo")}</p>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png"
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(e) => {
                pickPhoto(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            {photo !== null && previewUrl !== null && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt={t("rep.photoAlt")}
                className="max-h-48 w-fit max-w-full rounded-lg border border-line object-contain"
              />
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="t-control inline-flex min-h-11 items-center rounded-lg border border-line bg-panel px-3 py-2.5 text-ink"
              >
                {t(photo === null ? "rep.addPhoto" : "rep.photoReplace")}
              </button>
              {photo !== null && (
                <button
                  type="button"
                  onClick={() => setPhoto(null)}
                  className="t-control inline-flex min-h-11 items-center rounded-lg px-3 py-2.5 text-ink"
                >
                  {t("rep.photoRemove")}
                </button>
              )}
            </div>
            <p className="t-small text-muted">{t("rep.photoHint")}</p>
            {photoError !== null && (
              <p role="alert" className="t-small text-ink">
                ! {photoError}
              </p>
            )}
          </div>

          {showErrors && (
            <p role="alert" className="t-small text-ink">
              ! {t("rep.errIncomplete")}
            </p>
          )}
          {saveError !== null && (
            <p role="alert" className="t-small text-ink">
              ! {saveError}
            </p>
          )}

          <div className="flex items-center justify-end">
            <button
              type="submit"
              disabled={saving}
              className="t-control inline-flex min-h-12 items-center justify-center rounded-lg bg-ink px-3.5 py-3 text-on-ink disabled:opacity-50"
            >
              {t(saving ? "rep.submitting" : "rep.submit")}
            </button>
          </div>
        </form>

        <aside className="w-full shrink-0 lg:w-80">
          <SoftPanel className="!gap-[7px] !rounded-[10px] !p-4">
            <p className="t-row text-ink">{t("rep.dangerTitle")}</p>
            <p className="t-small text-muted">{t("rep.dangerBody")}</p>
            <Link href="/help" className="t-control flex min-h-11 items-center text-ink">
              {t("faults.emergency")}
            </Link>
          </SoftPanel>
        </aside>
      </div>
    </div>
  );
}
