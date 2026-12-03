import type { ElementType, ReactNode } from "react";

/** Page title and one-line subtitle. Title steps 44 / 34 / 30px with width. */
export function PageHeading({
  title,
  subtitle,
  eyebrow,
  action,
}: {
  title: string;
  subtitle?: string;
  /** Small uppercase label above the title, e.g. "FEEDER DETAILS". */
  eyebrow?: string;
  action?: ReactNode;
}) {
  return (
    <header className="flex min-w-0 flex-col gap-1.5">
      {eyebrow !== undefined && <p className="t-label text-muted">{eyebrow}</p>}
      <div className="flex min-w-0 items-center justify-between gap-3">
        <h1 className="t-title min-w-0 break-words text-ink">{title}</h1>
        {action}
      </div>
      {subtitle !== undefined && (
        <p className="t-small text-muted md:text-[15px] md:leading-[19px]">{subtitle}</p>
      )}
    </header>
  );
}

/** Section title with an optional right-aligned count or hint. */
export function SectionHeading({
  children,
  meta,
  as: Tag = "h2",
  id,
}: {
  children: ReactNode;
  meta?: ReactNode;
  as?: ElementType;
  id?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <Tag id={id} className="t-section min-w-0 break-words text-ink">
        {children}
      </Tag>
      {meta !== undefined && <p className="t-small shrink-0 text-muted">{meta}</p>}
    </div>
  );
}

export function Divider() {
  return <div role="separator" className="h-px w-full shrink-0 bg-line" />;
}

/** Two-column page body: primary content plus a 320px supporting column from lg. */
export function PageRegions({ primary, supporting }: { primary: ReactNode; supporting?: ReactNode }) {
  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:gap-7">
      <div className="flex min-w-0 flex-1 flex-col gap-6">{primary}</div>
      {supporting !== undefined && (
        <aside className="flex w-full min-w-0 shrink-0 flex-col gap-6 lg:w-80">{supporting}</aside>
      )}
    </div>
  );
}

/** Screen content wrapper: 20px gutters on mobile, 40px from md. */
export function Screen({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-5 px-5 pt-6 pb-5 md:gap-8 md:px-10 md:pt-9 md:pb-7">
      {children}
    </div>
  );
}

/** Bordered white panel (12px radius). */
export function Panel({
  children,
  className = "",
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  as?: ElementType;
}) {
  return (
    <Tag className={`flex min-w-0 flex-col gap-3 rounded-xl border border-line bg-panel p-[18px] ${className}`}>
      {children}
    </Tag>
  );
}

/** Soft-filled notice panel (the "Outage update" card). */
export function SoftPanel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`flex min-w-0 flex-col gap-3 rounded-xl bg-soft p-3.5 md:p-[18px] ${className}`}>
      {children}
    </div>
  );
}
