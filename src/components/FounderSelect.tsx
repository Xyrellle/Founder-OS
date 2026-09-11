import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useReducedMotion,
} from "framer-motion";
import { Check, ChevronDown } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

export type FounderSelectOption = {
  value: string;
  label: string;
  /** Optional secondary line under the label. */
  subtitle?: string;
  /** Optional leading icon/node. */
  icon?: ReactNode;
  /** Optional color swatch (generic — used by Trail Color and similar). */
  swatchColor?: string;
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

type MenuPos = {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxHeight: number;
  placement: "below" | "above";
};

const MENU_GAP = 8;
const VIEWPORT_PAD = 8;

/**
 * Fluid FounderSelect — animated trigger, rotating chevron, spring menu,
 * staggered options, shared accent hover highlight, portal positioning.
 * Keyboard: Up/Down/Home/End/Enter/Space/Escape · ARIA listbox.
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
  const highlightId = `${autoId}-highlight`;
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<MenuPos | null>(null);
  const reduceMotion = useReducedMotion();
  const [highlight, setHighlight] = useState(() =>
    Math.max(
      0,
      options.findIndex((o) => o.value === value && !o.disabled),
    ),
  );

  const selected = options.find((o) => o.value === value) ?? null;
  const enabledIndexes = useMemo(
    () =>
      options
        .map((o, i) => (o.disabled ? -1 : i))
        .filter((i) => i >= 0),
    [options],
  );

  const close = useCallback(() => {
    setOpen(false);
  }, []);

  const updateMenuPos = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const viewportH = window.innerHeight;
    const viewportW = window.innerWidth;
    const spaceBelow = viewportH - rect.bottom - VIEWPORT_PAD;
    const spaceAbove = rect.top - VIEWPORT_PAD;
    const preferredMax = Math.min(288, viewportH * 0.6);
    const placeBelow =
      spaceBelow >= Math.min(preferredMax, 160) || spaceBelow >= spaceAbove;
    const maxHeight = Math.max(
      120,
      Math.min(preferredMax, placeBelow ? spaceBelow - MENU_GAP : spaceAbove - MENU_GAP),
    );
    let left = rect.left;
    const width = Math.max(rect.width, Math.min(rect.width, viewportW - VIEWPORT_PAD * 2));
    if (left + width > viewportW - VIEWPORT_PAD) {
      left = Math.max(VIEWPORT_PAD, viewportW - VIEWPORT_PAD - width);
    }
    if (left < VIEWPORT_PAD) left = VIEWPORT_PAD;

    if (placeBelow) {
      setMenuPos({
        top: rect.bottom + MENU_GAP,
        left,
        width: rect.width,
        maxHeight,
        placement: "below",
      });
    } else {
      setMenuPos({
        bottom: viewportH - rect.top + MENU_GAP,
        left,
        width: rect.width,
        maxHeight,
        placement: "above",
      });
    }
  }, []);

  const openMenu = useCallback(() => {
    if (disabled) return;
    const idx = options.findIndex((o) => o.value === value && !o.disabled);
    setHighlight(idx >= 0 ? idx : (enabledIndexes[0] ?? 0));
    updateMenuPos();
    setOpen(true);
  }, [disabled, options, value, enabledIndexes, updateMenuPos]);

  useLayoutEffect(() => {
    if (!open) return;
    updateMenuPos();
  }, [open, updateMenuPos, options.length]);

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
    function onReposition() {
      updateMenuPos();
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [open, close, updateMenuPos]);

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
      {selected.swatchColor ? (
        <span
          className="founder-select-swatch"
          style={{ background: selected.swatchColor }}
          aria-hidden="true"
        />
      ) : selected.icon ? (
        <span className="founder-select-value-icon" aria-hidden="true">
          {selected.icon}
        </span>
      ) : null}
      <span className="founder-select-value-text">
        <span className="founder-select-value-label">{selected.label}</span>
        {selected.subtitle ? (
          <span className="founder-select-value-sub muted">
            {selected.subtitle}
          </span>
        ) : null}
      </span>
    </span>
  ) : (
    <span className="founder-select-placeholder muted">{placeholder}</span>
  );

  const spring = reduceMotion
    ? { duration: 0.01 }
    : { type: "spring" as const, stiffness: 420, damping: 32, mass: 0.8 };

  const menu = (
    <AnimatePresence>
      {open && menuPos ? (
        <motion.ul
          ref={listRef}
          id={listboxId}
          key="founder-select-menu"
          className={`founder-select-menu founder-select-menu--floating founder-select-menu--${menuPos.placement}`}
          role="listbox"
          tabIndex={-1}
          aria-activedescendant={`${listboxId}-opt-${highlight}`}
          onKeyDown={onListKeyDown}
          style={{
            position: "fixed",
            top: menuPos.top,
            bottom: menuPos.bottom,
            left: menuPos.left,
            width: menuPos.width,
            maxHeight: menuPos.maxHeight,
            zIndex: 1200,
          }}
          initial={
            reduceMotion
              ? { opacity: 1 }
              : {
                  opacity: 0,
                  scaleY: 0.92,
                  y: menuPos.placement === "below" ? -6 : 6,
                }
          }
          animate={{ opacity: 1, scaleY: 1, y: 0 }}
          exit={
            reduceMotion
              ? { opacity: 0 }
              : {
                  opacity: 0,
                  scaleY: 0.94,
                  y: menuPos.placement === "below" ? -4 : 4,
                }
          }
          transition={spring}
        >
          <LayoutGroup id={highlightId}>
            {options.map((opt, index) => {
              const isSelected = opt.value === value;
              const isActive = index === highlight && !opt.disabled;
              return (
                <motion.li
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
                  initial={
                    reduceMotion ? false : { opacity: 0, y: -4 }
                  }
                  animate={{ opacity: 1, y: 0 }}
                  transition={
                    reduceMotion
                      ? { duration: 0 }
                      : {
                          delay: 0.03 + index * 0.028,
                          duration: 0.22,
                          ease: [0.22, 1, 0.36, 1],
                        }
                  }
                  onMouseEnter={() => {
                    if (!opt.disabled) setHighlight(index);
                  }}
                  onClick={() => {
                    if (!opt.disabled) commitIndex(index);
                  }}
                >
                  {isActive ? (
                    <motion.span
                      className="founder-select-highlight"
                      layoutId={`${highlightId}-pill`}
                      transition={
                        reduceMotion
                          ? { duration: 0 }
                          : {
                              type: "spring",
                              stiffness: 500,
                              damping: 38,
                              mass: 0.7,
                            }
                      }
                      aria-hidden="true"
                    />
                  ) : null}
                  <span className="founder-select-option-copy">
                    {opt.swatchColor ? (
                      <span
                        className="founder-select-swatch"
                        style={{ background: opt.swatchColor }}
                        aria-hidden="true"
                      />
                    ) : opt.icon ? (
                      <span
                        className="founder-select-option-icon"
                        aria-hidden="true"
                      >
                        {opt.icon}
                      </span>
                    ) : null}
                    <span className="founder-select-option-text">
                      <span className="founder-select-option-label">
                        {opt.label}
                      </span>
                      {opt.subtitle ? (
                        <span className="founder-select-option-sub muted">
                          {opt.subtitle}
                        </span>
                      ) : null}
                    </span>
                  </span>
                  {isSelected ? (
                    <span className="founder-select-check" aria-hidden="true">
                      <Check size={15} strokeWidth={2.4} />
                    </span>
                  ) : (
                    <span
                      className="founder-select-check-spacer"
                      aria-hidden="true"
                    />
                  )}
                </motion.li>
              );
            })}
          </LayoutGroup>
        </motion.ul>
      ) : null}
    </AnimatePresence>
  );

  return (
    <div
      className={`founder-select${open ? " is-open" : ""}${
        disabled ? " is-disabled" : ""
      }${className ? ` ${className}` : ""}`}
    >
      <motion.button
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
        whileTap={disabled || reduceMotion ? undefined : { scale: 0.985 }}
        transition={spring}
      >
        {triggerLabel}
        <motion.span
          className="founder-select-chevron"
          aria-hidden="true"
          animate={{ rotate: open ? 180 : 0 }}
          transition={
            reduceMotion
              ? { duration: 0 }
              : { type: "spring", stiffness: 380, damping: 28 }
          }
        >
          <ChevronDown size={16} strokeWidth={2.2} />
        </motion.span>
      </motion.button>
      {typeof document !== "undefined"
        ? createPortal(menu, document.body)
        : null}
    </div>
  );
}

export default FounderSelect;
/** Alias — PremiumSelect ≡ FounderSelect. */
export { FounderSelect as PremiumSelect };
