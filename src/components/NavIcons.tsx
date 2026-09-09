/** Inline SVG nav icons — zero dependency */

type IconProps = { className?: string; title?: string };

const size = { width: 18, height: 18, viewBox: "0 0 24 24" } as const;

export function IconHome({ className, title }: IconProps) {
  return (
    <svg {...size} className={className} aria-hidden={title ? undefined : true} role={title ? "img" : undefined}>
      {title ? <title>{title}</title> : null}
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5z"
      />
    </svg>
  );
}

export function IconProjects({ className, title }: IconProps) {
  return (
    <svg {...size} className={className} aria-hidden={title ? undefined : true} role={title ? "img" : undefined}>
      {title ? <title>{title}</title> : null}
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4 7.5h16M4 12h16M4 16.5h10"
      />
    </svg>
  );
}

export function IconResume({ className, title }: IconProps) {
  return (
    <svg {...size} className={className} aria-hidden={title ? undefined : true} role={title ? "img" : undefined}>
      {title ? <title>{title}</title> : null}
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M8 5v14l11-7L8 5z"
      />
    </svg>
  );
}

export function IconSearch({ className, title }: IconProps) {
  return (
    <svg {...size} className={className} aria-hidden={title ? undefined : true} role={title ? "img" : undefined}>
      {title ? <title>{title}</title> : null}
      <circle cx="11" cy="11" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.75" />
      <path fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" d="m16 16 4 4" />
    </svg>
  );
}

export function IconSettings({ className, title }: IconProps) {
  return (
    <svg {...size} className={className} aria-hidden={title ? undefined : true} role={title ? "img" : undefined}>
      {title ? <title>{title}</title> : null}
      <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="1.75" />
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        d="M12 3.5v2.2M12 18.3v2.2M4.9 6.5l1.6 1.6M17.5 15.9l1.6 1.6M3.5 12h2.2M18.3 12h2.2M4.9 17.5l1.6-1.6M17.5 8.1l1.6-1.6"
      />
    </svg>
  );
}

export function IconPlus({ className, title }: IconProps) {
  return (
    <svg {...size} className={className} aria-hidden={title ? undefined : true} role={title ? "img" : undefined}>
      {title ? <title>{title}</title> : null}
      <path fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function IconTasks({ className, title }: IconProps) {
  return (
    <svg {...size} className={className} aria-hidden={title ? undefined : true} role={title ? "img" : undefined}>
      {title ? <title>{title}</title> : null}
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"
      />
    </svg>
  );
}

export function IconNotes({ className, title }: IconProps) {
  return (
    <svg {...size} className={className} aria-hidden={title ? undefined : true} role={title ? "img" : undefined}>
      {title ? <title>{title}</title> : null}
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M7 4h8l3 3v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"
      />
      <path fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" d="M9 11h6M9 15h4" />
    </svg>
  );
}

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="22"
      height="22"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle
        cx="12"
        cy="12"
        r="8.25"
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2"
        opacity="0.95"
      />
      <circle cx="12" cy="12" r="3.25" fill="var(--accent)" opacity="0.85" />
    </svg>
  );
}
