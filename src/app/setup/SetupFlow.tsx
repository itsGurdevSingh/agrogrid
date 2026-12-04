"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { ChoiceRow } from "@/components/area/ChoiceRow";
import { SubstationPicker } from "@/components/area/SubstationPicker";
import { followFeeder, unfollowFeeder } from "@/components/feeders/feeder-actions";
import { Brand } from "@/components/shell/Sidebar";
import { SectionHeading } from "@/components/ui/Layout";
import { useLanguage } from "@/hooks/useLanguage";
import { DEFAULT_SUBSTATION_ID, SEED_SUBSTATIONS } from "@/lib/seed";
import type { FeederId } from "@/lib/types";
import { setAreaSelection, getAreaSelection } from "@/store/areaStore";
import { setPreference } from "@/store/preferencesStore";
import {
  filterWatchlistBySubstation,
  getServerWatchlist,
  getWatchlist,
  subscribeWatchlist,
} from "@/store/watchlistStore";

const STEPS = [1, 2, 3] as const;
type Step = (typeof STEPS)[number];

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

/** First-run setup only: language, area, then the feeders to follow. */
export function SetupFlow() {
  const router = useRouter();
  const { lang, t } = useLanguage();
  const watchlist = useSyncExternalStore(subscribeWatchlist, getWatchlist, getServerWatchlist);

  const [step, setStep] = useState<Step>(1);
  const [substationId, setSubstationId] = useState<string | null>(() => getAreaSelection()?.substationId ?? null);
  const [picked, setPicked] = useState<ReadonlySet<FeederId> | null>(null);

  const substation = SEED_SUBSTATIONS.find((s) => s.id === substationId);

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
  };

  const finish = () => {
    if (substation === undefined) return;
    setAreaSelection({ substationId: substation.id, pinCode: substation.pinCodes[0] ?? null, villageRef: null });
    for (const f of substation.feeders) {
      if (selected.has(f.id)) followFeeder(f.id);
      else if (filterWatchlistBySubstation(watchlist, substation.id).includes(f.id)) unfollowFeeder(f.id);
    }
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
    body = (
      <StepShell
        step={2}
        title={t("setup.areaTitle")}
        subtitle={t("setup.areaSub")}
        primary={
          <>
            <SubstationPicker
              selectedId={substationId}
              onSelect={(id) => {
                setSubstationId(id);
                setPicked(null);
              }}
            />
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
    body = (
      <StepShell
        step={3}
        title={t("setup.followTitle")}
        subtitle={t("setup.followSub")}
        primary={
          <>
            <section aria-labelledby="feeders" className="flex flex-col gap-3 py-1">
              <SectionHeading
                id="feeders"
                meta={
                  substation === undefined ? undefined : (
                    <button
                      type="button"
                      onClick={() => setPicked(new Set(selected.size === substation.feeders.length ? [] : substation.feeders.map((f) => f.id)))}
                      className="t-control min-h-11 rounded-lg px-2 text-ink underline underline-offset-4 hover:text-muted"
                    >
                      {selected.size === substation.feeders.length ? t("setup.clearAll") : t("setup.selectAll")}
                    </button>
                  )
                }
              >
                {substation?.name[lang] ?? ""}
              </SectionHeading>
              {substation?.feeders.map((f) => (
                <ChoiceRow
                  key={f.id}
                  title={f.name[lang]}
                  subtitle={f.landmarks.map((l) => l.name[lang]).join(" \u00b7 ")}
                  selected={selected.has(f.id)}
                  onClick={() => toggleFeeder(f.id)}
                />
              ))}
              <p className="t-small text-muted">{t("setup.changeLater")}</p>
            </section>
            <button
              type="button"
              onClick={finish}
              className="t-control flex min-h-12 w-full items-center justify-center rounded-lg bg-ink p-3 text-on-ink"
            >
              {t("setup.save")}
            </button>
            <button type="button" onClick={() => setStep(2)} className="t-control flex min-h-11 items-center text-left text-ink">
              {t("setup.backArea")}
            </button>
          </>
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



