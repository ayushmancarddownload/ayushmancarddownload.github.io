// HLS CORS proxy: Cloudflare Workers (`wrangler dev`) aur Deno (`deno serve --allow-net worker.js`)
// Usage: https://your-proxy.example/?url=<encodeURIComponent(m3u8 URL)>

// ---- Config: sirf ye do lists badlein ----
// Jin upstream hosts se stream laane ki permission hai. "*.cdn.com" = saare subdomains.
const ALLOWED_HOSTS = ["test-streams.mux.dev"];
// Jin websites ke browser ko proxy use karne dena hai.
const ALLOWED_ORIGINS = ["https://postbnao.com", "http://localhost:4321"];

const MAX_REDIRECTS = 5;
const TIMEOUT_MS = 15000;

class ProxyError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// SSRF / open-proxy se bachav: har URL (redirect ke baad bhi) yahan se guzarta hai
function checkTarget(raw, base) {
  let url;
  try {
    url = new URL(raw, base);
  } catch {
    throw new ProxyError(400, "Invalid URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new ProxyError(400, "Only http/https allowed");
  }
  if (url.username || url.password || url.port) {
    throw new ProxyError(403, "Credentials/custom port not allowed");
  }
  const host = url.hostname.toLowerCase();
  const ok = ALLOWED_HOSTS.some((rule) =>
    rule.startsWith("*.") ? host.endsWith(rule.slice(1)) : host === rule
  );
  if (!ok) throw new ProxyError(403, `Host not allowed: ${host}`);
  return url;
}

function corsHeaders(origin) {
  const h = new Headers({
    "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Range",
    "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  });
  if (origin) h.set("Access-Control-Allow-Origin", origin);
  return h;
}

async function fetchUpstream(target, request) {
  const headers = new Headers({ "Accept-Encoding": "identity" });
  const range = request.headers.get("Range");
  if (range) headers.set("Range", range);

  let url = target;
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    let res;
    try {
      res = await fetch(url.href, {
        method: request.method,
        headers,
        redirect: "manual",
        signal: controller.signal,
      });
    } catch {
      throw new ProxyError(502, "Upstream fetch failed");
    } finally {
      clearTimeout(timer); // timeout sirf headers aane tak
    }
    const location = res.headers.get("Location");
    if (res.status >= 300 && res.status < 400 && location) {
      await res.body?.cancel();
      url = checkTarget(location, url);
      continue;
    }
    return { res, finalUrl: url };
  }
  throw new ProxyError(502, "Too many redirects");
}

// Relative/absolute URI -> proxy URL. data:, skd: jaise URIs waise hi rehte hain.
function toProxy(uri, baseUrl, proxyBase) {
  let abs;
  try {
    abs = new URL(uri, baseUrl);
  } catch {
    return uri;
  }
  if (abs.protocol !== "https:" && abs.protocol !== "http:") return uri;
  return `${proxyBase}?url=${encodeURIComponent(abs.href)}`;
}

function rewriteManifest(text, baseUrl, proxyBase) {
  return text
    .split(/\r?\n/)
    .map((line) => {
      const t = line.trim();
      if (!t) return line;
      // Segment ya variant playlist ki line
      if (!t.startsWith("#")) return toProxy(t, baseUrl, proxyBase);
      // Tags ke andar URI="...": KEY, MAP, MEDIA, I-FRAME-STREAM-INF, PART, etc.
      return line.replace(
        /([:,])URI="([^"]*)"/g,
        (_, sep, uri) => `${sep}URI="${toProxy(uri, baseUrl, proxyBase)}"`
      );
    })
    .join("\n");
}

async function handle(request, cors) {
  const self = new URL(request.url);
  const raw = self.searchParams.get("url");
  if (!raw) throw new ProxyError(400, "Missing ?url= parameter");

  const { res, finalUrl } = await fetchUpstream(checkTarget(raw), request);
  const headers = new Headers(cors);

  const type = (res.headers.get("Content-Type") || "").toLowerCase();
  const isManifest = type.includes("mpegurl") || /\.m3u8?$/i.test(finalUrl.pathname);

  if (res.ok && isManifest) {
    headers.set("Content-Type", "application/vnd.apple.mpegurl");
    headers.set("Cache-Control", "no-store"); // live playlist badalti rehti hai
    if (request.method === "HEAD") return new Response(null, { headers });

    const text = await res.text();
    if (!text.replace(/^\uFEFF/, "").startsWith("#EXTM3U")) {
      throw new ProxyError(502, "Upstream did not return a valid playlist");
    }
    const body = rewriteManifest(text, finalUrl, self.origin + self.pathname);
    return new Response(body, { headers });
  }

  // Segments, keys, subtitles: bina buffer kiye stream karo
  const pass = ["Content-Type", "Content-Range", "Accept-Ranges", "Cache-Control", "ETag", "Last-Modified"];
  if (!res.headers.get("Content-Encoding")) pass.push("Content-Length");
  for (const name of pass) {
    const value = res.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Content-Security-Policy", "sandbox"); // proxied HTML script na chala sake
  return new Response(res.body, { status: res.status, headers });
}

export default {
  async fetch(request) {
    const origin = request.headers.get("Origin");
    const cors = corsHeaders(origin && ALLOWED_ORIGINS.includes(origin) ? origin : null);

    if (origin && !ALLOWED_ORIGINS.includes(origin)) {
      return new Response("Origin not allowed", { status: 403, headers: cors });
    }
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed", { status: 405, headers: cors });
    }
    try {
      return await handle(request, cors);
    } catch (err) {
      const status = err instanceof ProxyError ? err.status : 500;
      const message = err instanceof ProxyError ? err.message : "Internal error";
      return new Response(message, { status, headers: cors });
    }
  },
};
