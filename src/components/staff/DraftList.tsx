import { Message } from "./forms";
import { useDraftView } from "./useDraftView";
import { removeDraftOp } from "@/store/draftStore";

/** The draft as a list: one line per change, with a Remove button. */
export function DraftList() {
  const { substationId, view, fmt } = useDraftView();
  if (view === null) return null;
  const errors = new Map(view.errors.map((e) => [e.opId, e.error]));
  return (
    <div className="flex flex-col gap-2">
      {view.lines.length === 0 ? (
        <p className="t-small text-muted">No draft changes. Drag on the grid, or use the tools. Nothing reaches farmers until you publish.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {view.lines.map((l) => (
            <li key={l.opId} className="flex min-w-0 items-start gap-2 py-2">
              <span className="t-small min-w-0 flex-1 break-words text-ink">
                {l.text}
                {errors.has(l.opId) && <span className="block text-muted">Cannot be applied: {errors.get(l.opId)}</span>}
              </span>
              <button type="button" onClick={() => removeDraftOp(substationId, l.opId)} aria-label={`Remove: ${l.text}`} className="t-control min-h-11 shrink-0 rounded-lg px-2 text-muted">
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      {view.problems.length > 0 && (
        <Message error={`More than ${view.ctx.capacity} feeder${view.ctx.capacity === 1 ? "" : "s"} would run at once from ${fmt.dateTime(view.problems[0].startMs)}.`} />
      )}
    </div>
  );
}
