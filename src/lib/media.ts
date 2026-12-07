export type MediaSlot = "avatar" | "gallery" | "gallery-wide" | "work";

export type MediaSlotSpec = {
  /** Pre-sized responsive widths (px) emitted for multi-variant R2 / static assets. */
  readonly widths: readonly number[];
  /** Upper pixel bounds used when pre-sizing admin uploads client-side. */
  readonly maxWidth: number;
  readonly maxHeight: number;
  /** Intrinsic width/height hints matching the rendered aspect ratio to prevent CLS. */
  readonly width: number;
  readonly height: number;
  /** Responsive `sizes` attribute matching the slot's CSS layout dimensions. */
  readonly sizes: string;
};

export const MEDIA_SLOTS: Record<MediaSlot, MediaSlotSpec> = {
  avatar: {
    widths: [320, 640],
    maxWidth: 640,
    maxHeight: 640,
    width: 640,
    height: 640,
    sizes: "(min-width: 1024px) 320px, (min-width: 640px) 288px, 240px",
  },
  gallery: {
    widths: [480, 960],
    maxWidth: 960,
    maxHeight: 1200,
    width: 960,
    height: 1200,
    sizes: "(max-width: 480px) calc(100vw - 2rem), 448px",
  },
  "gallery-wide": {
    widths: [640, 1280],
    maxWidth: 1280,
    maxHeight: 800,
    width: 1280,
    height: 800,
    sizes: "(max-width: 896px) 100vw, 896px",
  },
  work: {
    widths: [480, 960],
    maxWidth: 1280,
    maxHeight: 1280,
    width: 960,
    height: 720,
    sizes: "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw",
  },
};

/**
 * 1-year browser/CDN cache TTL (seconds) for immutable, timestamped uploads.
 * Replaces Supabase Storage's 3600s (1h) default and matches the planned Cloudflare R2 TTL.
 */
export const CACHE_CONTROL_IMMUTABLE_SECONDS = "31536000";

export type PictureSources = {
  avifSrcSet?: string;
  webpSrcSet?: string;
  sizes?: string;
  fallbackSrc: string;
};

export type ResolveMediaOptions = {
  /** Public base URL of the Cloudflare R2 bucket (e.g. https://media.yasin.bro.bd). */
  r2PublicUrl?: string;
  /** Opt-in flag when Cloudflare Image Transformations (/cdn-cgi/image) is enabled on the zone. */
  cfImageTransform?: boolean;
};

function readRuntimeEnv(key: string): string | undefined {
  const metaEnv =
    typeof import.meta !== "undefined"
      ? (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      : undefined;
  return metaEnv?.[key];
}

export function normalizeBaseUrl(raw?: string | null): string {
  if (!raw) return "";
  return raw.trim().replace(/\/+$/, "");
}

export function getR2PublicBaseUrl(): string {
  return normalizeBaseUrl(readRuntimeEnv("VITE_R2_PUBLIC_URL"));
}

export function isCfImageTransformEnabled(): boolean {
  return readRuntimeEnv("VITE_CF_IMAGE_TRANSFORM") === "true";
}

const PRESIZED_VARIANT_RE = /^(.*)-(\d+)w\.(avif|webp)(\?.*)?$/i;

/**
 * Resolve responsive AVIF/WebP `<picture>` sources for a homepage/carousel image.
 *
 * Guarantees zero 404s for existing single-file Supabase Storage URLs:
 * - Static bundled `PictureSources` objects (e.g. default-avatar) emit their pre-generated AVIF/WebP srcSets.
 * - Pre-sized Cloudflare R2 variant URLs matching `<base>-<N>w.<avif|webp>` under `VITE_R2_PUBLIC_URL`
 *   emit multi-width AVIF + WebP srcSets for every slot breakpoint `<= N`.
 * - If `VITE_CF_IMAGE_TRANSFORM=true` is explicitly enabled on the Cloudflare zone, builds
 *   `/cdn-cgi/image/width=...,format=avif|webp` srcSets for HTTPS images.
 * - All other URLs (including legacy Supabase Storage JPEGs/PNGs) return only `fallbackSrc` so the
 *   browser never requests non-existent sibling files.
 */
export function resolveResponsiveSources(
  src: string | PictureSources,
  slot: MediaSlot,
  options?: ResolveMediaOptions,
): PictureSources {
  const spec = MEDIA_SLOTS[slot];

  if (typeof src !== "string") {
    return {
      ...src,
      sizes: src.sizes ?? spec.sizes,
    };
  }

  const trimmed = src.trim();
  if (!trimmed) {
    return { fallbackSrc: "", sizes: spec.sizes };
  }

  const r2Base = normalizeBaseUrl(options?.r2PublicUrl ?? getR2PublicBaseUrl());
  if (r2Base && trimmed.startsWith(`${r2Base}/`)) {
    const match = trimmed.match(PRESIZED_VARIANT_RE);
    if (match) {
      const [, prefix, widthStr, , query = ""] = match;
      const maxAvailableWidth = Number(widthStr);
      const widths = spec.widths.filter((w) => w <= maxAvailableWidth);
      const effectiveWidths = widths.length > 0 ? widths : [maxAvailableWidth];

      return {
        avifSrcSet: effectiveWidths.map((w) => `${prefix}-${w}w.avif${query} ${w}w`).join(", "),
        webpSrcSet: effectiveWidths.map((w) => `${prefix}-${w}w.webp${query} ${w}w`).join(", "),
        sizes: spec.sizes,
        fallbackSrc: `${prefix}-${effectiveWidths[effectiveWidths.length - 1]}w.webp${query}`,
      };
    }
  }

  const cfTransform = options?.cfImageTransform ?? isCfImageTransformEnabled();
  if (cfTransform && /^https:\/\//i.test(trimmed)) {
    const buildCfUrl = (width: number, format: "avif" | "webp", quality: number) =>
      `/cdn-cgi/image/width=${width},fit=scale-down,format=${format},quality=${quality}/${trimmed}`;
    return {
      avifSrcSet: spec.widths.map((w) => `${buildCfUrl(w, "avif", 65)} ${w}w`).join(", "),
      webpSrcSet: spec.widths.map((w) => `${buildCfUrl(w, "webp", 82)} ${w}w`).join(", "),
      sizes: spec.sizes,
      fallbackSrc: trimmed,
    };
  }

  return {
    fallbackSrc: trimmed,
    sizes: spec.sizes,
  };
}
