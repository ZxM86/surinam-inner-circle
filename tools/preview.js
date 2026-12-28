// Copies the site to preview/ for showing it before the form is connected,
// as a Claude artifact or on GitHub Pages. The form shows every step, but sends nothing.
// SITE_URL, when set, is the preview's address. Chat apps need it to show the share image.
// Without it this is the build for Claude, where the Terms open from the GitHub Pages copy.
import { cp, readFile, rm, writeFile } from "node:fs/promises";

const from = new URL("../site/", import.meta.url), to = new URL("../preview/", import.meta.url);
const site = process.env.SITE_URL?.replace(/\/$/, "");
await rm(to, { recursive: true, force: true });
await cp(from, to, { recursive: true });

const about = "Landing page of The Surinam Inner Circle, a vetted global network of Surinamese entrepreneurs, builders and operators. It explains who the group is for and how to join, and has an application form. Black ground, gold and white type, and a fine line drawing of equal points on a circle, all linked.";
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
for (const name of ["terms.html", "terms-nl.html"]) {
  const terms = (await readFile(new URL(name, from), "utf8")).replace('<link rel="icon"', '<meta name="robots" content="noindex">\n<link rel="icon"');
  await writeFile(new URL(name, to), terms);
}
console.log("preview/ is ready");
