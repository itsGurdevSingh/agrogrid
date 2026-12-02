"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useReducer, useRef, type ReactElement } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { DEFAULT_SUBSTATION_ID } from "@/lib/seed";
import { getAreaSelection, setAreaSelection, useAreaSelection } from "@/store/areaStore";
import { ChooseSubstationStep } from "./ChooseSubstationStep";
import { FindAreaStep } from "./FindAreaStep";
import { LanguageStep } from "./LanguageStep";
import { MyFeedersStep } from "./MyFeedersStep";
import type { SetupState, SetupStepProps } from "./types";

const TOTAL_STEPS = 4;
const AREA_STEP_INDEX = 1;
const LAST_STEP_INDEX = TOTAL_STEPS - 1;

interface FlowState {
  step: number;
  data: SetupState;
}

type FlowAction =
  | { type: "update"; patch: Partial<SetupState> }
  | { type: "goto"; step: number };

function reducer(flow: FlowState, action: FlowAction): FlowState {
  if (action.type === "update") return { ...flow, data: { ...flow.data, ...action.patch } };
  const step = Math.min(Math.max(action.step, 0), LAST_STEP_INDEX);
  return { ...flow, step };
}

const STEPS: readonly ((props: SetupStepProps) => ReactElement)[] = [
  LanguageStep,
  FindAreaStep,
  ChooseSubstationStep,
  MyFeedersStep,
];

const secondaryButton =
  "inline-flex min-h-12 min-w-12 items-center justify-center rounded-lg border border-border bg-surface px-4 text-[15px] font-semibold text-foreground hover:bg-surface-2";

/** The Setup_Flow wizard: language, area, substation, feeders (Requirement 41). */
export function SetupFlow(): ReactElement {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { lang, t } = useLanguage();
  const storedSelection = useAreaSelection();
  const startAtArea = searchParams.get("step") === "area";

  const [flow, dispatch] = useReducer(
    reducer,
    undefined,
    (): FlowState => {
      const stored = getAreaSelection();
      return {
        step: startAtArea ? AREA_STEP_INDEX : 0,
        data: {
          language: lang,
          pinCode: stored?.pinCode ?? null,
          villageRef: stored?.villageRef ?? null,
          referencePosition: null,
          substationId: stored?.substationId ?? null,
        },
      };
    },
  );

  // Mirrors the latest reducer state so `update(...)` then `next()` in one
  // tick (before React re-renders) acts on fresh values.
  const live = useRef<FlowState>(flow);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const finished = useRef(false);

  const finish = useCallback(
    (data: SetupState): void => {
      if (finished.current) return;
      finished.current = true;
      setAreaSelection({
        substationId: data.substationId ?? DEFAULT_SUBSTATION_ID,
        pinCode: data.pinCode,
        villageRef: data.villageRef,
      });
      router.replace("/");
    },
    [router],
  );

  const update = useCallback((patch: Partial<SetupState>): void => {
    live.current = reducer(live.current, { type: "update", patch });
    dispatch({ type: "update", patch });
  }, []);

  const goto = useCallback((step: number): void => {
    live.current = reducer(live.current, { type: "goto", step });
    dispatch({ type: "goto", step });
  }, []);

  const next = useCallback((): void => {
    const { step, data } = live.current;
    if (step >= LAST_STEP_INDEX) finish(data);
    else goto(step + 1);
  }, [finish, goto]);

  const back = useCallback((): void => {
    goto(live.current.step - 1);
  }, [goto]);

  // Skip on steps 1-3 stores the default substation with no PIN or village.
  const skip = useCallback((): void => {
    if (live.current.step >= LAST_STEP_INDEX) {
      next();
      return;
    }
    finish({
      ...live.current.data,
      substationId: DEFAULT_SUBSTATION_ID,
      pinCode: null,
      villageRef: null,
    });
  }, [finish, next]);

  const cancel = useCallback((): void => {
    router.replace("/");
  }, [router]);

  useEffect(() => {
    headingRef.current?.focus();
  }, [flow.step]);

  const Step = STEPS[flow.step];
  const props: SetupStepProps = {
    state: flow.data,
    update,
    next,
    back,
    skip,
    cancel,
    headingRef,
  };
  const isLast = flow.step === LAST_STEP_INDEX;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl min-w-0 flex-col gap-6 px-4 py-6 md:px-6">
      <header className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        <p className="text-sm tabular-nums text-muted" aria-live="polite">
          {t("setup.step", { n: String(flow.step + 1), total: String(TOTAL_STEPS) })}
        </p>
        {storedSelection !== null && (
          <button type="button" onClick={cancel} className={secondaryButton}>
            {t("setup.cancel")}
          </button>
        )}
      </header>

      <Step key={flow.step} {...props} />

      <footer className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        {flow.step > 0 ? (
          <button type="button" onClick={back} className={secondaryButton}>
            {t("setup.back")}
          </button>
        ) : (
          <span aria-hidden="true" />
        )}
        {!isLast && (
          <button type="button" onClick={skip} className={secondaryButton}>
            {t("setup.skip")}
          </button>
        )}
      </footer>
    </main>
  );
}

export default SetupFlow;
