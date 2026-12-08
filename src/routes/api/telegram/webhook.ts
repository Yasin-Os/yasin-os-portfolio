import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Json } from "@/integrations/supabase/types";
import {
  downloadTelegramSmallImage,
  matchesConfiguredChannel,
  parseTelegramChannelPost,
  tryUploadSmallImageToR2,
  verifyWebhookSecret,
  type TelegramUpdate,
} from "@/lib/telegram.server";

/**
 * Telegram Bot API webhook receiver for the "Make Idea" channel
 * ("Tele Master" bot, @my_prothombot, ID 8497809487).
 * - Verifies `X-Telegram-Bot-Api-Secret-Token` against `TELEGRAM_WEBHOOK_SECRET`.
 * - Filters incoming `channel_post` / `edited_channel_post` updates to `TELEGRAM_CHANNEL`.
 * - Uses Supabase service role key (`supabaseAdmin`) for writes; browser has read-only RLS.
 * - Deduplicates by `telegram_message_id`.
 * - Uploads small images/thumbnails to R2 when configured; otherwise keeps `file_id` fallback.
 * - Bot API only — never uses MTProto or MyCloud's user session.
 */
export const Route = createFileRoute("/api/telegram/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
        const configuredChannel = process.env.TELEGRAM_CHANNEL?.trim();

        if (!expectedSecret || !configuredChannel) {
          return Response.json(
            { ok: false, error: "Telegram webhook is not configured on the server" },
            { status: 503 },
          );
        }

        const providedSecret = request.headers.get("x-telegram-bot-api-secret-token");
        if (!verifyWebhookSecret(providedSecret, expectedSecret)) {
          return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
        }

        let update: TelegramUpdate;
        try {
          update = (await request.json()) as TelegramUpdate;
        } catch {
          return Response.json({ ok: false, error: "Invalid JSON payload" }, { status: 400 });
        }

        const isEdit = Boolean(!update.channel_post && update.edited_channel_post);
        const post = update.channel_post ?? update.edited_channel_post;

        if (!post || typeof post.message_id !== "number") {
          return Response.json({ ok: true, ignored: true, reason: "unsupported_update_type" });
        }

        if (!matchesConfiguredChannel(post.chat, configuredChannel)) {
          return Response.json({ ok: true, ignored: true, reason: "channel_mismatch" });
        }

        const parsed = parseTelegramChannelPost(post, configuredChannel);

        // Best-effort small image/thumbnail upload to Cloudflare R2 (Step 4 wiring).
        // If R2 is not configured or blocked by token permissions, we keep `file_id`
        // so /api/telegram/media can resolve it safely without exposing the bot token.
        const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
        const r2Base = (process.env.R2_BASE_URL ?? process.env.VITE_R2_PUBLIC_URL)?.trim();
        if (parsed.smallImageCandidate && botToken && r2Base) {
          try {
            const downloaded = await downloadTelegramSmallImage(botToken, parsed.smallImageCandidate.file_id);
            const safeUniqueId = parsed.smallImageCandidate.file_unique_id.replace(/[^A-Za-z0-9_-]/g, "");
            const objectKey = `telegram/${parsed.telegram_message_id}-${safeUniqueId}.${downloaded.extension}`;
            const r2Url = await tryUploadSmallImageToR2(downloaded, objectKey);
            if (r2Url && parsed.media_file_info) {
              parsed.media_file_info.r2_url = r2Url;
            }
          } catch (err) {
            console.warn(
              "[telegram-webhook] Small image R2 mirror skipped; using file_id fallback.",
              err instanceof Error ? err.message : "",
            );
          }
        }

        const row = {
          telegram_message_id: parsed.telegram_message_id,
          channel: parsed.channel,
          text: parsed.text,
          media_type: parsed.media_type,
          media_file_info: parsed.media_file_info as unknown as Json,
          created_at: parsed.created_at,
        };

        try {
          if (isEdit) {
            const { error } = await supabaseAdmin
              .from("posts")
              .upsert(row, { onConflict: "telegram_message_id" });

            if (error) {
              console.error("[telegram-webhook] Supabase upsert failed:", error.message);
              return Response.json({ ok: false, error: "Database write failed" }, { status: 500 });
            }

            return Response.json({
              ok: true,
              action: "updated",
              telegram_message_id: parsed.telegram_message_id,
            });
          }

          // Deduplicate new channel posts by telegram_message_id.
          const { data, error } = await supabaseAdmin
            .from("posts")
            .upsert(row, { onConflict: "telegram_message_id", ignoreDuplicates: true })
            .select("id");

          if (error) {
            console.error("[telegram-webhook] Supabase insert failed:", error.message);
            return Response.json({ ok: false, error: "Database write failed" }, { status: 500 });
          }

          const inserted = Array.isArray(data) && data.length > 0;
          return Response.json({
            ok: true,
            action: inserted ? "inserted" : "deduplicated",
            telegram_message_id: parsed.telegram_message_id,
          });
        } catch (err) {
          console.error(
            "[telegram-webhook] Unexpected database error:",
            err instanceof Error ? err.message : "unknown",
          );
          return Response.json({ ok: false, error: "Internal server error" }, { status: 500 });
        }
      },
    },
  },
});
