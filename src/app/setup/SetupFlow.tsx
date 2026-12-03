"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { followFeeder, unfollowFeeder } from "@/components/feeders/feeder-actions";
import { Brand } from "@/components/shell/Sidebar";
import { Divider, SectionHeading } from "@/components/ui/Layout";
import { useLanguage } from "@/hooks/useLanguage";
import { useLocate } from "@/hooks/useLocate";
import { DEFAULT_SUBSTATION_ID, SEED_SUBSTATIONS } from "@/lib/seed";
import { rankSubstations } from "@/lib/substation-rank";
import type { DemoSubstation, FeederId } from "@/lib/types";
import { setAreaSelection, getAreaSelection } from "@/store/areaStore";
import { setMainFeeder } from "@/store/mainFeederStore";
import { setPreference } from "@/store/preferencesStore";
import {
  filterWatchlistBySubstation,
  getServerWatchlist,
  getWatchlist,
  subscribeWatchlist,
} from "@/store/watchlistStore";

const STEPS = [1, 2, 3] as const;
type Step = (typeof STEPS)[number];

/** A full-width choice row: label, helper line and a ✓ / ＋ marker. */
function ChoiceRow({
  title,
  subtitle,
  selected,
  onClick,
  lang,
  titleClass = "t-row",
  ariaLabel,
}: {
  title: string;
  subtitle: string;
  selected: boolean;
  onClick: () => void;
  lang?: string;
  titleClass?: string;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      aria-label={ariaLabel}
      className={`flex min-h-[58px] w-full min-w-0 items-center gap-3 rounded-[10px] bg-soft px-3 py-2.5 text-left ${
        selected ? "outline outline-1 -outline-offset-1 outline-ink" : ""
      }`}
    >
      <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
        <span lang={lang} className={`${titleClass} break-words text-ink`}>
          {title}
        </span>
        <span className="t-small break-words text-muted">{subtitle}</span>
      </span>
      <span
        aria-hidden="true"
        className={`t-label shrink-0 rounded-md px-[7px] py-[5px] ${selected ? "bg-ink text-on-ink" : "bg-panel text-muted"}`}
      >
        {selected ? "✓" : "＋"}
      </span>
    </button>
  );
}

function StepShell({
  step,
  title,
  subtitle,
  primary,
  supporting,
}: {
  step: Step;
  title: string;
  subtitle: string;
  primary: ReactNode;
  supporting?: ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <div className="flex min-w-0 flex-col gap-5 px-5 pt-6 pb-8 md:gap-8 md:px-10 md:pt-9 md:pb-7">
      <header className="flex min-w-0 flex-col gap-1.5">
        <p className="t-label text-ink">{t("setup.stepOf", { n: step })}</p>
        <h1 className="t-title break-words text-ink">{title}</h1>
        <p className="t-small text-muted md:text-[15px] md:leading-[19px]">{subtitle}</p>
      </header>
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:gap-7">
        <div className={`flex min-w-0 flex-1 flex-col gap-6 ${supporting === undefined ? "max-w-[560px]" : ""}`}>{primary}</div>
        {supporting !== undefined && <aside className="w-full shrink-0 lg:w-80">{supporting}</aside>}
      </div>
    </div>
  );
}

function matchesQuery(s: DemoSubstation, q: string): boolean {
  const text = q.trim().toLowerCase();
  if (text === "") return true;
  const hay = [
    s.name.en,
    s.name.pa,
    s.district.en,
    s.district.pa,
    ...s.pinCodes,
    ...s.villages.flatMap((v) => [v.name.en, v.name.pa, v.pinCode]),
    ...s.feeders.flatMap((f) => [f.name.en, f.name.pa, ...f.transformers.map((tr) => tr.id)]),
  ];
  return hay.some((h) => h.toLowerCase().includes(text));
}

