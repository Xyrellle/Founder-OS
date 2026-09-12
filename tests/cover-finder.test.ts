import { describe, expect, it } from "vitest";
import {
  isAllowedCoverImageUrl,
  normalizePexelsResults,
} from "../worker/coverFinder";

describe("cover finder SSRF allowlist", () => {
  it("allows https images.pexels.com only", () => {
    expect(
      isAllowedCoverImageUrl("https://images.pexels.com/photos/1/a.jpeg"),
    ).toBe(true);
    expect(isAllowedCoverImageUrl("http://images.pexels.com/photos/1/a.jpeg")).toBe(
      false,
    );
    expect(isAllowedCoverImageUrl("https://evil.example/x.jpg")).toBe(false);
    expect(isAllowedCoverImageUrl("https://127.0.0.1/x.jpg")).toBe(false);
  });
});

describe("normalizePexelsResults", () => {
  it("maps provider payload and drops bad hosts", () => {
    const photos = normalizePexelsResults({
      photos: [
        {
          id: 1,
          alt: "Mountain",
          width: 1000,
          height: 600,
          photographer: "Ada",
          photographer_url: "https://www.pexels.com/@ada",
          src: {
            medium: "https://images.pexels.com/photos/1/m.jpeg",
            large2x: "https://images.pexels.com/photos/1/l.jpeg",
            original: "https://images.pexels.com/photos/1/o.jpeg",
          },
        },
        {
          id: 2,
          photographer: "Bad",
          src: {
            medium: "https://evil.example/m.jpeg",
            large2x: "https://evil.example/l.jpeg",
          },
        },
      ],
    });
    expect(photos).toHaveLength(1);
    expect(photos[0]?.provider).toBe("pexels");
    expect(photos[0]?.attribution).toContain("Ada");
    expect(photos[0]?.fullUrl).toContain("images.pexels.com");
  });
});
