# Working with applications

For the organisers. Every application is one email in the mailbox they share, and every decision is made by a person. The site never admits, scores or invites anyone.

## An application comes in

1. Read it. The buttons at the top open a chat with the applicant in Telegram or WhatsApp (applicants give their WhatsApp number, which isn't always on Telegram), and Reply answers by email. The email says which language they prefer.
2. Give the email a label for where it stands: **Pending**, **Under review**, **Approved**, **Rejected** or **Added to Telegram**. Add a second label with your name before you contact the applicant, so nobody else does the same.
3. Check who it is before you admit anyone. The form can't know whether a name, number or proposal is real. Ask the member who is named.
4. Approved? Add the person to the Telegram group by hand, with their phone number. Some people don't allow that in their privacy settings. Send them a personal invite link then.

Good to know:

- **The same reference number twice** is one applicant who corrected something or sent it again. The newest email counts.
- **Be careful with links and files** in an application. Anyone can fill in the form, also someone who is after your password.
- **Never report an application as spam.** Delete it instead. After a spam report, new applications may no longer reach this mailbox, and nobody gets a warning.

## What the Terms promise

- **Not admitted:** delete the application within 6 months. Every email ends with the last date. Empty the bin too, and delete chats and notes about that person.
- **Admitted:** delete it within 6 months after the membership ends.
- **Someone asks to see, correct or delete their information:** they write to privacy@surinameinnercircle.com, which arrives in the shared mailbox. Search that mailbox for their email address and their number.
- Only the organisers may read applications. Don't forward them, and don't put them in a chat with other people.
- **You can use Claude to help read applications,** because the Terms name it. A person makes every decision. In Claude's privacy settings, turn off using chats to improve its models, and delete the chat when you delete the application. Don't use another AI assistant: the Terms don't name it.

A reminder every month to delete what's too old keeps this doable.

## More administrators

First choose how to work together, and only then who gets access. Sending every application to several people looks simple, but then nobody knows who handles it, and every mailbox has a copy that must be deleted on time.

| | 1. One shared mailbox | 2. A database | 3. Our own dashboard |
| - | - | - | - |
| How it works | Everyone opens the same mailbox. Labels show the status, and one adds who is handling it | The function saves the application first and then sends the email. A table holds the status and the reviewer | A site with a login on top of that database |
| Two people taking the same applicant | Unlikely with a label or an assignment, not impossible | Can't happen | Can't happen |
| Email that doesn't arrive | Only seen by looking in Resend | Nothing is lost, because the table has it | Nothing is lost |
| Deleting after 6 months | By hand | Automatic | Automatic |
| What it adds to maintain | Nothing | A database, a second secret, backups and a deletion job | All of that, plus logins, roles, a history of changes and security updates |
| Risk | One mailbox to protect | Personal information in one more place | A site on the internet that opens every application |
| Costs a month | $0 to $8.40 a person | [$0](https://neon.com/pricing) to about $25 | The same, plus the time to build and look after it |

**Our advice:**

1. **Now: one mailbox that the organisers share,** with the labels above. A normal Gmail account can be [shared with up to 10 people](https://support.google.com/mail/answer/138350) without giving away the password. With Google Workspace, a [Collaborative Inbox](https://support.google.com/a/answer/167430) can assign each application to one person. `MAIL_TO` and the code stay the same when someone joins or leaves.
2. **A database when one of these happens:** a third reviewer, applications that get forgotten or handled twice, more than about 20 a week, or a need for numbers and automatic deletion. A ready-made table with logins, like Airtable, can be the screen for it. That's one more company that holds the information, so it belongs in the Terms.
3. **Our own dashboard only when that table isn't enough.** It's the most work, and the most attractive target.

### If it becomes a database

One table is enough. The reference number already exists, so older emails can be added.

```sql
create table applications (
  reference    text primary key,
  submitted_at timestamptz not null,
  answers      jsonb not null,
  status       text not null default 'pending'
               check (status in ('pending', 'under_review', 'approved', 'rejected', 'added_to_telegram')),
  reviewer     text,
  delete_after date not null
);

-- Two reviewers click at the same moment: only one of them gets a row back.
update applications set status = 'under_review', reviewer = $1
where reference = $2 and status = 'pending'
returning *;
```

In `api/apply.js`, the only change is to save the application before `sendEmail()`. The form can then say "sent" as soon as it's saved.
