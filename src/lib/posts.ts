import { supabase } from "@/integrations/supabase/client";

/** Display names (bot: Tele Master / @my_prothombot, ID 8497809487; channel handle/ID comes from TELEGRAM_CHANNEL env var). */
export const TELEGRAM_BOT_DISPLAY_NAME = "Tele Master";
export const TELEGRAM_CHANNEL_DISPLAY_NAME = "Make Idea";

export const POSTS_QUERY_KEY = ["posts"] as const;

const POSTS_FETCH_TIMEOUT_MS = 5000;

export type PostMediaType =
  | "none"
  | "photo"
  | "video"
  | "document"
  | "audio"
  | "animation"
  | "voice"
  | "sticker"
  | "other";

export type PostMediaFileInfo = {
  /** Telegram Bot API file_id for small media (never exposes bot token). */
  file_id?: string;
  /** Telegram Bot API file_id for a small preview thumbnail (e.g. on videos/documents). */
  thumbnail_file_id?: string;
  file_unique_id?: string;
  file_name?: string;
  mime_type?: string;
  file_size?: number;
  width?: number;
  height?: number;
  /** Public Cloudflare R2 URL when object storage upload succeeded (Step 4 R2 wiring). */
  r2_url?: string;
  /** Direct external URL for large files / APKs (GitHub Releases or t.me/<channel>/<post_id>). */
  external_url?: string;
  /** GitHub Releases URL extracted from the post text/caption, if present. */
  github_release_url?: string;
  /** Direct Telegram channel post permalink (t.me/<channel>/<message_id>) when public username is known. */
  telegram_post_url?: string;
  /** True when the attachment exceeds proxy limits or is a binary/APK that must not be proxied. */
  is_large_file?: boolean;
  /** True when the attachment is an Android APK package. */
  is_apk?: boolean;
};

export type ChannelPost = {
  id: string;
  telegram_message_id: number;
  channel: string;
  text: string | null;
  media_type: PostMediaType;
  media_file_info: PostMediaFileInfo | null;
  created_at: string;
};

function timeoutSignal(): AbortSignal | undefined {
  return typeof AbortSignal !== "undefined" && "timeout" in AbortSignal
    ? AbortSignal.timeout(POSTS_FETCH_TIMEOUT_MS)
    : undefined;
}

function normalizeMediaInfo(raw: unknown): PostMediaFileInfo | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  return raw as PostMediaFileInfo;
}

/**
 * Fetch published channel posts from Supabase `posts` (public read-only via RLS).
 * Throws on network/database errors so TanStack Query can handle retries and fallbacks.
 */
export async function fetchPosts(limit = 50): Promise<ChannelPost[]> {
  let query = supabase
    .from("posts")
    .select("id, telegram_message_id, channel, text, media_type, media_file_info, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);

  const signal = timeoutSignal();
  if (signal) query = query.abortSignal(signal);

  const { data, error } = await query;
  if (error) throw error;

  return (data ?? []).map((row) => ({
    id: row.id,
    telegram_message_id: row.telegram_message_id,
    channel: row.channel,
    text: row.text,
    media_type: (row.media_type as PostMediaType) || "none",
    media_file_info: normalizeMediaInfo(row.media_file_info),
    created_at: row.created_at,
  }));
}

/**
 * Resolve the safe preview image URL for a post:
 * 1. Prefer Cloudflare R2 URL (`r2_url`) when stored.
 * 2. Otherwise fall back to the server media resolver (`/api/telegram/media?file_id=...`)
 *    for small images or thumbnails — never exposing the bot token in any URL.
 * 3. Returns `null` when there is no previewable image.
 */
export function resolvePostImageUrl(post: Pick<ChannelPost, "media_type" | "media_file_info">): string | null {
  const info = post.media_file_info;
  if (!info) return null;

  if (info.r2_url) {
    return info.r2_url;
  }

  if (info.thumbnail_file_id) {
    return `/api/telegram/media?file_id=${encodeURIComponent(info.thumbnail_file_id)}`;
  }

  const isImageDocument =
    post.media_type === "document" &&
    Boolean(info.mime_type?.toLowerCase().startsWith("image/")) &&
    !info.is_large_file &&
    !info.is_apk;

  if ((post.media_type === "photo" || isImageDocument) && info.file_id && !info.is_large_file) {
    return `/api/telegram/media?file_id=${encodeURIComponent(info.file_id)}`;
  }

  return null;
}

/** Format a byte count into a concise human-readable string (e.g. "14.2 MB"). */
export function formatFileSize(bytes?: number | null): string | null {
  if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes <= 0) return null;
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}