/** First-run and change-area setup: language, area, then the feeders to follow. */
export function SetupFlow() {
  const router = useRouter();
  const params = useSearchParams();
  const { lang, t } = useLanguage();
  const locate = useLocate();
  const watchlist = useSyncExternalStore(subscribeWatchlist, getWatchlist, getServerWatchlist);

  const [step, setStep] = useState<Step>(params.get("step") === "area" ? 2 : 1);
  const [query, setQuery] = useState("");
  const [substationId, setSubstationId] = useState<string | null>(() => getAreaSelection()?.substationId ?? null);
  const [picked, setPicked] = useState<ReadonlySet<FeederId> | null>(null);
  const [mainId, setMainId] = useState<FeederId | "">("");

  const substation = SEED_SUBSTATIONS.find((s) => s.id === substationId);

  const ranked = useMemo(() => {
    const list = rankSubstations(SEED_SUBSTATIONS, locate.position).filter((r) => matchesQuery(r.substation, query));
    return list;
  }, [locate.position, query]);

  // Feeders already followed in the chosen substation start selected.
  const selected: ReadonlySet<FeederId> = useMemo(() => {
    if (picked !== null) return picked;
    return new Set<FeederId>(substation === undefined ? [] : filterWatchlistBySubstation(watchlist, substation.id));
  }, [picked, substation, watchlist]);

  const toggleFeeder = (id: FeederId) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPicked(next);
    if (mainId === id && !next.has(id)) setMainId("");
  };

  const effectiveMain: FeederId | "" =
    mainId !== "" && selected.has(mainId) ? mainId : (Array.from(selected)[0] ?? "");

  const finish = () => {
    if (substation === undefined) return;
    setAreaSelection({ substationId: substation.id, pinCode: substation.pinCodes[0] ?? null, villageRef: null });
    for (const f of substation.feeders) {
      if (selected.has(f.id)) followFeeder(f.id);
      else if (filterWatchlistBySubstation(watchlist, substation.id).includes(f.id)) unfollowFeeder(f.id);
    }
    setMainFeeder(effectiveMain === "" ? null : effectiveMain);
    router.replace("/");
  };

  const skip = () => {
    setAreaSelection({ substationId: substationId ?? DEFAULT_SUBSTATION_ID, pinCode: null, villageRef: null });
    router.replace("/");
  };

  const chooseLang = (value: "en" | "pa") => setPreference("language", value);

  const stepNames = [t("setup.stepName1"), t("setup.stepName2"), t("setup.stepName3")];

  let body: ReactNode;
  if (step === 1) {
    body = (
      <StepShell
        step={1}
        title={t("setup.langTitle")}
        subtitle={t("setup.langSub")}
        primary={
          <>
            <section aria-labelledby="lang" className="flex flex-col gap-3 py-1">
              <SectionHeading id="lang">{t("set.language")}</SectionHeading>
              <ChoiceRow
                title="English"
                lang="en"
                subtitle={t("setup.continueEn")}
                selected={lang === "en"}
                onClick={() => chooseLang("en")}
                titleClass="t-row"
              />
              <ChoiceRow
                title="ਪੰਜਾਬੀ"
                lang="pa"
                subtitle={t("setup.continuePa")}
                selected={lang === "pa"}
                onClick={() => chooseLang("pa")}
                titleClass="t-row !font-normal"
              />
            </section>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="t-control flex min-h-12 w-full items-center justify-center rounded-lg bg-ink p-3 text-on-ink"
            >
              {t("common.continue")}
            </button>
          </>
        }
      />
    );
  } else if (step === 2) {
    const heading = locate.position !== null ? "setup.listNear" : query.trim() === "" ? "setup.listAll" : "setup.listMatch";
    body = (
      <StepShell
        step={2}
        title={t("setup.areaTitle")}
        subtitle={t("setup.areaSub")}
        primary={
          <>
            <section aria-labelledby="find" className="flex flex-col gap-3 py-1">
              <SectionHeading id="find">{t("setup.findSubs")}</SectionHeading>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="setup-search" className="t-control text-ink">
                  {t("setup.searchLabel")}
                </label>
                <input
                  id="setup-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  autoComplete="off"
                  className="t-small min-h-11 w-full rounded-[10px] border border-transparent bg-soft px-3 py-[11px] text-ink outline-none placeholder:text-muted focus:border-ink"
                />
              </div>
              <button
                type="button"
                onClick={() => locate.locate()}
                className="t-control flex min-h-11 w-full items-center justify-center rounded-[10px] bg-soft p-3 text-ink"
              >
                {t("setup.useLocation")}
              </button>
              {locate.status === "locating" && <p className="t-small text-muted">{t("setup.locating")}</p>}
              {(locate.denied || locate.unavailable) && <p className="t-small text-muted">{t("setup.locationOff")}</p>}
              <Divider />
              <p className="t-label text-muted">{t(heading)}</p>
              {ranked.length === 0 && <p className="t-body text-muted">{t("setup.noSubs")}</p>}
              {ranked.map(({ substation: s, distanceKm }) => (
                <ChoiceRow
                  key={s.id}
                  title={s.name[lang]}
                  subtitle={
                    distanceKm === undefined
                      ? t("setup.subSub", { n: s.feeders.length, district: s.district[lang] })
                      : t("setup.subSubKm", {
                          n: s.feeders.length,
                          district: s.district[lang],
                          km: distanceKm.toFixed(1),
                        })
                  }
                  selected={s.id === substationId}
                  onClick={() => {
                    setSubstationId(s.id);
                    setPicked(null);
                  }}
                />
              ))}
            </section>
            <button
              type="button"
              disabled={substation === undefined}
              onClick={() => setStep(3)}
              className="t-control flex min-h-12 w-full items-center justify-center rounded-lg bg-ink p-3 text-on-ink disabled:opacity-50"
            >
              {substation === undefined
                ? t("setup.pickSub")
                : t("setup.continueSub", { name: substation.name[lang] })}
            </button>
          </>
        }
      />
    );
  } else {
    const chosen = substation?.feeders.filter((f) => selected.has(f.id)) ?? [];
    body = (
      <StepShell
        step={3}
        title={t("setup.followTitle")}
        subtitle={t("setup.followSub")}
        primary={
          <>
            <section aria-labelledby="feeders" className="flex flex-col gap-3 py-1">
              <SectionHeading id="feeders">{substation?.name[lang] ?? ""}</SectionHeading>
              {substation?.feeders.map((f) => (
                <ChoiceRow
                  key={f.id}
                  title={f.name[lang]}
                  subtitle={f.landmarks[0]?.name[lang] ?? ""}
                  selected={selected.has(f.id)}
                  onClick={() => toggleFeeder(f.id)}
                />
              ))}
            </section>
            <button
              type="button"
              onClick={finish}
              className="t-control flex min-h-12 w-full items-center justify-center rounded-lg bg-ink p-3 text-on-ink"
            >
              {t("setup.save")}
            </button>
          </>
        }
        supporting={
          <section aria-labelledby="main" className="flex flex-col gap-3 py-1">
            <SectionHeading id="main">{t("setup.mainTitle")}</SectionHeading>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="setup-main" className="t-control text-ink">
                {t("setup.showOnToday")}
              </label>
              <select
                id="setup-main"
                value={effectiveMain}
                disabled={chosen.length === 0}
                onChange={(e) => setMainId(e.target.value)}
                className="t-small min-h-11 w-full rounded-[10px] border border-transparent bg-soft px-3 py-[11px] text-ink outline-none focus:border-ink disabled:opacity-60"
              >
                {chosen.length === 0 && <option value="">{t("setup.noMainYet")}</option>}
                {chosen.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name[lang]}
                  </option>
                ))}
              </select>
            </div>
            <button type="button" onClick={() => setStep(2)} className="t-control flex min-h-11 items-center text-left text-ink">
              {t("setup.backArea")}
            </button>
          </section>
        }
      />
    );
  }

  return (
    <div className="flex min-h-dvh items-start bg-page">
      <aside className="sticky top-0 hidden h-dvh w-[216px] shrink-0 flex-col gap-[18px] overflow-y-auto border-r border-line bg-panel px-5 py-7 md:flex">
        <Brand />
        <nav aria-label={t("setup.quick")} className="flex flex-col gap-1.5">
          <p className="t-label whitespace-nowrap text-muted">{t("setup.quick")}</p>
          {STEPS.map((n) => (
            <div
              key={n}
              aria-current={n === step ? "step" : undefined}
              className={`flex items-center gap-[11px] rounded-[10px] px-[11px] py-3 text-ink ${n === step ? "bg-soft" : ""}`}
            >
              <span className={`text-xs leading-[15px] font-bold ${n === step ? "text-ink" : "text-muted"}`}>
                {String(n).padStart(2, "0")}
              </span>
              <span className={`text-sm ${n === step ? "font-semibold" : "font-medium"}`}>{stepNames[n - 1]}</span>
            </div>
          ))}
        </nav>
      </aside>
      <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-line bg-panel px-5 py-3 md:px-10 md:py-[15px]">
          <div className="md:hidden">
            <Brand />
          </div>
          <p className="t-control hidden font-medium text-muted md:block">{t("setup.welcome")}</p>
          <button
            type="button"
            onClick={skip}
            className="t-control flex min-h-11 items-center rounded-lg bg-soft px-2.5 py-2 text-ink"
          >
            {t("setup.skip")}
          </button>
        </header>
        <main className="mx-auto w-full max-w-[1144px] flex-1">{body}</main>
      </div>
    </div>
  );
}


