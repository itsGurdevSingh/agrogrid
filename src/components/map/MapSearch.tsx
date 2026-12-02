"use client";

import { useId, useMemo, useRef, useState } from "react";
import type { ChangeEvent, KeyboardEvent, FormEvent } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { useSubstationId } from "@/hooks/useSelectedSubstation";
import { useSubstation } from "@/hooks/useSubstation";
import { searchItems, type SearchHit } from "@/lib/search";
import type { Feeder } from "@/lib/types";
import { nominatimClient, type PlaceResult } from "@/services/nominatim";

export interface MapSearchProps {
  onSelectLocal: (hit: SearchHit) => void;
  onSelectPlace: (result: PlaceResult) => void;
  /** Feeders to search. Defaults to the live substation feeders. */
  feeders?: Feeder[];
  className?: string;
}

type PlaceState =
  | { kind: "idle" }
  | { kind: "searching" }
  | { kind: "results"; results: PlaceResult[] }
  | { kind: "empty" }
  | { kind: "unavailable" };

type Option =
  | { id: string; type: "local"; hit: SearchHit }
  | { id: string; type: "place"; place: PlaceResult };

const OPTION_CLASS =
  "flex min-h-12 w-full cursor-pointer flex-col justify-center px-4 py-2 text-left text-base " +
  "text-foreground";
const SEARCH_ICON = (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.5">
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-4-4" strokeLinecap="round" />
  </svg>
);

/**
 * Floating pill search for the map overlay. Typing filters village items
 * locally. Place (Nominatim) search runs only on explicit submit.
 */
