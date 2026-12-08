// Server-only Telegram Bot API helpers for the publishing pipeline
// ("Tele Master" bot, @my_prothombot, ID 8497809487 -> "Make Idea" channel via TELEGRAM_CHANNEL).
// SECURITY: Uses Telegram Bot API exclusively — NEVER uses MTProto or MyCloud's user session.
// NEVER include TELEGRAM_BOT_TOKEN in URLs returned to clients, logs, or error messages.

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { PostMediaFileInfo, PostMediaType } from "./posts";
import { normalizeBaseUrl } from "./media";

/** Max size (4 MB) eligible for R2 upload or server-side image resolution via Vercel. */
export const MAX_SMALL_IMAGE_BYTES = 4 * 1024 * 1024;

export const ALLOWED_PROXY_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export type TelegramChat = {
  id: number;
  type: string;
  title?: string;
  username?: string;
};

export type TelegramPhotoSize = {
  file_id: string;
  file_unique_id: string;
  width: number;
  height: number;
  file_size?: number;
};

export type TelegramDocument = {
  file_id: string;
  file_unique_id: string;
  file_name?: string;
  mime_type?: string;
  file_size?: number;
  thumbnail?: TelegramPhotoSize;
  thumb?: TelegramPhotoSize;
};

export type TelegramVideo = {
  file_id: string;
  file_unique_id: string;
  width?: number;
  height?: number;
  duration?: number;
  file_name?: string;
  mime_type?: string;
  file_size?: number;
  thumbnail?: TelegramPhotoSize;
  thumb?: TelegramPhotoSize;
};

export type TelegramAudio = {
  file_id: string;
  file_unique_id: string;
  file_name?: string;
  mime_type?: string;
  file_size?: number;
  thumbnail?: TelegramPhotoSize;
  thumb?: TelegramPhotoSize;
};

export type TelegramAnimation = {
  file_id: string;
  file_unique_id: string;
  width?: number;
  height?: number;
  file_name?: string;
  mime_type?: string;
  file_size?: number;
  thumbnail?: TelegramPhotoSize;
  thumb?: TelegramPhotoSize;
};

export type TelegramVoice = {
  file_id: string;
  file_unique_id: string;
  mime_type?: string;
  file_size?: number;
};

export type TelegramSticker = {
  file_id: string;
  file_unique_id: string;
  width?: number;
  height?: number;
  thumbnail?: TelegramPhotoSize;
  thumb?: TelegramPhotoSize;
};

export type TelegramMessage = {
  message_id: number;
  date?: number;
  chat: TelegramChat;
  text?: string;
  caption?: string;
  photo?: TelegramPhotoSize[];
  document?: TelegramDocument;
  video?: TelegramVideo;
  audio?: TelegramAudio;
  animation?: TelegramAnimation;
  voice?: TelegramVoice;
  sticker?: TelegramSticker;
};

export type TelegramUpdate = {
  update_id: number;
  channel_post?: TelegramMessage;
  edited_channel_post?: TelegramMessage;
};

export type ParsedTelegramPost = {
  telegram_message_id: number;
  channel: string;
  text: string | null;
  media_type: PostMediaType;
  media_file_info: PostMediaFileInfo | null;
  created_at: string;
  /** Small image or thumbnail candidate eligible for R2 upload. */
  smallImageCandidate: {
    file_id: string;
    file_unique_id: string;
    file_size?: number;
    mime_type?: string;
  } | null;
};

