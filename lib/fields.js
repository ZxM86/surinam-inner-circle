// The questions on the form and the rules for every answer, in the order of the email.
// The checks in site/main.js help the applicant; the ones here decide. The tests fail when the
// page and this file stop agreeing.

// The date on both Terms pages. It goes into the email, so it's clear what the applicant agreed to.
export const TERMS_VERSION = "29 December 2026";

const PROPOSED = "A member proposed me", ELSEWHERE = "Somewhere else";
const NETWORKS = ["LinkedIn", "Instagram", "Facebook", "TikTok", "Snapchat", "X", "YouTube"];
const proposed = (values) => values.source === PROPOSED;
const elsewhere = (values) => values.source === ELSEWHERE;

const isName = (text) => text.length > 1 && /\p{L}/u.test(text);
const isAdult = (text) => /^\d{2,3}$/.test(text) && text >= 18 && text <= 110;

const ATOM = "[\\w!#$%&'*+/=?^`{|}~-]+", LABEL = "[a-z\\d](?:[a-z\\d-]{0,61}[a-z\\d])?";
const EMAIL = new RegExp(`^(?=.{1,64}@)${ATOM}(?:\\.${ATOM})*@(?:${LABEL}\\.)+[a-z][a-z\\d-]{0,61}[a-z\\d]$`, "i");
export const isEmail = (text) => EMAIL.test(text);

// The platforms an applicant can add. "sites" are the addresses a profile link may have, and "start"
// is what comes before a username.
export const SOCIALS = {
  linkedin: { label: "LinkedIn", sites: ["linkedin.com"], start: "https://www.linkedin.com/in/" },
  instagram: { label: "Instagram", sites: ["instagram.com"], start: "https://www.instagram.com/" },
  facebook: { label: "Facebook", sites: ["facebook.com", "fb.com"], start: "https://www.facebook.com/" },
  tiktok: { label: "TikTok", sites: ["tiktok.com"], start: "https://www.tiktok.com/@" },
  snapchat: { label: "Snapchat", sites: ["snapchat.com"], start: "https://www.snapchat.com/add/" },
  x: { label: "X", sites: ["x.com", "twitter.com"], start: "https://x.com/" },
  youtube: { label: "YouTube", sites: ["youtube.com", "youtu.be"], start: "https://www.youtube.com/@" },
  website: { label: "Website" },
};
const social = (key) => ({ label: SOCIALS[key].label, group: "socials", max: 200, optional: true, fits: (text) => profileLink(key, text) !== "", message: key === "website" ? "Enter a web address, like example.com." : "Enter a username, or the link to the profile." });

// max       longest answer, the same as maxlength in the page
// optional  may stay empty
// lines     may have more than one line
// options   has to be one of these
// fits      has to pass this check
// when      only counts after a certain answer, and is left out otherwise
export const FIELDS = {
  name: { label: "Full name", group: "applicant", max: 120, fits: isName, message: "Enter your name." },
  age: { label: "Age", group: "applicant", max: 3, fits: isAdult, message: "You need to be 18 or older to join." },
  email: { label: "Email", group: "applicant", max: 200, fits: isEmail, message: "Enter a complete email address." },
  phone: { label: "WhatsApp", group: "applicant", max: 30, fits: (text) => phoneNumber(text) !== "", message: "Enter your number with its country code, like +597." },
  language: { label: "Preferred language", group: "applicant", options: ["English", "Dutch"], message: "Choose English or Dutch." },

  ...Object.fromEntries(Object.keys(SOCIALS).map((key) => [key, social(key)])),

  why: { label: "Why they want to join", group: "answers", max: 3000, lines: true, message: "Tell us why you want to join." },
  done: { label: "What they have done so far", group: "answers", max: 3000, lines: true, message: "Tell us what you’ve done so far." },
  bring: { label: "What value they can bring", group: "answers", max: 3000, lines: true, message: "Tell us what value you can bring to the group." },
  questions: { label: "Questions for us", group: "answers", max: 2000, lines: true, optional: true },

  source: { label: "How they found us", group: "referral", options: [PROPOSED, ...NETWORKS, ELSEWHERE], message: "Choose how you found us." },
  inviter: { label: "Proposed by", group: "referral", max: 120, when: proposed, fits: isName, message: "Enter the name of the member who proposed you." },
  via: { label: "In touch through", group: "referral", when: proposed, options: [...NETWORKS, "WhatsApp or Telegram", "In person", ELSEWHERE], message: "Choose where you’re in touch with this member." },
  detail: { label: "Found us at", group: "referral", max: 200, when: elsewhere, optional: true },

  terms: { label: "Agreed to the Terms of Service", group: "consent", options: ["yes"], message: "Agree to the Terms of Service to send your application." },
  consent: { label: "Permission to use their information", group: "consent", options: ["yes"], message: "Give your permission to send your application." },
};

