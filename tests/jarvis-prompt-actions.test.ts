import { describe, expect, it } from "vitest";
import {
  jarvisActionPreview,
  jarvisActionRisk,
  mutationPayloadHasContextLeak,
  parseJarvisActionPipeline,
} from "../src/lib/jarvisActions";

describe("JARVIS prompt actions grounding (Batch 3)", () => {
  it("parses searchPrompts / openPrompt / createPrompt allowlisted actions", () => {
    const text = `\`\`\`json
{"actions":[
  {"type":"searchPrompts","query":"GitHub implementation"},
  {"type":"openPrompt","promptId":"prompt_abcdefghij"},
  {"type":"createPrompt","title":"Impl","body":"Write the GitHub implementation prompt"}
]}
\`\`\``;
    const actions = parseJarvisActionPipeline(text);
    expect(actions.map((a) => a.type)).toEqual([
      "searchPrompts",
      "openPrompt",
      "createPrompt",
    ]);
    expect(jarvisActionRisk(actions[0]!)).toBe("auto");
    expect(jarvisActionRisk(actions[2]!)).toBe("auto");
  });

  it("createPrompt rejects empty body", () => {
    const text = `\`\`\`json\n{"actions":[{"type":"createPrompt","title":"X","body":""}]}\n\`\`\``;
    expect(parseJarvisActionPipeline(text)).toEqual([]);
  });

  it("archivePrompt / updatePrompt / pauseProject require approval", () => {
    const text = `\`\`\`json
{"actions":[
  {"type":"archivePrompt","promptId":"prompt_abcdefghij","archived":true},
  {"type":"updatePrompt","promptId":"prompt_abcdefghij","title":"New"},
  {"type":"pauseProject","projectId":"proj_abcdefghijk"}
]}
\`\`\``;
    const actions = parseJarvisActionPipeline(text);
    expect(actions).toHaveLength(3);
    for (const a of actions) {
      expect(jarvisActionRisk(a)).toBe("approval");
    }
  });

  it("context isolation: createPrompt body is not enriched from PAGE CONTEXT", () => {
    const text = `PAGE CONTEXT projectName: Secret Rocket
DATA: confidential brief about launch windows
Save a prompt called Impl with body exactly HELLO
\`\`\`json
{"actions":[{"type":"createPrompt","title":"Impl","body":"HELLO"}]}
\`\`\``;
    const actions = parseJarvisActionPipeline(text);
    expect(actions).toHaveLength(1);
    const a = actions[0]!;
    expect(a.type).toBe("createPrompt");
    if (a.type === "createPrompt") {
      expect(a.body).toBe("HELLO");
      expect(a.body).not.toContain("Secret");
      expect(a.body).not.toContain("confidential");
      expect(a.body).not.toContain("PAGE CONTEXT");
      expect(mutationPayloadHasContextLeak(jarvisActionPreview(a))).toBe(false);
    }
  });

  it("mutationPayloadHasContextLeak detects PAGE CONTEXT markers", () => {
    expect(
      mutationPayloadHasContextLeak({
        body: "PAGE CONTEXT route=/projects",
      }),
    ).toBe(true);
    expect(mutationPayloadHasContextLeak({ body: "clean body" })).toBe(false);
  });

  it("exact preview for createPrompt only includes payload fields", () => {
    const preview = jarvisActionPreview({
      type: "createPrompt",
      title: "T",
      body: "B",
      tags: ["x"],
    });
    expect(preview).toEqual({
      type: "createPrompt",
      title: "T",
      body: "B",
      tags: ["x"],
    });
    expect(preview).not.toHaveProperty("projectName");
    expect(preview).not.toHaveProperty("route");
  });

  it("rejects unsafe navigate and unknown prompt mutation types", () => {
    const text = `\`\`\`json
{"actions":[
  {"type":"navigate","path":"https://evil.example"},
  {"type":"shell","command":"rm -rf /"},
  {"type":"openUrl","url":"https://evil.example"}
]}
\`\`\``;
    expect(parseJarvisActionPipeline(text)).toEqual([]);
  });
});
