import { MEDIA_SLOTS, type MediaSlot } from "./media.ts";

const OPTIMIZABLE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/bmp",
]);

const OPTIMIZABLE_EXT_RE = /\.(jpe?g|png|webp|avif|bmp)$/i;

/** Returns true for raster photos safe to resize & transcode (excludes SVG, GIF, video, audio). */
export function isOptimizableRasterImage(file: { type?: string; name?: string }): boolean {
  const type = (file.type ?? "").toLowerCase();
  if (type === "image/svg+xml" || type === "image/gif") return false;
  if (OPTIMIZABLE_MIME_TYPES.has(type)) return true;
  if (!type && file.name && OPTIMIZABLE_EXT_RE.test(file.name)) return true;
  return false;
}

/**
 * Compute target dimensions that fit within `maxWidth x maxHeight` while preserving
 * aspect ratio and never upscaling smaller images.
 */
export function computeContainedSize(
  srcWidth: number,
  srcHeight: number,
  maxWidth: number,
  maxHeight: number,
): { width: number; height: number } {
  const safeW = Math.max(1, Math.round(srcWidth));
  const safeH = Math.max(1, Math.round(srcHeight));
  const scale = Math.min(1, maxWidth / safeW, maxHeight / safeH);
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale)),
  };
}

/** Map an admin upload folder name to its pre-sizing slot bounds. */
export function slotForUploadFolder(folder: string): MediaSlot {
  const normalized = folder.trim().toLowerCase();
  if (normalized === "avatars" || normalized === "avatar") return "avatar";
  if (normalized === "gallery") return "gallery";
  return "work";
}

/** Build a timestamped, sanitized storage path with the encoded file extension. */
export function buildOptimizedStoragePath(
  folder: string,
  originalName: string,
  extension: string,
  now: number = Date.now(),
): string {
  const cleanFolder = folder.replace(/^\/+|\/+$/g, "");
  const dotIdx = originalName.lastIndexOf(".");
  const rawStem = dotIdx > 0 ? originalName.slice(0, dotIdx) : originalName;
  const safeStem = rawStem.replace(/[^\w\-]+/g, "_").replace(/^_+|_+$/g, "") || "image";
  const cleanExt = extension.replace(/^\./, "").toLowerCase();
  return `${cleanFolder}/${now}_${safeStem}.${cleanExt}`;
}

export type EncodedCanvasResult = {
  blob: Blob;
  contentType: string;
  extension: string;
};

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Encode a canvas as WebP (universally supported in modern browsers), falling back to JPEG
 * only if the browser's canvas encoder does not support WebP.
 */
export async function encodeCanvasPreferredFormat(
  canvas: HTMLCanvasElement,
  options?: { webpQuality?: number; jpegQuality?: number },
): Promise<EncodedCanvasResult> {
  const webpQuality = options?.webpQuality ?? 0.84;
  const jpegQuality = options?.jpegQuality ?? 0.88;

  const webpBlob = await canvasToBlob(canvas, "image/webp", webpQuality);
  if (webpBlob && webpBlob.type === "image/webp") {
    return { blob: webpBlob, contentType: "image/webp", extension: "webp" };
  }

  const jpegBlob = await canvasToBlob(canvas, "image/jpeg", jpegQuality);
  if (!jpegBlob) {
    throw new Error("Failed to encode image");
  }
  return { blob: jpegBlob, contentType: "image/jpeg", extension: "jpg" };
}

async function decodeImageSource(file: File): Promise<{
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(file);
    return {
      width: bitmap.width,
      height: bitmap.height,
      draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
      cleanup: () => bitmap.close(),
    };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Failed to decode image"));
      el.src = objectUrl;
    });
    return {
      width: img.naturalWidth,
      height: img.naturalHeight,
      draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

/**
 * Pre-size and WebP-encode an uploaded raster photo on the client before storing it.
 * Returns null if the file is not an optimizable raster image or if browser encoding fails
 * (callers then fall back to uploading the original file unchanged).
 */
export async function optimizeImageForUpload(
  file: File,
  slot: MediaSlot,
): Promise<(EncodedCanvasResult & { width: number; height: number }) | null> {
  if (!isOptimizableRasterImage(file)) return null;
  if (typeof document === "undefined") return null;

  try {
    const decoded = await decodeImageSource(file);
    try {
      const spec = MEDIA_SLOTS[slot];
      const { width, height } = computeContainedSize(
        decoded.width,
        decoded.height,
        spec.maxWidth,
        spec.maxHeight,
      );
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      decoded.draw(ctx, width, height);

      const encoded = await encodeCanvasPreferredFormat(canvas);
      // Keep the original only if it is already WebP/AVIF, within slot dimensions, and smaller.
      const alreadyModern = file.type === "image/webp" || file.type === "image/avif";
      const alreadySized = decoded.width <= spec.maxWidth && decoded.height <= spec.maxHeight;
      if (alreadyModern && alreadySized && file.size <= encoded.blob.size) {
        return null;
      }

      return { ...encoded, width, height };
    } finally {
      decoded.cleanup();
    }
  } catch {
    return null;
  }
}
