export type ImageFingerprint = { sha256: string; dhash: string };

export const MIN_PHOTO_WIDTH = 600;
export const MIN_PHOTO_HEIGHT = 400;

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

/**
 * Computes an exact fingerprint (SHA-256) and a visual one (64-bit difference hash) of a photo.
 * The visual hash survives resizing and recompression, so a re-used photo can be recognised.
 * Throws a readable message when the picture is too small to be a real listing photo.
 */
export async function fingerprintImage(file: File): Promise<ImageFingerprint> {
  const buf = await file.arrayBuffer();
  const sha256 = hex(new Uint8Array(await crypto.subtle.digest("SHA-256", buf)));

  const bitmap = await createImageBitmap(new Blob([buf], { type: file.type }));
  try {
    if (bitmap.width < MIN_PHOTO_WIDTH || bitmap.height < MIN_PHOTO_HEIGHT) {
      throw new Error(`"${file.name}" is too small (${bitmap.width}x${bitmap.height}). Use a photo of at least ${MIN_PHOTO_WIDTH}x${MIN_PHOTO_HEIGHT}.`);
    }
    const canvas = document.createElement("canvas");
    canvas.width = 9;
    canvas.height = 8;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Your browser couldn't read this photo.");
    ctx.drawImage(bitmap, 0, 0, 9, 8);
    const px = ctx.getImageData(0, 0, 9, 8).data;
    const gray: number[] = [];
    for (let i = 0; i < px.length; i += 4) gray.push(0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]);
    let bits = "";
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits += gray[y * 9 + x] > gray[y * 9 + x + 1] ? "1" : "0";
    let dhash = "";
    for (let i = 0; i < 64; i += 4) dhash += parseInt(bits.slice(i, i + 4), 2).toString(16);
    return { sha256, dhash };
  } finally {
    bitmap.close();
  }
}

