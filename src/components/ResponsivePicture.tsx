import { MEDIA_SLOTS, resolveResponsiveSources, type MediaSlot, type PictureSources } from "@/lib/media";

type Props = {
  src: string | PictureSources;
  slot: MediaSlot;
  alt: string;
  className?: string;
  pictureClassName?: string;
  width?: number;
  height?: number;
  sizes?: string;
  loading?: "eager" | "lazy";
  fetchPriority?: "high" | "low" | "auto";
  decoding?: "async" | "sync" | "auto";
};

/**
 * Zero-visual-change responsive image wrapper.
 * Emits `<picture>` with pre-sized AVIF + WebP `<source>` elements whenever guaranteed
 * variants exist (bundled static assets, pre-sized Cloudflare R2 variants, or enabled CF
 * transforms), and falls back to a standard `<img>` with intrinsic dimension hints otherwise.
 */
export function ResponsivePicture({
  src,
  slot,
  alt,
  className,
  pictureClassName = "block w-full h-full",
  width,
  height,
  sizes,
  loading = "lazy",
  fetchPriority,
  decoding = "async",
}: Props) {
  const spec = MEDIA_SLOTS[slot];
  const resolved = resolveResponsiveSources(src, slot);
  const resolvedSizes = sizes ?? resolved.sizes ?? spec.sizes;
  const imgWidth = width ?? spec.width;
  const imgHeight = height ?? spec.height;

  const img = (
    <img
      src={resolved.fallbackSrc}
      alt={alt}
      width={imgWidth}
      height={imgHeight}
      sizes={resolvedSizes}
      loading={loading}
      fetchPriority={fetchPriority}
      decoding={decoding}
      className={className}
    />
  );

  if (!resolved.avifSrcSet && !resolved.webpSrcSet) {
    return img;
  }

  return (
    <picture className={pictureClassName}>
      {resolved.avifSrcSet && (
        <source type="image/avif" srcSet={resolved.avifSrcSet} sizes={resolvedSizes} />
      )}
      {resolved.webpSrcSet && (
        <source type="image/webp" srcSet={resolved.webpSrcSet} sizes={resolvedSizes} />
      )}
      {img}
    </picture>
  );
}
