// CDN caching for public SSR HTML.
// Vercel's edge cache honours `s-maxage` + `stale-while-revalidate` on function responses.
// Browsers always revalidate (max-age=0); only the shared CDN holds the page.
export const PUBLIC_HTML_CACHE_CONTROL = "public, max-age=0, s-maxage=300, stale-while-revalidate=86400";

// Explicit allowlist of public, non-personalised pages.
// /admin, /login and /api/* are never cached, regardless of this list.
const PUBLIC_CACHEABLE_PATHS = new Set(["/", "/about", "/contact", "/my-work", "/work", "/methods", "/posts"]);

/** True only for a public GET 200 HTML response with no cookies/auth involved. */
export function isPublicCacheableHtml(request: Request, response: Response): boolean {
  if (request.method !== "GET") return false;
  if (response.status !== 200) return false;
  // Never cache anything tied to a user/session.
  if (response.headers.has("set-cookie")) return false;
  if (request.headers.has("authorization")) return false;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("text/html")) return false;

  let pathname: string;
  try {
    pathname = new URL(request.url).pathname;
  } catch {
    return false;
  }
  if (pathname.length > 1 && pathname.endsWith("/")) pathname = pathname.slice(0, -1);
  if (pathname.startsWith("/admin") || pathname === "/login" || pathname.startsWith("/api")) return false;
  return PUBLIC_CACHEABLE_PATHS.has(pathname);
}

/** Returns the response with CDN cache headers added when (and only when) it is public HTML. */
export function withPublicCacheHeaders(request: Request, response: Response): Response {
  if (!isPublicCacheableHtml(request, response)) return response;
  const headers = new Headers(response.headers);
  headers.set("cache-control", PUBLIC_HTML_CACHE_CONTROL);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
