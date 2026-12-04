"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useLanguage } from "@/hooks/useLanguage";
import { buildTelHref } from "@/lib/tel";
import { PhoneIcon } from "@/components/icons/mono";

/**
 * Soft "Call" button. Opens the call hand-off sheet, whose "Call now" link
 * uses a tel: href so the phone app takes over.
 */
export function CallButton({ name, phone, tone = "soft" }: { name: string; phone: string; tone?: "soft" | "ink" }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={ref}
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`${t("common.call")} ${name}`}
        className={`t-control inline-flex min-h-11 shrink-0 items-center gap-2 rounded-[10px] px-3 py-2.5 ${tone === "ink" ? "bg-ink text-on-ink hover:opacity-90" : "bg-soft text-ink hover:bg-line"}`}
      >
        <PhoneIcon size={17} />
        {t("common.call")}
      </button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={t("help.callHandoff", { name })}
        returnFocusRef={ref}
      >
        <p className="t-row text-ink">{phone}</p>
        <p className="t-small text-muted">{t("help.callBody")}</p>
        <a
          href={buildTelHref(phone)}
          onClick={() => setOpen(false)}
          className="t-control inline-flex min-h-11 w-full items-center rounded-[10px] border border-line bg-ink px-3 py-2.5 text-on-ink"
        >
          {t("help.callNow")}
        </a>
        <Button variant="panel" className="w-full" onClick={() => setOpen(false)}>
          {t("common.cancel")}
        </Button>
      </Sheet>
    </>
  );
}

/** Person row: name, role line and a Call button, with the number underneath. */
export function ContactRow({ name, role, phone }: { name: string; role: string; phone: string }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex min-h-[43px] items-center gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
          <p className="t-row break-words text-ink">{name}</p>
          <p className="t-small break-words text-muted">{role}</p>
        </div>
        <CallButton name={name} phone={phone} />
      </div>
      <p className="t-small text-muted">{phone}</p>
    </div>
  );
}

/** One contact on one row: name, role and number, with the Call button. For lists that fit one screen. */
export function CompactContactRow({ name, role, phone }: { name: string; role: string; phone: string }) {
  return (
    <div className="flex min-h-14 min-w-0 items-center gap-3 py-1.5">
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="t-row break-words text-ink">
          {name} <span className="t-small font-normal text-muted">{"\u00b7"} {role}</span>
        </p>
        <p className="t-small whitespace-nowrap tabular-nums text-muted">{phone}</p>
      </div>
      <CallButton name={name} phone={phone} />
    </div>
  );
}
