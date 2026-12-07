import { createFileRoute } from "@tanstack/react-router";
import { getMethods } from "@/lib/methods";
import { buildMethodsRssFeed } from "@/lib/rss";
import { PUBLIC_HTML_CACHE_CONTROL } from "@/lib/cache-headers";

/** RSS 2.0 feed (with Atom self-link) for /methods tutorials. */
export const Route = createFileRoute("/rss.xml")({
  server: {
    handlers: {
      GET: async () => {
        const xml = buildMethodsRssFeed(getMethods());
        return new Response(xml, {
          status: 200,
          headers: {
            "content-type": "application/rss+xml; charset=utf-8",
            "cache-control": PUBLIC_HTML_CACHE_CONTROL,
          },
        });
      },
    },
  },
});
