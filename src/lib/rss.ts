import type { MethodEntry } from "./methods-parser.ts";

export const SITE_URL = "https://yasin.bro.bd";
export const METHODS_URL = `${SITE_URL}/methods`;
export const METHODS_RSS_URL = `${SITE_URL}/rss.xml`;

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Build a valid RSS 2.0 feed (with Atom self-link) for /methods tutorials.
 * Emits zero <item> elements when no MDX tutorials exist yet.
 */
export function buildMethodsRssFeed(entries: MethodEntry[]): string {
  const itemsXml = entries
    .map((entry) => {
      const itemUrl = `${METHODS_URL}#${encodeURIComponent(entry.slug)}`;
      const pubDate = entry.date ? new Date(entry.date).toUTCString() : null;
      const categories = entry.tags
        .map((tag) => `      <category>${escapeXml(tag)}</category>`)
        .join("\n");

      return [
        "    <item>",
        `      <title>${escapeXml(entry.title)}</title>`,
        `      <link>${escapeXml(itemUrl)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(itemUrl)}</guid>`,
        pubDate ? `      <pubDate>${escapeXml(pubDate)}</pubDate>` : null,
        `      <description>${escapeXml(entry.summary)}</description>`,
        categories || null,
        "    </item>",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");

  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "  <channel>",
    "    <title>Yasin Adnan — Methods &amp; Tutorials</title>",
    `    <link>${METHODS_URL}</link>`,
    "    <description>Tutorials, methods, and guides by Yasin Adnan.</description>",
    "    <language>bn</language>",
    `    <atom:link href="${METHODS_RSS_URL}" rel="self" type="application/rss+xml" />`,
    itemsXml || null,
    "  </channel>",
    "</rss>",
    "",
  ];

  return lines.filter((line) => line !== null).join("\n");
}
