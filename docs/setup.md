# Put the form online

Do the steps in this order. Until everything is right, the form tells applicants that sending failed and keeps their answers, so a half-finished setup doesn't lose anything.

You need a domain, a Cloudflare account, a Resend account, one mailbox, and the owner of this GitHub repository for steps 3 and 5. Cloudflare hosts the site and the form. The domain can be registered anywhere, like Squarespace. `your-domain.com` stands for the real domain everywhere below.

**No domain yet?** You can already try the whole form. Make the Resend account with the address of the shared mailbox, and skip the parts about the domain. Set `workers_dev` to `true` in `wrangler.jsonc`, because the site has no address without it. In step 3, use `The Suriname Inner Circle <onboarding@resend.dev>` for `MAIL_FROM`. Resend [delivers from that address only to the account's own address](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain), so `MAIL_TO` has to be exactly the same one. This is for testing, not for the real launch.

## Buying the domain

- **Use an account that belongs to the group,** with two-step verification, and let two organisers have access to it. Whoever has this account controls the website and its email.
- **Turn on automatic renewal and WHOIS privacy.** Without privacy, the owner's name and address can become public.
- **Confirm the owner's email address** when the registrar asks for it. Until that's done, the domain can be taken offline.
- **Let Cloudflare manage the DNS.** In Cloudflare, add the domain on the Free plan. It gives you two nameservers. At Squarespace, open the domain and choose **DNS > Domain Nameservers > Use Custom Nameservers**, and paste both. It can take a day.
- **Does the domain already have email or a website?** Check first that Cloudflare copied every record. The records at Squarespace stop counting after the change.

## 1. The shared mailbox

Every application goes to one address, and all organisers open that same mailbox. Make it a role address that can change hands, like `applications@your-domain.com`, and not someone's personal mail.

- **Make it a real mailbox.** A free Gmail account made for this works, and so does a mailbox on your own domain. An alias or a forwarding address has no inbox to share.
- **Give every organiser access with their own login,** and keep the password to one person. In Gmail that's under **Settings > See all settings > Accounts and Import > Grant access to your account**, on a computer. The invitation expires after a week. With Google Workspace, every organiser needs an account in the same organisation. [Google explains every step](https://support.google.com/mail/answer/138350).
- **Keep applications out of the spam folder.** In Gmail, make a filter for mail from `apply@mail.your-domain.com` and choose **Never send it to Spam**. A new domain has no reputation yet.
- **Turn on two-step verification** for this mailbox and for every account that can open it. It holds every application.
- **Applicants see who answers.** Gmail shows the address of the organiser who replies. In Google Workspace the administrator can choose to [show only the shared address](https://support.google.com/a/answer/7223765).
- **Agree on who looks, and when.** Gmail's phone app has no notification settings for a mailbox that someone else shared.

## 2. Resend

1. **Domains > Add domain.** Use a subdomain, like `mail.your-domain.com`. If something goes wrong with its reputation, the main domain doesn't suffer. Any region works, and Resend stores its data in the United States whichever you choose.
2. Click **Sign in to Cloudflare**, and Resend adds the DNS records (SPF and DKIM) itself. Wait until the status is **Verified**.
3. Leave open and click tracking off, which is the default. It would change the links in the email and tell Resend when an application is read.
4. If the domain has no DMARC record yet, add one: name `_dmarc.your-domain.com`, type TXT, value `v=DMARC1; p=none; rua=mailto:you@your-domain.com`. When the reports look good for a few weeks, change `none` to `quarantine`. The reports need a mailbox on your own domain. If there is none, leave out `; rua=…`.
5. **API keys > Create API key.** Permission **Sending access**, and only for this domain. Copy it straight into Cloudflare in the next step, because Resend shows it once.

## 3. Cloudflare

1. The owner of the GitHub repository goes to **Workers & Pages > Create application > Import a repository** and chooses this one. Leave the build command empty and the deploy command on `npx wrangler deploy`. `wrangler.jsonc` has the other settings.
2. The site has no address until you add the domain. Cloudflare can also give it one that ends in `workers.dev`, but the firewall in step 4 doesn't protect that one. `"workers_dev": false` in `wrangler.jsonc` keeps it off. Don't remove that line: the next deploy would turn the address on, even if someone turned it off in Cloudflare.
3. In the Worker, go to **Settings > Variables & Secrets** and add these for production. Choose the type **Secret** for all three: a new version of the site removes plain variables that aren't in `wrangler.jsonc`.

   | Name | Value |
   | - | - |
   | `RESEND_API_KEY` | `re_xxxxxxxxxxxx` |
   | `MAIL_FROM` | `The Suriname Inner Circle <apply@mail.your-domain.com>`, without quotes |
   | `MAIL_TO` | `applications@your-domain.com`, one address |

4. Under **Domains** (or **Settings > Domains & Routes**), add the domain as a custom domain, with and without `www`. Cloudflare makes the DNS records and the certificate for HTTPS.
5. Open the domain, go to **SSL/TLS > Edge Certificates** and turn on **Always Use HTTPS**. Without it, `http://` opens the site without encryption.
6. In `site/index.html`, change `og:image` to the full address, like `https://your-domain.com/assets/og.png`. Chat apps need that to show the image, and WhatsApp skips a large one, so keep it under 300 KB.

Leave **Bot Fight Mode** and **Web Analytics** off. Both add a script to the pages, which our security policy blocks, and the Terms don't mention them.

## 4. Cloudflare's firewall

The function stops an address after 20 applications in 10 minutes, but Cloudflare runs many copies of it and each counts for itself. The firewall counts for a whole location, and stops requests before they reach the function.

1. Open the domain, then **Security > Security rules > Create rule > Rate limiting rules**. Name it `Limit applications`.
2. When **URI Path** equals `/api/apply`.
3. Count per **IP**, **10 requests** in **10 seconds**, then **Block**. The Free plan has one rule and only this period.

During a real attack, turn on **Under Attack mode**. Every visitor then gets a short browser check first. Someone who already has the form open can't send it until they reload the page, and loses their answers, so don't leave it on for longer than needed.

At an event where many people apply over one Wi-Fi network, raise `max` in `api/apply.js` for that day.

## 5. GitHub

Cloudflare puts every push to `main` online. In **Settings > Rules > Rulesets**, the owner can add a rule for `main`: require a pull request with one approval, require the **Tests** checks to pass, and block force pushes.

## 6. Test it

Send one application in English and one in Dutch, at least one of them from a phone. Then check:

- [ ] Both arrive in the inbox, not in spam, and once, also after a double click on the button.
- [ ] Every organiser can open them in the shared mailbox, with their own login.
- [ ] The reference number and the time (Paramaribo) match what you saw on the page.
- [ ] Reply goes to the applicant. The Telegram and WhatsApp buttons open the right person.
- [ ] The email's original source says `dkim=pass` and `dmarc=pass`.
- [ ] **Observability** in the Worker shows `"event":"sent"`, without a name or an address.
- [ ] The address opens with and without `www`, and `http://` goes to `https://`.
- [ ] The address that ends in `workers.dev` doesn't open the site.
- [ ] A link to the site in WhatsApp and Telegram shows the title and the image.

Nothing arrived? Look in Resend under **Emails**. If it says **Bounced**, `MAIL_TO` was wrong: correct it, and remove the address from **Emails > Suppressions** if it's listed there.

## Every week

In Resend, open **Emails** and look for **Bounced** and **Suppressed**. Those applications didn't reach the mailbox, although the applicant was told that they were sent. Resend keeps emails for 30 days, so with a weekly look nothing gets lost.

A mailbox gets suppressed after one permanent bounce or one spam report. Resend then skips it for every new application until someone removes it from the list.

## Change who gets the applications

**An organiser joins or leaves:** give or remove their access to the mailbox, as in step 1. Nothing changes in Cloudflare.

**Another address:** change `MAIL_TO` in Cloudflare and send a test. Nothing in the code changes.

The form refuses to send when `MAIL_TO` has more than one address, so that applications don't go to more mailboxes by accident. To allow it, raise `MOST_RECIPIENTS` in `lib/settings.js` and separate the addresses with commas. Every address counts as an email in Resend's limits, and everyone sees the other addresses.

## If a key leaks

Remove it in Resend under **API keys**, create a new one, and change it in Cloudflare.

## What it costs

Prices in US dollars before tax, checked on 28 December 2026.

| | To start | When it grows |
| - | - | - |
| [Cloudflare Workers](https://developers.cloudflare.com/workers/platform/pricing/) | $0, up to 100,000 form requests a day. Pages are free | $5 a month |
| [Resend](https://resend.com/docs/knowledge-base/what-is-resend-pricing) | $0, up to 100 emails a day and 3,000 a month | $20 a month for 50,000, without a daily limit |
| Firewall rule | $0 | $0 |
| Mailbox | $0 with an existing one | [$7 to $8.40](https://support.google.com/a/answer/15400543) a month per person for Google Workspace |
| **Together, a month** | **$0** | **about $25 to $35** |

The domain comes on top, usually $10 to $20 a year.

## When something goes wrong

**Observability** in the Worker has one line per event. They never hold personal information, only the reference number.

| `event` | What it means | What to do |
| - | - | - |
| `sent` | Resend accepted the email | Nothing. Search for the `id` in Resend to see if it arrived |
| `not_sent`, `401` or `403` | The key is wrong, or the domain isn't verified | Check steps 2 and 3 |
| `not_sent`, `daily_quota_exceeded` | 100 emails today. It resets at 21:00 in Paramaribo | Go to Resend Pro if it happens more often |
| `not_sent`, `timeout`, `unreachable` or `500` | Resend has a problem | Look at [Resend's status page](https://resend-status.com). Applicants can try again |
| `not_configured` | A setting is missing or wrong. `problem` says which | Correct it in Cloudflare |
| `too_many` | One address reached the limit | Nothing, unless it's an event (step 4) |
| `spam_trap` | A bot filled in the hidden field | Nothing |
| `unexpected_error` | A mistake in the code | Run `npm test`, and look at the last change |
