import { describe, expect, it } from "vitest";
import {
  jarvisActionRisk,
  looksLikeFalseMutationClaim,
  parseJarvisActionPipeline,
  stripJarvisActionJson,
} from "../src/lib/jarvisActions";
import { parseJarvisActions } from "../src/lib/jarvisTools";

describe("false-success reproduction (pre-engine pattern)", () => {
  it("model prose can claim create without actions — must not be treated as proof", () => {
    const text =
      "Done — I created a note titled Kickoff with your bullet list.";
    expect(looksLikeFalseMutationClaim(text)).toBe(true);
    expect(parseJarvisActionPipeline(text)).toEqual([]);
  });

  it("raw action JSON was previously visible in chat text", () => {
    const text = `Opening Projects.\n\`\`\`json\n{"actions":[{"type":"navigate","path":"/projects","label":"Open Projects"}]}\n\`\`\``;
    expect(text).toContain('"actions"');
    const stripped = stripJarvisActionJson(text);
    expect(stripped).not.toContain('"actions"');
    expect(stripped).toContain("Opening Projects");
    expect(parseJarvisActions(text)).toEqual([
      { type: "navigate", path: "/projects", label: "Open Projects" },
    ]);
  });
});

describe("jarvis action pipeline", () => {
  it("parses allowlisted createNote / setAccent / setTheme / navigate", () => {
    const text = `Sure.\n\`\`\`json\n{"actions":[
      {"type":"createNote","title":"Kickoff","body":"Ship action engine","openAfter":true},
      {"type":"setAccent","preset":"cyan"},
      {"type":"setTheme","preset":"founder-soft-light"},
      {"type":"navigate","path":"/notes","label":"Open Notes"},
      {"type":"deleteEverything"}
    ]}\n\`\`\``;
    const actions = parseJarvisActionPipeline(text);
    expect(actions.map((a) => a.type)).toEqual([
      "createNote",
      "setAccent",
      "setTheme",
      "navigate",
    ]);
    expect(jarvisActionRisk(actions[0]!)).toBe("auto");
    expect(jarvisActionRisk(actions[1]!)).toBe("auto");
  });

  it("rejects unsafe navigate paths", () => {
    const text = `\`\`\`json\n{"actions":[{"type":"navigate","path":"https://evil.example"}]}\n\`\`\``;
    expect(parseJarvisActionPipeline(text)).toEqual([]);
  });

  it("strips tasks JSON fences too", () => {
    const text = `Here are tasks.\n\`\`\`json\n{"tasks":[{"title":"A"}]}\n\`\`\``;
    expect(stripJarvisActionJson(text)).toBe("Here are tasks.");
  });
});
