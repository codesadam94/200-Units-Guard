// POST /api/read: reads one bill photo with Gemini and returns the checked values for the
// "Check what we read" screen (SPEC.md 6). The key comes only from the server environment
// (CLAUDE.md, Stack). The photo is read once and is neither stored nor logged.
//
// Request: multipart form data with one file field named "photo".
// Success (200): { bill, unclearMonths, problems, complete } from lib/extract.ts.
// Failure: { error } with a plain-language message, and the status codes below.
import { ReadError, readBill } from "@/lib/extract";

export const maxDuration = 30;

// Vercel functions accept request bodies of about 4.5 MB, so photos are capped at 4 MB.
// The browser should shrink a phone photo before sending it.
const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
const GEMINI_TIMEOUT_MS = 25_000;

function failure(status: number, message: string) {
  return Response.json({ error: message }, { status });
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return failure(503, "Photo reading is not set up yet. Please type your bill in instead.");
  }

  // Refuse an oversized upload before reading it.
  const declaredBytes = Number(request.headers.get("content-length") ?? 0);
  if (declaredBytes > MAX_PHOTO_BYTES + 64 * 1024) {
    return failure(413, "This photo is too large. Please use one under 4 MB.");
  }

  let photo: FormDataEntryValue | null = null;
  try {
    photo = (await request.formData()).get("photo");
  } catch {
    return failure(400, "Please send one photo of your bill.");
  }
  if (!(photo instanceof File) || photo.size === 0) {
    return failure(400, "Please send one photo of your bill.");
  }
  if (!PHOTO_TYPES.includes(photo.type)) {
    return failure(415, "Please send the photo as a JPEG, PNG, WebP or HEIC image.");
  }
  if (photo.size > MAX_PHOTO_BYTES) {
    return failure(413, "This photo is too large. Please use one under 4 MB.");
  }

  try {
    const result = await readBill({
      image: new Uint8Array(await photo.arrayBuffer()),
      mimeType: photo.type,
      apiKey,
      model: process.env.GEMINI_MODEL || undefined,
      signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
    });
    return Response.json(result);
  } catch (error) {
    // Log only the kind of failure, never the photo or the key.
    const kind = error instanceof ReadError ? error.code : "unknown";
    console.error(`api/read failed: ${kind}`);
    return failure(502, "We could not read this photo. Try a clearer photo, or type your bill in.");
  }
}
