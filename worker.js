// The start of the site on Cloudflare. wrangler.jsonc sends only /api/* here. Cloudflare serves the
// files in site/ by itself, with the headers from site/_headers.
import { POST } from "./api/apply.js";

export default {
  fetch(request) {
    if (new URL(request.url).pathname !== "/api/apply") return new Response("Not found", { status: 404 });
    if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: { Allow: "POST" } });
    return POST(request);
  },
};
