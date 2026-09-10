import { Fragment, type ReactNode } from "react";

/**
 * Safe Markdown subset for AI Assist — bold / italics / lists / code.
 * Never interprets raw HTML from models.
 */
export default function SafeMarkdown({ text }: { text: string }) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i] ?? "";

    // fenced code
    if (line.trimStart().startsWith("```")) {
      const fence = line.trimStart();
      const lang = fence.slice(3).trim();
      const body: string[] = [];
      i += 1;
      while (i < lines.length && !(lines[i] ?? "").trimStart().startsWith("```")) {
        body.push(lines[i] ?? "");
        i += 1;
      }
      if (i < lines.length) i += 1; // closing fence
      blocks.push(
        <pre key={`c-${key++}`} className="ai-md-pre">
          <code data-lang={lang || undefined}>{body.join("\n")}</code>
        </pre>,
      );
      continue;
    }

    // unordered list run
    if (/^\s*[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i] ?? "")) {
        items.push((lines[i] ?? "").replace(/^\s*[-*•]\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${key++}`} className="ai-md-ul">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    // ordered list run
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i] ?? "")) {
        items.push((lines[i] ?? "").replace(/^\s*\d+\.\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ol key={`ol-${key++}`} className="ai-md-ol">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    if (line.trim() === "") {
      blocks.push(<div key={`sp-${key++}`} className="ai-md-gap" />);
      i += 1;
      continue;
    }

    blocks.push(
      <p key={`p-${key++}`} className="ai-md-p">
        {renderInline(line)}
      </p>,
    );
    i += 1;
  }

  return <div className="ai-md">{blocks}</div>;
}

function renderInline(text: string): ReactNode[] {
  // Order: code spans, then bold, then italics. Escape HTML by using text nodes only.
  const nodes: ReactNode[] = [];
  const pattern =
    /(`[^`]+`|\*\*[^*]+\*\*|__[^_]+__|(?<!\*)\*[^*]+\*(?!\*)|(?<!_)_[^_]+_(?!_))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = pattern.exec(text)) != null) {
    if (m.index > last) {
      nodes.push(
        <Fragment key={`t-${k++}`}>{text.slice(last, m.index)}</Fragment>,
      );
    }
    const token = m[0];
    if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code key={`code-${k++}`} className="ai-md-code">
          {token.slice(1, -1)}
        </code>,
      );
    } else if (
      (token.startsWith("**") && token.endsWith("**")) ||
      (token.startsWith("__") && token.endsWith("__"))
    ) {
      nodes.push(
        <strong key={`b-${k++}`}>{token.slice(2, -2)}</strong>,
      );
    } else {
      nodes.push(<em key={`i-${k++}`}>{token.slice(1, -1)}</em>);
    }
    last = m.index + token.length;
  }
  if (last < text.length) {
    nodes.push(<Fragment key={`t-${k++}`}>{text.slice(last)}</Fragment>);
  }
  return nodes;
}
