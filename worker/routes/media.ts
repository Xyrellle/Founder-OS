import {
  FOUNDER_PROFILE_ID,
} from "../../src/lib/validation";
import { nowIso } from "../db/ids";
import { getFounderProfile } from "../db/profile";
import { getProject } from "../db/projects";
import {
  deleteObjectGraceful,
  newAvatarKey,
  newBackgroundKey,
  newProjectIconKey,
  newProjectCoverKey,
  parseImageUpload,
  requireMediaBucket,
  streamR2Object,
} from "../media";
import { methodNotAllowed, notFound } from "./http";

async function putProfileAvatar(
  request: Request,
  env: Env,
): Promise<Response> {
  const bucket = requireMediaBucket(env);
  if (bucket instanceof Response) return bucket;

  const parsed = await parseImageUpload(request);
  if (parsed instanceof Response) return parsed;

  const profile = await getFounderProfile(env.DB);
  const oldKey = profile.avatar_object_key;
  const key = newAvatarKey(parsed.ext);
  const ts = nowIso();

  await bucket.put(key, parsed.bytes, {
    httpMetadata: { contentType: parsed.contentType },
  });

  try {
    await env.DB.prepare(
      `UPDATE founder_profile
       SET avatar_object_key = ?, updated_at = ?
       WHERE id = ?`,
    )
      .bind(key, ts, FOUNDER_PROFILE_ID)
      .run();
  } catch (err) {
    await deleteObjectGraceful(bucket, key);
    throw err;
  }

  if (oldKey && oldKey !== key) {
    await deleteObjectGraceful(bucket, oldKey);
  }

  const next = await getFounderProfile(env.DB);
  return Response.json({ profile: next, object_key: key });
}

async function getProfileAvatar(env: Env): Promise<Response> {
  const bucket = requireMediaBucket(env);
  if (bucket instanceof Response) return bucket;

  const row = await env.DB.prepare(
    `SELECT avatar_object_key FROM founder_profile WHERE id = ?`,
  )
    .bind(FOUNDER_PROFILE_ID)
    .first<{ avatar_object_key: string | null }>();

  const key = row?.avatar_object_key;
  if (!key) return notFound("Avatar");
  return streamR2Object(bucket, key);
}

async function deleteProfileAvatar(env: Env): Promise<Response> {
  const bucket = requireMediaBucket(env);
  if (bucket instanceof Response) return bucket;

  const profile = await getFounderProfile(env.DB);
  const oldKey = profile.avatar_object_key;
  const ts = nowIso();

  await env.DB.prepare(
    `UPDATE founder_profile
     SET avatar_object_key = NULL, updated_at = ?
     WHERE id = ?`,
  )
    .bind(ts, FOUNDER_PROFILE_ID)
    .run();

  await deleteObjectGraceful(bucket, oldKey);
  const next = await getFounderProfile(env.DB);
  return Response.json({ profile: next });
}

async function putProjectIcon(
  request: Request,
  env: Env,
  projectId: string,
): Promise<Response> {
  const bucket = requireMediaBucket(env);
  if (bucket instanceof Response) return bucket;

  const existing = await getProject(env.DB, projectId);
  if (!existing) return notFound("Project");

  const parsed = await parseImageUpload(request);
  if (parsed instanceof Response) return parsed;

  const oldKey = existing.icon_object_key;
  const key = newProjectIconKey(projectId, parsed.ext);
  const ts = nowIso();

  await bucket.put(key, parsed.bytes, {
    httpMetadata: { contentType: parsed.contentType },
  });

  try {
    await env.DB.prepare(
      `UPDATE projects
       SET icon_object_key = ?, updated_at = ?
       WHERE id = ?`,
    )
      .bind(key, ts, projectId)
      .run();
  } catch (err) {
    await deleteObjectGraceful(bucket, key);
    throw err;
  }

  if (oldKey && oldKey !== key) {
    await deleteObjectGraceful(bucket, oldKey);
  }

  const project = await getProject(env.DB, projectId);
  return Response.json({ project, object_key: key });
}

async function getProjectIcon(env: Env, projectId: string): Promise<Response> {
  const bucket = requireMediaBucket(env);
  if (bucket instanceof Response) return bucket;

  const row = await env.DB.prepare(
    `SELECT icon_object_key FROM projects WHERE id = ?`,
  )
    .bind(projectId)
    .first<{ icon_object_key: string | null }>();

  if (!row) return notFound("Project");
  const key = row.icon_object_key;
  if (!key) return notFound("Icon");
  return streamR2Object(bucket, key);
}

async function deleteProjectIcon(
  env: Env,
  projectId: string,
): Promise<Response> {
  const bucket = requireMediaBucket(env);
  if (bucket instanceof Response) return bucket;

  const existing = await getProject(env.DB, projectId);
  if (!existing) return notFound("Project");

  const oldKey = existing.icon_object_key;
  const ts = nowIso();

  await env.DB.prepare(
    `UPDATE projects
     SET icon_object_key = NULL, updated_at = ?
     WHERE id = ?`,
  )
    .bind(ts, projectId)
    .run();

  await deleteObjectGraceful(bucket, oldKey);
  const project = await getProject(env.DB, projectId);
  return Response.json({ project });
}

/** /api/media/profile-avatar */
export async function handleProfileAvatar(
  request: Request,
  env: Env,
): Promise<Response> {
  if (request.method === "GET") return getProfileAvatar(env);
  if (request.method === "PUT") return putProfileAvatar(request, env);
  if (request.method === "DELETE") return deleteProfileAvatar(env);
  return methodNotAllowed();
}

