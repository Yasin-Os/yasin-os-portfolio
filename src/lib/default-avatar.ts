import defaultAvatarPng from "@/assets/default-avatar.png";
import defaultAvatar320Avif from "@/assets/default-avatar-320w.avif";
import defaultAvatar512Avif from "@/assets/default-avatar-512w.avif";
import defaultAvatar320Webp from "@/assets/default-avatar-320w.webp";
import defaultAvatar512Webp from "@/assets/default-avatar-512w.webp";
import { MEDIA_SLOTS, type PictureSources } from "@/lib/media";

/** Pre-sized AVIF/WebP sources for the bundled fallback avatar (4.4–10 KB vs 61 KB PNG). */
export const DEFAULT_AVATAR_SOURCES: PictureSources = {
  avifSrcSet: `${defaultAvatar320Avif} 320w, ${defaultAvatar512Avif} 512w`,
  webpSrcSet: `${defaultAvatar320Webp} 320w, ${defaultAvatar512Webp} 512w`,
  sizes: MEDIA_SLOTS.avatar.sizes,
  fallbackSrc: defaultAvatarPng,
};

export { defaultAvatarPng };
