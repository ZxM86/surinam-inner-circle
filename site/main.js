/*
  Behaviour of the landing page. No libraries and no build step.
  All visible text comes from index.html and lang.js, which loads first.

  1. Helpers
  2. Hero          draws the linked points on #links
  3. About         clears the noise on #field while you scroll
  4. Application   checks the form and sends it to /api/apply
  5. Chat          turns a question into a WhatsApp message

  Each part is in its own { } block, so its names stay out of the others.
  People who ask for reduced motion get still pictures: check "still.matches" before you animate.
*/
"use strict";

const $ = (selector) => document.querySelector(selector);
const still = matchMedia("(prefers-reduced-motion: reduce)");

const TAU = Math.PI * 2;
const GOLD = "211, 169, 76", SILVER = "166, 171, 178";
const clamp = (t) => Math.min(1, Math.max(0, t));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => 1 - (1 - clamp(t)) ** 3;

// Keeps a canvas sharp at its shown size, and calls back after every change.
function fit(canvas, changed) {
  const ctx = canvas.getContext("2d");
  const watcher = new ResizeObserver(() => {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = canvas.clientWidth * ratio;
    canvas.height = canvas.clientHeight * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    changed(canvas.clientWidth, canvas.clientHeight);
  });
  watcher.observe(canvas);
  return ctx;
}

/* ---------- Hero: equal points, linked so that they form an inner circle ---------- */

{
  const canvas = $("#links");
  const DRAW = 1100, SPREAD = 1300; // how long one link takes, and how long until the last one starts
  const LIGHT = 2600, EVERY = 900;  // how long a new connection glows, and how often one starts
  let width = 0, height = 0, start = null, running = false, seen = true;
  let room = 0; // the inner circle is at least this big, so that no text touches a line

  // Finds the corner of the hero text that is furthest from the middle.
  function measure() {
    const box = canvas.getBoundingClientRect();
    const cx = box.left + box.width / 2, cy = box.top + box.height / 2;
    const text = document.createRange();
    room = 0;
    for (const part of $(".inside").children) {
      text.selectNodeContents(part);
      for (const line of text.getClientRects()) {
        const x = Math.max(Math.abs(line.left - cx), Math.abs(line.right - cx));
        // The letters fill about two thirds of their line box.
        const trim = line.height * 0.16;
        const y = Math.max(Math.abs(line.top + trim - cy), Math.abs(line.bottom - trim - cy));
        room = Math.max(room, Math.hypot(x, y) + 14);
      }
    }
  }

  const ctx = fit(canvas, (w, h) => {
    width = w;
    height = h;
    measure();
    if (still.matches) paint(Infinity);
    else if (start !== null) paint(performance.now() - start);
  });
  document.addEventListener("lang", () => { measure(); if (still.matches) paint(Infinity); });
  document.fonts.ready.then(() => { measure(); if (still.matches) paint(Infinity); });

  // n points on a circle. Each one links to the point "step" places on (this forms the inner
  // circle) and to the one "inner" places on (the fainter outer band).
  // The inner circle has a radius of: radius * cos(step / n * PI).
  function shape() {
    // A wide screen shows the points at its sides, a phone shows them above and below.
    const wide = width > height * 1.05;
    const n = wide ? 84 : 60;
    const step = wide ? 26 : 16;
    const radius = wide ? Math.min(width * 0.475, 1000) : Math.min(height * 0.475, width * 1.02);
    return { n, step, inner: wide ? 17 : 10, radius: Math.max(radius, room / Math.cos((step / n) * Math.PI)) };
  }

  // Draws one frame. time = milliseconds since the start, Infinity = the finished picture.
  function paint(time) {
    const { n, step, inner, radius } = shape();
    const cx = width / 2, cy = height / 2;
    const turn = still.matches ? 0 : scrollY * 0.0006 + (Number.isFinite(time) ? time * 0.000008 : 0);
    const at = (i) => {
      const angle = (i / n) * TAU - TAU / 4 + turn;
      return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius];
    };
    const begun = (i) => ease((time - (i / n) * SPREAD) / DRAW);

    ctx.clearRect(0, 0, width, height);
    const link = (i, by, colour, alpha, line) => {
      const [x, y] = at(i), [u, v] = at(i + by), t = begun(i);
      if (t <= 0) return;
      ctx.strokeStyle = `rgba(${colour}, ${alpha})`;
      ctx.lineWidth = line;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(mix(x, u, t), mix(y, v, t));
      ctx.stroke();
    };
    for (let i = 0; i < n; i++) link(i, inner, SILVER, 0.13, 1);
    for (let i = 0; i < n; i++) link(i, step, SILVER, 0.3, 1);

    // New connections light up one after another, each at a different place.
    const glowing = [];
    if (still.matches) [3, 17, 31, 44, 55].forEach((i) => glowing.push([i, 0.9]));
    else {
      const age = time - SPREAD - DRAW * 0.6;
      for (let k = Math.max(0, Math.floor((age - LIGHT) / EVERY)); k * EVERY < age; k++) {
        const t = (age - k * EVERY) / LIGHT;
        if (t < 1) glowing.push([(k * 37 + 5) % n, Math.sin(t * Math.PI)]);
      }
    }
    glowing.forEach(([i, strength]) => link(i, step, GOLD, strength, 1.6));

    for (let i = 0; i < n; i++) {
      const [x, y] = at(i);
      const lit = Math.max(0, ...glowing.map(([g, s]) => (g === i || (g + step) % n === i ? s : 0)));
      ctx.fillStyle = `rgba(${GOLD}, ${clamp(begun(i) * 3)})`;
      ctx.beginPath();
      ctx.arc(x, y, 2.6 + lit * 3, 0, TAU);
      ctx.fill();
    }
  }

  function frame(now) {
    start ??= now;
    paint(now - start);
    running = seen && !document.hidden && !still.matches;
    if (running) requestAnimationFrame(frame);
  }
  function play() {
    if (still.matches) return paint(Infinity);
    if (running || !seen || document.hidden) return;
    running = true;
    requestAnimationFrame(frame);
  }
  const visible = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; play(); });
  visible.observe(canvas);
  document.addEventListener("visibilitychange", play);
  still.addEventListener("change", play);
}

