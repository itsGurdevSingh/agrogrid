"use client";

import { CheckSmallIcon, CloseSmallIcon } from "@/components/icons/mono";
import { dismissFeedback, useFeedback } from "@/store/feedbackStore";

/** Bottom-right stack of feedback messages on staff screens. */
export function StaffToasts() {
  const items = useFeedback();
  return (
    <div
      role="region"
      aria-label="Messages"
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 left-1/2 z-(--z-toast) flex w-[min(440px,calc(100vw-2rem))] -translate-x-1/2 flex-col gap-2 md:left-[calc(50%+108px)]"
    >
      {items.map((f) => (
        <div
          key={f.id}
          role={f.kind === "error" ? "alert" : "status"}
          className={`rise-in pointer-events-auto flex items-center gap-3 rounded-xl border bg-panel py-2 pr-1.5 pl-3 ${f.kind === "error" ? "border-ink" : "border-line"}`}
        >
          <span
            aria-hidden="true"
            className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${f.kind === "error" ? "border border-ink text-ink" : "bg-ink text-on-ink"}`}
          >
            {f.kind === "error" ? <span className="text-[13px] leading-none font-bold">!</span> : <CheckSmallIcon size={14} />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="t-row break-words text-ink">{f.title}</p>
            {f.detail !== undefined && <p className="t-small line-clamp-2 break-words text-muted">{f.detail}</p>}
          </div>
          {f.action !== undefined && (
            <button
              type="button"
              onClick={() => {
                f.action?.run();
                dismissFeedback(f.id);
              }}
              className="t-control min-h-11 shrink-0 rounded-lg bg-soft px-3 text-ink hover:bg-line"
            >
              {f.action.label}
            </button>
          )}
          <button type="button" aria-label="Close message" onClick={() => dismissFeedback(f.id)} className="flex h-11 w-9 shrink-0 items-center justify-center rounded-lg text-muted hover:text-ink">
            <CloseSmallIcon size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
