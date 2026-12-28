// Receives an application from the form and emails it to the organisers through Resend.
// Settings come from environment variables, see .env.example.
//
// Answers with JSON: 200 sent, 400 not JSON, 413 too large, 422 a problem per field in "fields",
// 502 Resend failed, 503 settings missing. main.js shows the applicant what went wrong.
// GitHub Pages can't run this file. Vercel does so by itself because it is in /api.

// Every form field, in the order of the email. "optional" fields may stay empty.
// The checks in site/main.js are for convenience; the ones here decide.

const FIELDS = {
  name: { label: "Name", max: 120, message: "Enter your name." },
  age: { label: "Age", max: 3, message: "Enter your age." },
  email: { label: "Email", max: 200, message: "Enter your email address." },
  phone: { label: "Telegram / WhatsApp", max: 30, message: "Enter your Telegram or WhatsApp number." },
  why: { label: "Why they want to join", max: 3000, message: "Tell us why you want to join." },
  done: { label: "What they have done so far", max: 3000, message: "Tell us what you’ve done so far." },
  bring: { label: "What value they can bring", max: 3000, message: "Tell us what value you can bring to the group." },
  source: { label: "How they found us", max: 60, message: "Choose how you found us." },
  inviter: { label: "Invited by", max: 120, optional: true },
  via: { label: "Got the invite through", max: 60, optional: true },
  detail: { label: "Found us at", max: 200, optional: true },
  questions: { label: "Questions for us", max: 2000, optional: true },
  language: { label: "Language they used", max: 20, optional: true },
  terms: { label: "Agreed to the Terms of Service", max: 3, message: "Agree to the Terms of Service to send your application." },
};

const json = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
});
const escape = (text) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const oneLine = (text) => text.replace(/[\r\n\t]+/g, " ");

// Returns the trimmed answers, plus an error message for every field that has a problem.
export function validate(body) {
  const values = {}, errors = {};
  for (const [key, rule] of Object.entries(FIELDS)) {
    const value = typeof body?.[key] === "string" ? body[key].trim() : "";
    if (!value && !rule.optional) errors[key] = rule.message;
    else if (value.length > rule.max) errors[key] = `Keep this under ${rule.max} characters.`;
    values[key] = value;
  }
  if (!errors.email && !/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]{2,}$/.test(values.email)) errors.email = "This address looks incomplete.";
  if (!errors.age && !(/^\d{2,3}$/.test(values.age) && values.age >= 18 && values.age <= 110)) errors.age = "You need to be 18 or older to join.";
  if (values.source === "Someone invited me") {
    if (values.inviter.length < 2) errors.inviter = "Enter the name of the person who invited you.";
    if (!values.via) errors.via = "Choose where you got the invite.";
  }
  const digits = values.phone.replace(/\D/g, "");
  if (!errors.phone && (!/^(\+|00)[\d\s().-]+$/.test(values.phone) || digits.length < 8 || digits.length > 17)) {
    errors.phone = "Check this number and start with your country code, like +597.";
  }
  return { values, errors };
}

// Builds the email. Everything an applicant typed goes through escape() before it enters the HTML.
export function compose(values) {
  const number = values.phone.replace(/\D/g, "").replace(/^00/, "");
  const rows = Object.entries(FIELDS).filter(([key]) => values[key]).map(([key, { label }]) => [label, values[key]]);
  const text = rows.map(([label, value]) => `${label}\n${value}`).join("\n\n") + `\n\nOpen Telegram: https://t.me/+${number}\nOpen WhatsApp: https://wa.me/${number}\n`;
  const html = `<div style="font:16px/1.5 Arial,sans-serif;color:#101012;max-width:640px">
<h1 style="font-size:22px;margin:0 0 20px">New application: ${escape(values.name)}</h1>
${rows.map(([label, value]) => `<p style="margin:0 0 18px"><b>${label}</b><br>${escape(value).replace(/\n/g, "<br>")}</p>`).join("\n")}
<p style="margin:26px 0 0"><a href="https://t.me/+${number}">Open Telegram</a> or <a href="https://wa.me/${number}">open WhatsApp</a>. Reply to this email to answer ${escape(values.name)} directly.</p></div>`;
  return { subject: `New application: ${oneLine(values.name)}`, text, html };
}

export async function POST(request) {
  if (Number(request.headers.get("content-length")) > 40_000) return json(413, { error: "too_large" });
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return json(400, { error: "bad_request" });

  // Bots fill the hidden field. They get a normal answer, and no email goes out.
  if (body.company_site) return json(200, { ok: true });

  const { values, errors } = validate(body);
  if (Object.keys(errors).length) return json(422, { error: "invalid", fields: errors });

  const { RESEND_API_KEY, MAIL_FROM, MAIL_TO } = process.env;
  if (!RESEND_API_KEY || !MAIL_FROM || !MAIL_TO) {
    console.error("Email is not set up: RESEND_API_KEY, MAIL_FROM and MAIL_TO are all needed.");
    return json(503, { error: "not_configured" });
  }

  const headers = { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" };
  // The same application sent twice, for example after a lost connection, arrives once.
  if (/^[\w-]{8,64}$/.test(body.requestId ?? "")) headers["Idempotency-Key"] = `application-${body.requestId}`;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST", headers, signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        from: MAIL_FROM, to: MAIL_TO.split(",").map((a) => a.trim()).filter(Boolean),
        reply_to: values.email, ...compose(values),
      }),
    });
    if (response.ok) return json(200, { ok: true });
    console.error("Resend refused the email:", response.status, (await response.text()).slice(0, 500));
  } catch (error) {
    console.error("Resend could not be reached:", error.message);
  }
  return json(502, { error: "not_sent" });
}
