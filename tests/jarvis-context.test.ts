import { describe, expect, it } from "vitest";
import {
  buildJarvisPageContext,
  formatJarvisContextLine,
  jarvisAreaFromPathname,
  serializeJarvisPageContext,
} from "../src/lib/jarvis";
import {
  isAllowedJarvisPath,
  normalizeJarvisNavPath,
  parseJarvisActions,
} from "../src/lib/jarvisTools";

describe("jarvis page context", () => {
  it("maps routes to areas", () => {
    expect(jarvisAreaFromPathname("/")).toBe("home");
    expect(jarvisAreaFromPathname("/projects")).toBe("projects");
    expect(jarvisAreaFromPathname("/projects/new")).toBe("projects");
    expect(jarvisAreaFromPathname("/projects/abc")).toBe("project");
    expect(jarvisAreaFromPathname("/notes")).toBe("notes");
    expect(jarvisAreaFromPathname("/trash")).toBe("trash");
    expect(jarvisAreaFromPathname("/jarvis")).toBe("jarvis");
  });

  it("builds minimal context without inventing names", () => {
    const ctx = buildJarvisPageContext({
      pathname: "/projects/p1",
      projectId: "p1",
      projectName: "Founder OS",
      search: "?tab=Tasks",
    });
    expect(ctx.area).toBe("project");
    expect(ctx.projectId).toBe("p1");
    expect(ctx.projectName).toBe("Founder OS");
    expect(ctx.section).toBe("Tasks");
    expect(formatJarvisContextLine(ctx)).toContain("area:project");
    expect(formatJarvisContextLine(ctx)).toContain("name:Founder OS");
    expect(formatJarvisContextLine(ctx)).toContain("section:Tasks");
    const ser = serializeJarvisPageContext(ctx);
    expect(ser?.route).toBe("/projects/p1");
    expect(ser?.section).toBe("Tasks");
  });

  it("ignores new as project id", () => {
    const ctx = buildJarvisPageContext({
      pathname: "/projects/new",
      projectId: "new",
    });
    expect(ctx.area).toBe("projects");
    expect(ctx.projectId).toBeNull();
  });
});

describe("jarvis nav tools", () => {
  it("allowlists safe paths only", () => {
    expect(isAllowedJarvisPath("/projects")).toBe(true);
    expect(isAllowedJarvisPath("/projects/abc")).toBe(true);
    expect(isAllowedJarvisPath("https://evil.example")).toBe(false);
    expect(isAllowedJarvisPath("//evil")).toBe(false);
    expect(normalizeJarvisNavPath("/notes/")).toBe("/notes");
  });

  it("parses navigate actions from model JSON", () => {
    const text = `Sure.\n\`\`\`json\n{"actions":[{"type":"navigate","path":"/projects","label":"Open Projects"}]}\n\`\`\``;
    const actions = parseJarvisActions(text);
    expect(actions).toEqual([
      { type: "navigate", path: "/projects", label: "Open Projects" },
    ]);
  });
});
