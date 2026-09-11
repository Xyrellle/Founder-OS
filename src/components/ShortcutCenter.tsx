import { useId } from "react";
import { createPortal } from "react-dom";
import { useModalA11y } from "../lib/modalA11y";

type ShortcutCenterProps = {
  open: boolean;
  onClose: () => void;
};

const ROWS: { keys: string; action: string }[] = [
  { keys: "⌘/Ctrl + K", action: "Command Palette" },
  { keys: "/", action: "Search" },
  { keys: "N", action: "New note" },
  { keys: "?", action: "Shortcut Center" },
  { keys: "Esc", action: "Close topmost overlay" },
];

export default function ShortcutCenter({ open, onClose }: ShortcutCenterProps) {
  const titleId = useId();
  const dialogRef = useModalA11y(open, onClose);
  if (!open) return null;

  const node = (
    <div
      className="modal-backdrop shortcut-center-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        className="modal card glass-panel accent-neon-surface shortcut-center-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id={titleId}>Shortcut Center</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          Shortcuts are ignored while typing in inputs. No custom keybinding editor.
        </p>
        <ul className="shortcut-center-list">
          {ROWS.map((row) => (
            <li key={row.keys} className="shortcut-center-row">
              <kbd className="shortcut-kbd">{row.keys}</kbd>
              <span>{row.action}</span>
            </li>
          ))}
        </ul>
        <div className="form-actions modal-actions">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
  return createPortal(node, document.body);
}
