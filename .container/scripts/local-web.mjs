import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer, request } from "node:http";
import { extname, resolve, sep } from "node:path";
import { pipeline } from "node:stream/promises";

const root = "/opt/cxapp-web/platform";
const apiPort = Number(process.env.PLATFORM_API_PORT);
if (!Number.isInteger(apiPort) || apiPort < 1 || apiPort > 65535) {
  throw new Error("PLATFORM_API_PORT must be a valid port");
}
const canonicalOrigin = new URL(process.env.LOCAL_WEB_ORIGIN);
const proxyRoutes = new Map([
  ["platform", "/"], ["core", "/"], ["billing", "/"],
  ["devkit", "/devkit/"], ["devkit-sync", "/devkit/sync/cloud/"]
]);
const mime = new Map(Object.entries({
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json", ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg", ".webp": "image/webp", ".ico": "image/x-icon",
  ".woff": "font/woff", ".woff2": "font/woff2", ".wasm": "application/wasm"
}));
const hopHeaders = ["connection", "keep-alive", "proxy-authenticate", "proxy-authorization",
  "te", "trailer", "transfer-encoding", "upgrade"];

function forwardedHeaders(headers) {
  const connectionHeaders = String(headers.connection ?? "").toLowerCase().split(/\s*,\s*/);
  return Object.fromEntries(Object.entries(headers).filter(
    ([name]) => !hopHeaders.includes(name) && !connectionHeaders.includes(name)
  ));
}

function proxy(req, res, path, host) {
  const upstream = request({
    hostname: "platform-api", port: apiPort, method: req.method, path,
    headers: {
      ...forwardedHeaders(req.headers), host,
      "x-forwarded-host": host,
      "x-forwarded-proto": "http",
      "x-forwarded-for": req.socket.remoteAddress
    }
  }, (response) => {
    res.writeHead(response.statusCode ?? 502, forwardedHeaders(response.headers));
    pipeline(response, res).catch(() => res.destroy());
  });
  upstream.on("error", () => {
    if (res.headersSent) res.destroy();
    else res.writeHead(502).end("Platform API unavailable");
  });
  res.on("close", () => { if (!res.writableFinished) upstream.destroy(); });
  req.pipe(upstream);
}

async function serve(req, res) {
  res.setHeader("Permissions-Policy", "unload=*");
  const url = new URL(req.url, canonicalOrigin);
  const host = new URL("http://" + req.headers.host).hostname;
  if (host === "localhost") {
    res.writeHead(308, { Location: canonicalOrigin.origin + url.pathname + url.search }).end();
    return;
  }
  if (url.pathname === "/health") {
    res.writeHead(200, { "Content-Type": "text/plain" }).end("ok\n");
    return;
  }
  const route = /^\/api\/([^/]+)\/(.*)$/.exec(url.pathname);
  const prefix = route && proxyRoutes.get(route[1]);
  if (prefix) {
    proxy(req, res, prefix + route[2] + url.search, host);
    return;
  }
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }
  const path = decodeURIComponent(url.pathname);
  let file = resolve(root, "." + path);
  if (file !== root && !file.startsWith(root + sep)) {
    res.writeHead(404).end();
    return;
  }
  let info = await stat(file).catch(() => null);
  if (!info?.isFile()) {
    if (path.startsWith("/assets/") || path.startsWith("/api/") || extname(path)) {
      res.writeHead(404).end();
      return;
    }
    file = resolve(root, "index.html");
    info = await stat(file);
  }
  res.writeHead(200, {
    "Content-Type": mime.get(extname(file).toLowerCase()) ?? "application/octet-stream",
    "Content-Length": info.size,
    "Cache-Control": path.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache"
  });
  if (req.method === "HEAD") res.end();
  else await pipeline(createReadStream(file), res);
}

createServer((req, res) => {
  serve(req, res).catch((error) => {
    if (res.headersSent) res.destroy();
    else res.writeHead(error instanceof URIError || error instanceof TypeError ? 400 : 500).end();
  });
}).listen(8080, "0.0.0.0");
