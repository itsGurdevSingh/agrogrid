import type { ReactNode, SVGProps } from 'react';

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'title' | 'children'> {
  /** Accessible name. When omitted the icon is decorative (aria-hidden). */
  title?: string;
  size?: number | string;
}

interface BaseProps extends IconProps {
  children: ReactNode;
}

/** Shared 24x24 stroke icon frame: currentColor, 1.75 stroke, round caps/joins. */
export function Icon({ title, size = 24, children, ...rest }: BaseProps) {
  const a11y = title
    ? ({ role: 'img' } as const)
    : ({ 'aria-hidden': true } as const);
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
      {...rest}
      {...a11y}
    >
      {title ? <title>{title}</title> : null}
      {children}
    </svg>
  );
}
