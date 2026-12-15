import "server-only";
import { ObjectId } from "mongodb";
import { cols } from "../db/collections";
import type { FileDoc, FilePurpose } from "../db/types";
import type { Viewer } from "../auth/session";
import { ApiError, badRequest, conflict, forbidden, notFound } from "../http";
import { EXTENSIONS, FILE_POLICY, safeName, sniff } from "../files/policy";
import { deleteObject, headObject, presignGet, presignPut, publicUrl, readHead, storageConfigured } from "../files/storage";
import { editableBusiness } from "./member";
import { audit } from "./platform";

/**
 * Upload flow: (1) POST /files → a file record + presigned PUT URL; (2) the browser PUTs the bytes to storage;
 * (3) POST /files/:id/complete → the server checks the real size and the file's first bytes, then marks it
 * ready or deletes it. Presigned PUTs cannot cap the size, so oversized uploads are removed at step 3.
 */
const unavailable = () => new ApiError(503, "storage_unavailable", "File uploads are not available right now.");

async function assertMayUpload(v: Viewer, purpose: FilePurpose, subjectId?: string) {
  switch (purpose) {
    case "business_logo":
    case "pitch_deck":
      if (!subjectId) throw badRequest("Choose the business this file belongs to.");
      await editableBusiness(v, subjectId);
      return;
    case "event_image":
      if (!v.perms.has("events.manage")) throw forbidden();
      return;
    case "cms_image":
    case "cms_document":
      if (!v.perms.has("media.upload")) throw forbidden();
      return;
    case "avatar":
    case "verification_document":
      return;
  }
}

export function fileOut(f: FileDoc) {
  return {
    id: f._id.toHexString(),
    purpose: f.purpose,
    name: f.name,
    type: f.detectedType ?? f.declaredType,
    size: f.size ?? null,
    status: f.status,
    visibility: f.visibility,
    subjectId: f.subjectId?.toHexString() ?? null,
    url: f.status === "ready" ? `/api/v1/files/${f._id.toHexString()}/` : null,
    createdAt: f.createdAt.toISOString(),
  };
}

export async function createUpload(v: Viewer, input: { purpose: FilePurpose; name: string; type: string; size: number; subjectId?: string }) {
  if (!storageConfigured()) throw unavailable();
  const policy = FILE_POLICY[input.purpose];
  if (!policy.types.includes(input.type)) throw badRequest("This file type isn't accepted here.", { type: `Accepted: ${policy.types.map((t) => EXTENSIONS[t]).join(", ")}` });
  if (input.size > policy.maxBytes) throw badRequest(`Files here can be up to ${Math.round(policy.maxBytes / 1024 / 1024)} MB.`, { size: "Too large" });
  await assertMayUpload(v, input.purpose, input.subjectId);

  const { files } = await cols();
  const pendingLastHour = await files.countDocuments({ ownerId: v.user._id, status: "pending", createdAt: { $gt: new Date(Date.now() - 3600_000) } });
  if (pendingLastHour >= 20) throw new ApiError(429, "rate_limited", "Too many unfinished uploads. Please try again later.");

  const id = new ObjectId();
  const now = new Date();
  const storageKey = `${policy.visibility}/${input.purpose}/${now.toISOString().slice(0, 7)}/${id.toHexString()}${EXTENSIONS[input.type] ?? ""}`;
  const doc: FileDoc = {
    _id: id,
    ownerId: v.user._id,
    purpose: input.purpose,
    subjectId: input.subjectId ? new ObjectId(input.subjectId) : null,
    storageKey,
    name: safeName(input.name),
    declaredType: input.type,
    detectedType: null,
    size: null,
    maxBytes: policy.maxBytes,
    visibility: policy.visibility,
    status: "pending",
    createdAt: now,
  };
  await files.insertOne(doc);
  const put = await presignPut(storageKey, input.type, 300);
  return { file: fileOut(doc), upload: { method: "PUT", url: put.url, headers: put.headers, expiresAt: put.expiresAt.toISOString() } };
}

