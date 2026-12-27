// Receives an application from the form and emails it to the organisers through Resend.
// Settings come from environment variables, see .env.example.

const FIELDS = {
  name: { label: "Name", max: 120, message: "Enter your name." },
  email: { label: "Email", max: 200, message: "Enter your email address." },
  whatsapp: { label: "WhatsApp", max: 30, message: "Enter your WhatsApp number." },
  done: { label: "What they have done so far", max: 3000, message: "Tell us what you've done so far." },
  goals: { label: "Goals for the future", max: 3000, message: "Tell us your goals." },
  hope: { label: "What they hope to achieve in the group", max: 3000, message: "Tell us what you hope to achieve in the group." },
  source: { label: "How they found us", max: 60, message: "Choose how you found us." },
  detail: { label: "Who or where", max: 200, optional: true },
  questions: { label: "Questions for us", max: 2000, optional: true },
};

const json = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
});
const escape = (text) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const oneLine = (text) => text.replace(/[\r\n\t]+/g, " ");

export function validate(body) {
  const values = {}, errors = {};
  for (const [key, rule] of Object.entries(FIELDS)) {
    const value = typeof body?.[key] === "string" ? body[key].trim() : "";
    if (!value && !rule.optional) errors[key] = rule.message;
    else if (value.length > rule.max) errors[key] = `Keep this under ${rule.max} characters.`;
    values[key] = value;
  }
  if (!errors.email && !/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]{2,}$/.test(values.email)) errors.email = "This address looks incomplete.";
  const digits = values.whatsapp.replace(/\D/g, "");
  if (!errors.whatsapp && (!/^(\+|00)[\d\s().-]+$/.test(values.whatsapp) || digits.length < 8 || digits.length > 17)) {
    errors.whatsapp = "Check this number and start with your country code, like +597.";
  }
  return { values, errors };
}

export function compose(values) {
  const number = values.whatsapp.replace(/\D/g, "").replace(/^00/, "");
  const rows = Object.entries(FIELDS).filter(([key]) => values[key]).map(([key, { label }]) => [label, values[key]]);
  const text = rows.map(([label, value]) => `${label}\n${value}`).join("\n\n") + `\n\nOpen WhatsApp: https://wa.me/${number}\n`;
  const html = `<div style="font:16px/1.5 Arial,sans-serif;color:#101012;max-width:640px">
<h1 style="font-size:22px;margin:0 0 20px">New application: ${escape(values.name)}</h1>
${rows.map(([label, value]) => `<p style="margin:0 0 18px"><b>${label}</b><br>${escape(value).replace(/\n/g, "<br>")}</p>`).join("\n")}
<p style="margin:26px 0 0"><a href="https://wa.me/${number}">Open WhatsApp</a>. Reply to this email to answer ${escape(values.name)} directly.</p></div>`;
  return { subject: `New application: ${oneLine(values.name)}`, text, html };
}

export async function POST(request) {
  if (Number(request.headers.get("content-length")) > 40_000) return json(413, { error: "too_large" });
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return json(400, { error: "bad_request" });

  // Bots fill the hidden field, or send within a few seconds. They get a normal answer, and no email goes out.
  if (body.company_site || Number(body.seconds) < 4) return json(200, { ok: true });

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
