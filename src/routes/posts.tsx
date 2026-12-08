import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Send,
  Calendar,
  ExternalLink,
  Download,
  FileArchive,
  Film,
  Music,
  ArrowRight,
  BookOpen,
} from "lucide-react";
import {
  fetchPosts,
  formatFileSize,
  POSTS_QUERY_KEY,
  resolvePostImageUrl,
  TELEGRAM_CHANNEL_DISPLAY_NAME,
  type ChannelPost,
} from "@/lib/posts";
import { ResponsivePicture } from "@/components/ResponsivePicture";

export const Route = createFileRoute("/posts")({
  head: () => ({
    meta: [
      { title: `${TELEGRAM_CHANNEL_DISPLAY_NAME} Posts — Yasin Adnan` },
      {
        name: "description",
        content: `Latest channel posts and releases from ${TELEGRAM_CHANNEL_DISPLAY_NAME} by Yasin Adnan.`,
      },
      { property: "og:title", content: `${TELEGRAM_CHANNEL_DISPLAY_NAME} Posts — Yasin Adnan` },
      {
        property: "og:description",
        content: `Latest channel posts and releases from ${TELEGRAM_CHANNEL_DISPLAY_NAME}.`,
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://yasin.bro.bd/posts" },
    ],
    links: [{ rel: "canonical", href: "https://yasin.bro.bd/posts" }],
  }),
  component: PostsPage,
});

function formatPostDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

const URL_SPLIT_RE = /(https?:\/\/[^\s<>"')]+)/g;

function PostTextBody({ text }: { text: string }) {
  const parts = text.split(URL_SPLIT_RE);
  return (
    <p className="whitespace-pre-wrap break-words text-sm sm:text-base leading-relaxed text-foreground/90">
      {parts.map((part, idx) =>
        /^https?:\/\//i.test(part) ? (
          <a
            key={idx}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary break-all"
          >
            {part}
          </a>
        ) : (
          <span key={idx}>{part}</span>
        ),
      )}
    </p>
  );
}

function AttachmentIcon({ post }: { post: ChannelPost }) {
  if (post.media_type === "video" || post.media_type === "animation") return <Film size={18} />;
  if (post.media_type === "audio" || post.media_type === "voice") return <Music size={18} />;
  return <FileArchive size={18} />;
}

function PostCard({ post }: { post: ChannelPost }) {
  const info = post.media_file_info;
  const imageUrl = resolvePostImageUrl(post);
  const fileSize = formatFileSize(info?.file_size);
  const externalDownloadUrl = info?.github_release_url ?? info?.external_url ?? info?.telegram_post_url;
  const showLargeFileCard = Boolean(info?.is_large_file || info?.is_apk);

  return (
    <article className="glass rounded-3xl overflow-hidden hover-lift">
      {imageUrl && (
        <div className="bg-muted/30 border-b border-foreground/10 overflow-hidden max-h-[28rem] flex items-center justify-center">
          {info?.r2_url ? (
            <ResponsivePicture
              src={imageUrl}
              slot="work"
              alt={post.text?.slice(0, 120) || `${TELEGRAM_CHANNEL_DISPLAY_NAME} post media`}
              loading="lazy"
              decoding="async"
              className="w-full max-h-[28rem] object-cover"
            />
          ) : (
            <img
              src={imageUrl}
              alt={post.text?.slice(0, 120) || `${TELEGRAM_CHANNEL_DISPLAY_NAME} post media`}
              loading="lazy"
              decoding="async"
              className="w-full max-h-[28rem] object-cover"
            />
          )}
        </div>
      )}

      <div className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 font-medium text-primary">
              <Send size={11} />
              {TELEGRAM_CHANNEL_DISPLAY_NAME}
            </span>
            <span className="inline-flex items-center gap-1">
              <Calendar size={12} />
              <time dateTime={post.created_at}>{formatPostDate(post.created_at)}</time>
            </span>
          </div>

          {info?.telegram_post_url && (
            <a
              href={info.telegram_post_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-primary transition-colors"
            >
              Telegram <ExternalLink size={12} />
            </a>
          )}
        </div>

        {post.text && (
          <div className="mt-4">
            <PostTextBody text={post.text} />
          </div>
        )}

        {showLargeFileCard && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-foreground/10 bg-background/60 px-4 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <AttachmentIcon post={post} />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">
                  {info?.file_name || (info?.is_apk ? "Android APK" : "Channel Attachment")}
                </p>
                <p className="text-xs text-muted-foreground">
                  {[info?.is_apk ? "APK" : post.media_type.toUpperCase(), fileSize]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {info?.github_release_url && (
                <a
                  href={info.github_release_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-anim inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs sm:text-sm font-medium text-primary-foreground"
                >
                  <Download size={14} /> GitHub Releases
                </a>
              )}
              {externalDownloadUrl && externalDownloadUrl !== info?.github_release_url && (
                <a
                  href={externalDownloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-anim inline-flex items-center gap-1.5 rounded-xl border border-foreground/15 bg-background/80 px-3.5 py-2 text-xs sm:text-sm font-medium text-foreground hover:border-primary/40"
                >
                  <ExternalLink size={14} /> Open on Telegram
                </a>
              )}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}

function PostsPage() {
  const { data: posts = [], isLoading } = useQuery({
    queryKey: POSTS_QUERY_KEY,
    queryFn: async () => {
      try {
        return await fetchPosts();
      } catch (err) {
        console.error("[posts] Supabase fetch failed, showing empty state", err);
        return [];
      }
    },
    retry: 1,
  });

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <header className="mb-8 flex flex-wrap items-start justify-between gap-4 animate-fade-up">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
            Telegram Channel Feed
          </p>
          <h1 className="mt-1 text-3xl sm:text-4xl font-serif font-bold tracking-tight">
            {TELEGRAM_CHANNEL_DISPLAY_NAME}
          </h1>
          <p className="mt-2 max-w-xl text-sm sm:text-base text-muted-foreground">
            Updates, notes, and release links published directly from the {TELEGRAM_CHANNEL_DISPLAY_NAME} channel.
          </p>
        </div>
      </header>

      {isLoading ? (
        <div className="flex flex-col gap-5" aria-busy="true" aria-label="Loading posts">
          {[0, 1].map((idx) => (
            <div key={idx} className="glass rounded-3xl p-6 animate-pulse">
              <div className="h-4 w-36 rounded bg-foreground/10" />
              <div className="mt-4 h-4 w-full rounded bg-foreground/10" />
              <div className="mt-2 h-4 w-3/4 rounded bg-foreground/10" />
            </div>
          ))}
        </div>
      ) : posts.length === 0 ? (
        <section
          lang="bn"
          className="glass rounded-3xl p-8 sm:p-10 text-center animate-fade-up"
        >
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Send size={22} />
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            এখনও কোনো চ্যানেল পোস্ট প্রকাশ করা হয়নি
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-sm sm:text-base leading-relaxed text-muted-foreground">
            {TELEGRAM_CHANNEL_DISPLAY_NAME} টেলিগ্রাম চ্যানেলে নতুন পোস্ট প্রকাশিত হলে তা স্বয়ংক্রিয়ভাবে এখানে যুক্ত হবে।
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/work"
              className="btn-anim inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground"
            >
              ফ্ল্যাগশিপ অ্যাপগুলো দেখুন <ArrowRight size={14} />
            </Link>
            <Link
              to="/methods"
              className="inline-flex items-center gap-1.5 rounded-xl border border-foreground/15 bg-background/60 px-4 py-2.5 text-sm font-medium text-foreground hover:border-primary/40"
            >
              <BookOpen size={14} /> মেথড ও টিউটোরিয়াল
            </Link>
          </div>
        </section>
      ) : (
        <div className="flex flex-col gap-5">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      )}
    </div>
  );
}
