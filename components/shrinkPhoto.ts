// Shrinks a phone photo in the browser before upload. Vercel functions accept request bodies
// of about 4.5 MB and /api/read takes up to 4 MB, so a 12 MP camera photo must get smaller.
// About 1600 px on the long side keeps a bill's small print readable.
const LONG_SIDE = 1600;
const QUALITY = 0.8;

export async function shrinkPhoto(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    // The browser cannot decode it (for example HEIC on some phones), so send it as it is.
    return file;
  }
  const scale = Math.min(1, LONG_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  if (!context) return file;
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob ?? file), "image/jpeg", QUALITY);
  });
}
