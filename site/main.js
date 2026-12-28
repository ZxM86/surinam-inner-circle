/*
  Behaviour of the landing page. No libraries and no build step.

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
  const digits = (text) => text.replace(/\D/g, "");
  let requestId = null; // stays the same when someone retries, so the email arrives once

  // One entry per required answer, in the order of the form. Empty string means it's fine.
  const checks = {
    name: (v) => (v.length < 2 ? "Enter your name." : ""),
    age: (v) => (!v ? "Enter your age." : !/^\d{1,3}$/.test(v) || v > 110 ? "Enter your age in numbers, like 27." : v < 18 ? "You need to be 18 or older to join." : ""),
    email: (v) => (!v ? "Enter your email address." : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? "" : "This address looks incomplete. It should be like name@example.com."),
    phone: (v) => (!v ? "Enter your Telegram or WhatsApp number." : !/^(\+|00)/.test(v) ? "Start with your country code, like +597." : !/^[+\d\s().-]+$/.test(v) || digits(v).length < 8 || digits(v).length > 17 ? "Check this number. It has too few or too many digits." : ""),
    why: (v) => (v ? "" : "Tell us why you want to join. A few lines is enough."),
    done: (v) => (v ? "" : "Tell us what you’ve done so far. A few lines is enough."),
    bring: (v) => (v ? "" : "Tell us what value you can bring to the group."),
    source: (v) => (v ? "" : "Choose how you found us."),
    inviter: (v) => (!invited() || v.length > 1 ? "" : "Enter the name of the person who invited you."),
    via: (v) => (!invited() || v ? "" : "Choose where you got the invite."),
    terms: (v) => (v ? "" : "Agree to the Terms of Service to send your application."),
  };
  const invited = () => value("source") === "Someone invited me";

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
      note.textContent = message;
    }
    const ids = [message && `${id}-error`, field(`${id}-hint`) && `${id}-hint`].filter(Boolean);
    if (ids.length) input.setAttribute("aria-describedby", ids.join(" "));
    else input.removeAttribute("aria-describedby");
  }

  // Shows the follow-up questions that belong to the chosen source.
  function askMore() {
    field("invite").hidden = !invited();
    field("elsewhere").hidden = value("source") !== "Somewhere else";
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
    field("sent-title").textContent = title;
    field("sent-text").textContent = text;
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
    problem.hidden = true;
    let first = null;
    for (const id of Object.keys(checks)) {
      const message = checks[id](value(id));
      showError(id, message);
      if (message && !first) first = field(id);
    }
    if (first) return first.focus();

    if (preview) {
      return finish("This is what an applicant sees next.", "You’re looking at the preview, so nothing was sent. On the real site this reads: your application is in, it’s being processed, and you’ll get a message on Telegram, WhatsApp or by email.", true);
    }

    const data = Object.fromEntries([...new FormData(form)].map(([key, text]) => [key, text.trim()]));
    if (!invited()) data.inviter = data.via = "";
    if (field("elsewhere").hidden) data.detail = "";
    requestId ??= crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    send.disabled = true;
    send.textContent = "Sending…";
    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, requestId }),
      });
      const result = await response.json().catch(() => ({}));
      // The server checks everything again. 422 means it found a problem in these fields.
      if (response.status === 422 && result.fields) {
        Object.entries(result.fields).forEach(([id, message]) => field(id) && showError(id, message));
        field(Object.keys(result.fields)[0])?.focus();
        return;
      }
      if (!response.ok) throw new Error(String(response.status));
      form.reset();
      finish("Your application is in.", "It’s being processed now. You’ll get a message on Telegram, WhatsApp or by email.", false);
    } catch {
      problem.textContent = "Your application didn’t go through. Your answers are still here: check your connection and send it again.";
      problem.hidden = false;
    } finally {
      send.disabled = false;
      send.textContent = "Send application";
    }
  });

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
    const question = text.value.trim() || "Hi, I have a question about The Surinam Inner Circle.";
    send.href = `https://wa.me/${number}?text=${encodeURIComponent(question)}`;
  }

  function toggle(open) {
    box.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    button.setAttribute("aria-label", open ? "Close the chat" : "Ask a question on WhatsApp");
    (open ? text : button).focus();
  }

  if (!number) $("#chat-note").textContent = "This is a preview. Questions can’t be sent yet, because the WhatsApp number isn’t set.";
  chat.hidden = !number && !preview;
  text.addEventListener("input", link);
  button.addEventListener("click", () => toggle(box.hidden));
  chat.addEventListener("keydown", ({ key }) => { if (key === "Escape" && !box.hidden) toggle(false); });
  document.addEventListener("pointerdown", ({ target }) => {
    if (!box.hidden && !chat.contains(target) && !text.value.trim()) {
      box.hidden = true;
      button.setAttribute("aria-expanded", "false");
      button.setAttribute("aria-label", "Ask a question on WhatsApp");
    }
  });
  link();
}
