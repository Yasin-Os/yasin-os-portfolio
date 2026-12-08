# Telegram Publishing Pipeline

Automatically publish posts from the **Make Idea** Telegram channel to [`/posts`](https://yasin.bro.bd/posts) using the **Tele Master** bot (`@my_prothombot`, bot ID `8497809487`) via the official **Telegram Bot API**.

> **Pipeline Identity:**
> - **Bot:** Tele Master (`@my_prothombot`, ID `8497809487`) — webhook is currently empty (unregistered until Step 4 below).
> - **Channel:** Make Idea — handle/ID is read from the `TELEGRAM_CHANNEL` environment variable (not hardcoded).
>
> **Security note:** This pipeline uses the **Telegram Bot API** exclusively. It never uses MTProto or MyCloud's user session, and `TELEGRAM_BOT_TOKEN` is never exposed in any client bundle, page HTML, or media URL.

---

## Architecture Overview

1. **Channel post** is published in **Make Idea**.
2. Telegram sends a `channel_post` (or `edited_channel_post`) webhook `POST` request to `https://yasin.bro.bd/api/telegram/webhook` with the `X-Telegram-Bot-Api-Secret-Token` header.
3. The server webhook verifies the secret token using constant-time comparison, checks that the post belongs to `TELEGRAM_CHANNEL`, and writes to Supabase `public.posts` using `SUPABASE_SERVICE_ROLE_KEY` (deduplicated by `telegram_message_id`).
4. **Media handling:**
   - **Small images & thumbnails (≤ 4 MB):** Uploaded to Cloudflare R2 when R2 credentials and `R2_BASE_URL` are configured. If R2 is not configured or blocked by token permissions, the Telegram `file_id` is stored and resolved safely through `/api/telegram/media?file_id=<id>` (verifying the `file_id` belongs to a stored post and never exposing the bot token).
   - **Large files & APKs:** Never proxied through Vercel. Posts link directly to GitHub Releases (when a release URL is present in the post text/caption) and/or `https://t.me/<channel>/<post_id>`.
5. **`/posts`** reads from Supabase `public.posts` (public read-only via RLS) with TanStack Query caching and CDN HTML cache headers.

---

## Step 1: Create the Supabase `posts` Table & RLS Policies

Run the SQL migration in [`supabase/migrations/20261208_create_posts_table.sql`](../supabase/migrations/20261208_create_posts_table.sql) in your Supabase SQL Editor (or via `supabase db push`).

This creates:
- `public.posts` (`id`, `telegram_message_id` UNIQUE, `channel`, `text`, `media_type`, `media_file_info`, `created_at`)
- Indexes for newest-first feed queries and `file_id` verification
- Row Level Security (RLS) with a **public `SELECT` policy only** — browsers cannot insert, update, or delete rows; writes happen strictly in `/api/telegram/webhook` via `SUPABASE_SERVICE_ROLE_KEY`.

---

## Step 2: Add "Tele Master" (`@my_prothombot`) as Admin of "Make Idea"

Telegram only delivers `channel_post` webhook updates to bots that are administrators of the channel:

1. Open the **Make Idea** channel in Telegram.
2. Go to **Channel Info → Administrators → Add Admin**.
3. Search for `@my_prothombot` (**Tele Master**, ID `8497809487`) and add it as an administrator.
4. Minimum required permission: **Post Messages** (or channel read/admin access so Telegram dispatches `channel_post` updates to the bot).

---

## Step 3: Set Environment Variables in Vercel

Add these environment variables in **Vercel → Project Settings → Environment Variables** (Production & Preview as needed):

### Required

| Variable | Description | Example |
| --- | --- | --- |
| `TELEGRAM_BOT_TOKEN` | Bot token from `@BotFather` for **Tele Master** (`@my_prothombot`, ID `8497809487`) — server-only, never `VITE_`-prefixed | `123456789:AA...` |
| `TELEGRAM_WEBHOOK_SECRET` | Random secret sent by Telegram in `X-Telegram-Bot-Api-Secret-Token` (1–256 chars, `A-Za-z0-9_-`) | Generate with `openssl rand -hex 32` |
| `TELEGRAM_CHANNEL` | **Make Idea** channel public handle (`@handle` or `handle`) **or** numeric channel ID (`-100...`) | `@your_channel_handle` or `-1001234567890` |
| `SUPABASE_URL` | Your Supabase project URL (already required by `supabaseAdmin`) | `https://xxxx.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (server-only, used exclusively by server routes) | `eyJ...` |

### Optional (Cloudflare R2 Small Image Storage — Step 4 Wiring)

If all of these are set, small images and thumbnails (≤ 4 MB) are mirrored to Cloudflare R2 and served directly from `R2_BASE_URL`. If any are omitted (or if R2 returns a permission error), the webhook automatically falls back to storing the Telegram `file_id` and serving it via `/api/telegram/media`.

| Variable | Description | Example |
| --- | --- | --- |
| `R2_BASE_URL` | Public base URL of your R2 bucket (also falls back to `VITE_R2_PUBLIC_URL`) | `https://media.yasin.bro.bd` |
| `R2_BUCKET` | R2 bucket name | `yasin-media` |
| `R2_ACCOUNT_ID` | Cloudflare account ID (used to derive `R2_ENDPOINT` if not set) | `0123456789abcdef...` |
| `R2_ENDPOINT` | Optional explicit S3-compatible endpoint URL | `https://<account_id>.r2.cloudflarestorage.com` |
| `R2_ACCESS_KEY_ID` | R2 S3 API access key ID | `...` |
| `R2_SECRET_ACCESS_KEY` | R2 S3 API secret access key | `...` |

After adding or changing environment variables in Vercel, **redeploy** so the serverless functions pick them up.

---

## Step 4: Register the Telegram Webhook

> **Do not run this until Step 1–3 are live on `https://yasin.bro.bd/`.**

Replace `<TELEGRAM_BOT_TOKEN>` and `<TELEGRAM_WEBHOOK_SECRET>` with your real values and run:

```bash
curl -sS -X POST "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://yasin.bro.bd/api/telegram/webhook",
    "secret_token": "<TELEGRAM_WEBHOOK_SECRET>",
    "allowed_updates": ["channel_post", "edited_channel_post"]
  }'
```

Expected response:

```json
{"ok":true,"result":true,"description":"Webhook was set"}
```

---

## Step 5: Verify the Pipeline

1. **Check webhook status:**
   ```bash
   curl -sS "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/getWebhookInfo"
   ```
   Confirm `url` is `https://yasin.bro.bd/api/telegram/webhook` and `last_error_message` is empty.

2. **Publish a test post** in **Make Idea**.
3. Open [`https://yasin.bro.bd/posts`](https://yasin.bro.bd/posts) and confirm the post appears.
4. For APK/release posts, include the GitHub Releases link in the caption so `/posts` renders a direct **GitHub Releases** download button alongside the `t.me` post link (APKs are never proxied through Vercel).
