/** R2 media helpers — validate images, stream objects, graceful orphan deletes. */

export const MEDIA_MAX_BYTES = 5 * 1024 * 1024;

export const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedImageType = (typeof ALLOWED_IMAGE_TYPES)[number];

export type ParsedImageBody = {
  bytes: Uint8Array;
  contentType: AllowedImageType;
  ext: "jpg" | "png" | "webp";
};

const EXT_BY_TYPE: Record<AllowedImageType, ParsedImageBody["ext"]> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function normalizeContentType(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw.split(";")[0]!.trim().toLowerCase();
}

/** Sniff common image magic bytes; reject SVG / unknown. */
export function sniffImageType(bytes: Uint8Array): AllowedImageType | null {
  if (bytes.length < 12) return null;

  // SVG / XML — reject even if mislabeled
  const head = new TextDecoder("utf-8")
    .decode(bytes.slice(0, Math.min(256, bytes.length)))
    .trimStart()
    .toLowerCase();
  if (
    head.startsWith("<?xml") ||
    head.startsWith("<svg") ||
    head.includes("<svg") ||
    head.startsWith("<!doctype svg")
  ) {
    return null;
  }

  // JPEG FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "image/png";
  }
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

export function isAllowedImageType(t: string): t is AllowedImageType {
  return (ALLOWED_IMAGE_TYPES as readonly string[]).includes(t);
}

export function mediaUnavailable(): Response {
  return Response.json(
    {
      error:
        "Media storage is not available. Enable R2 in the Cloudflare Dashboard and bind MEDIA_BUCKET.",
    },
    { status: 503 },
  );
}

export function requireMediaBucket(env: Env): R2Bucket | Response {
  if (!env.MEDIA_BUCKET) return mediaUnavailable();
  return env.MEDIA_BUCKET;
}

/**
 * Read multipart file field "file" or raw body.
 * Validates size, content-type, and magic bytes. Rejects SVG.
 */
export async function parseImageUpload(
  request: Request,
): Promise<ParsedImageBody | Response> {
  const contentTypeHeader = normalizeContentType(
    request.headers.get("Content-Type"),
  );

  let bytes: Uint8Array;
  let declaredType = contentTypeHeader;

  if (contentTypeHeader.startsWith("multipart/form-data")) {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return Response.json({ error: "Invalid multipart body" }, { status: 400 });
    }
    const file = form.get("file");
    if (!(file instanceof File)) {
      return Response.json(
        { error: 'Expected multipart field "file"' },
        { status: 400 },
      );
    }
    if (file.size > MEDIA_MAX_BYTES) {
      return Response.json(
        { error: "Image must be at most 5MB" },
        { status: 400 },
      );
    }
    declaredType = normalizeContentType(file.type) || declaredType;
    bytes = new Uint8Array(await file.arrayBuffer());
  } else {
    const buf = await request.arrayBuffer();
    if (buf.byteLength > MEDIA_MAX_BYTES) {
      return Response.json(
        { error: "Image must be at most 5MB" },
        { status: 400 },
      );
    }
    bytes = new Uint8Array(buf);
  }

  if (bytes.byteLength === 0) {
    return Response.json({ error: "Empty image body" }, { status: 400 });
  }
  if (bytes.byteLength > MEDIA_MAX_BYTES) {
    return Response.json(
      { error: "Image must be at most 5MB" },
      { status: 400 },
    );
  }

  if (
    declaredType === "image/svg+xml" ||
    declaredType === "image/svg" ||
    declaredType.includes("svg")
  ) {
    return Response.json(
      { error: "SVG uploads are not allowed" },
      { status: 400 },
    );
  }

  const sniffed = sniffImageType(bytes);
  if (!sniffed) {
    return Response.json(
      {
        error:
          "Unsupported or invalid image. Use JPEG, PNG, or WebP (SVG rejected).",
      },
      { status: 400 },
    );
  }

  // If client declared a type, it must match sniff (or be empty / octet-stream)
  if (
    declaredType &&
    declaredType !== "application/octet-stream" &&
    !declaredType.startsWith("multipart/") &&
    isAllowedImageType(declaredType) &&
    declaredType !== sniffed
  ) {
    return Response.json(
      { error: "Content-Type does not match image bytes" },
      { status: 400 },
    );
  }
  if (
    declaredType &&
    declaredType !== "application/octet-stream" &&
    !declaredType.startsWith("multipart/") &&
    !isAllowedImageType(declaredType) &&
    declaredType !== sniffed
  ) {
    // Non-image declared type
    if (!declaredType.startsWith("image/")) {
      // allow missing/wrong when sniff succeeded for raw uploads without type
    } else if (!isAllowedImageType(declaredType)) {
      return Response.json(
        { error: "Only image/jpeg, image/png, and image/webp are allowed" },
        { status: 400 },
      );
    }
  }

  return {
    bytes,
    contentType: sniffed,
    ext: EXT_BY_TYPE[sniffed],
  };
}

export async function streamR2Object(
  bucket: R2Bucket,
  key: string,
): Promise<Response> {
  const obj = await bucket.get(key);
  if (!obj) {
    return Response.json({ error: "Media not found" }, { status: 404 });
  }
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set(
    "Content-Type",
    obj.httpMetadata?.contentType || "application/octet-stream",
  );
  headers.set("Cache-Control", "private, max-age=3600");
  headers.set("ETag", obj.httpEtag);
  return new Response(obj.body, { status: 200, headers });
}

/** Delete R2 object; ignore failures (orphan cleanup is best-effort). */
export async function deleteObjectGraceful(
  bucket: R2Bucket,
  key: string | null | undefined,
): Promise<void> {
  if (!key) return;
  try {
    await bucket.delete(key);
  } catch {
    // orphan — ignore
  }
}

export function newAvatarKey(ext: ParsedImageBody["ext"]): string {
  return `profile/founder/avatar/${crypto.randomUUID()}.${ext}`;
}

export function newProjectIconKey(
  projectId: string,
  ext: ParsedImageBody["ext"],
): string {
  return `projects/${projectId}/icon/${crypto.randomUUID()}.${ext}`;
}

export function newBackgroundKey(ext: ParsedImageBody["ext"]): string {
  return `profile/founder/background/${crypto.randomUUID()}.${ext}`;
}

export function newProjectCoverKey(
  projectId: string,
  ext: ParsedImageBody["ext"],
): string {
  return `projects/${projectId}/cover/${crypto.randomUUID()}.${ext}`;
}


export function newGlobalNoteCoverKey(
  noteId: string,
  ext: ParsedImageBody["ext"],
): string {
  return `global-notes/${noteId}/cover/${crypto.randomUUID()}.${ext}`;
}
