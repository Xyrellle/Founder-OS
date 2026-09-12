import { describe, expect, it } from "vitest";
import { coverSearchChips } from "../src/lib/coverFinder";
import {
  isAllowedCoverImageUrl,
  normalizePexelsResults,
} from "../worker/coverFinder";
import {
  dedupeCoverPhotos,
  isAllowedCoverSearchImageUrl,
  listCoverSearchCapabilities,
  scoreCoverPhoto,
  secondaryCoverQuery,
} from "../worker/coverSearch";
import type { CoverSearchPhoto } from "../worker/coverSearch/types";

describe("cover finder SSRF allowlist", () => {
  it("allows https provider CDNs only", () => {
    expect(
      isAllowedCoverImageUrl("https://images.pexels.com/photos/1/a.jpeg"),
    ).toBe(true);
    expect(
      isAllowedCoverSearchImageUrl(
        "https://upload.wikimedia.org/wikipedia/commons/a/a0/test.jpg",
      ),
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

describe("CoverSearchProvider capabilities", () => {
  it("reports Commons available without secrets; Pexels/Google gated", () => {
    const empty = listCoverSearchCapabilities({} as Env);
    const commons = empty.find((c) => c.id === "commons");
    const pexels = empty.find((c) => c.id === "pexels");
    const google = empty.find((c) => c.id === "google");
    expect(commons?.available).toBe(true);
    expect(pexels?.available).toBe(false);
    expect(google?.available).toBe(false);

    const withPexels = listCoverSearchCapabilities({
      PEXELS_API_KEY: "x",
    } as Env);
    expect(withPexels.find((c) => c.id === "pexels")?.available).toBe(true);
  });
});

function photo(
  partial: Partial<CoverSearchPhoto> & Pick<CoverSearchPhoto, "id" | "provider">,
): CoverSearchPhoto {
  return {
    thumbUrl: "https://images.pexels.com/photos/1/m.jpeg",
    fullUrl: "https://images.pexels.com/photos/1/l.jpeg",
    width: 1600,
    height: 900,
    alt: "",
    photographer: "Ada",
    photographerUrl: "https://www.pexels.com/@ada",
    attribution: "Photo by Ada on Pexels",
    license: "Pexels License",
    ...partial,
  };
}

describe("cover search aggregate rank/dedupe", () => {
  it("scores landscape higher than portrait", () => {
    const land = scoreCoverPhoto(
      photo({ id: "a", provider: "pexels", width: 1600, height: 900 }),
    );
    const port = scoreCoverPhoto(
      photo({
        id: "b",
        provider: "pexels",
        width: 900,
        height: 1600,
        fullUrl: "https://images.pexels.com/photos/2/l.jpeg",
        thumbUrl: "https://images.pexels.com/photos/2/m.jpeg",
      }),
    );
    expect(land).toBeGreaterThan(port);
  });

  it("dedupes identical URLs keeping higher score", () => {
    const a = photo({
      id: "1",
      provider: "pexels",
      width: 800,
      height: 600,
    });
    const b = photo({
      id: "2",
      provider: "pexels",
      width: 2000,
      height: 1200,
    });
    const out = dedupeCoverPhotos([a, b]);
    expect(out).toHaveLength(1);
    expect(out[0]?.width).toBe(2000);
  });

  it("secondary query expands only when not already landscape-ish", () => {
    expect(secondaryCoverQuery("mountain")).toBe("mountain landscape");
    expect(secondaryCoverQuery("mountain landscape")).toBeNull();
  });

  it("suggested chips come from project name without inventing private dumps", () => {
    const chips = coverSearchChips("Founder OS");
    expect(chips.some((c) => /Founder|OS|landscape/i.test(c))).toBe(true);
    expect(chips.join(" ")).not.toContain("secret");
  });
});