/* ---------- Noise clears until twelve people are left, all connected ---------- */

{
  const canvas = $("#field");
  const GREYS = ["#4c4e54", "#63666d", "#7b8088", "#3b3c41"];

  // A fixed seed, so the scatter is the same on every visit.
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const dots = Array.from({ length: 700 }, () => ({
    x: random(), y: random(), size: 1.5 + random() ** 2 * 6,
    grey: GREYS[Math.floor(random() * 4)], leaves: random() * 0.5,
  }));

  let width = 0, height = 0, drawn = -1;
  const ctx = fit(canvas, (w, h) => { width = w; height = h; drawn = -1; update(true); });

  function dot(x, y, size, colour, alpha) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // progress 0 = all noise, 1 = twelve connected points.
  function draw(progress) {
    drawn = progress;
    ctx.clearRect(0, 0, width, height);
    const cx = width / 2, cy = height / 2, radius = Math.min(width, height) * 0.36;
    const count = Math.min(dots.length, Math.round((width * height) / 750));
    for (let i = 12; i < count; i++) {
      const p = dots[i];
      const gone = ease((progress - p.leaves) / 0.4);
      if (gone >= 1) continue;
      const push = 1 + gone * 0.3;
      dot(cx + (p.x * width - cx) * push, cy + (p.y * height - cy) * push, p.size, p.grey, 1 - gone);
    }
    const settle = ease((progress - 0.1) / 0.6);
    const linked = ease((progress - 0.5) / 0.5);
    const place = Array.from({ length: 12 }, (_, i) => {
      const angle = (i / 12) * TAU - TAU / 4;
      return [mix(dots[i].x * width, cx + Math.cos(angle) * radius, settle), mix(dots[i].y * height, cy + Math.sin(angle) * radius, settle)];
    });
    ctx.lineWidth = 1;
    for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) {
      const near = Math.min(j - i, 12 - j + i);
      ctx.strokeStyle = near === 5 ? `rgba(${GOLD}, ${0.75 * linked})` : `rgba(${SILVER}, ${0.32 * linked})`;
      ctx.beginPath();
      ctx.moveTo(...place[i]);
      ctx.lineTo(...place[j]);
      ctx.stroke();
    }
    place.forEach(([x, y]) => dot(x, y, mix(5, 7.5, settle), `rgb(${GOLD})`, 1));
  }

  function update(force) {
    const box = canvas.getBoundingClientRect();
    if (!force && (box.bottom < -50 || box.top > innerHeight + 50)) return;
    // 0 when the middle of the field is near the bottom of the screen, 1 when it is a third from the top.
    const middle = box.top + box.height / 2;
    const progress = still.matches ? 1 : clamp((innerHeight * 0.95 - middle) / (innerHeight * 0.55));
    if (Math.abs(progress - drawn) > 0.001) draw(progress);
  }

  let waiting = false;
  const queue = () => {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(() => { waiting = false; update(); });
  };
  addEventListener("scroll", queue, { passive: true });
  still.addEventListener("change", queue);
}

/* ---------- Application form ---------- */

