import { NextResponse } from "next/server";
import sharp from "sharp";
import { isFlavorId, isProductFormat } from "@bakery/shared";
import { requireAdmin } from "@/lib/admin-auth";
import { uploadedPicturePaths } from "@/lib/menu-server";
import { getSupabaseAdmin } from "@/lib/supabase/server";

const MAX_BYTES = 4 * 1024 * 1024;
const MAX_INPUT_PIXELS = 50_000_000;

/**
 * Sizes match the bundled app images. The app swaps the file name in the
 * hero URL (hero.webp) for thumb.webp or list.webp when it needs a smaller one.
 */
const VARIANTS = [
  { name: "hero", size: 720, quality: 82 },
  { name: "thumb", size: 320, quality: 78 },
  { name: "list", size: 160, quality: 75 },
] as const;

const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

/** Resizes and compresses an admin upload into WebP hero, card and list pictures. */
export async function POST(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const form = await request.formData().catch(() => null);
  if (!form) {
    return NextResponse.json({ ok: false, error: "Send the picture as form data." }, { status: 400 });
  }

  const id = String(form.get("id") ?? "").trim();
  if (!isFlavorId(id)) {
    return NextResponse.json({ ok: false, error: "Unknown flavour." }, { status: 400 });
  }

  const rawFormat = String(form.get("format") ?? "").trim();
  const format = isProductFormat(rawFormat) ? rawFormat : null;
  if (rawFormat && !format) {
    return NextResponse.json({ ok: false, error: "Unknown format." }, { status: 400 });
  }

  const file = form.get("file");
  if (!file || typeof file === "string") {
    return NextResponse.json({ ok: false, error: "Pick a picture to upload." }, { status: 400 });
  }
  if (!ALLOWED_TYPES.has(file.type)) {
    return NextResponse.json(
      { ok: false, error: "Use a PNG, JPG or WebP picture." },
      { status: 400 }
    );
  }
  if (!file.size) {
    return NextResponse.json({ ok: false, error: "That picture is empty." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { ok: false, error: "That picture is over 4 MB - try a smaller one." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: "Supabase is not configured on the server." },
      { status: 503 }
    );
  }

  const source = Buffer.from(await file.arrayBuffer());
  const folder = `${id}/${Date.now()}`;
  let outputs: { path: string; bytes: Buffer }[];
  try {
    outputs = await Promise.all(
      VARIANTS.map(async (variant) => ({
        path: `${folder}/${variant.name}.webp`,
        bytes: await sharp(source, { limitInputPixels: MAX_INPUT_PIXELS, animated: false })
          .rotate()
          .resize(variant.size, variant.size, { fit: "inside", withoutEnlargement: true })
          .webp({ quality: variant.quality, effort: 6, alphaQuality: 85 })
          .toBuffer(),
      }))
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "That picture could not be read. Try another PNG, JPG or WebP file." },
      { status: 400 }
    );
  }

  const bucket = supabase.storage.from("flavours");
  const uploaded: string[] = [];
  for (const output of outputs) {
    const { error } = await bucket.upload(output.path, output.bytes, {
      contentType: "image/webp",
      cacheControl: "31536000",
      upsert: false,
    });
    if (error) {
      if (uploaded.length) {
        await bucket.remove(uploaded).catch(() => undefined);
      }
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }
    uploaded.push(output.path);
  }

  const { data } = bucket.getPublicUrl(`${folder}/hero.webp`);
  return NextResponse.json({ ok: true, url: data.publicUrl });
}

/** Deletes uploaded pictures that were never saved. Pictures in the live menu are kept. */
export async function DELETE(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const body = (await request.json().catch(() => null)) as { urls?: unknown } | null;
  const uploads: { url: string; paths: string[] }[] = [];
  for (const url of Array.isArray(body?.urls) ? body.urls.slice(0, 20) : []) {
    if (typeof url !== "string") continue;
    const paths = uploadedPicturePaths(url);
    if (paths.length) uploads.push({ url, paths });
  }
  if (!uploads.length) return NextResponse.json({ ok: true });

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: "Supabase is not configured on the server." },
      { status: 503 }
    );
  }

  const ids = [...new Set(uploads.map((upload) => upload.paths[0].split("/")[0]))];
  const { data, error } = await supabase
    .from("flavors")
    .select("image, format_details")
    .in("id", ids);
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  // A picture is live if it is the flavour's main picture or one of its formats.
  const saved = new Set<string>();
  for (const row of data ?? []) {
    if (row.image) saved.add(row.image);
    const details = row.format_details;
    if (details && typeof details === "object" && !Array.isArray(details)) {
      for (const entry of Object.values(details as Record<string, unknown>)) {
        if (entry && typeof entry === "object") {
          const image = (entry as { image?: unknown }).image;
          if (typeof image === "string" && image) saved.add(image);
        }
      }
    }
  }

  const paths = uploads
    .filter((upload) => !saved.has(upload.url))
    .flatMap((upload) => upload.paths);
  if (!paths.length) return NextResponse.json({ ok: true });

  const { error: removeError } = await supabase.storage.from("flavours").remove(paths);
  if (removeError) {
    return NextResponse.json({ ok: false, error: removeError.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
