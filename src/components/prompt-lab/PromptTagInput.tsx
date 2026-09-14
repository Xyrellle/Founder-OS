import { useMemo, useState } from "react";
import { normalizePromptTags } from "../../lib/prompts";
import { FIELD_LIMITS } from "../../lib/validation";

type Props = {
  value: string[];
  suggestions: string[];
  disabled?: boolean;
  onChange: (tags: string[]) => void;
};

export default function PromptTagInput({
  value,
  suggestions,
  disabled,
  onChange,
}: Props) {
  const [draft, setDraft] = useState("");
  const normalized = useMemo(
    () => normalizePromptTags(value, FIELD_LIMITS.promptTagsMax, FIELD_LIMITS.promptTag),
    [value],
  );

  const filtered = useMemo(() => {
    const q = draft.trim().toLowerCase();
    const have = new Set(normalized.map((t) => t.toLowerCase()));
    return suggestions
      .filter((s) => !have.has(s.toLowerCase()))
      .filter((s) => !q || s.toLowerCase().includes(q))
      .slice(0, 8);
  }, [draft, suggestions, normalized]);

  function commit(raw: string) {
    const next = normalizePromptTags(
      [...normalized, ...raw.split(",")],
      FIELD_LIMITS.promptTagsMax,
      FIELD_LIMITS.promptTag,
    );
    onChange(next);
    setDraft("");
  }

  return (
    <div className="prompt-lab-tags">
      <div className="prompt-lab-tag-chips">
        {normalized.map((t) => (
          <button
            key={t}
            type="button"
            className="prompt-lab-tag-chip"
            disabled={disabled}
            onClick={() =>
              onChange(normalized.filter((x) => x.toLowerCase() !== t.toLowerCase()))
            }
            title="Remove tag"
          >
            {t} ×
          </button>
        ))}
      </div>
      <input
        className="input"
        value={draft}
        disabled={disabled}
        placeholder="Add tag…"
        maxLength={FIELD_LIMITS.promptTag}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            if (draft.trim()) commit(draft);
          }
        }}
        onBlur={() => {
          if (draft.trim()) commit(draft);
        }}
        list="prompt-lab-tag-suggestions"
      />
      <datalist id="prompt-lab-tag-suggestions">
        {filtered.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
    </div>
  );
}
