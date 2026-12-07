export type MethodEntry = {
  slug: string;
  title: string;
  date: string | null;
  summary: string;
  tags: string[];
  lang: string;
  body: string;
};

function stripQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function parseTags(raw: string | undefined): string[] {
  if (!raw) return [];
  const trimmed = raw.trim();
  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    return trimmed
      .slice(1, -1)
      .split(",")
      .map((item) => stripQuotes(item))
      .filter(Boolean);
  }
  return trimmed
    .split(",")
    .map((item) => stripQuotes(item))
    .filter(Boolean);
}

function slugFromPath(filePath: string): string {
  const base = filePath.split("/").pop() ?? filePath;
  return base.replace(/\.mdx$/i, "");
}

/**
 * Parse a single MDX file's YAML-like frontmatter and body into a MethodEntry.
 * Returns null for drafts (`draft: true`) or empty files without a title.
 */
export function parseMethodMdx(filePath: string, raw: string): MethodEntry | null {
  const normalized = raw.replace(/\r\n/g, "\n").trim();
  if (!normalized) return null;

  const frontmatter: Record<string, string> = {};
  let body = normalized;

  if (normalized.startsWith("---\n")) {
    const endIdx = normalized.indexOf("\n---", 4);
    if (endIdx !== -1) {
      const fmBlock = normalized.slice(4, endIdx);
      body = normalized.slice(endIdx + 4).trim();
      for (const line of fmBlock.split("\n")) {
        const sep = line.indexOf(":");
        if (sep === -1) continue;
        const key = line.slice(0, sep).trim().toLowerCase();
        const value = line.slice(sep + 1).trim();
        if (key) frontmatter[key] = value;
      }
    }
  }

  if (stripQuotes(frontmatter.draft ?? "").toLowerCase() === "true") {
    return null;
  }

  const slug = stripQuotes(frontmatter.slug ?? "") || slugFromPath(filePath);
  const title = stripQuotes(frontmatter.title ?? "");
  if (!title) return null;

  const dateVal = stripQuotes(frontmatter.date ?? "");
  const date = dateVal && !Number.isNaN(Date.parse(dateVal)) ? dateVal : null;
  const summary =
    stripQuotes(frontmatter.summary ?? frontmatter.description ?? "") ||
    body.split("\n").find((l) => l.trim() && !l.trim().startsWith("#"))?.trim() ||
    "";
  const tags = parseTags(frontmatter.tags);
  const lang = stripQuotes(frontmatter.lang ?? "") || "bn";

  return { slug, title, date, summary, tags, lang, body };
}

/** Load and sort published MDX methods (newest first) from a path→raw map. */
export function loadMethodsFromMap(modules: Record<string, string>): MethodEntry[] {
  const entries: MethodEntry[] = [];
  for (const [filePath, raw] of Object.entries(modules)) {
    const parsed = parseMethodMdx(filePath, raw);
    if (parsed) entries.push(parsed);
  }
  entries.sort((a, b) => {
    const ta = a.date ? Date.parse(a.date) : 0;
    const tb = b.date ? Date.parse(b.date) : 0;
    if (tb !== ta) return tb - ta;
    return a.title.localeCompare(b.title);
  });
  return entries;
}
