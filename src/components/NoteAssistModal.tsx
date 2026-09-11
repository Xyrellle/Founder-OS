import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { requestAssist } from "../lib/ai";
import { useModalA11y } from "../lib/modalA11y";

export type NoteAssistAction =
  | "summarize"
  | "improve"
  | "organize"
  | "extract"
  | "suggest_title"
  | "cleanup"
  | "ask";

const ACTIONS: { id: NoteAssistAction; label: string; prompt: string }[] = [
  {
    id: "summarize",
    label: "Summarize",
    prompt: "Summarize this note in a few clear bullets.",
  },
  {
    id: "improve",
    label: "Improve",
    prompt: "Improve clarity and wording. Keep meaning. Return the full revised note.",
  },
  {
    id: "organize",
    label: "Organize",
    prompt: "Reorganize this note with clear headings/sections. Return the full revised note.",
  },
  {
    id: "extract",
    label: "Extract actions",
    prompt:
      "Extract actionable next steps as a bullet list only. Do not invent tasks beyond the note. Do not create tasks.",
  },
  {
    id: "suggest_title",
    label: "Suggest title",
    prompt: "Suggest one concise title for this note. Reply with the title only.",
  },
  {
    id: "cleanup",
    label: "Clean up",
    prompt:
      "Clean up formatting, typos, and redundancy. Keep meaning. Return the full cleaned note.",
  },
  {
    id: "ask",
    label: "Ask",
    prompt: "",
  },
];

type NoteAssistModalProps = {
  open: boolean;
  title: string;
  body: string;
  onClose: () => void;
  onApplyTitle?: (title: string) => void;
  onReplaceBody?: (body: string) => void;
  onInsertBody?: (chunk: string) => void;
};

/**
 * Note AI Assist — uses existing /api/ai/assist (ask mode).
 * NEVER silent-mutates: preview + Apply/Insert/Replace/Copy/Cancel only.
 */
export default function NoteAssistModal({
  open,
  title,
  body,
  onClose,
  onApplyTitle,
  onReplaceBody,
  onInsertBody,
}: NoteAssistModalProps) {
  const titleId = useId();
  const dialogRef = useModalA11y(open, onClose);
  const [action, setAction] = useState<NoteAssistAction>("summarize");
  const [ask, setAsk] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setPreview(null);
      setError(null);
      setBusy(false);
      setAsk("");
      setAction("summarize");
    }
  }, [open]);

  if (!open) return null;

  async function run() {
    setBusy(true);
    setError(null);
    setPreview(null);
    try {
      const meta = ACTIONS.find((a) => a.id === action)!;
      const instruction =
        action === "ask"
          ? ask.trim() || "Help me think about this note."
          : meta.prompt;
      const message = [
        instruction,
        "",
        "--- note title ---",
        title.trim() || "(untitled)",
        "--- note body ---",
        body.trim() || "(empty)",
        "--- end ---",
        "Reply with the result only. Do not mutate Founder OS data.",
      ].join("\n");
      const res = await requestAssist({
        scope: "global",
        mode: "ask",
        message,
        stream: false,
      });
      setPreview(res.text.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Assist failed");
    } finally {
      setBusy(false);
    }
  }

  async function copyPreview() {
    if (!preview) return;
    try {
      await navigator.clipboard.writeText(preview);
    } catch {
      setError("Copy failed");
    }
  }

  const node = (
    <div
      className="modal-backdrop note-assist-backdrop"
      role="presentation"
      data-layer="note-assist"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        className="modal card glass-panel accent-neon-surface note-assist-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id={titleId}>Note AI Assist</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          Preview only — nothing is saved until you Apply, Insert, or Replace.
        </p>
        <div className="note-assist-actions" role="tablist" aria-label="Assist action">
          {ACTIONS.map((a) => (
            <button
              key={a.id}
              type="button"
              role="tab"
              aria-selected={action === a.id}
              className={`settings-chip${action === a.id ? " is-active" : ""}`}
              onClick={() => setAction(a.id)}
            >
              {a.label}
            </button>
          ))}
        </div>
        {action === "ask" ? (
          <label className="form-row">
            <span className="sr-only">Ask</span>
            <textarea
              value={ask}
              onChange={(e) => setAsk(e.target.value)}
              rows={3}
              placeholder="Ask about this note…"
            />
          </label>
        ) : null}
        {error ? <div className="error-banner">{error}</div> : null}
        {preview ? (
          <div className="note-assist-preview">
            <div className="muted" style={{ marginBottom: "0.35rem" }}>
              Preview
            </div>
            <pre className="note-assist-preview-body">{preview}</pre>
          </div>
        ) : null}
        <div className="form-actions modal-actions">
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || (action === "ask" && !ask.trim())}
            onClick={() => void run()}
          >
            {busy ? "Working…" : preview ? "Run again" : "Run"}
          </button>
          {preview ? (
            <>
              <button type="button" className="btn" onClick={() => void copyPreview()}>
                Copy
              </button>
              {action === "suggest_title" && onApplyTitle ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    onApplyTitle(preview.split("\n")[0]!.trim());
                    onClose();
                  }}
                >
                  Apply title
                </button>
              ) : null}
              {action !== "suggest_title" && onInsertBody ? (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    onInsertBody(preview);
                    onClose();
                  }}
                >
                  Insert
                </button>
              ) : null}
              {action !== "suggest_title" &&
              action !== "extract" &&
              onReplaceBody ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    onReplaceBody(preview);
                    onClose();
                  }}
                >
                  Replace
                </button>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );

  return createPortal(node, document.body);
}
