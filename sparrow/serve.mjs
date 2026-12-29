// Serves dist on localhost with what the Sparrow page needs: Range requests for the disks, and cross-origin isolation for several CPUs.
// usage: node serve.mjs [directory] [port]
import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, resolve, sep } from "node:path";

const root = resolve(process.argv[2] ?? "../dist"), port = Number(process.argv[3] ?? 8000);
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm",
  ".css": "text/css", ".svg": "image/svg+xml", ".mp4": "video/mp4", ".json": "application/json" };

createServer((req, res) => {
  let path, stat;
  try {
    path = resolve(join(root, decodeURIComponent(new URL(req.url, "http://localhost").pathname)));
    if (path !== root && !path.startsWith(root + sep)) throw new Error("outside the root");
    stat = statSync(path);
    if (stat.isDirectory()) stat = statSync(path = join(path, "index.html"));
  } catch { return void res.writeHead(404).end(); }
  const headers = { "content-type": types[extname(path)] ?? "application/octet-stream", "accept-ranges": "bytes",
    etag: `"${stat.size}-${stat.mtimeMs}"`, "cache-control": "no-cache",
    "cross-origin-opener-policy": "same-origin", "cross-origin-embedder-policy": "require-corp" };
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? "");
  const start = range ? Number(range[1]) : 0, end = range?.[2] ? Math.min(Number(range[2]), stat.size - 1) : stat.size - 1;
  if (range && start > end) return void res.writeHead(416, { "content-range": `bytes */${stat.size}` }).end();
  if (range) headers["content-range"] = `bytes ${start}-${end}/${stat.size}`;
  res.writeHead(range ? 206 : 200, { ...headers, "content-length": end - start + 1 });
  if (req.method === "HEAD" || !stat.size) return void res.end();
  createReadStream(path, { start, end }).on("error", () => res.destroy()).pipe(res);
}).listen(port, "127.0.0.1", () => console.log(`http://localhost:${port}/sparrow/`));
