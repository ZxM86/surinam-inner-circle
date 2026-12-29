// Serves the site and the form's function on http://localhost:3000, with the headers from
// site/_headers, so a header that breaks the page shows up here first. Reads .env if there is one.
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { POST } from "../api/apply.js";

const root = fileURLToPath(new URL("../site/", import.meta.url));
const env = fileURLToPath(new URL("../.env", import.meta.url));
if (existsSync(env)) process.loadEnvFile(env);
const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".webp": "image/webp", ".txt": "text/plain" };
const port = process.env.PORT || 3000;
const rules = (await readFile(join(root, "_headers"), "utf8")).replace(/^#.*\n/gm, "").trim().split(/\n\n+/).map((block) => {
  const [path, ...lines] = block.split("\n");
  return { path: new RegExp(`^${path.replace("*", ".*")}$`), headers: lines.map((line) => line.trim().split(/: (.*)/).slice(0, 2)) };
});
const headersFor = (path) => Object.fromEntries(rules.filter((rule) => rule.path.test(path)).flatMap(({ headers }) => headers));

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, "http://localhost");
  if (pathname === "/api/apply" && req.method === "POST") {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const answer = await POST(new Request("http://localhost/api/apply", { method: "POST", headers: req.headers, body: Buffer.concat(chunks) }));
    res.writeHead(answer.status, { ...headersFor(pathname), ...Object.fromEntries(answer.headers) });
    return res.end(await answer.text());
  }
  const path = normalize(join(root, decodeURIComponent(pathname === "/" ? "/index.html" : pathname)));
  try {
    if (!path.startsWith(root)) throw new Error();
    const file = await readFile(path);
    res.writeHead(200, { ...headersFor(pathname), "Content-Type": types[extname(path)] ?? "application/octet-stream" });
    res.end(file);
  } catch {
    const lost = await readFile(join(root, "404.html"));
    res.writeHead(404, { ...headersFor(pathname), "Content-Type": types[".html"] }).end(lost);
  }
}).listen(port, "127.0.0.1", () => console.log(`http://localhost:${port}`));
