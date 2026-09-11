import {
  useEffect,
  useId,
  useState,
  type CSSProperties,
} from "react";
import { normalizeHex } from "../lib/appearance";

export type ColorSwatchOption = {
  id: string;
  label: string;
  hex: string;
};

type ColorSwatchGroupProps = {
  label: string;
  options: ColorSwatchOption[];
  /** Currently selected preset id when not in custom mode. */
  selectedId: string | null;
  customHex: string;
  onSelectPreset: (id: string, hex: string) => void;
  onSelectCustom: (hex: string) => void;
  /** When true, custom mode is the active selection. */
  customActive?: boolean;
  className?: string;
};

/**
 * Premium swatch row: labeled color buttons + custom preview / picker / hex.
 * Selection is not color-alone (ring + check + aria-pressed + visible label).
 */
export default function ColorSwatchGroup({
  label,
  options,
  selectedId,
  customHex,
  onSelectPreset,
  onSelectCustom,
  customActive = false,
  className = "",
}: ColorSwatchGroupProps) {
  const groupId = useId();
  const hexInputId = useId();
  const pickerId = useId();
  const [hexDraft, setHexDraft] = useState(customHex);

  useEffect(() => {
    setHexDraft(customHex);
  }, [customHex]);

  function commitHex(raw: string) {
    const n = normalizeHex(raw);
    if (!n) return;
    setHexDraft(n);
    onSelectCustom(n);
  }

  return (
    <div className={`color-swatch-group ${className}`.trim()}>
      <div className="color-swatch-row" role="group" aria-label={label}>
        {options.map((opt) => {
          const selected = !customActive && selectedId === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              className={`color-swatch${selected ? " is-selected" : ""}`}
              aria-pressed={selected}
              aria-label={`${opt.label} (${opt.hex})`}
              title={opt.label}
              onClick={() => onSelectPreset(opt.id, opt.hex)}
            >
              <span
                className="color-swatch-chip"
                style={{ "--swatch-color": opt.hex } as CSSProperties}
                aria-hidden="true"
              />
              <span className="color-swatch-label">{opt.label}</span>
              {selected ? (
                <span className="color-swatch-check" aria-hidden="true">
                  ✓
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div
        className={`color-swatch-custom${customActive ? " is-active" : ""}`}
        role="group"
        aria-labelledby={groupId}
      >
        <span id={groupId} className="color-swatch-custom-title">
          Custom
        </span>
        <button
          type="button"
          className={`color-swatch-preview${customActive ? " is-selected" : ""}`}
          aria-pressed={customActive}
          aria-label={`Custom color ${customHex}`}
          title="Use custom color"
          onClick={() => commitHex(customHex)}
          style={{ "--swatch-color": customHex } as CSSProperties}
        >
          <span className="color-swatch-preview-fill" aria-hidden="true" />
          {customActive ? (
            <span className="color-swatch-check" aria-hidden="true">
              ✓
            </span>
          ) : null}
        </button>
        <label className="color-swatch-picker-wrap" htmlFor={pickerId}>
          <span className="sr-only">Pick custom color</span>
          <input
            id={pickerId}
            type="color"
            className="color-swatch-picker"
            value={normalizeHex(customHex) ?? "#34d399"}
            onChange={(e) => {
              const n = normalizeHex(e.target.value);
              if (!n) return;
              setHexDraft(n);
              onSelectCustom(n);
            }}
          />
        </label>
        <label className="color-swatch-hex-wrap" htmlFor={hexInputId}>
          <span className="sr-only">Custom hex color</span>
          <input
            id={hexInputId}
            type="text"
            className="color-swatch-hex"
            spellCheck={false}
            autoComplete="off"
            maxLength={7}
            value={hexDraft}
            aria-invalid={normalizeHex(hexDraft) === null}
            onChange={(e) => {
              const next = e.target.value;
              setHexDraft(next);
              const n = normalizeHex(next);
              if (n) onSelectCustom(n);
            }}
            onBlur={() => {
              const n = normalizeHex(hexDraft);
              if (n) {
                setHexDraft(n);
              } else {
                setHexDraft(customHex);
              }
            }}
          />
        </label>
      </div>
    </div>
  );
}
