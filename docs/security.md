# Security and privacy

A review of the form and its function, on 28 December 2026. It lowers the known risks and doesn't prove that the form is secure. Nobody from outside has tested it, and it hasn't run on Vercel yet.

## What was wrong and is fixed

Tried out on the earlier version of `api/apply.js`, with a stand-in for Resend. None of it was online: the public preview sends nothing.

| | Problem | What could happen | Now |
| - | - | - | - |
| **High** | The hidden spam trap was called `company_site`. Chrome recognises names with "company" and can fill them in by itself | A real applicant reads that the application is in, while it was thrown away as spam. We didn't see it happen, but the name fits the pattern in Chromium's source code | A name that browsers don't recognise, and a test that keeps it that way |
| **High** | No limit. 200 applications in a row from one address gave 200 emails | A flooded mailbox, and Resend's 100 emails a day used up, so everyone else is refused | A limit per address in the function, and a firewall rule in [setup.md](setup.md#4-vercels-firewall) |
| **Medium** | The function accepted `terms: "no"` | An application without permission to use the information | Only an explicit yes counts, and the email names the version of the Terms |
| **Medium** | Other websites could send applications through their visitors | Spam from thousands of innocent addresses | Requests from other websites and other content types are refused |
| **Medium** | A corrected application used the key of the first try | Resend refuses that, so the applicant was stuck until they reloaded the page and lost their answers | Every version of the answers has its own key |
| **Medium** | One refusal by Resend was final, also when it was only busy | Applications failed when several people applied in the same second | It waits and tries again, up to 25 seconds |
| **Medium** | Resend's error message went to the log as it was | Private email addresses in Vercel's logs | Only an error code and the reference number |
| **Medium** | Only the size that the sender claimed was checked | A large request was read completely before it was refused | It stops reading at 50 kB |
| **Low** | Made-up answers for the dropdowns and the language were accepted | Misleading text in the email, like an inviter for someone who wasn't invited | Only the answers on the form are accepted |
| **Low** | Invisible characters stayed in the answers | A name or link that looks different from what it is | They're removed |
| **Low** | Numbers like `+31 (0)6 1234 5678` gave a link to the wrong number | The administrator reaches nobody, or someone else | The number is corrected, and the email shows both |
| **Low** | The security policy allowed inline styles and more sources than the site uses | Less protection if a mistake gets into a page later | Only the site's own files, and no inline code |
| **Low** | Several addresses in `MAIL_TO` worked without a warning | Applications in more mailboxes than intended | One address, unless someone changes it on purpose |

Already right in the earlier version: typed text was escaped in the email, the settings came from environment variables, `.gitignore` covers `.env`, and there are no packages that can bring in a problem. We searched the whole Git history and found no keys or private addresses.

## What is still a risk

| | Risk | What helps |
| - | - | - |
| **High until it's set** | The firewall rule doesn't exist by itself. Without it, only the function counts, and each copy of it counts for itself | [setup.md, step 4](setup.md#4-vercels-firewall) |
| **High until it's set** | `main` isn't protected. Once Vercel is connected, one push by anyone with write access changes the live form | [setup.md, step 5](setup.md#5-github) |
| **Medium** | The mailbox bounces or gets suppressed, and applications go missing while applicants read "sent" | [A weekly look](setup.md#every-week) in Resend, and later a database |
| **Medium** | Someone with many addresses can still use up the 100 emails of a day | Bot Protection, Attack Mode, or Resend Pro |
| **Medium** | Whoever gets into the mailbox can read every application | Two-step verification, and deleting on time |
| **Medium** | Names, numbers and invitations can be false. The form doesn't check who owns them | The administrator checks before admitting anyone |
| **Low** | A link in an application can be a trap for the administrator | The email warns about it. Mail apps can make a typed web address clickable by themselves |
| **Low** | The hidden field only stops simple bots | Bot Protection |

**Cloudflare Turnstile** isn't used. It works and is free, but it loads another company's script for every visitor, needs two more settings and exceptions in the security policy, and has to be in the Terms. Vercel's Bot Protection does the same job without that. If the site ever moves to another host, Turnstile is the right choice.

**A confirmation email to the applicant** isn't sent, on purpose. Anyone could then use the form to send our email to strangers. The page shows the reference number instead.

## Privacy: for the organisers to decide

The code can't solve these. Most belong in the legal review of the Terms. This isn't legal advice.

1. **There is no contact address.** The Terms say that applicants can reply to the message they received, but the site doesn't send one. Someone who wants their information deleted has nowhere to go. The Terms also don't say which person or organisation is responsible.
2. **"Your information is secure"**, above the form, promises more than anyone can. "Your information is sent over an encrypted connection" is true.
3. **The services aren't named.** Vercel handles every application. Resend stores the whole email in the United States for 30 days, also after the administrator deleted it.
4. **One checkbox covers three things:** being 18 or older, the Terms, and permission to use the information. EU law wants permission to be clearly separate from the rest, and part of the applicants will live there.
5. **Deleting within 6 months is manual.** Every email shows the date, but nothing checks that it happens.
6. **The inviter's name** is information about someone who didn't fill in the form.
7. **Internet addresses** are used for the limit. The function keeps them in memory only, and Vercel has them in its own logs. The Terms don't mention that.

What the code does: it stores nothing, logs no personal information, sends to one mailbox, and uses no cookies or tracking.

## Rules for this repository

It's public, so everyone can read it.

- Never commit a key or a private address. `.env` stays on your own computer.
- Never log what an applicant typed, an internet address or an error message from Resend.
- Everything an applicant typed goes through `escape()` in `lib/email.js` before it enters the HTML.
- New server files go in `lib/`, because every file in `api/` gets a public address. A test checks that.
- Did a key leak? See [setup.md](setup.md#if-a-key-leaks).
