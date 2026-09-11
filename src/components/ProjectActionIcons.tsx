/** Inline SVG project header action icons — zero dependency */

import type { ReactNode } from "react";

type IconProps = { className?: string; title?: string };

const size = { width: 17, height: 17, viewBox: "0 0 24 24" } as const;

function SvgShell({
  className,
  title,
  children,
}: IconProps & { children: ReactNode }) {
  return (
    <svg
      {...size}
      className={className}
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
    >
      {title ? <title>{title}</title> : null}
      {children}
    </svg>
  );
}

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function IconPencil({ className, title }: IconProps) {
  return (
    <SvgShell className={className} title={title}>
      <path
        {...stroke}
        d="M12.5 5.5 18.5 11.5M4 20l1.8-6.5L15.5 4.8a2 2 0 0 1 2.8 0l1 1a2 2 0 0 1 0 2.8L9.5 18.2 4 20z"
      />
    </SvgShell>
  );
}

export function IconPlay({ className, title }: IconProps) {
  return (
    <SvgShell className={className} title={title}>
      <path {...stroke} d="M8 5v14l11-7L8 5z" />
    </SvgShell>
  );
}

export function IconPause({ className, title }: IconProps) {
  return (
    <SvgShell className={className} title={title}>
      <path {...stroke} d="M8 5v14M16 5v14" />
    </SvgShell>
  );
}

export function IconCheckCircle({ className, title }: IconProps) {
  return (
    <SvgShell className={className} title={title}>
      <circle
        cx="12"
        cy="12"
        r="8.25"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path {...stroke} d="m8.5 12.2 2.4 2.4 4.6-5" />
    </SvgShell>
  );
}

export function IconReopen({ className, title }: IconProps) {
  return (
    <SvgShell className={className} title={title}>
      <path
        {...stroke}
        d="M4.5 12a7.5 7.5 0 0 1 12.7-5.4M19.5 12a7.5 7.5 0 0 1-12.7 5.4"
      />
      <path {...stroke} d="M17.2 3.8v4.2h-4.2M6.8 20.2v-4.2h4.2" />
    </SvgShell>
  );
}

export function IconDownload({ className, title }: IconProps) {
  return (
    <SvgShell className={className} title={title}>
      <path {...stroke} d="M12 4v11M8 11l4 4 4-4M5 19h14" />
    </SvgShell>
  );
}

export function IconArrowLeft({ className, title }: IconProps) {
  return (
    <SvgShell className={className} title={title}>
      <path {...stroke} d="M15 6 9 12l6 6M9 12h11" />
    </SvgShell>
  );
}

export function IconMore({ className, title }: IconProps) {
  return (
    <SvgShell className={className} title={title}>
      <circle cx="6" cy="12" r="1.35" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.35" fill="currentColor" stroke="none" />
      <circle cx="18" cy="12" r="1.35" fill="currentColor" stroke="none" />
    </SvgShell>
  );
}

export function IconCopy({ className, title }: IconProps) {
  return (
    <svg
      className={className}
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
    >
      {title ? <title>{title}</title> : null}
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

export function IconImport({ className, title }: IconProps) {
  return (
    <svg
      className={className}
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
    >
      {title ? <title>{title}</title> : null}
      <path d="M12 3v12" />
      <path d="m8 11 4 4 4-4" />
      <path d="M5 19h14" />
    </svg>
  );
}
