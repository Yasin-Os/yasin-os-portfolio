import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { PostMediaFileInfo } from "@/lib/posts";
import { downloadTelegramSmallImage, MAX_SMALL_IMAGE_BYTES } from "@/lib/telegram.server";

const FILE_ID_RE = /^[A-Za-z0-9_-]{10,200}$/;

/**
 * Server-side Telegram small-image resolver (`/api/telegram/media?file_id=<id>`).
 * Used as the fallback when Cloudflare R2 upload is unavailable or blocked by token permissions.
 *
 * Security & bandwidth guardrails:
 * - Never exposes `TELEGRAM_BOT_TOKEN` in any URL, header, or error response.
 * - Only resolves `file_id`s that exist in the Supabase `posts` table (no open proxy).
 * - Only streams small images/thumbnails (<= 4 MB, image/* MIME types). Large files and APKs
 *   are never proxied through Vercel.
 */
export const Route = createFileRoute("/api/telegram/media")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
        if (!botToken) {
          return Response.json({ error: "Telegram media resolver is not configured" }, { status: 503 });
        }

        const fileId = new URL(request.url).searchParams.get("file_id")?.trim() ?? "";
        if (!FILE_ID_RE.test(fileId)) {
          return Response.json({ error: "Invalid file_id" }, { status: 400 });
        }

        // Verify the requested file_id belongs to a known post in Supabase before calling Telegram.
        try {
          const { data: rows, error } = await supabaseAdmin
            .from("posts")
            .select("media_type, media_file_info")
            .or(
              `media_file_info->>file_id.eq.${fileId},media_file_info->>thumbnail_file_id.eq.${fileId}`,
            )
            .limit(1);

          if (error) {
            console.error("[telegram-media] Supabase lookup failed:", error.message);
            return Response.json({ error: "Media lookup failed" }, { status: 500 });
          }

          const match = rows?.[0];
          if (!match) {
            return Response.json({ error: "Media not found" }, { status: 404 });
          }

          const info = match.media_file_info as PostMediaFileInfo | null;
          const isThumbnailRequest = info?.thumbnail_file_id === fileId;

          // Never proxy large files or APKs through Vercel (thumbnails of them are still small images).
          if (!isThumbnailRequest && (info?.is_large_file || info?.is_apk)) {
            return Response.json(
              { error: "Large files and APKs are not proxied; use the direct external link" },
              { status: 403 },
            );
          }

          const image = await downloadTelegramSmallImage(botToken, fileId, MAX_SMALL_IMAGE_BYTES);
          return new Response(Buffer.from(image.bytes), {
            status: 200,
            headers: {
              "content-type": image.contentType,
              "cache-control": "public, max-age=86400, s-maxage=604800, immutable",
              "x-content-type-options": "nosniff",
            },
          });
        } catch (err) {
          const message = err instanceof Error ? err.message : "Media fetch failed";
          const status = message.includes("limit") ? 413 : message.includes("Unsupported") ? 415 : 502;
          return Response.json({ error: "Unable to resolve media" }, { status });
        }
      },
    },
  },
});
