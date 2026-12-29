// Copies the site to preview/ for showing it before the form is connected,
// as a Claude artifact or on GitHub Pages. The form shows every step, but sends nothing.
// SITE_URL, when set, is the preview's address. Chat apps need it to show the share image.
// Without it this is the build for Claude, where the Terms open from the GitHub Pages copy.
import { createHash } from "node:crypto";
import { cp, readFile, rm, writeFile } from "node:fs/promises";

const from = new URL("../site/", import.meta.url), to = new URL("../preview/", import.meta.url);
const site = process.env.SITE_URL?.replace(/\/$/, "");
await rm(to, { recursive: true, force: true });
await cp(from, to, { recursive: true });

await rm(new URL("_headers", to)); // only Cloudflare reads it

const about = "Landing page of The Suriname Inner Circle, a vetted global network of Surinamese entrepreneurs, builders and operators. It explains who the group is for and how to join, and has an application form. Black ground, gold and white type, and a fine line drawing of equal points on a circle, all linked.";
const keep = await readFile(new URL("./preview-keep-form.html", import.meta.url), "utf8");
const page = (await readFile(new URL("index.html", from), "utf8"))
  .replace('<html lang="en">', '<html lang="en" data-preview>')
  .replace("</title>", `</title>\n<meta name="claude:search" content="${about}">`)
  .replace(/<meta property="og:image".*\n/, site ? `<meta property="og:image" content="${site}/assets/og.png">\n` : "")
  .replace('<link rel="icon"', '<meta name="robots" content="noindex">\n<link rel="icon"')
  .replace(/(A few honest lines per question is enough\.<\/p>)/, '$1\n    <p class="hint" data-t="previewNote">This is a preview. The form doesn’t send anything yet.</p>')
  .replaceAll('href="terms.html"', site ? 'href="terms.html"' : 'href="https://zxm86.github.io/surinam-inner-circle/terms.html" target="_blank" rel="noopener"')
  .replace('rel="noopener" target="_blank" rel="noopener"', 'rel="noopener"')
  .replace("</body>", `${keep.trim()}\n</body>`);
if (!page.includes("This is a preview.")) throw new Error("The preview note found no place in index.html. Update the text it looks for.");
await writeFile(new URL("index.html", to), page);
// The page for a wrong address starts its links with a slash, and the preview may live in a folder.
const lost = new URL("404.html", to);
if (site) await writeFile(lost, (await readFile(lost, "utf8")).replace(/(href|src)="\//g, `$1="${new URL(site).pathname.replace(/\/$/, "")}/`));
else await rm(lost);
for (const name of ["terms.html", "terms-nl.html"]) {
  const terms = (await readFile(new URL(name, from), "utf8")).replace('<link rel="icon"', '<meta name="robots" content="noindex">\n<link rel="icon"');
  await writeFile(new URL(name, to), terms);
}

// GitHub Pages lets browsers keep files for ten minutes, so new HTML could meet an old stylesheet.
// A version from the file's content makes browsers fetch it again exactly when it changed.
const versions = {};
for (const name of ["styles.css", "lang.js", "main.js"]) {
  versions[name] = createHash("sha256").update(await readFile(new URL(name, from))).digest("hex").slice(0, 8);
}
for (const name of ["index.html", "terms.html", "terms-nl.html"]) {
  const html = (await readFile(new URL(name, to), "utf8")).replace(/(href|src)="(styles\.css|lang\.js|main\.js)"/g, (_, kind, file) => `${kind}="${file}?v=${versions[file]}"`);
  await writeFile(new URL(name, to), html);
}
console.log("preview/ is ready");
