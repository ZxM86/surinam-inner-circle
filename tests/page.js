// Runs the real lang.js and main.js on a small stand-in for the page, made from index.html.
// It knows just enough of a browser for the form. When a script starts using something new and a
// test says "... is not a function", add it here.
import { readFileSync } from "node:fs";
import vm from "node:vm";

const read = (name) => readFileSync(new URL(`../site/${name}`, import.meta.url), "utf8");
const html = read("index.html").replace(/<!--[\s\S]*?-->/g, "");
const scripts = ["lang.js", "main.js"].map((name) => new vm.Script(read(name), { filename: name }));

class Element {
  constructor(page, tag, attributes = {}, text = "") {
    Object.assign(this, { page, localName: tag, attributes, innerHTML: text, listeners: {}, value: "", checked: false, disabled: false, hidden: "hidden" in attributes });
    // Like in a browser, element.dataset.tLabel and the attribute data-t-label are the same thing.
    const name = (key) => `data-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;
    this.dataset = new Proxy({}, { get: (_, key) => attributes[name(key)], set: (_, key, value) => { attributes[name(key)] = String(value); return true; } });
  }
  get id() { return this.attributes.id ?? ""; }
  set id(value) { this.attributes.id = value; }
  get type() { return this.attributes.type ?? "text"; }
  get action() { return this.attributes.action; }
  get textContent() { return this.innerHTML; }
  set textContent(value) { this.innerHTML = String(value).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]); }
  getAttribute(name) { return this.attributes[name] ?? null; }
  hasAttribute(name) { return name in this.attributes; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  removeAttribute(name) { delete this.attributes[name]; }
  addEventListener(type, listener) { (this.listeners[type] ??= []).push(listener); }
  dispatch(type, more) { return Promise.all((this.listeners[type] ?? []).map((listener) => listener({ type, target: this, preventDefault() {}, ...more }))); }
  closest() { return null; }
  after(element) { this.page.elements.push(element); }
  remove() { this.page.elements.splice(this.page.elements.indexOf(this), 1); }
  focus() { this.page.focused = this.id; }
  reset() { this.page.fields().forEach((field) => { field.value = ""; field.checked = false; }); }
  contains() { return false; }
  scrollIntoView() {}
  getContext() { return {}; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 0, height: 0 }; }
  get children() { return []; }
}

// language: "en" or "nl". fetch: answers the form's request. preview: as on GitHub Pages.
export function openPage({ language = "en", fetch, preview = false }) {
  const page = { elements: [], focused: "", fields: () => page.elements.filter(({ attributes }) => attributes.name && attributes.id) };
  for (const [, tag, attributes, text] of html.matchAll(/<([a-z]\w*)((?:\s+[\w-]+(?:="[^"]*")?)*)\s*\/?>([^<]*)/g)) {
    page.elements.push(new Element(page, tag, Object.fromEntries([...attributes.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map(([, name, value = ""]) => [name, value])), text));
  }
  const find = (test) => page.elements.filter(test), byId = (id) => find((element) => element.id === id)[0] ?? null;
  const root = new Element(page, "html", preview ? { "data-preview": "" } : {}), events = new Element(page, "document");
  const select = (selector) => {
    if (selector.startsWith("#")) return [byId(selector.slice(1))].filter(Boolean);
    if (selector.startsWith(".")) return find((element) => element.attributes.class?.split(" ").includes(selector.slice(1)));
    const [, tag, attribute] = selector.match(/^(\w*)\[([\w-]+)\]$/) ?? [];
    return attribute ? find((element) => element.hasAttribute(attribute) && (!tag || element.localName === tag)) : [];
  };
  class Watcher { observe() {} }
  class FormData {
    * [Symbol.iterator]() {
      for (const { attributes, type, checked, value } of page.fields()) {
        if (type !== "checkbox") yield [attributes.name, value];
        else if (checked) yield [attributes.name, attributes.value];
      }
    }
  }
  vm.createContext(Object.assign(page, {
    document: {
      documentElement: root, hidden: false, fonts: { ready: new Promise(() => {}) }, getElementById: byId,
      querySelector: (selector) => select(selector)[0] ?? null, querySelectorAll: select, createElement: (tag) => new Element(page, tag),
      createRange: () => ({ selectNodeContents() {}, getClientRects: () => [] }),
      addEventListener: (type, listener) => events.addEventListener(type, listener), dispatchEvent: ({ type }) => { events.dispatch(type); },
    },
    location: { search: `?lang=${language}` }, localStorage: { getItem: () => null, setItem() {} },
    matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {}, ResizeObserver: Watcher, IntersectionObserver: Watcher,
    Event: class { constructor(type) { this.type = type; } }, FormData, fetch, crypto, URLSearchParams, AbortSignal,
  }));
  scripts.forEach((script) => script.runInContext(page));

  return {
    fill(answers) {
      for (const [id, value] of Object.entries(answers)) {
        const field = byId(id);
        if (!field) continue;
        if (field.type === "checkbox") field.checked = value === "yes";
        else field.value = value;
        byId("form").dispatch("input", { target: field });
      }
    },
    submit: () => byId("form").dispatch("submit"),
    say: (code) => find((element) => element.dataset.lang === code)[0].dispatch("click"),
    text: (id) => byId(id)?.innerHTML ?? "",
    shown: (id) => byId(id) !== null && !byId(id).hidden,
    value: (id) => byId(id).value,
    busy: () => byId("send").disabled,
    errors: () => find(({ id }) => id.endsWith("-error")).map(({ id }) => id.replace("-error", "")),
    focused: () => page.focused,
  };
}