{
  const form = $("#form");
  const problem = $("#problem");
  const send = $("#send");
  const sent = $("#sent");
  // tools/preview.js puts data-preview on <html>. The form then shows every step but sends nothing.
  const preview = document.documentElement.hasAttribute("data-preview");
  const field = (id) => document.getElementById(id);
  const value = (id) => (field(id).type === "checkbox" ? (field(id).checked ? "yes" : "") : field(id).value.trim());
  // A name has at least one letter, in any alphabet. Keep it the same as isName() in lib/fields.js.
  const isName = (text) => text.length > 1 && /\p{L}/u.test(text);
  // A whole international number. Keep it the same as phoneNumber() in lib/fields.js, which explains it.
  const isPhone = (text) => /^(597\d{6,7}|(?!597)[1-9]\d{7,14})$/.test(text.replace("(0)", "").replace(/\D/g, "").replace(/^00/, "").replace(/^(31|32|33|44|49|594|597)0/, "$1"));
  // The platforms with a field, and the address their profile links have. Keep profile checks the same
  // as profileLink() in lib/fields.js, which explains them.
  const SOCIALS = { linkedin: "linkedin.com", instagram: "instagram.com", facebook: "facebook.com|fb.com", tiktok: "tiktok.com", snapchat: "snapchat.com", x: "x.com|twitter.com", youtube: "youtube.com|youtu.be", website: "" };
  const chosen = (id) => field(`use_${id}`).checked;
  const isWebsite = (text) => /^(https?:\/\/)?([a-z\d-]+\.)+[a-z][a-z\d-]*[a-z\d](:\d+)?([/?#]\S*)?$/i.test(text);
  const isProfile = (id, text) => id !== "website" && !new RegExp(`(^|\\.)(${SOCIALS[id]})$`, "i").test(text) && /^@?[\p{L}\p{N}._-]{2,100}$/u.test(text)
    || isWebsite(text) && new RegExp(`^(https?://)?([a-z\\d-]+\\.)*(${SOCIALS[id] || "[a-z\\d.-]+"})${id === "website" ? "" : "/[^/?#\\s]"}`, "i").test(text);
  let requestId = null; // the same for every try from this page, so a corrected application keeps its number
  let lastAnswers = "", firstTried = ""; // the same answers keep the same time, so a retry arrives once

  // One entry per required answer, in the order of the form. Returns the key of a message in
  // lang.js, or an empty string when the answer is fine.
  const checks = {
    name: (v) => (isName(v) ? "" : "needName"),
    age: (v) => (!v ? "needAge" : !/^\d{1,3}$/.test(v) || v > 110 ? "badAge" : v < 18 ? "tooYoung" : ""),
    email: (v) => (!v ? "needEmail" : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? "" : "badEmail"),
    phone: (v) => (!v ? "needPhone" : !/^(\+|00)/.test(v) ? "needCode" : !/^[+\d\s().-]+$/.test(v) || !isPhone(v) ? "badPhone" : ""),
    ...Object.fromEntries(Object.keys(SOCIALS).map((id) => [id, (v) => (!chosen(id) || !v || isProfile(id, v) ? "" : id === "website" ? "badWebsite" : "badProfile")])),
    why: (v) => (v ? "" : "needWhy"),
    done: (v) => (v ? "" : "needDone"),
    bring: (v) => (v ? "" : "needBring"),
    source: (v) => (v ? "" : "needSource"),
    inviter: (v) => (!proposed() || isName(v) ? "" : "needInviter"),
    via: (v) => (!proposed() || v ? "" : "needVia"),
    terms: (v) => (v ? "" : "needTerms"),
    consent: (v) => (v ? "" : "needConsent"),
  };
  const proposed = () => value("source") === "A member proposed me";

  // Shows a message under a field, or removes it when the message is empty.
  function showError(id, message) {
    const input = field(id);
    let note = field(`${id}-error`);
    if (!message) {
      input.removeAttribute("aria-invalid");
      if (note) note.remove();
    } else {
      input.setAttribute("aria-invalid", "true");
      if (!note) {
        note = document.createElement("p");
        note.className = "error";
        note.id = `${id}-error`;
        (input.closest(".check") ?? input).after(note);
      }
      lang.say(note, message);
    }
    const ids = [message && `${id}-error`, field(`${id}-hint`) && `${id}-hint`].filter(Boolean);
    if (ids.length) input.setAttribute("aria-describedby", ids.join(" "));
    else input.removeAttribute("aria-describedby");
  }

  // Shows the follow-up questions that belong to the chosen source.
  function askMore() {
    field("invite").hidden = !proposed();
    field("elsewhere").hidden = value("source") !== "Somewhere else";
    const open = Object.keys(SOCIALS).filter(chosen);
    Object.keys(SOCIALS).forEach((id) => { field(`social_${id}`).hidden = !open.includes(id); });
    field("social-fields").hidden = !open.length;
  }

  form.addEventListener("input", ({ target }) => {
    if (target.getAttribute("aria-invalid")) showError(target.id, checks[target.id]?.(value(target.id)));
    askMore();
  });
  form.addEventListener("focusout", ({ target }) => {
    if (checks[target.id] && value(target.id)) showError(target.id, checks[target.id](value(target.id)));
  });

  // Swaps the form for the confirmation. back = true adds a button to return (preview only).
  function finish(title, text, back) {
    lang.say(field("sent-title"), title);
    lang.say(field("sent-text"), text);
    field("again").hidden = !back;
    form.hidden = true;
    sent.hidden = false;
    $("#apply").scrollIntoView({ behavior: still.matches ? "auto" : "smooth" });
    sent.focus({ preventScroll: true });
  }

  field("again").addEventListener("click", () => {
    sent.hidden = true;
    form.hidden = false;
    field("name").focus();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (send.disabled) return; // still sending
    problem.hidden = true;
    let first = null;
    for (const id of Object.keys(checks)) {
      const message = checks[id](value(id));
      showError(id, message);
      if (message && !first) first = field(id);
    }
    if (first) return first.focus();

    if (preview) {
      return finish("previewTitle", "previewText", true);
    }

    const data = Object.fromEntries([...new FormData(form)].map(([key, text]) => [key, text.trim()]));
    if (!proposed()) data.inviter = data.via = "";
    if (field("elsewhere").hidden) data.detail = "";
    Object.keys(SOCIALS).forEach((id) => { if (!chosen(id)) data[id] = ""; });
    requestId ??= crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const answers = { ...data, language: lang.now === "nl" ? "Dutch" : "English", requestId };
    if (lastAnswers !== JSON.stringify(answers)) {
      lastAnswers = JSON.stringify(answers);
      firstTried = new Date().toISOString();
    }
    send.disabled = true;
    lang.say(send, "sending");
    let status = 0, result = {};
    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...answers, submittedAt: firstTried }),
        signal: AbortSignal.timeout?.(40_000), // longer than the server ever takes
      });
      status = response.status;
      result = (await response.json()) ?? {};
    } catch {
      // No answer, or not one of ours. It may still have arrived, and sending it again is safe.
    }
    send.disabled = false;
    lang.say(send, "send");

    if (result.ok) {
      form.reset();
      askMore();
      requestId = null;
      field("reference").textContent = result.reference;
      field("sent-reference").hidden = false;
      return finish("sentTitle", "sentText", false);
    }
    // The server checks everything again, and names the fields that have a problem.
    const wrong = Object.keys(result.fields ?? {}).filter((id) => field(id));
    if (wrong.length) {
      wrong.forEach((id) => showError(id, checks[id]?.(value(id)) || "checkAnswer"));
      return field(wrong[0]).focus();
    }
    lang.say(problem, status === 429 ? "tooMany" : status >= 400 ? "notSentByUs" : "notSent");
    problem.hidden = false;
  });

  send.disabled = false; // older versions of Firefox remember it when someone reloads while sending
  askMore();
}

