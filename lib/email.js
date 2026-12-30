// Builds the email the administrator gets, as HTML and as plain text with the same content.
//
// Everything an applicant typed goes through escape() before it enters the HTML.
// The same application must always give exactly the same email, because Resend recognises a retry
// by that. So nothing in this file may depend on the current time or on chance.

import { createHash } from "node:crypto";
import { FIELDS, SOCIALS, TERMS_VERSION, phoneNumber, profileLink } from "./fields.js";

const SITE = "The Suriname Inner Circle";
const GROUPS = { applicant: "Applicant", socials: "Social media", answers: "Answers", referral: "Referral", consent: "Consent" };
const KEEP = 180 * 24 * 60 * 60 * 1000; // the Terms promise "within 6 months", which is never less than 181 days

const escape = (text) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const oneLine = (text) => text.replace(/\s+/g, " ");
const inParamaribo = (time, options) => new Intl.DateTimeFormat("en-GB", { timeZone: "America/Paramaribo", ...options }).format(time);
const day = (time) => inParamaribo(time, { day: "numeric", month: "long", year: "numeric" });

// A short code that people can read to each other, so without I, L, O and U. It comes from the id
// that the page makes, so an applicant who corrects an answer and sends again keeps the same one.
export function referenceFor(requestId) {
  const letters = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  const code = Array.from(createHash("sha256").update(requestId).digest().subarray(0, 8), (byte) => letters[byte % 32]).join("");
  return `SIC-${code.slice(0, 4)}-${code.slice(4)}`;
}

// Takes the answers from validate(). Returns the subject and both versions of the text.
export function compose(values, { reference, submittedAt }) {
  const number = phoneNumber(values.phone);
  const [user, domain] = values.email.split("@");
  const topic = values.language === "Dutch" ? `Je aanmelding bij ${SITE}` : `Your application to ${SITE}`;

  // How an answer looks in the email, where that isn't exactly what was typed.
  const shown = {
    ...values,
    phone: values.phone.replace(/[^\d+]/g, "") === `+${number}` ? values.phone : `${values.phone} (international: +${number})`,
    terms: `Yes, the version of ${TERMS_VERSION}, and confirmed being 18 or older`,
    consent: "Yes, including that they have Surinamese roots",
  };
  // Links to a known platform can be opened from the email. A website stays plain text, because it can be anything.
  for (const key of Object.keys(SOCIALS)) if (values[key]) shown[key] = profileLink(key, values[key]);
  const groups = Object.entries(GROUPS).map(([group, title]) => ({
    title,
    rows: Object.entries(FIELDS)
      .filter(([key, rule]) => rule.group === group && values[key])
      .map(([key, rule]) => ({ label: rule.label, value: shown[key], long: rule.lines, link: Boolean(SOCIALS[key]?.sites) })),
  })).filter(({ rows }) => rows.length);

  const content = {
    name: values.name,
    email: values.email,
    reference,
    sent: `${day(submittedAt)}, ${inParamaribo(submittedAt, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })} (Paramaribo time)`,
    groups,
    links: {
      Telegram: `https://t.me/+${number}`,
      WhatsApp: `https://wa.me/${number}`,
      Email: `mailto:${encodeURIComponent(user)}@${domain}?subject=${encodeURIComponent(`${topic} (${reference})`)}`,
    },
    notes: [
      `Reply to this email to answer ${values.name} directly.`,
      "The answers and any links in them come from the applicant. Check a link before you open it.",
      "Is this one spam? Delete it, but don’t report it as spam: after that, new applications may no longer reach this mailbox.",
      `The Terms promise to delete an application within 6 months if it isn’t admitted. In that case, delete this email by ${day(submittedAt.getTime() + KEEP)}, also from the bin.`,
    ],
  };
  return { subject: oneLine(`New application: ${values.name} (${reference})`), text: asText(content), html: asHtml(content) };
}

function asText({ email, reference, sent, groups, links, notes }) {
  const row = ({ label, value, long }) => (long ? `${label}:\n${value}\n` : `${label}: ${value}`);
  return [
    `${SITE}\nNew application ${reference}\nSubmitted ${sent}`,
    ...groups.map(({ title, rows }) => `${title.toUpperCase()}\n${rows.map(row).join("\n").trimEnd()}`),
    `CONTACT\nTelegram: ${links.Telegram}\nWhatsApp: ${links.WhatsApp}\nEmail: ${email}`,
    notes.join("\n"),
  ].join("\n\n") + "\n";
}

// Mail apps ignore stylesheets and most layout, so this is one table with the styles inline.
function asHtml({ name, reference, sent, groups, links, notes }) {
  const plain = "font-family:'Sofia Sans','Segoe UI',Helvetica,Arial,sans-serif", display = "font-family:Marcellus,Optima,'Palatino Linotype',Georgia,serif";
  const cell = (style, content) => `<tr><td style="padding:${style}">${content}</td></tr>`;
  const button = ([label, link]) => `<a href="${escape(link)}" style="display:inline-block;margin:0 8px 8px 0;padding:11px 20px;border-radius:6px;background:#d3a94c;${plain};font-size:16px;line-height:20px;font-weight:600;color:#101012;text-decoration:none">${label}</a>`;
  const heading = (title) => cell("12px 28px 14px", `<h2 style="margin:0;padding-top:20px;border-top:1px solid #d5d2cb;${display};font-size:21px;line-height:28px;font-weight:400;color:#101012">${title}</h2>`);
  const linked = (link) => `<a href="${escape(link)}" style="color:#101012">${escape(link)}</a>`;
  const row = ({ label, value, link }) => cell("0 28px 16px", `<p style="margin:0;${plain};font-size:14px;line-height:20px;color:#5c6067">${label}</p>
<p style="margin:0;${plain};font-size:16px;line-height:25px;color:#101012;word-break:break-word">${link ? linked(value) : escape(value).replace(/\n/g, "<br>")}</p>`);

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>New application ${reference}</title></head>
<body style="margin:0;padding:0;background:#f4f1eb">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f4f1eb"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="max-width:640px;text-align:left">
<tr><td bgcolor="#101012" style="padding:26px 28px 24px;border-bottom:3px solid #d3a94c">
<p style="margin:0 0 14px;${display};font-size:17px;line-height:22px;letter-spacing:.06em;color:#d3a94c">${SITE.toUpperCase()}</p>
<h1 style="margin:0 0 6px;${display};font-size:28px;line-height:34px;font-weight:400;color:#f4f1eb;word-break:break-word">${escape(name)}</h1>
<p style="margin:0;${plain};font-size:15px;line-height:22px;color:#a6abb2">New application <span style="color:#f4f1eb">${reference}</span><br>Submitted ${sent}</p>
</td></tr>
${cell("22px 28px 6px", Object.entries(links).map(button).join("\n"))}
${groups.map(({ title, rows }) => [heading(title), ...rows.map(row)].join("\n")).join("\n")}
<tr><td bgcolor="#f4f1eb" style="padding:20px 28px 12px">
${notes.map((note) => `<p style="margin:0 0 8px;${plain};font-size:14px;line-height:21px;color:#5c6067">${escape(note)}</p>`).join("\n")}
</td></tr>
</table>
</td></tr></table>
</body>
</html>`;
}
