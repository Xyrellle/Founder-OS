import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useModalA11y } from "../lib/modalA11y";

export type CommandItem = {
  id: string;
  label: string;
  hint?: string;
  group?: string;
  run: () => void;
};

type CommandPaletteProps = {
  open: boolean;
  onClose: () => void;
  items: CommandItem[];
};

export default function CommandPalette({
  open,
  onClose,
  items,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const dialogRef = useModalA11y(open, onClose);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActive(0);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (it) =>
        it.label.toLowerCase().includes(q) ||
        (it.hint && it.hint.toLowerCase().includes(q)) ||
        (it.group && it.group.toLowerCase().includes(q)),
    );
  }, [items, query]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  if (!open) return null;

  function runAt(index: number) {
    const item = filtered[index];
    if (!item) return;
    onClose();
    item.run();
  }

  return (
    <div
      className="modal-backdrop command-palette-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        className="modal card command-palette"
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((i) => Math.min(i + 1, Math.max(0, filtered.length - 1)));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => Math.max(i - 1, 0));
          } else if (e.key === "Enter") {
            e.preventDefault();
            runAt(active);
          }
        }}
      >
        <input
          className="command-palette-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Jump to… or run a command"
          aria-label="Filter commands"
          autoFocus
        />
        <ul className="command-palette-list" role="listbox">
          {filtered.length === 0 ? (
            <li className="command-palette-empty muted">No matches</li>
          ) : (
            filtered.map((item, idx) => (
              <li key={item.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={idx === active}
                  className={`command-palette-item${idx === active ? " is-active" : ""}`}
                  onMouseEnter={() => setActive(idx)}
                  onClick={() => runAt(idx)}
                >
                  <span className="command-palette-label">{item.label}</span>
                  {item.hint ? (
                    <span className="command-palette-hint muted">{item.hint}</span>
                  ) : null}
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}

/** Build default navigation/commands for the palette. */
export function useCommandItems(
  extras?: CommandItem[],
): CommandItem[] {
  const navigate = useNavigate();
  return useMemo(() => {
    const base: CommandItem[] = [
      {
        id: "home",
        label: "Home",
        group: "Go",
        run: () => navigate("/"),
      },
      {
        id: "projects",
        label: "Projects",
        group: "Go",
        run: () => navigate("/projects"),
      },
      {
        id: "notes",
        label: "Notes",
        group: "Go",
        run: () => navigate("/notes"),
      },
      {
        id: "prompt-lab",
        label: "Open Prompt Lab",
        group: "Go",
        run: () => navigate("/prompt-lab"),
      },
      {
        id: "search",
        label: "Search",
        hint: "/",
        group: "Go",
        run: () => navigate("/search"),
      },
      {
        id: "search-prompts",
        label: "Search Prompts",
        group: "Go",
        run: () => navigate("/search?type=prompt"),
      },
      {
        id: "new-prompt",
        label: "New Prompt",
        group: "Create",
        run: () => navigate("/prompt-lab?new=1"),
      },
      {
        id: "enhance-prompt",
        label: "Enhance Prompt",
        group: "Prompt Lab",
        run: () => navigate("/prompt-lab?tab=enhancer"),
      },
      {
        id: "generate-prompt",
        label: "Generate Prompt",
        group: "Prompt Lab",
        run: () => navigate("/prompt-lab?tab=generator"),
      },
      {
        id: "tasks",
        label: "Tasks",
        group: "Go",
        run: () => navigate("/tasks"),
      },
      {
        id: "new-note",
        label: "Create Note",
        group: "Create",
        run: () => navigate("/notes?new=1"),
      },
      {
        id: "new-task",
        label: "Create Task",
        group: "Create",
        run: () => navigate("/tasks?new=1"),
      },
      {
        id: "new-project",
        label: "New project",
        group: "Create",
        run: () => navigate("/projects/new"),
      },
      {
        id: "appearance",
        label: "Appearance",
        group: "Go",
        run: () => navigate("/appearance"),
      },
      {
        id: "settings",
        label: "Settings",
        group: "Go",
        run: () => navigate("/settings"),
      },
    ];
    return extras ? [...base, ...extras] : base;
  }, [navigate, extras]);
}
