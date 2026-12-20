import { NextResponse } from "next/server";
import { isFlavorId, isProductFormat } from "@bakery/shared";
import { requireAdmin } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";

const MAX_BYTES = 4 * 1024 * 1024;
const EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

/** Uploads a new pudding picture to the public `flavours` bucket. */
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
  const extension = EXTENSIONS[file.type];
  if (!extension) {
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

  const bytes = Buffer.from(await file.arrayBuffer());
  const objectPath = `${id}/${format ? `${format}-` : ""}${Date.now()}.${extension}`;
  const { error } = await supabase.storage.from("flavours").upload(objectPath, bytes, {
    contentType: file.type,
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  const { data } = supabase.storage.from("flavours").getPublicUrl(objectPath);
  return NextResponse.json({ ok: true, url: data.publicUrl });
}
