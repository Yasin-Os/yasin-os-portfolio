import { createFileRoute, Link } from "@tanstack/react-router";
import { Rss, BookOpen, Calendar, ArrowRight } from "lucide-react";
import { getMethods } from "@/lib/methods";
import { METHODS_RSS_URL } from "@/lib/rss";

export const Route = createFileRoute("/methods")({
  head: () => ({
    meta: [
      { title: "Methods & Tutorials — Yasin Adnan" },
      {
        name: "description",
        content:
          "Tutorials, workflows, and methods by Yasin Adnan — published from repo MDX with RSS feed updates.",
      },
      { property: "og:title", content: "Methods & Tutorials — Yasin Adnan" },
      {
        property: "og:description",
        content: "Tutorials, workflows, and methods by Yasin Adnan.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://yasin.bro.bd/methods" },
    ],
    links: [
      { rel: "canonical", href: "https://yasin.bro.bd/methods" },
      {
        rel: "alternate",
        type: "application/rss+xml",
        title: "Yasin Adnan — Methods & Tutorials RSS",
        href: METHODS_RSS_URL,
      },
    ],
  }),
  component: MethodsPage,
});

function MethodsPage() {
  const methods = getMethods();

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <header className="mb-8 flex flex-wrap items-start justify-between gap-4 animate-fade-up">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
            Methods &amp; Tutorials
          </p>
          <h1 className="mt-1 text-3xl sm:text-4xl font-serif font-bold tracking-tight">
            Methods
          </h1>
          <p className="mt-2 max-w-xl text-sm sm:text-base text-muted-foreground">
            Step-by-step tutorials, app guides, and practical workflows.
          </p>
        </div>

        <a
          href="/rss.xml"
          className="btn-anim inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-4 py-2 text-xs sm:text-sm font-medium text-primary hover:bg-primary/20"
        >
          <Rss size={15} />
          RSS Feed
        </a>
      </header>

      {methods.length === 0 ? (
        <section
          lang="bn"
          className="glass rounded-3xl p-8 sm:p-10 text-center animate-fade-up"
        >
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <BookOpen size={24} />
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            নতুন মেথড ও টিউটোরিয়াল আসছে শীঘ্রই
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-sm sm:text-base leading-relaxed text-muted-foreground">
            এখনও কোনো টিউটোরিয়াল বা মেথড প্রকাশ করা হয়নি। নতুন লেখা যুক্ত হলে এখানে দেখা যাবে
            এবং RSS ফিডে স্বয়ংক্রিয়ভাবে আপডেট পৌঁছে যাবে।
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <a
              href="/rss.xml"
              className="btn-anim inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground"
            >
              <Rss size={15} />
              RSS ফিড সাবস্ক্রাইব করুন
            </a>
            <Link
              to="/work"
              className="inline-flex items-center gap-1.5 rounded-xl border border-foreground/15 bg-background/60 px-4 py-2.5 text-sm font-medium text-foreground hover:border-primary/40"
            >
              ফ্ল্যাগশিপ অ্যাপগুলো দেখুন <ArrowRight size={14} />
            </Link>
          </div>
        </section>
      ) : (
        <div className="flex flex-col gap-5">
          {methods.map((entry) => (
            <article
              key={entry.slug}
              id={entry.slug}
              lang={entry.lang}
              className="glass rounded-3xl p-6 hover-lift"
            >
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                {entry.date && (
                  <span className="inline-flex items-center gap-1">
                    <Calendar size={12} />
                    <time dateTime={entry.date}>{entry.date}</time>
                  </span>
                )}
                {entry.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-foreground/10 bg-background/60 px-2.5 py-0.5"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
              <h2 className="mt-2 text-xl font-bold tracking-tight text-foreground">
                {entry.title}
              </h2>
              {entry.summary && (
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {entry.summary}
                </p>
              )}
              {entry.body && (
                <details className="mt-4">
                  <summary className="cursor-pointer text-sm font-medium text-primary hover:underline">
                    Read method
                  </summary>
                  <div className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-foreground/90 border-t border-foreground/10 pt-3">
                    {entry.body}
                  </div>
                </details>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