/** Constant-time verification of Telegram's X-Telegram-Bot-Api-Secret-Token header. */
export function verifyWebhookSecret(headerValue: string | null, expectedSecret: string): boolean {
  if (!headerValue || !expectedSecret) return false;
  const a = Buffer.from(headerValue, "utf8");
  const b = Buffer.from(expectedSecret, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Match an incoming Telegram chat against TELEGRAM_CHANNEL.
 * Supports numeric channel IDs (e.g. "-1001234567890") or public handles ("@channel" or "channel").
 */
export function matchesConfiguredChannel(chat: TelegramChat | undefined, configuredChannel: string): boolean {
  if (!chat) return false;
  const trimmed = configuredChannel.trim();
  if (!trimmed) return false;

  if (/^-?\d+$/.test(trimmed)) {
    return String(chat.id) === trimmed;
  }

  const normalizedHandle = trimmed.replace(/^@+/, "").toLowerCase();
  const chatUsername = chat.username?.replace(/^@+/, "").toLowerCase();
  return Boolean(chatUsername && chatUsername === normalizedHandle);
}

/** Extract the first GitHub Releases URL from post text/caption, if present. */
export function extractGitHubReleaseUrl(text?: string | null): string | null {
  if (!text) return null;
  const match = text.match(/https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/releases[^\s)>\]"']*/i);
  return match ? match[0].replace(/[.,;!?]+$/, "") : null;
}

/**
 * Build a direct t.me/<channel>/<message_id> link when a public channel handle is known.
 * Never guesses a channel username when only a numeric private channel ID is available.
 */
export function buildTelegramPostUrl(
  chat: TelegramChat,
  messageId: number,
  configuredChannel?: string,
): string | null {
  const fromChat = chat.username?.replace(/^@+/, "").trim();
  if (fromChat) {
    return `https://t.me/${fromChat}/${messageId}`;
  }
  const trimmed = configuredChannel?.trim();
  if (trimmed && !/^-?\d+$/.test(trimmed)) {
    const handle = trimmed.replace(/^@+/, "");
    if (handle) return `https://t.me/${handle}/${messageId}`;
  }
  return null;
}

function isApkAttachment(fileName?: string, mimeType?: string): boolean {
  if (mimeType?.toLowerCase() === "application/vnd.android.package-archive") return true;
  if (fileName && /\.apk$/i.test(fileName.trim())) return true;
  return false;
}

function pickBestSmallPhoto(photos: TelegramPhotoSize[]): TelegramPhotoSize | undefined {
  if (photos.length === 0) return undefined;
  // Telegram orders photo sizes smallest -> largest. Pick the largest within MAX_SMALL_IMAGE_BYTES.
  const withinLimit = photos.filter((p) => (p.file_size ?? 0) <= MAX_SMALL_IMAGE_BYTES);
  return withinLimit[withinLimit.length - 1] ?? photos[0];
}

/** Parse a Telegram Bot API channel_post / edited_channel_post into our `posts` row shape. */
export function parseTelegramChannelPost(
  post: TelegramMessage,
  configuredChannel?: string,
): ParsedTelegramPost {
  const text = (post.text ?? post.caption ?? "").trim() || null;
  const channel = post.chat.username ? `@${post.chat.username}` : String(post.chat.id);
  const created_at =
    typeof post.date === "number" && Number.isFinite(post.date)
      ? new Date(post.date * 1000).toISOString()
      : new Date().toISOString();

  const telegramPostUrl = buildTelegramPostUrl(post.chat, post.message_id, configuredChannel);
  const githubReleaseUrl = extractGitHubReleaseUrl(text);

  let media_type: PostMediaType = "none";
  let media_file_info: PostMediaFileInfo | null = null;
  let smallImageCandidate: ParsedTelegramPost["smallImageCandidate"] = null;

  if (post.photo && post.photo.length > 0) {
    media_type = "photo";
    const best = pickBestSmallPhoto(post.photo);
    if (best) {
      const isLarge = (best.file_size ?? 0) > MAX_SMALL_IMAGE_BYTES;
      media_file_info = {
        file_id: best.file_id,
        file_unique_id: best.file_unique_id,
        file_size: best.file_size,
        width: best.width,
        height: best.height,
        mime_type: "image/jpeg",
        is_large_file: isLarge || undefined,
        github_release_url: githubReleaseUrl ?? undefined,
        telegram_post_url: telegramPostUrl ?? undefined,
        external_url: isLarge ? (githubReleaseUrl ?? telegramPostUrl ?? undefined) : undefined,
      };
      if (!isLarge) {
        smallImageCandidate = {
          file_id: best.file_id,
          file_unique_id: best.file_unique_id,
          file_size: best.file_size,
          mime_type: "image/jpeg",
        };
      }
    }
  } else if (post.document) {
    media_type = "document";
    const doc = post.document;
    const isApk = isApkAttachment(doc.file_name, doc.mime_type);
    const isImage = Boolean(doc.mime_type?.toLowerCase().startsWith("image/"));
    const isLarge = isApk || !isImage || (doc.file_size ?? 0) > MAX_SMALL_IMAGE_BYTES;
    const thumb = doc.thumbnail ?? doc.thumb;

    media_file_info = {
      file_id: isLarge ? undefined : doc.file_id,
      thumbnail_file_id: thumb?.file_id,
      file_unique_id: doc.file_unique_id,
      file_name: doc.file_name,
      mime_type: doc.mime_type,
      file_size: doc.file_size,
      is_large_file: isLarge || undefined,
      is_apk: isApk || undefined,
      github_release_url: githubReleaseUrl ?? undefined,
      telegram_post_url: telegramPostUrl ?? undefined,
      external_url: isLarge ? (githubReleaseUrl ?? telegramPostUrl ?? undefined) : undefined,
    };

    if (!isLarge && isImage) {
      smallImageCandidate = {
        file_id: doc.file_id,
        file_unique_id: doc.file_unique_id,
        file_size: doc.file_size,
        mime_type: doc.mime_type,
      };
    } else if (thumb && (thumb.file_size ?? 0) <= MAX_SMALL_IMAGE_BYTES) {
      smallImageCandidate = {
        file_id: thumb.file_id,
        file_unique_id: thumb.file_unique_id,
        file_size: thumb.file_size,
        mime_type: "image/jpeg",
      };
    }
  } else if (post.video) {
    media_type = "video";
    const video = post.video;
    const thumb = video.thumbnail ?? video.thumb;
    media_file_info = {
      thumbnail_file_id: thumb?.file_id,
      file_unique_id: video.file_unique_id,
      file_name: video.file_name,
      mime_type: video.mime_type,
      file_size: video.file_size,
      width: video.width,
      height: video.height,
      is_large_file: true,
      github_release_url: githubReleaseUrl ?? undefined,
      telegram_post_url: telegramPostUrl ?? undefined,
      external_url: githubReleaseUrl ?? telegramPostUrl ?? undefined,
    };
    if (thumb && (thumb.file_size ?? 0) <= MAX_SMALL_IMAGE_BYTES) {
      smallImageCandidate = {
        file_id: thumb.file_id,
        file_unique_id: thumb.file_unique_id,
        file_size: thumb.file_size,
        mime_type: "image/jpeg",
      };
    }
  } else if (post.animation) {
    media_type = "animation";
    const anim = post.animation;
    const thumb = anim.thumbnail ?? anim.thumb;
    media_file_info = {
      thumbnail_file_id: thumb?.file_id,
      file_unique_id: anim.file_unique_id,
      file_name: anim.file_name,
      mime_type: anim.mime_type,
      file_size: anim.file_size,
      width: anim.width,
      height: anim.height,
      is_large_file: true,
      github_release_url: githubReleaseUrl ?? undefined,
      telegram_post_url: telegramPostUrl ?? undefined,
      external_url: githubReleaseUrl ?? telegramPostUrl ?? undefined,
    };
    if (thumb && (thumb.file_size ?? 0) <= MAX_SMALL_IMAGE_BYTES) {
      smallImageCandidate = {
        file_id: thumb.file_id,
        file_unique_id: thumb.file_unique_id,
        file_size: thumb.file_size,
        mime_type: "image/jpeg",
      };
    }
  } else if (post.audio) {
    media_type = "audio";
    const audio = post.audio;
    const thumb = audio.thumbnail ?? audio.thumb;
    media_file_info = {
      thumbnail_file_id: thumb?.file_id,
      file_unique_id: audio.file_unique_id,
      file_name: audio.file_name,
      mime_type: audio.mime_type,
      file_size: audio.file_size,
      is_large_file: true,
      github_release_url: githubReleaseUrl ?? undefined,
      telegram_post_url: telegramPostUrl ?? undefined,
      external_url: githubReleaseUrl ?? telegramPostUrl ?? undefined,
    };
  } else if (post.voice) {
    media_type = "voice";
    media_file_info = {
      file_unique_id: post.voice.file_unique_id,
      mime_type: post.voice.mime_type,
      file_size: post.voice.file_size,
      is_large_file: true,
      telegram_post_url: telegramPostUrl ?? undefined,
      external_url: telegramPostUrl ?? undefined,
    };
  } else if (post.sticker) {
    media_type = "sticker";
    const thumb = post.sticker.thumbnail ?? post.sticker.thumb;
    media_file_info = {
      thumbnail_file_id: thumb?.file_id,
      file_unique_id: post.sticker.file_unique_id,
      width: post.sticker.width,
      height: post.sticker.height,
      telegram_post_url: telegramPostUrl ?? undefined,
    };
  } else if (telegramPostUrl || githubReleaseUrl) {
    media_file_info = {
      github_release_url: githubReleaseUrl ?? undefined,
      telegram_post_url: telegramPostUrl ?? undefined,
      external_url: githubReleaseUrl ?? undefined,
    };
  }

  return {
    telegram_message_id: post.message_id,
    channel,
    text,
    media_type,
    media_file_info,
    created_at,
    smallImageCandidate,
  };
}

function inferImageContentType(filePath: string, headerContentType?: string | null): string | null {
  const fromHeader = headerContentType?.split(";")[0]?.trim().toLowerCase();
  if (fromHeader && ALLOWED_PROXY_IMAGE_MIME_TYPES.has(fromHeader)) {
    return fromHeader;
  }
  const lower = filePath.toLowerCase();
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  return null;
}

function extensionForMime(mimeType: string): string {
  switch (mimeType) {
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "image/gif":
      return "gif";
    default:
      return "jpg";
  }
}

export type DownloadedTelegramImage = {
  bytes: Uint8Array;
  contentType: string;
  extension: string;
};

/**
 * Download a small image from Telegram Bot API (`getFile` + file download).
 * Enforces size and image MIME type limits, and NEVER includes `botToken` in error messages.
 */
export async function downloadTelegramSmallImage(
  botToken: string,
  fileId: string,
  maxBytes = MAX_SMALL_IMAGE_BYTES,
): Promise<DownloadedTelegramImage> {
  const metaRes = await fetch(
    `https://api.telegram.org/bot${botToken}/getFile?file_id=${encodeURIComponent(fileId)}`,
    { signal: AbortSignal.timeout(8000) },
  );
  if (!metaRes.ok) {
    throw new Error(`Telegram getFile failed with status ${metaRes.status}`);
  }

  const metaJson = (await metaRes.json()) as {
    ok?: boolean;
    result?: { file_path?: string; file_size?: number };
  };

  const filePath = metaJson.result?.file_path;
  const fileSize = metaJson.result?.file_size ?? 0;
  if (!metaJson.ok || !filePath) {
    throw new Error("Telegram getFile returned no file_path");
  }
  if (fileSize > maxBytes) {
    throw new Error("File exceeds small image limit");
  }

  const fileRes = await fetch(`https://api.telegram.org/file/bot${botToken}/${filePath}`, {
    signal: AbortSignal.timeout(10000),
  });
  if (!fileRes.ok) {
    throw new Error(`Telegram file download failed with status ${fileRes.status}`);
  }

  const contentType = inferImageContentType(filePath, fileRes.headers.get("content-type"));
  if (!contentType) {
    throw new Error("Unsupported media type for image proxy");
  }

  const arrayBuffer = await fileRes.arrayBuffer();
  if (arrayBuffer.byteLength > maxBytes) {
    throw new Error("Downloaded image exceeds small image limit");
  }

  return {
    bytes: new Uint8Array(arrayBuffer),
    contentType,
    extension: extensionForMime(contentType),
  };
}

function sha256Hex(data: Uint8Array | string): string {
  return createHash("sha256").update(data).digest("hex");
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return createHmac("sha256", key).update(data, "utf8").digest();
}

/**
 * Attempt to upload a small image/thumbnail to Cloudflare R2 using S3-compatible SigV4 PUT.
 * Uses `R2_BASE_URL` (falling back to `VITE_R2_PUBLIC_URL` from Step 4) for the public URL.
 * Returns `null` cleanly if R2 is not configured or if token permissions block the upload,
 * allowing the caller to fall back to storing the Telegram `file_id`.
 */
export async function tryUploadSmallImageToR2(
  image: DownloadedTelegramImage,
  objectKey: string,
): Promise<string | null> {
  const baseUrl = normalizeBaseUrl(process.env.R2_BASE_URL ?? process.env.VITE_R2_PUBLIC_URL);
  const bucket = process.env.R2_BUCKET?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  const endpoint = normalizeBaseUrl(
    process.env.R2_ENDPOINT ?? (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : ""),
  );

  if (!baseUrl || !bucket || !accessKeyId || !secretAccessKey || !endpoint) {
    return null;
  }

  const cleanKey = objectKey.replace(/^\/+/, "");
  const targetUrl = new URL(`${endpoint}/${bucket}/${cleanKey}`);

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const region = "auto";
  const service = "s3";

  const payloadHash = sha256Hex(image.bytes);
  const canonicalHeaders =
    `content-type:${image.contentType}\n` +
    `host:${targetUrl.host}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${amzDate}\n`;
  const signedHeaders = "content-type;host;x-amz-content-sha256;x-amz-date";

  const canonicalRequest = [
    "PUT",
    targetUrl.pathname,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = createHmac("sha256", kSigning).update(stringToSign, "utf8").digest("hex");

  const authorization =
    `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  try {
    const res = await fetch(targetUrl.toString(), {
      method: "PUT",
      headers: {
        "Content-Type": image.contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
        "x-amz-content-sha256": payloadHash,
        "x-amz-date": amzDate,
        Authorization: authorization,
      },
      body: Buffer.from(image.bytes),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      console.warn(`[telegram-r2] R2 upload skipped (HTTP ${res.status}); falling back to file_id.`);
      return null;
    }

    return `${baseUrl}/${cleanKey}`;
  } catch (err) {
    console.warn("[telegram-r2] R2 upload failed; falling back to file_id.", err instanceof Error ? err.message : "");
    return null;
  }
}
