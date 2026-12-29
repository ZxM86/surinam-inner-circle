# The Suriname Inner Circle

The landing page and application form. Plain HTML, CSS and JavaScript, plus one serverless function that emails each application to the organisers. There is no build step.

## Run it

Needs Node 22 or newer. There is nothing to install.

```sh
npm run dev     # http://localhost:3000
npm test        # checks the form, its function and both languages
```

Copy `.env.example` to `.env` to send real email while testing. Without it the form says that something went wrong on our side. The tests never send email.

## Where things are

| Path | What |
| - | - |
| `site/index.html` | All text and the form |
| `site/lang.js` | Dutch text, script messages in both languages, and the switch |
| `site/styles.css` | All styling. Colours and fonts are at the top |
| `site/main.js` | Network drawings and form |
| `api/apply.js` | Receives an application and answers the page |
| `lib/` | The parts of that function. The questions and their rules are in `lib/fields.js` |
| `site.test.js`, `tests/` | The tests |
| `docs/` | [Put it online](docs/setup.md), [how the function works](docs/backend.md), [security and privacy](docs/security.md), [working with applications](docs/administrators.md) |
| `#chat` in `site/index.html` | WhatsApp question box. Set the number in `data-number` |
| `site/terms.html`, `site/terms-nl.html` | Terms of Service in English and Dutch. Make every edit in both, and change the version date |
| `site/404.html` | Page for an address that doesn't exist |
| `tools/build_network.py` | Draws the network pictures |
| `brand/original/logo-official.jpg` | The official logo. `tools/cut_logo.py` makes every size for the site from it, without the text |
| `tools/share_image.html` | The picture that chat apps show with a link |
| `brand/`, `tools/build_logo.py` | Earlier logos, no longer on the site |
| `PRODUCT.md`, `DESIGN.md` | What the site is for, and the rules behind the look |

## Show it on GitHub Pages

For showing the site only. Pages can't run the form's function, so it gets the preview, whose form sends nothing.

1. In the repository, go to Settings > Pages and set Source to **GitHub Actions**.
2. Go to Actions > Preview on GitHub Pages > **Run workflow**.

After that, every push to `main` updates it. The repository has to be public, unless the account has a paid plan. When the real site is up, delete `.github/workflows/pages.yml` and turn Pages off.

## Languages

English is the default and is written in `site/index.html`. Dutch is in `site/lang.js` under the same keys (`data-t="key"` in the page). A link with `?lang=nl` opens the site in Dutch. `npm test` fails when a translation is missing.

**For the backend:** the form sends the same English values in both languages, for example `source: "A member proposed me"`. It also sends `language` ("English" or "Dutch"), so the administrator knows how to reply. For a 422 the page shows its own message in the visitor's language, so `fields` only needs the right keys. [docs/backend.md](docs/backend.md) lists everything the page sends and gets back.

## Put it online

[docs/setup.md](docs/setup.md) has every step for Resend, Vercel and its firewall, with the costs and what to do when something goes wrong. In short: verify a sending domain in Resend, set `RESEND_API_KEY`, `MAIL_FROM` and `MAIL_TO` in Vercel, add the firewall rule, and send a test in both languages.

## Good to know

- Applications exist only in email, and go to one mailbox that the organisers share. Nothing is stored in a database.
- "Sent" means that Resend accepted the email. Look in Resend every week for emails that didn't arrive ([docs/setup.md](docs/setup.md#every-week)).
- People decide who is admitted. The site never accepts, scores or invites anyone.
- Spam protection is a hidden field, a limit per visitor and Vercel's firewall.
- Keys and private addresses belong in environment variables, never in this repository. It's public.

## Working on it together

- Pull before you start. `main` goes straight to GitHub Pages, so use a branch and a pull request for anything you want reviewed first.
- Make one commit per change and say why in the message. That is what makes going back easy.
- Run `npm test` after every change to the form, `api/` or `lib/`. GitHub does the same for every pull request.
- The comment above the form in `site/index.html` lists the four places to change for a new question.

### Still open

- The real form isn't connected. It needs a domain, hosting and the settings under "Put it online".
- The Terms still have to say who is responsible for the information, and need a public contact address and a legal review. [docs/security.md](docs/security.md#privacy-for-the-organisers-to-decide) lists the points for it. The organisers also have to agree to what the Terms promise: 18 or older, 14 days to object, applications deleted within 6 months.
- The owner chose Cloudflare as the host, and the Terms say so. The function and [docs/setup.md](docs/setup.md) are still made for Vercel.
- When membership becomes paid, the site and both Terms pages have to change.

## Going back

Every step is its own commit. `git log --oneline` lists them, and `git revert <commit>` undoes one without losing the rest.
