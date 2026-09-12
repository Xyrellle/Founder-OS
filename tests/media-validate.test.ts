import { describe, expect, it } from "vitest";
import {
  backgroundKindFromKey,
  sniffImageType,
  sniffVideoType,
} from "../worker/media";

function bytes(...vals: number[]): Uint8Array {
  return new Uint8Array(vals);
}

describe("sniffImageType", () => {
  it("detects jpeg/png/webp magic", () => {
    const jpeg = new Uint8Array(16);
    jpeg[0] = 0xff;
    jpeg[1] = 0xd8;
    jpeg[2] = 0xff;
    expect(sniffImageType(jpeg)).toBe("image/jpeg");

    const png = new Uint8Array(16);
    png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(sniffImageType(png)).toBe("image/png");

    const webp = new Uint8Array(16);
    webp.set([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
    expect(sniffImageType(webp)).toBe("image/webp");
  });

  it("rejects svg and empty", () => {
    const svg = new TextEncoder().encode(
      '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
    );
    expect(sniffImageType(svg)).toBeNull();
    expect(sniffImageType(bytes(1, 2, 3))).toBeNull();
  });
});

describe("sniffVideoType + background kind from key", () => {
  it("detects mp4 ftyp and webm EBML", () => {
    const mp4 = new Uint8Array(16);
    mp4[4] = 0x66;
    mp4[5] = 0x74;
    mp4[6] = 0x79;
    mp4[7] = 0x70;
    expect(sniffVideoType(mp4)).toBe("video/mp4");

    const webm = new Uint8Array(16);
    webm[0] = 0x1a;
    webm[1] = 0x45;
    webm[2] = 0xdf;
    webm[3] = 0xa3;
    expect(sniffVideoType(webm)).toBe("video/webm");
  });

  it("infers kind from object key without migration", () => {
    expect(backgroundKindFromKey("profile/founder/background/x.mp4")).toBe(
      "video",
    );
    expect(backgroundKindFromKey("profile/founder/background/x.webp")).toBe(
      "image",
    );
  });
});
