# The Surinam Inner Circle

The landing page and application form. Plain HTML, CSS and JavaScript, plus one serverless function that emails each application. There is no build step.

## Run it

Needs Node 20.12 or newer. There is nothing to install.

```sh
npm run dev     # http://localhost:3000
npm test        # checks the form's function
```

Copy `.env.example` to `.env` to send real email while testing. Without it the form shows its "didn't go through" message.

## Where things are

| Path | What |
| - | - |
| `site/index.html` | All text and the form |
| `site/lang.js` | Dutch text, script messages in both languages, and the switch |
| `site/styles.css` | All styling. Colours and fonts are at the top |
| `site/main.js` | Network drawings and form |
| `api/apply.js` | Checks an application and emails it through Resend |
| `#chat` in `site/index.html` | WhatsApp question box. Set the number in `data-number` |
| `site/terms.html`, `site/terms-nl.html` | Terms of Service in English and Dutch. Make every edit in both, and change the version date |
| `tools/build_network.py` | Draws the network pictures |
| `brand/` | The original red logo and the gold versions |
| `tools/build_logo.py` | Makes the gold versions. Two constants set the colours |
| `PRODUCT.md`, `DESIGN.md` | What the site is for, and the rules behind the look |

## Show it on GitHub Pages

For showing the site only. Pages can't run the form's function, so it gets the preview, whose form sends nothing.

1. In the repository, go to Settings > Pages and set Source to **GitHub Actions**.
2. Go to Actions > Preview on GitHub Pages > **Run workflow**.

After that, every push to `main` updates it. The repository has to be public, unless the account has a paid plan. When the real site is up, delete `.github/workflows/pages.yml` and turn Pages off.

## Languages

English is the default and is written in `site/index.html`. Dutch is in `site/lang.js` under the same keys (`data-t="key"` in the page). A link with `?lang=nl` opens the site in Dutch. `npm test` fails when a translation is missing.

**For the backend:** the form sends the same English values in both languages, for example `source: "Someone invited me"`. It also sends `language` ("English" or "Dutch"), so the organisers know how to reply. For a 422 the page shows its own message in the visitor's language, so `fields` only needs the right keys.

The JSON that `POST /api/apply` receives: `name`, `age`, `email`, `phone`, `why`, `done`, `bring`, `source`, `inviter`, `via`, `detail`, `questions`, `terms`, `language`, `company_site` (spam trap) and `requestId`. All are strings.

## Put it online

1. Import this repository in Vercel. `vercel.json` has the settings.
2. In Resend, add and verify the site's domain.
3. In Vercel, set `RESEND_API_KEY`, `MAIL_FROM` and `MAIL_TO` (see `.env.example`), then redeploy.
4. In `site/index.html`, change `og:image` to the full address, like `https://your-domain.com/assets/og.png`. Chat apps need that to show the image.
5. Send one test application and check that every organiser gets it.

Another host works too. `api/apply.js` exports a standard `POST(request)` that returns a `Response`.

## Good to know

- Applications exist only in email. Nothing is stored in a database.
- Spam protection is a hidden field. If bots get through, add Cloudflare Turnstile or a rate limit on `/api/apply`.
- The Resend key belongs in environment variables, never in this repository.

## Working on it together

- Pull before you start. `main` goes straight to GitHub Pages, so use a branch and a pull request for anything you want reviewed first.
- Make one commit per change and say why in the message. That is what makes going back easy.
- Run `npm test` after every change to the form or `api/apply.js`.
- The comment above the form in `site/index.html` lists the four places to change for a new question.

### Still open

- The WhatsApp number for the chat isn't set (`data-number` on `#chat` in `site/index.html`). Until then the preview says so and the real site hides the chat.
- The real form isn't connected. It needs a domain, hosting and the settings under "Put it online".
- The Terms need a public contact address and a legal review. The organisers also have to agree to what the Terms promise: 18 or older, 14 days to object, applications deleted within 6 months.
- The client still has to confirm the name ("The Surinam Inner Circle" or "Suriname Inner Circle") and whether the spade stays as the logo.

## Going back

Every step is its own commit. `git log --oneline` lists them, and `git revert <commit>` undoes one without losing the rest.