/** /api/projects/:id/icon */
export async function handleProjectIcon(
  request: Request,
  env: Env,
  projectId: string,
): Promise<Response> {
  if (request.method === "GET") return getProjectIcon(env, projectId);
  if (request.method === "PUT") return putProjectIcon(request, env, projectId);
  if (request.method === "DELETE") return deleteProjectIcon(env, projectId);
  return methodNotAllowed();
}

async function putProfileBackground(
  request: Request,
  env: Env,
): Promise<Response> {
  const bucket = requireMediaBucket(env);
  if (bucket instanceof Response) return bucket;

  const parsed = await parseImageUpload(request);
  if (parsed instanceof Response) return parsed;

  const profile = await getFounderProfile(env.DB);
  const oldKey = profile.background_object_key;
  const key = newBackgroundKey(parsed.ext);
  const ts = nowIso();

  await bucket.put(key, parsed.bytes, {
    httpMetadata: { contentType: parsed.contentType },
  });

  try {
    await env.DB.prepare(
      `UPDATE founder_profile
       SET background_object_key = ?, updated_at = ?
       WHERE id = ?`,
    )
      .bind(key, ts, FOUNDER_PROFILE_ID)
      .run();
  } catch (err) {
    await deleteObjectGraceful(bucket, key);
    throw err;
  }

  if (oldKey && oldKey !== key) {
    await deleteObjectGraceful(bucket, oldKey);
  }

  const next = await getFounderProfile(env.DB);
  return Response.json({ profile: next, object_key: key });
}

async function getProfileBackground(env: Env): Promise<Response> {
  const bucket = requireMediaBucket(env);
  if (bucket instanceof Response) return bucket;

  const row = await env.DB.prepare(
    `SELECT background_object_key FROM founder_profile WHERE id = ?`,
  )
    .bind(FOUNDER_PROFILE_ID)
    .first<{ background_object_key: string | null }>();

  const key = row?.background_object_key;
  if (!key) return notFound("Background");
  return streamR2Object(bucket, key);
}

async function deleteProfileBackground(env: Env): Promise<Response> {
  const bucket = requireMediaBucket(env);
  if (bucket instanceof Response) return bucket;

  const profile = await getFounderProfile(env.DB);
  const oldKey = profile.background_object_key;
  const ts = nowIso();

  await env.DB.prepare(
    `UPDATE founder_profile
     SET background_object_key = NULL, updated_at = ?
     WHERE id = ?`,
  )
    .bind(ts, FOUNDER_PROFILE_ID)
    .run();

  await deleteObjectGraceful(bucket, oldKey);
  const next = await getFounderProfile(env.DB);
  return Response.json({ profile: next });
}

/** /api/media/profile-background */
export async function handleProfileBackground(
  request: Request,
  env: Env,
): Promise<Response> {
  if (request.method === "GET") return getProfileBackground(env);
  if (request.method === "PUT") return putProfileBackground(request, env);
  if (request.method === "DELETE") return deleteProfileBackground(env);
  return methodNotAllowed();
}

async function putProjectCover(
  request: Request,
  env: Env,
  projectId: string,
): Promise<Response> {
  const bucket = requireMediaBucket(env);
  if (bucket instanceof Response) return bucket;

  const existing = await getProject(env.DB, projectId);
  if (!existing) return notFound("Project");

  const parsed = await parseImageUpload(request);
  if (parsed instanceof Response) return parsed;

  const oldKey = existing.cover_object_key;
  const key = newProjectCoverKey(projectId, parsed.ext);
  const ts = nowIso();

  await bucket.put(key, parsed.bytes, {
    httpMetadata: { contentType: parsed.contentType },
  });

  try {
    await env.DB.prepare(
      `UPDATE projects
       SET cover_object_key = ?, updated_at = ?
       WHERE id = ?`,
    )
      .bind(key, ts, projectId)
      .run();
  } catch (err) {
    await deleteObjectGraceful(bucket, key);
    throw err;
  }

  if (oldKey && oldKey !== key) {
    await deleteObjectGraceful(bucket, oldKey);
  }

  const project = await getProject(env.DB, projectId);
  return Response.json({ project, object_key: key });
}

async function getProjectCover(env: Env, projectId: string): Promise<Response> {
  const bucket = requireMediaBucket(env);
  if (bucket instanceof Response) return bucket;

  const row = await env.DB.prepare(
    `SELECT cover_object_key FROM projects WHERE id = ?`,
  )
    .bind(projectId)
    .first<{ cover_object_key: string | null }>();

  if (!row) return notFound("Project");
  const key = row.cover_object_key;
  if (!key) return notFound("Cover");
  return streamR2Object(bucket, key);
}

async function deleteProjectCover(
  env: Env,
  projectId: string,
): Promise<Response> {
  const bucket = requireMediaBucket(env);
  if (bucket instanceof Response) return bucket;

  const existing = await getProject(env.DB, projectId);
  if (!existing) return notFound("Project");

  const oldKey = existing.cover_object_key;
  const ts = nowIso();

  await env.DB.prepare(
    `UPDATE projects
     SET cover_object_key = NULL, updated_at = ?
     WHERE id = ?`,
  )
    .bind(ts, projectId)
    .run();

  await deleteObjectGraceful(bucket, oldKey);
  const project = await getProject(env.DB, projectId);
  return Response.json({ project });
}

/** /api/projects/:id/cover */
export async function handleProjectCover(
  request: Request,
  env: Env,
  projectId: string,
): Promise<Response> {
  if (request.method === "GET") return getProjectCover(env, projectId);
  if (request.method === "PUT") return putProjectCover(request, env, projectId);
  if (request.method === "DELETE") return deleteProjectCover(env, projectId);
  return methodNotAllowed();
}