export function MapSearch({ onSelectLocal, onSelectPlace, feeders, className }: MapSearchProps) {
  const { lang, t } = useLanguage();
  const snapshot = useSubstation(useSubstationId());
  const source = useMemo<Feeder[]>(
    () => feeders ?? Object.values(snapshot.state.feeders),
    [feeders, snapshot],
  );

  const baseId = useId();
  const listId = `${baseId}-list`;
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [place, setPlace] = useState<PlaceState>({ kind: "idle" });
  const requestRef = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const localHits = useMemo(() => searchItems(query, source), [query, source]);

  const options = useMemo<Option[]>(() => {
    const placeResults = place.kind === "results" ? place.results : [];
    return [
      ...localHits.map<Option>((hit, i) => ({ id: `${baseId}-l${i}`, type: "local", hit })),
      ...placeResults.map<Option>((p, i) => ({ id: `${baseId}-p${i}`, type: "place", place: p })),
    ];
  }, [localHits, place, baseId]);

  const hasQuery = query.trim() !== "";
  const showPanel = open && hasQuery && (options.length > 0 || place.kind !== "idle");
  const activeOption = showPanel && active >= 0 && active < options.length ? options[active] : undefined;

  function reset(next: string) {
    requestRef.current += 1; // drop any in-flight place response
    setQuery(next);
    setPlace({ kind: "idle" });
    setActive(-1);
    setOpen(true);
  }

  function onChange(e: ChangeEvent<HTMLInputElement>) {
    reset(e.target.value);
  }

  function choose(option: Option) {
    if (option.type === "local") {
      onSelectLocal(option.hit);
      setQuery(option.hit.label[lang]);
    } else {
      onSelectPlace(option.place);
      setQuery(option.place.name);
    }
    requestRef.current += 1;
    setOpen(false);
    setActive(-1);
  }

  async function submit() {
    if (!hasQuery) return;
    const id = ++requestRef.current;
    setOpen(true);
    setActive(-1);
    setPlace({ kind: "searching" });
    const outcome = await nominatimClient.submit(query, lang);
    if (id !== requestRef.current) return;
    switch (outcome.kind) {
      case "results":
        setPlace({ kind: "results", results: outcome.results });
        break;
      case "empty":
        setPlace({ kind: "empty" });
        break;
      case "unavailable":
        setPlace({ kind: "unavailable" });
        break;
      default:
        setPlace({ kind: "idle" });
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (activeOption) choose(activeOption);
    else void submit();
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!showPanel) setOpen(true);
      if (options.length > 0) setActive((i) => (i + 1) % options.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (options.length > 0) setActive((i) => (i <= 0 ? options.length - 1 : i - 1));
    } else if (e.key === "Escape") {
      if (open) {
        e.preventDefault();
        setOpen(false);
        setActive(-1);
      } else if (query) {
        reset("");
        setOpen(false);
      }
    }
  }

  const localOptions = options.filter((o) => o.type === "local");
  const placeOptions = options.filter((o) => o.type === "place");
  const localHeadId = `${baseId}-lh`;
  const placeHeadId = `${baseId}-ph`;

  function renderOption(o: Option) {
    const index = options.indexOf(o);
    const selected = index === active;
    const title =
      o.type === "local" ? o.hit.label[lang] : o.place.name;
    return (
      <li
        key={o.id}
        id={o.id}
        role="option"
        aria-selected={selected}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => choose(o)}
        onMouseMove={() => setActive(index)}
        className={`${OPTION_CLASS} ${selected ? "bg-primary text-on-primary" : ""}`}
      >
        <span className="line-clamp-2 font-semibold">{title}</span>
        {o.type === "local" ? (
          <span className="text-sm opacity-80">{t(`mapSearch.kind.${o.hit.kind}`)}</span>
        ) : null}
      </li>
    );
  }

  return (
    <div className={`pointer-events-auto max-w-md ${className ?? "relative w-full"}`}>
      <form
        role="search"
        onSubmit={onSubmit}
        className="flex items-center gap-1 rounded-full border border-border bg-surface p-1 pl-4"
      >
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-label={t("mapSearch.label")}
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeOption?.id}
          autoComplete="off"
          enterKeyHint="search"
          value={query}
          placeholder={t("mapSearch.placeholder")}
          onChange={onChange}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          className="h-12 min-w-0 flex-1 bg-transparent text-lg text-foreground placeholder:text-muted focus:outline-none"
        />
        <button
          type="submit"
          aria-label={t("mapSearch.submit")}
          title={t("mapSearch.submit")}
          disabled={!hasQuery}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:opacity-50"
        >
          {SEARCH_ICON}
        </button>
      </form>

      <div
        hidden={!showPanel}
        className="absolute inset-x-0 top-full z-10 mt-2 max-h-[min(60dvh,calc(100dvh-10rem))] overflow-y-auto rounded-2xl border border-border bg-surface"
      >
        <ul id={listId} role="listbox" aria-label={t("mapSearch.results")}>
          {localOptions.length > 0 ? (
            <li role="presentation">
              <ul role="group" aria-labelledby={localHeadId}>
                <li
                  id={localHeadId}
                  role="presentation"
                  className="px-4 pt-2 text-sm font-bold uppercase text-muted"
                >
                  {t("mapSearch.local")}
                </li>
                {localOptions.map(renderOption)}
              </ul>
            </li>
          ) : null}
          {placeOptions.length > 0 ? (
            <li role="presentation">
              <ul role="group" aria-labelledby={placeHeadId}>
                <li
                  id={placeHeadId}
                  role="presentation"
                  className="px-4 pt-2 text-sm font-bold uppercase text-muted"
                >
                  {t("mapSearch.place")}
                </li>
                {placeOptions.map(renderOption)}
              </ul>
            </li>
          ) : null}
        </ul>

        {place.kind !== "idle" ? (
          <div className="border-t border-border px-4 py-2">
            <p role="status" className="text-base text-foreground">
              {place.kind === "searching" ? t("mapSearch.searching") : null}
              {place.kind === "empty" ? t("mapSearch.noPlace") : null}
              {place.kind === "unavailable" ? t("mapSearch.unavailable") : null}
            </p>
            {place.kind === "results" ? (
              <p className="text-xs text-muted">{t("mapSearch.credit")}</p>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
