// POST /api/read-meter: reads today's kWh from one meter photo for the "Today's meter
// reading" screen (Figma frame 9). The key comes only from the server environment
// (CLAUDE.md, Stack). The photo is read once and is neither stored nor logged.
//
// Request: multipart form data with one file field named "photo".
// Success (200): { reading, confidence, problems, complete } from lib/meter.ts.
// Failure: { error } with a plain-language message. 503 no key yet, 400 no photo, 415 wrong
// type, 413 too large, 422 photo not readable as a meter, 502 Gemini busy or unavailable.
// Same limits and codes as /api/read.
import { ReadError } from "@/lib/extract";
import { readMeter } from "@/lib/meter";

// readMeter tries up to two models with 8 s each, plus the upload. A normal read takes about
// 3 s. The extra room covers a slow phone upload.
export const maxDuration = 60;

// Vercel functions accept request bodies of about 4.5 MB, so photos are capped at 4 MB.
const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

function failure(status: number, message: string) {
  return Response.json({ error: message }, { status });
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return failure(503, "Meter photo reading is not set up yet. Please type today's reading instead.");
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
    return failure(400, "Please send one photo of your meter.");
  }
  if (!(photo instanceof File) || photo.size === 0) {
    return failure(400, "Please send one photo of your meter.");
  }
  if (!PHOTO_TYPES.includes(photo.type)) {
    return failure(415, "Please send the photo as a JPEG, PNG, WebP or HEIC image.");
  }
  if (photo.size > MAX_PHOTO_BYTES) {
    return failure(413, "This photo is too large. Please use one under 4 MB.");
  }

  try {
    const result = await readMeter({
      image: new Uint8Array(await photo.arrayBuffer()),
      mimeType: photo.type,
      apiKey,
      // GEMINI_MODEL, when set, forces a single model with no fallback.
      models: process.env.GEMINI_MODEL ? [process.env.GEMINI_MODEL] : undefined,
      // One line per Gemini attempt, so a slow read can be explained. No photo, no key.
      onAttempt: ({ model, status, ms }) =>
        console.info(`api/read-meter attempt: ${model} ${status} in ${ms} ms`),
    });
    return Response.json(result);
  } catch (error) {
    // Log only the kind of failure, never the photo or the key.
    const kind = error instanceof ReadError ? error.code : "unknown";
    console.error(`api/read-meter failed: ${kind}`);
    if (kind === "unreadable") {
      return failure(
        422,
        "We could not read the meter in this photo. Try a closer, steadier photo, or type the reading.",
      );
    }
    return failure(
      502,
      "Meter reading is busy right now. Please try again in a minute, or type the reading.",
    );
  }
}
