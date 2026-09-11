import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";

export type FounderSelectOption = {
  value: string;
  label: string;
  /** Optional secondary line under the label. */
  subtitle?: string;
  disabled?: boolean;
};

export type FounderSelectProps = {
  value: string;
  options: FounderSelectOption[];
  onChange: (value: string) => void;
  /** Accessible name when not wired via aria-labelledby. */
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  id?: string;
  className?: string;
  disabled?: boolean;
  /** Placeholder when value matches no option. */
  placeholder?: string;
};

/**
 * Premium Founder OS dropdown — glass surface, accent border, chevron, checkmark.
 * Keyboard: Up/Down/Enter/Space/Escape with ARIA listbox pattern.
 */
function FounderSelect({
  value,
  options,
  onChange,
  id,
  className = "",
  disabled = false,
  placeholder = "Select…",
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
}: FounderSelectProps) {
  const autoId = useId();
  const listboxId = `${autoId}-listbox`;
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(() =>
    Math.max(
      0,
      options.findIndex((o) => o.value === value && !o.disabled),
    ),
  );

  const selected = options.find((o) => o.value === value) ?? null;
  const enabledIndexes = options
    .map((o, i) => (o.disabled ? -1 : i))
    .filter((i) => i >= 0);

  const close = useCallback(() => {
    setOpen(false);
  }, []);

  const openMenu = useCallback(() => {
    if (disabled) return;
    const idx = options.findIndex((o) => o.value === value && !o.disabled);
    setHighlight(idx >= 0 ? idx : (enabledIndexes[0] ?? 0));
    setOpen(true);
  }, [disabled, options, value, enabledIndexes]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      const t = e.target as Node;
      if (
        triggerRef.current?.contains(t) ||
        listRef.current?.contains(t)
      ) {
        return;
      }
      close();
    }
    function onKey(e: globalThis.KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  useEffect(() => {
    if (!open) return;
    const el = listRef.current?.querySelector<HTMLElement>(
      `[data-index="${highlight}"]`,
    );
    el?.scrollIntoView({ block: "nearest" });
  }, [open, highlight]);

  function moveHighlight(delta: number) {
    if (enabledIndexes.length === 0) return;
    const pos = enabledIndexes.indexOf(highlight);
    const nextPos =
      pos < 0
        ? 0
        : (pos + delta + enabledIndexes.length) % enabledIndexes.length;
    setHighlight(enabledIndexes[nextPos]!);
  }

  function commitIndex(index: number) {
    const opt = options[index];
    if (!opt || opt.disabled) return;
    onChange(opt.value);
    close();
    triggerRef.current?.focus();
  }

  function onTriggerKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;
    switch (e.key) {
      case "ArrowDown":
      case "ArrowUp":
        e.preventDefault();
        if (!open) {
          openMenu();
          if (e.key === "ArrowUp") {
            setHighlight(enabledIndexes[enabledIndexes.length - 1] ?? 0);
          }
        } else {
          moveHighlight(e.key === "ArrowDown" ? 1 : -1);
        }
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        if (!open) openMenu();
        else commitIndex(highlight);
        break;
      case "Escape":
        if (open) {
          e.preventDefault();
          close();
        }
        break;
      case "Home":
        if (open && enabledIndexes.length) {
          e.preventDefault();
          setHighlight(enabledIndexes[0]!);
        }
        break;
      case "End":
        if (open && enabledIndexes.length) {
          e.preventDefault();
          setHighlight(enabledIndexes[enabledIndexes.length - 1]!);
        }
        break;
      default:
        break;
    }
  }

  function onListKeyDown(e: KeyboardEvent<HTMLUListElement>) {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        moveHighlight(1);
        break;
      case "ArrowUp":
        e.preventDefault();
        moveHighlight(-1);
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        commitIndex(highlight);
        break;
      case "Escape":
        e.preventDefault();
        close();
        triggerRef.current?.focus();
        break;
      case "Home":
        e.preventDefault();
        if (enabledIndexes.length) setHighlight(enabledIndexes[0]!);
        break;
      case "End":
        e.preventDefault();
        if (enabledIndexes.length)
          setHighlight(enabledIndexes[enabledIndexes.length - 1]!);
        break;
      default:
        break;
    }
  }

  const triggerLabel: ReactNode = selected ? (
    <span className="founder-select-value">
      <span className="founder-select-value-label">{selected.label}</span>
      {selected.subtitle ? (
        <span className="founder-select-value-sub muted">
          {selected.subtitle}
        </span>
      ) : null}
    </span>
  ) : (
    <span className="founder-select-placeholder muted">{placeholder}</span>
  );

  return (
    <div
      className={`founder-select${open ? " is-open" : ""}${
        disabled ? " is-disabled" : ""
      }${className ? ` ${className}` : ""}`}
    >
      <button
        ref={triggerRef}
        type="button"
        id={id}
        className="founder-select-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        disabled={disabled}
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={onTriggerKeyDown}
      >
        {triggerLabel}
        <span className="founder-select-chevron" aria-hidden="true">
          ▾
        </span>
      </button>
      {open ? (
        <ul
          ref={listRef}
          id={listboxId}
          className="founder-select-menu"
          role="listbox"
          tabIndex={-1}
          aria-activedescendant={`${listboxId}-opt-${highlight}`}
          onKeyDown={onListKeyDown}
        >
          {options.map((opt, index) => {
            const isSelected = opt.value === value;
            const isActive = index === highlight;
            return (
              <li
                key={opt.value}
                id={`${listboxId}-opt-${index}`}
                data-index={index}
                role="option"
                aria-selected={isSelected}
                aria-disabled={opt.disabled || undefined}
                className={`founder-select-option${
                  isSelected ? " is-selected" : ""
                }${isActive ? " is-active" : ""}${
                  opt.disabled ? " is-disabled" : ""
                }`}
                onMouseEnter={() => {
                  if (!opt.disabled) setHighlight(index);
                }}
                onClick={() => {
                  if (!opt.disabled) commitIndex(index);
                }}
              >
                <span className="founder-select-option-copy">
                  <span className="founder-select-option-label">
                    {opt.label}
                  </span>
                  {opt.subtitle ? (
                    <span className="founder-select-option-sub muted">
                      {opt.subtitle}
                    </span>
                  ) : null}
                </span>
                {isSelected ? (
                  <span className="founder-select-check" aria-hidden="true">
                    ✓
                  </span>
                ) : (
                  <span className="founder-select-check-spacer" aria-hidden="true" />
                )}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

export default FounderSelect;
/** Alias — PremiumSelect ≡ FounderSelect. */
export { FounderSelect as PremiumSelect };
