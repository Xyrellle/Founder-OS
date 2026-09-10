/** Extract plain text from Workers AI / OpenAI-compatible response shapes. */
export function extractAiText(result: unknown): string {
  if (result == null) return "";
  if (typeof result === "string") return result;
  if (typeof result !== "object") return "";
  const r = result as Record<string, unknown>;
  if (typeof r.response === "string") return r.response;
  if (Array.isArray(r.choices) && r.choices.length > 0) {
    const choice = r.choices[0] as {
      message?: { content?: unknown };
      text?: unknown;
    };
    const content = choice?.message?.content;
    if (typeof content === "string") return content;
    if (Array.isArray(content)) {
      return content
        .map((part) =>
          part &&
          typeof part === "object" &&
          typeof (part as { text?: unknown }).text === "string"
            ? (part as { text: string }).text
            : "",
        )
        .join("")
        .trim();
    }
    if (typeof choice?.text === "string") return choice.text;
  }
  return "";
}
