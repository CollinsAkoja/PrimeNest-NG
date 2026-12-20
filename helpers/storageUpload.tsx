import { supabaseConfig } from "./supabaseConfig";

export type UploadKind = "image" | "document";

const LIMITS: Record<UploadKind, { bucket: string; maxBytes: number; types: Record<string, string> }> = {
  image: {
    bucket: "property-images",
    maxBytes: 5 * 1024 * 1024,
    types: { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" },
  },
  document: {
    bucket: "property-documents",
    maxBytes: 10 * 1024 * 1024,
    types: { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" },
  },
};

/** Reads the first bytes of the file so a renamed .exe can't pass as an image. */
async function sniffType(file: File): Promise<string | null> {
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const is = (...bytes: number[]) => bytes.every((v, i) => b[i] === v);
  if (is(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (is(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (is(0x25, 0x50, 0x44, 0x46)) return "application/pdf";
  if (is(0x52, 0x49, 0x46, 0x46) && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  return null;
}

/**
 * Uploads one file into the signed-in user's own folder (the database only allows that folder).
 * Returns the storage path and, for images, the public URL.
 */
export async function storageUpload(
  kind: UploadKind,
  file: File,
  userId: string,
  token: string,
): Promise<{ path: string; publicUrl: string | null }> {
  const rule = LIMITS[kind];
  if (file.size === 0) throw new Error(`"${file.name}" is empty.`);
  if (file.size > rule.maxBytes) throw new Error(`"${file.name}" is too large. The limit is ${rule.maxBytes / 1024 / 1024} MB.`);
  const real = await sniffType(file);
  if (!real || !rule.types[real]) {
    throw new Error(
      kind === "image" ? `"${file.name}" must be a JPG, PNG or WebP photo.` : `"${file.name}" must be a PDF, JPG or PNG file.`,
    );
  }
  const path = `${userId}/${crypto.randomUUID()}.${rule.types[real]}`;
  const res = await fetch(`${supabaseConfig.url}/storage/v1/object/${rule.bucket}/${path}`, {
    method: "POST",
    headers: {
      apikey: supabaseConfig.publishableKey,
      Authorization: `Bearer ${token}`,
      "Content-Type": real,
      "x-upsert": "false",
    },
    body: file,
  });
  if (!res.ok) throw new Error(`Couldn't upload "${file.name}". Please try again.`);
  return {
    path,
    publicUrl: kind === "image" ? `${supabaseConfig.url}/storage/v1/object/public/${rule.bucket}/${path}` : null,
  };
}

