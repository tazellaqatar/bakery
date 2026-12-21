const BUNDLED_PUDDING_IMAGE = /^\/puddings\/[a-z0-9-]+\.webp$/i;
const LEGACY_PUDDING_IMAGE = /^\/puddings\/([a-z0-9-]+)\.png$/i;

/** Default pudding pictures are pre-made WebP files in /public/puddings. */
export function normalizePuddingImage(image: string): string {
  const trimmed = image.trim();
  const legacy = LEGACY_PUDDING_IMAGE.exec(trimmed);
  if (legacy) return `/puddings/${legacy[1].toLowerCase()}.webp`;
  return trimmed;
}

/** True when the picture is a default pudding file served straight from /public. */
export function isBundledPuddingImage(image: string): boolean {
  return BUNDLED_PUDDING_IMAGE.test(image);
}
