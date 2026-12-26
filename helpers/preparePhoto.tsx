import exifr from "exifr";
import { scanPhotoMetadata } from "./photoMetadata";
import { fingerprintImage, MIN_PHOTO_HEIGHT, MIN_PHOTO_WIDTH, type ImageFingerprint } from "./imageFingerprint";

export type PreparedPhoto = {
  file: File;
  print: ImageFingerprint;
  exifLat: number | null;
  exifLng: number | null;
  takenAt: string | null;
  metaFlags: string[];
  metaSoftware: string | null;
};

const MAX_SIDE = 2000;
const MAX_BYTES = 4.5 * 1024 * 1024; // the storage bucket allows 5 MB
const MAX_ORIGINAL_BYTES = 40 * 1024 * 1024;

async function toJpeg(bitmap: ImageBitmap, quality: number): Promise<Blob> {
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser couldn't process this photo.");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Your browser couldn't process this photo."))), "image/jpeg", quality),
  );
}

/**
 * Reads the location stored inside the photo (if the phone kept it), shrinks big phone photos so they
 * upload quickly and fit the size limit, and computes the fingerprints used to spot re-used photos.
 * Throws a plain message when a photo cannot be used.
 */
export async function preparePhoto(original: File): Promise<PreparedPhoto> {
  if (original.size === 0) throw new Error(`"${original.name}" is empty.`);
  if (original.size > MAX_ORIGINAL_BYTES) throw new Error(`"${original.name}" is too large (over 40 MB).`);
  if (!/^image\/(jpeg|png|webp)$/i.test(original.type)) {
    throw new Error(`"${original.name}" must be a JPG, PNG or WebP photo. On an iPhone, set Camera formats to Most Compatible, or choose a JPG.`);
  }

  let exifLat: number | null = null;
  let exifLng: number | null = null;
  let takenAt: string | null = null;
  let hasCamera = false;
  let exifSoftware: string | null = null;
  try {
    const tags = await exifr.parse(original, { gps: true, pick: ["DateTimeOriginal", "Make", "Model", "Software"] });
    hasCamera = Boolean(tags?.Make || tags?.Model);
    exifSoftware = typeof tags?.Software === "string" ? tags.Software.slice(0, 200) : null;
    if (tags && Number.isFinite(tags.latitude) && Number.isFinite(tags.longitude)) {
      exifLat = Number(tags.latitude);
      exifLng = Number(tags.longitude);
    }
    if (tags?.DateTimeOriginal instanceof Date && !Number.isNaN(tags.DateTimeOriginal.getTime())) takenAt = tags.DateTimeOriginal.toISOString();
  } catch {
    // No readable location data in this photo. That is normal for many gallery picks.
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(original, { imageOrientation: "from-image" });
  } catch {
    throw new Error(`"${original.name}" couldn't be opened as a photo.`);
  }
  try {
    if (bitmap.width < MIN_PHOTO_WIDTH || bitmap.height < MIN_PHOTO_HEIGHT) {
      throw new Error(`"${original.name}" is too small (${bitmap.width}x${bitmap.height}). Use a photo of at least ${MIN_PHOTO_WIDTH}x${MIN_PHOTO_HEIGHT}.`);
    }
    // Read the original's hidden markers now: the shrunken copy below no longer has them.
    const meta = await scanPhotoMetadata(original, { hasCamera, software: exifSoftware, width: bitmap.width, height: bitmap.height });
    let blob = await toJpeg(bitmap, 0.85);
    if (blob.size > MAX_BYTES) blob = await toJpeg(bitmap, 0.7);
    if (blob.size > MAX_BYTES) throw new Error(`"${original.name}" is still too large after shrinking. Try a smaller photo.`);
    const file = new File([blob], `photo-${Date.now()}.jpg`, { type: "image/jpeg" });
    const print = await fingerprintImage(file);
    return { file, print, exifLat, exifLng, takenAt, metaFlags: meta.flags, metaSoftware: meta.software };
  } finally {
    bitmap.close();
  }
}

