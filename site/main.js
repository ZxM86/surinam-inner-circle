"use strict";

const $ = (selector) => document.querySelector(selector);
const still = matchMedia("(prefers-reduced-motion: reduce)");

/* ---------- The ring turns as you scroll, and the noise settles ---------- */

{
  const hero = $(".hero");
  const ring = $(".ring");
  const canvas = $("#field");
  const ctx = canvas.getContext("2d");

  // Deal only when every card is decoded and painted once, so nothing loads mid-flight.
  const cards = [...ring.children].map((card) => card.decode().catch(() => {}));
  const patience = new Promise((resolve) => setTimeout(resolve, 2500));
  Promise.race([Promise.all(cards), patience]).then(() => {
    requestAnimationFrame(() => requestAnimationFrame(() => ring.classList.add("ready")));
  });

  const SUITS = [
    "M50 4C56 20 92 38 92 62C92 76 82 83 71 83C63 83 57 80 53 75C54 86 58 92 65 96H35C42 92 46 86 47 75C43 80 37 83 29 83C18 83 8 76 8 62C8 38 44 20 50 4Z",
    "M50 92C20 66 6 50 6 31C6 16 17 7 29 7C39 7 46 12 50 20C54 12 61 7 71 7C83 7 94 16 94 31C94 50 80 66 50 92Z",
    "M50 5A20 20 0 0 1 67 36A20 20 0 1 1 56 70C57 83 61 91 69 95H31C39 91 43 83 44 70A20 20 0 1 1 33 36A20 20 0 0 1 50 5Z",
    "M50 4C60 24 74 40 90 50C74 60 60 76 50 96C40 76 26 60 10 50C26 40 40 24 50 4Z",
  ].map((d) => new Path2D(d));
  const GREYS = ["#4c4e54", "#63666d", "#7b8088", "#3b3c41"];

  // A fixed seed, so the scatter is the same on every visit.
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const pips = Array.from({ length: 420 }, (_, i) => ({
    x: random(), y: random(), turn: random() * 6.283, size: 13 + random() * 24,
    suit: i < 12 ? Math.floor(i / 3) : Math.floor(random() * 4),
    grey: GREYS[Math.floor(random() * 4)], leaves: random() * 0.55,
  }));

  let width = 0, height = 0, drawn = -1;
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (t) => 1 - (1 - t) ** 3;
  const clamp = (t) => Math.min(1, Math.max(0, t));

  function pip(p, x, y, turn, size, colour, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.scale(size / 100, size / 100);
    ctx.translate(-50, -50);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = colour;
    ctx.fill(SUITS[p.suit]);
    ctx.restore();
  }

  function draw(progress) {
    drawn = progress;
    ctx.clearRect(0, 0, width, height);
    const cx = width / 2, cy = height / 2, radius = Math.min(width, height) * 0.33;
    const count = Math.min(pips.length, Math.round((width * height) / 1150));
    for (let i = 12; i < count; i++) {
      const p = pips[i];
      const gone = ease(clamp((progress - p.leaves) / 0.4));
      if (gone >= 1) continue;
      const dx = p.x * width - cx, dy = p.y * height - cy;
      const push = 1 + gone * 0.35;
      pip(p, cx + dx * push, cy + dy * push, p.turn, p.size, p.grey, 1 - gone);
    }
    const settle = ease(clamp((progress - 0.15) / 0.75));
    for (let i = 0; i < 12; i++) {
      const p = pips[i];
      const angle = (i * Math.PI) / 6 - Math.PI / 2;
      const x = mix(p.x * width, cx + Math.cos(angle) * radius, settle);
      const y = mix(p.y * height, cy + Math.sin(angle) * radius, settle);
      pip(p, x, y, mix(p.turn, angle + Math.PI / 2, settle), mix(24, radius * 0.3, settle), "#d3a94c", 1);
    }
  }

  function update() {
    if (!still.matches && scrollY < hero.offsetHeight * 1.2) ring.style.setProperty("--turn", `${scrollY * 0.05}deg`);
    const box = canvas.getBoundingClientRect();
    if (box.bottom < -50 || box.top > innerHeight + 50) return;
    // 0 when the middle of the field is near the bottom of the screen, 1 when it is a third from the top.
    const middle = box.top + box.height / 2;
    const progress = still.matches ? 1 : clamp((innerHeight * 0.95 - middle) / (innerHeight * 0.6));
    if (Math.abs(progress - drawn) > 0.001) draw(progress);
  }

  let waiting = false;
  const queue = () => {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(() => { waiting = false; update(); });
  };
  const sized = new ResizeObserver(() => {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawn = -1;
    draw(still.matches ? 1 : 0);
    drawn = -1;
    update();
  });
  sized.observe(canvas);
  addEventListener("scroll", queue, { passive: true });
  still.addEventListener("change", queue);
}

/* ---------- Application form ---------- */

{
  const form = $("#form");
  const problem = $("#problem");
  const send = $("#send");
  const sent = $("#sent");
  const preview = document.documentElement.hasAttribute("data-preview");
  const field = (id) => document.getElementById(id);
  const value = (id) => (field(id).type === "checkbox" ? (field(id).checked ? "yes" : "") : field(id).value.trim());
  const digits = (text) => text.replace(/\D/g, "");
  let requestId = null;

  // One entry per required answer, in the order of the form. Empty string means it's fine.
  const checks = {
    name: (v) => (v.length < 2 ? "Enter your name." : ""),
    age: (v) => (!v ? "Enter your age." : !/^\d{1,3}$/.test(v) || v > 110 ? "Enter your age in numbers, like 27." : v < 18 ? "You need to be 18 or older to join." : ""),
    email: (v) => (!v ? "Enter your email address." : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? "" : "This address looks incomplete. It should be like name@example.com."),
    whatsapp: (v) => (!v ? "Enter your WhatsApp number." : !/^(\+|00)/.test(v) ? "Start with your country code, like +597." : !/^[+\d\s().-]+$/.test(v) || digits(v).length < 8 || digits(v).length > 17 ? "Check this number. It has too few or too many digits." : ""),
    done: (v) => (v ? "" : "Tell us what you’ve done so far. A few lines is enough."),
    goals: (v) => (v ? "" : "Tell us your goals. A few lines is enough."),
    hope: (v) => (v ? "" : "Tell us what you hope to achieve in the group."),
    source: (v) => (v ? "" : "Choose how you found us."),
    inviter: (v) => (!invited() || v.length > 1 ? "" : "Enter the name of the person who invited you."),
    via: (v) => (!invited() || v ? "" : "Choose where you got the invite."),
    terms: (v) => (v ? "" : "Agree to the Terms of Service to send your application."),
  };
  const invited = () => value("source") === "Someone invited me";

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
      return finish("This is what an applicant sees next.", "You’re looking at the preview, so nothing was sent. On the real site this reads: your application is in, it’s being processed, and we’ll contact you on WhatsApp or by email.", true);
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
      if (response.status === 422 && result.fields) {
        Object.entries(result.fields).forEach(([id, message]) => field(id) && showError(id, message));
        field(Object.keys(result.fields)[0])?.focus();
        return;
      }
      if (!response.ok) throw new Error(String(response.status));
      form.reset();
      finish("Your application is in.", "It’s being processed now. We’ll contact you on WhatsApp or by email.", false);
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
