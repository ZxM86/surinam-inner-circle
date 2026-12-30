# How the form's function works

```
form in the browser  →  POST /api/apply on Cloudflare  →  Resend  →  the administrator's mailbox
site/main.js            worker.js, api/apply.js and lib/
```

There is no database, and there are no packages to install. An application exists only in memory while it's handled, and after that only in the email.

| File | What |
| - | - |
| `worker.js` | Gives Cloudflare's request to `api/apply.js` |
| `api/apply.js` | Takes the request and decides the answer |
| `lib/fields.js` | Every question with its rules, in one list |
| `lib/email.js` | Turns the answers into the email, as HTML and as plain text |
| `lib/resend.js` | Sends the email, and tries again when that's safe |
| `lib/limit.js` | Limits how often one visitor can send |
| `lib/settings.js` | Reads and checks the environment variables |

`wrangler.jsonc` sends only `/api/*` to the function. Cloudflare serves the files in `site/` itself, with the headers in `site/_headers`.

## What the page sends

JSON, with every value as text. The page sends the same English values in both languages.

| Name | Rule |
| - | - |
| `name` | Required, 2 to 120 characters, with at least one letter |
| `age` | Required, 18 to 110 |
| `email` | Required, a complete address, up to 200 characters |
| `phone` | Required, an international number that starts with `+` or `00` |
| `linkedin`, `instagram`, `facebook`, `tiktok`, `snapchat`, `x`, `youtube` | Optional, up to 200 characters. A username, or a link to that platform. The email always shows the full link |
| `website` | Optional, up to 200 characters. A web address |
| `why`, `done`, `bring` | Required, up to 3,000 characters each |
| `questions` | Optional, up to 2,000 characters |
| `source` | Required, one of the answers in the list |
| `inviter`, `via` | Required after "A member proposed me", and ignored otherwise |
| `detail` | Optional after "Somewhere else", and ignored otherwise |
| `terms`, `consent` | Exactly `yes` |
| `language` | `English` or `Dutch` |
| `leave_empty` | The spam trap, which people don't see. Has to stay empty |
| `requestId` | Made by the page. The same for every try from that page |
| `submittedAt` | When these exact answers were first sent. The same for every retry |

## What it answers

| Status | Body | What the page tells the applicant |
| - | - | - |
| 200 | `{ "ok": true, "reference": "SIC-7F3K-92QD" }` | It's in, with the reference number |
| 422 | `{ "error": "invalid", "fields": { "email": "…" } }` | A message at each of those fields |
| 429 | `{ "error": "too_many" }` and `Retry-After` | Wait ten minutes |
| 400, 403, 413, 415, 500, 502, 503 | `{ "error": "…" }` | Something went wrong on our side, try again in a few minutes |
| No answer at all | | Check your connection and send it again |

The applicant's answers stay in the form in every case but the first. The top of `api/apply.js` says what each status means.

## Why an application arrives once

Resend remembers an *idempotency key* for 24 hours. A second request with the same key and the same email gets the first answer again, and no second email goes out. Our key is the reference number plus a fingerprint (SHA-256) of the whole email.

- **The same answers again**, after a double click, a lost connection or an automatic retry, give the same email and so the same key. One email.
- **Corrected answers** give a different email with its own key. It goes out as a new email under the same reference number, so the administrator can see that it replaces the earlier one.

This only works while the same answers always give exactly the same email. So nothing in `lib/email.js` may depend on the current time or on chance, and that's why the page sends `submittedAt`. The function only believes that time when it's at most an hour old, and at most 5 minutes ahead for a clock that isn't exact. Otherwise it uses its own.

## When Resend is slow or refuses

One try may take 8 seconds and all tries together 25. It tries again after a timeout, a lost connection, an error on Resend's side (5xx) or "too many requests per second", and waits longer every time. It doesn't after a refusal that stays the same, like a wrong key or a used-up quota. The page waits 40 seconds, so it always hears our answer.

Resend accepts 10 requests a second. In a simulation of that limit, 60 applications in the same second all got through, the slowest after 14 seconds. Of 100, 95 did, and the other 5 were asked to try again.

## What email alone can't promise

- **"Sent" means that Resend accepted the email.** It can still bounce, arrive late or end up in spam, and nobody gets a warning.
- **After one permanent bounce or spam report, Resend skips that mailbox** for every new application, while it still accepts them. The weekly look in [setup.md](setup.md#every-week) is there for this.
- **On the free plan, 100 emails a day is the end.** After that the applicant hears that sending failed.
- **There is one copy.** Resend deletes its own after 30 days. An email that is deleted by mistake after that is gone.
- **A duplicate is still possible** in three cases: an applicant reloads the page and fills in everything again, corrects something after a try that did arrive, or sends again from a device with a wrong clock. In the last two the reference number is the same. A clock counts as wrong when it's more than 5 minutes ahead or an hour behind. The function then uses its own time, and the email shows that to the minute, so a second try in a later minute is a new email.

A database solves the first four. [administrators.md](administrators.md#more-administrators) says when that's worth it.

## Change or add a question

The comment above the form in `site/index.html` lists the places. `npm test` fails when the page and `lib/fields.js` don't agree, or when a translation is missing. When the Terms get a new date, change `TERMS_VERSION` in `lib/fields.js` too. The tests remind you.

## Tests

`npm test` needs no settings and never sends email: `tests/helpers.js` has a stand-in for Resend that follows its documented rules.

| File | What it checks |
| - | - |
| `site.test.js` | Both languages are complete, and the page, the function and `site/_headers` agree |
| `tests/form.test.js` | The real page script with the real function, in English and Dutch |
| `tests/apply.test.js` | The function as a whole: duplicates, many applicants at once, spam, failures, settings, logs |
| `tests/fields.test.js`, `email`, `resend`, `limit` | Each part by itself |

## On another host

`api/apply.js` exports a standard `POST(request)` that returns a `Response`, so it runs in most places. It needs three things from another host: the three settings in `process.env`, the headers from `site/_headers`, and the visitor's address. Change `visitor()` for that, because `cf-connecting-ip` only exists on Cloudflare. If visitors can choose the header it reads, they can get around the limit.