/* ---------- Chat: a question becomes a ready WhatsApp message ---------- */

{
  const chat = $("#chat");
  const box = $("#chat-box");
  const button = $("#chat-button");
  const text = $("#chat-text");
  const send = $("#chat-send");
  const number = chat.dataset.number.replace(/\D/g, "");
  const preview = document.documentElement.hasAttribute("data-preview");

  // The link is real, so it opens the app on a phone and WhatsApp Web on a computer.
  function link() {
    if (!number) return;
    const question = text.value.trim() || lang.get("chatDefault");
    send.href = `https://wa.me/${number}?text=${encodeURIComponent(question)}`;
  }

  function toggle(open) {
    box.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    lang.label(button, open ? "chatClose" : "chatOpen");
    (open ? text : button).focus();
  }

  // On a short phone the button would cover the last lines at the top of the page. styles.css hides
  // it there until those lines have scrolled away.
  new IntersectionObserver(([lines]) => chat.classList.toggle("waits", lines.isIntersecting)).observe($(".hero .terms"));

  if (!number) lang.say($("#chat-note"), "chatPreview");
  chat.hidden = !number && !preview;
  text.addEventListener("input", link);
  document.addEventListener("lang", link);
  button.addEventListener("click", () => toggle(box.hidden));
  chat.addEventListener("keydown", ({ key }) => { if (key === "Escape" && !box.hidden) toggle(false); });
  document.addEventListener("pointerdown", ({ target }) => {
    if (!box.hidden && !chat.contains(target) && !text.value.trim()) {
      box.hidden = true;
      button.setAttribute("aria-expanded", "false");
      lang.label(button, "chatOpen");
    }
  });
  link();
}
