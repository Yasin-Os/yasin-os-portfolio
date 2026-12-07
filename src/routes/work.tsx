import { createFileRoute, Link } from "@tanstack/react-router";
import { Cloud, Globe, PlayCircle, ShieldCheck, ExternalLink, ImageOff, ArrowRight, BookOpen } from "lucide-react";
import { FLAGSHIP_APPS, type FlagshipApp } from "@/lib/flagship-apps";
import { ResponsivePicture } from "@/components/ResponsivePicture";

export const Route = createFileRoute("/work")({
  head: () => ({
    meta: [
      { title: "Flagship Apps — Yasin Adnan" },
      {
        name: "description",
        content:
          "Flagship Android apps by Yasin Adnan — MyCloud (Telegram cloud storage), ProStrem (streaming browser), Playora (video + audio player), and Family YouTube.",
      },
      { property: "og:title", content: "Flagship Apps — Yasin Adnan" },
      {
        property: "og:description",
        content:
          "Flagship Android apps by Yasin Adnan — MyCloud, ProStrem, Playora, and Family YouTube.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://yasin.bro.bd/work" },
    ],
    links: [{ rel: "canonical", href: "https://yasin.bro.bd/work" }],
  }),
  component: WorkShowcase,
});

const APP_ICONS: Record<string, typeof Cloud> = {
  mycloud: Cloud,
  prostrem: Globe,
  playora: PlayCircle,
  "family-youtube": ShieldCheck,
};

function WorkShowcase() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <header className="mb-8 animate-fade-up">
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Flagship Apps</p>
        <h1 className="mt-1 text-3xl sm:text-4xl font-serif font-bold tracking-tight">
          Apps I Build
        </h1>
        <p className="mt-2 max-w-2xl text-sm sm:text-base text-muted-foreground">
          Four flagship Android apps built for everyday storage, streaming, offline playback, and family-safe viewing.
        </p>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        {FLAGSHIP_APPS.map((app) => (
          <FlagshipAppCard key={app.slug} app={app} />
        ))}
      </div>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-foreground/10 bg-card/40 backdrop-blur px-5 py-4">
        <p className="text-sm text-muted-foreground">
          Looking for video editing, graphics design, audio, AI, or Islamic design work?
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/my-work"
            search={{ category: "all" }}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            All 8 My Work categories <ArrowRight size={14} />
          </Link>
          <Link
            to="/methods"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <BookOpen size={14} /> Methods &amp; Tutorials
          </Link>
        </div>
      </div>
    </div>
  );
}

function FlagshipAppCard({ app }: { app: FlagshipApp }) {
  const Icon = APP_ICONS[app.slug] ?? Globe;

  return (
    <article className="glass rounded-3xl overflow-hidden hover-lift flex flex-col">
      <div className="aspect-[16/10] bg-muted/40 overflow-hidden border-b border-foreground/10">
        {app.screenshot.src ? (
          <ResponsivePicture
            src={app.screenshot.src}
            slot="work"
            alt={app.screenshot.alt}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2.5 p-6 text-center bg-gradient-to-br from-primary/10 via-background/40 to-accent/10">
            <div className="rounded-2xl bg-background/70 border border-foreground/10 p-3 text-primary">
              <Icon size={28} strokeWidth={1.75} />
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-foreground/15 bg-background/70 px-3 py-0.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              <ImageOff size={12} /> Screenshot Placeholder
            </span>
            <p className="max-w-xs text-xs text-muted-foreground">
              {app.screenshot.placeholderLabel}
            </p>
          </div>
        )}
      </div>

      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-center gap-2 text-xs text-primary font-medium uppercase tracking-wider">
          <Icon size={13} />
          <span>{app.tagline}</span>
        </div>

        <h2 className="mt-1.5 text-xl font-serif font-bold tracking-tight text-foreground">
          {app.name}
        </h2>

        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {app.problemSolution}
        </p>

        <ul className="mt-4 flex flex-wrap gap-1.5" aria-label={`${app.name} tech stack`}>
          {app.stack.map((tech) => (
            <li
              key={tech}
              className="rounded-full border border-foreground/10 bg-background/60 px-2.5 py-0.5 text-xs text-muted-foreground"
            >
              {tech}
            </li>
          ))}
        </ul>

        <div className="mt-auto pt-5 flex flex-wrap items-center gap-3">
          {app.link.href ? (
            <a
              href={app.link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-anim inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground"
            >
              {app.link.label} <ExternalLink size={13} />
            </a>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-foreground/20 bg-background/50 px-3.5 py-2 text-xs font-medium text-muted-foreground">
              {app.link.label}
            </span>
          )}

          {app.repoUrl && app.repoUrl !== app.link.href && (
            <a
              href={app.repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground hover:underline"
            >
              Source <ExternalLink size={12} />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