// The number as wa.me and t.me need it: country code first, digits only. An empty string when it
// can't be a phone number. Many people write the 0 they dial at home, as in "+31 (0)6 1234 5678" or
// "+31 06 1234 5678". It isn't part of the international number, and with it the links don't work.
export function phoneNumber(text) {
  if (!/^(\+|00)[\d\s().-]+$/.test(text)) return "";
  const digits = text.replace("(0)", "").replace(/\D/g, "").replace(/^00/, "").replace(/^(31|32|33|44|49|594|597)0/, "$1");
  // Suriname has 6 digits for landlines and 7 for mobiles. Anywhere else, 15 in total is the most.
  return /^(597\d{6,7}|(?!597)[1-9]\d{7,14})$/.test(digits) ? digits : "";
}

// The full link to a profile, from a username or a link. An empty string when it can't be one. A link
// has to go to the platform itself, so that "LinkedIn" in the email never opens another website.
// Everything after "?" is dropped, because apps add tracking there. Only old Facebook links need it.
export function profileLink(key, text) {
  const { sites, start } = SOCIALS[key];
  const isSite = (host) => sites.some((site) => host === site || host.endsWith(`.${site}`));
  if (sites && !isSite(text.toLowerCase()) && /^@?[\p{L}\p{N}._-]{2,100}$/u.test(text)) return start + encodeURIComponent(text.replace("@", ""));
  if (!/^(https?:\/\/)?([a-z\d-]+\.)+[a-z][a-z\d-]*[a-z\d](:\d+)?([/?#]\S*)?$/i.test(text)) return "";
  const address = /^https?:/i.test(text) ? text : `https://${text}`;
  if (!URL.canParse(address)) return "";
  const url = new URL(address);
  if (!sites) return url.href;
  if (!isSite(url.hostname) || !/^\/[^/]/.test(url.pathname)) return "";
  const id = key === "facebook" && url.searchParams.get("id");
  return `https://${url.hostname}${url.pathname}${id ? `?id=${encodeURIComponent(id)}` : ""}`;
}

// Takes out what nobody can see: control characters, and marks that hide text or turn it around in
// a mail app. The two joiners (200c and 200d) stay, because emoji and some scripts need them.
const HIDDEN = /(?![\n\u200c\u200d])[\p{Cc}\p{Cf}\p{Cs}]/gu;

function clean(answer, lines) {
  if (typeof answer !== "string") return "";
  const text = answer.replace(/\r\n?|[\u2028\u2029]/g, "\n").replace(/\t/g, " ");
  return (lines ? text : text.replace(/\s+/g, " ")).replace(HIDDEN, "").trim();
}

// Returns the cleaned answers, and a message for every one that has a problem. Anything else in
// the body is ignored.
export function validate(body) {
  const values = {}, errors = {};
  for (const [key, rule] of Object.entries(FIELDS)) {
    const asked = !rule.when || rule.when(values);
    const value = values[key] = asked ? clean(body[key], rule.lines) : "";
    if (!asked || (!value && rule.optional)) continue;
    if (!value) errors[key] = rule.message;
    else if (value.length > rule.max) errors[key] = `Use ${rule.max} characters or fewer.`;
    else if (rule.options && !rule.options.includes(value)) errors[key] = rule.message;
    else if (rule.fits && !rule.fits(value)) errors[key] = rule.message;
  }
  return { values, errors };
}