export async function completeUpload(v: Viewer, id: ObjectId) {
  if (!storageConfigured()) throw unavailable();
  const { files } = await cols();
  const f = await files.findOne({ _id: id, ownerId: v.user._id });
  if (!f) throw notFound("File not found.");
  if (f.status === "ready") return fileOut(f);
  if (f.status !== "pending") throw conflict("This upload can no longer be completed.");

  const head = await headObject(f.storageKey);
  if (!head) throw conflict("The file hasn't finished uploading yet.");
  const reject = async (reason: string) => {
    await deleteObject(f.storageKey).catch(() => {});
    await files.updateOne({ _id: f._id }, { $set: { status: "rejected", rejectReason: reason, size: head.size, completedAt: new Date() } });
    throw badRequest(reason);
  };
  if (head.size > f.maxBytes) await reject(`The file is larger than ${Math.round(f.maxBytes / 1024 / 1024)} MB.`);
  if (head.size === 0) await reject("The file is empty.");
  const detected = sniff(await readHead(f.storageKey, 32), f.declaredType);
  if (!detected || !FILE_POLICY[f.purpose].types.includes(detected)) await reject("The file's contents don't match an accepted type.");
  if (detected !== f.declaredType) await reject("The file's contents don't match its type.");

  const doc = await files.findOneAndUpdate(
    { _id: f._id, status: "pending" },
    { $set: { status: "ready", size: head.size, detectedType: detected, completedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!doc) throw conflict("This upload was already handled.");
  if (f.purpose === "verification_document") await audit(v, "Verification document uploaded", f.name, { targetType: "file", targetId: f._id.toHexString() });
  return fileOut(doc);
}

/** Who may download a file: anyone for public files; owner and reviewers for private ones. */
function mayRead(v: Viewer | null, f: FileDoc) {
  if (f.visibility === "public") return true;
  if (!v) return false;
  if (f.ownerId.equals(v.user._id)) return true;
  if (f.purpose === "verification_document") return v.perms.has("verification.decide");
  if (f.purpose === "pitch_deck") return v.perms.has("verification.decide") || v.perms.has("awards.manage");
  return false;
}

/** A short-lived URL for a ready file (or a stable CDN URL for public files when one is configured). */
export async function fileUrl(v: Viewer | null, id: ObjectId) {
  const { files } = await cols();
  const f = await files.findOne({ _id: id, status: "ready" });
  if (!f || !mayRead(v, f)) throw notFound("File not found.");
  if (!storageConfigured()) throw unavailable();
  if (f.visibility === "public") {
    const pub = publicUrl(f.storageKey);
    if (pub) return { url: pub, cacheSeconds: 3600 };
  }
  const isImage = (f.detectedType ?? "").startsWith("image/");
  return { url: await presignGet(f.storageKey, { expiresSec: 300, downloadName: f.name, inline: isImage }), cacheSeconds: 0 };
}

export async function deleteFile(v: Viewer, id: ObjectId) {
  const { files } = await cols();
  const f = await files.findOne({ _id: id, status: { $ne: "deleted" } });
  if (!f || !(f.ownerId.equals(v.user._id) || v.perms.has("moderation.manage"))) throw notFound("File not found.");
  if (storageConfigured()) await deleteObject(f.storageKey);
  await files.updateOne({ _id: f._id }, { $set: { status: "deleted", deletedAt: new Date() } });
  if (!f.ownerId.equals(v.user._id)) await audit(v, "File removed by moderator", f.name, { targetType: "file", targetId: f._id.toHexString() });
  return { deleted: true };
}

export async function listMyFiles(v: Viewer) {
  const { files } = await cols();
  const rows = await files.find({ ownerId: v.user._id, status: { $in: ["pending", "ready"] } }).sort({ createdAt: -1 }).limit(200).toArray();
  return rows.map(fileOut);
}

/** Delete stored objects for a set of file records (used by account deletion and retention). */
export async function purgeFiles(filter: Record<string, unknown>) {
  const { files } = await cols();
  const rows = await files.find({ ...filter, status: { $in: ["pending", "ready", "rejected"] } }).toArray();
  for (const f of rows) {
    if (storageConfigured()) await deleteObject(f.storageKey);
    await files.updateOne({ _id: f._id }, { $set: { status: "deleted", deletedAt: new Date() } });
  }
  return rows.length;
}
