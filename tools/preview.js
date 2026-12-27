// Copies the site to preview/ for sharing as a Claude artifact.
// The preview's form shows every step, but sends nothing.
import { cp, readFile, rm, writeFile } from "node:fs/promises";

const from = new URL("../site/", import.meta.url), to = new URL("../preview/", import.meta.url);
await rm(to, { recursive: true, force: true });
await cp(from, to, { recursive: true });

const about = "Landing page of The Surinam Inner Circle, a private network for entrepreneurs in Suriname. It explains who the group is for and how to join, and has an application form. Black patterned ground, gold and white type, and a ring of gold and white playing cards.";
const keep = await readFile(new URL("./preview-keep-form.html", import.meta.url), "utf8");
const page = (await readFile(new URL("index.html", from), "utf8"))
  .replace('<html lang="en">', '<html lang="en" data-preview>')
  .replace("</title>", `</title>\n<meta name="claude:search" content="${about}">`)
  .replace(/<meta property="og:image".*\n/, "")
  .replace("</body>", `${keep.trim()}\n</body>`);
await writeFile(new URL("index.html", to), page);
console.log("preview/ is ready");
