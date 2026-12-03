/**
 * On/off switch (33 x 19). The label next to it ("On" / "Off") is rendered by
 * the caller so the state is never conveyed by the track color alone.
 */
export function SwitchGraphic({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`relative inline-block h-[19px] w-[33px] shrink-0 rounded-full border ${
        on ? "border-ink bg-ink" : "border-line bg-soft"
      }`}
    >
      <span
        className={`absolute top-1/2 size-[13px] -translate-y-1/2 rounded-full ${
          on ? "left-[17px] bg-on-ink" : "left-[2px] bg-muted"
        }`}
      />
    </span>
  );
}
