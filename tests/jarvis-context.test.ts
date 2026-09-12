import { describe, expect, it } from "vitest";
import {
  buildJarvisPageContext,
  formatJarvisContextLine,
  jarvisAreaFromPathname,
} from "../src/lib/jarvis";

describe("jarvis page context", () => {
  it("maps routes to areas", () => {
    expect(jarvisAreaFromPathname("/")).toBe("home");
    expect(jarvisAreaFromPathname("/projects")).toBe("projects");
    expect(jarvisAreaFromPathname("/projects/new")).toBe("projects");
    expect(jarvisAreaFromPathname("/projects/abc")).toBe("project");
    expect(jarvisAreaFromPathname("/notes")).toBe("notes");
    expect(jarvisAreaFromPathname("/trash")).toBe("trash");
  });

  it("builds minimal context without inventing names", () => {
    const ctx = buildJarvisPageContext({
      pathname: "/projects/p1",
      projectId: "p1",
      projectName: "Founder OS",
    });
    expect(ctx.area).toBe("project");
    expect(ctx.projectId).toBe("p1");
    expect(ctx.projectName).toBe("Founder OS");
    expect(formatJarvisContextLine(ctx)).toContain("area:project");
    expect(formatJarvisContextLine(ctx)).toContain("name:Founder OS");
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
