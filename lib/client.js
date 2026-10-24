window.__ModuleLoader__.load({
	id: "dsh-copy-document",
	factory: (require) => {
		var module = { exports: {} }
		var exports = module.exports
		"use strict";
		var __defProp = Object.defineProperty;
		var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
		var __getOwnPropNames = Object.getOwnPropertyNames;
		var __hasOwnProp = Object.prototype.hasOwnProperty;
		var __export = (target, all) => {
		  for (var name2 in all)
		    __defProp(target, name2, { get: all[name2], enumerable: true });
		};
		var __copyProps = (to, from, except, desc) => {
		  if (from && typeof from === "object" || typeof from === "function") {
		    for (let key of __getOwnPropNames(from))
		      if (!__hasOwnProp.call(to, key) && key !== except)
		        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
		  }
		  return to;
		};
		var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

		// src/client/index.ts
		var index_exports = {};
		__export(index_exports, {
		  apply: () => apply,
		  name: () => name
		});
		module.exports = __toCommonJS(index_exports);
		var name = "dsh-copy-document";
		var MARK = "data-dsh-copy-document";
		var STYLE_ID = "dsh-copy-document-style";
		var CONFIRMED_MS = 1200;
		var MAX_PAGES = 4096;
		var COPY_GLYPH = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke-width="1" aria-hidden="true"><rect x="1.52075" y="4.07373" width="10.3932" height="10.3932" rx="2" stroke="currentColor"></rect><path d="M11.9792 1.53296C13.36 1.53296 14.4792 2.65225 14.4792 4.03296V9.42847C14.4792 10.3756 13.9521 11.1987 13.1755 11.6228V10.3298C13.3652 10.0787 13.4792 9.7674 13.4792 9.42847V4.03296C13.4792 3.20453 12.8077 2.53296 11.9792 2.53296H6.58374C6.27966 2.53301 5.99684 2.6235 5.7605 2.77905H4.42358C4.85652 2.03463 5.66056 1.53304 6.58374 1.53296H11.9792Z" fill="currentColor"></path></svg>';
		var CHECK_GLYPH = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke-width="1" aria-hidden="true"><path d="M2.25 8.5L5.49732 11.7473C5.90519 12.1552 6.57263 12.1344 6.95426 11.7018L13.75 4" stroke="currentColor"></path></svg>';
		var WARN_GLYPH = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke-width="1" aria-hidden="true"><path d="M8 4.2V8.9" stroke="currentColor"></path><path d="M8 11.4V11.8" stroke="currentColor"></path><circle cx="8" cy="8" r="6.4" stroke="currentColor"></circle></svg>';
		var EN = {
		  copyAll: "Copy all",
		  copied: "Copied",
		  failed: "Copy failed",
		  unavailable: "Not a text document"
		};
		var DICTIONARIES = {
		  en: EN,
		  ko: { copyAll: "\uC804\uCCB4 \uBCF5\uC0AC", copied: "\uBCF5\uC0AC\uB428", failed: "\uBCF5\uC0AC \uC2E4\uD328", unavailable: "\uD14D\uC2A4\uD2B8 \uBB38\uC11C\uAC00 \uC544\uB2D8" },
		  ja: { copyAll: "\u3059\u3079\u3066\u30B3\u30D4\u30FC", copied: "\u30B3\u30D4\u30FC\u3057\u307E\u3057\u305F", failed: "\u30B3\u30D4\u30FC\u306B\u5931\u6557", unavailable: "\u30C6\u30AD\u30B9\u30C8\u6587\u66F8\u3067\u306F\u3042\u308A\u307E\u305B\u3093" },
		  zh: { copyAll: "\u5168\u90E8\u590D\u5236", copied: "\u5DF2\u590D\u5236", failed: "\u590D\u5236\u5931\u8D25", unavailable: "\u4E0D\u662F\u6587\u672C\u6587\u6863" }
		};
		var LOCALE_NAMESPACE = "dsh-copy-document";
		function translate(ctx) {
		  const locale = ctx.get?.("locale");
		  if (locale !== void 0 && typeof locale.register === "function" && typeof locale.bind === "function") {
		    try {
		      const dictionaries = Object.fromEntries(
		        Object.entries(DICTIONARIES).map(([language2, dictionary2]) => [language2, { ...dictionary2 }])
		      );
		      if (typeof ctx.effect === "function") ctx.effect(() => locale.register(LOCALE_NAMESPACE, dictionaries));
		      else locale.register(LOCALE_NAMESPACE, dictionaries);
		      const bound = locale.bind(LOCALE_NAMESPACE);
		      return (key) => bound(key);
		    } catch (error) {
		      console.error("[dsh-copy-document] locale registration failed", error);
		    }
		  }
		  const language = (typeof navigator === "undefined" ? "" : navigator.language).slice(0, 2).toLowerCase();
		  const dictionary = DICTIONARIES[language] ?? EN;
		  return (key) => dictionary[key];
		}
		async function readDocument(service, path) {
		  const sessionId = service?.getSnapshot?.()?.sessionId;
		  if (typeof sessionId !== "string" || sessionId === "") throw new Error("no active session");
		  const base = typeof service?.hostRouteUrl === "function" ? service.hostRouteUrl("sidebar/api/") : new URL("sidebar/api/", document.baseURI).href;
		  const call = async (method, payload) => {
		    const response = await fetch(new URL(method, base).href, {
		      method: "POST",
		      headers: { "content-type": "application/json" },
		      body: JSON.stringify(payload),
		      credentials: "same-origin"
		    });
		    const envelope = await response.json().catch(() => null);
		    if (!response.ok || envelope?.ok !== true || envelope.value === void 0) {
		      throw new Error(envelope?.error?.message ?? `HTTP ${response.status}`);
		    }
		    return envelope.value;
		  };
		  const first = await call("fs.read", { sessionId, path });
		  if (first.kind === "text") return { kind: "text", text: String(first.content ?? "") };
		  if (first.kind !== "too-large") return { kind: "unavailable" };
		  const pages = [];
		  let offset = 0;
		  for (let guard = 0; guard < MAX_PAGES; guard += 1) {
		    const page = await call("fs.readPage", { sessionId, path, offset });
		    pages.push(String(page.text ?? ""));
		    const next = Number(page.nextOffset);
		    if (page.eof === true || !Number.isFinite(next) || next <= offset) break;
		    offset = next;
		  }
		  return { kind: "text", text: pages.join("") };
		}
		async function writeClipboard(text) {
		  if (navigator.clipboard?.writeText !== void 0) {
		    try {
		      await navigator.clipboard.writeText(text);
		      return true;
		    } catch {
		    }
		  }
		  try {
		    const area = document.createElement("textarea");
		    area.value = text;
		    area.setAttribute("readonly", "");
		    area.style.position = "fixed";
		    area.style.top = "-1000px";
		    area.style.opacity = "0";
		    document.body.append(area);
		    area.select();
		    const copied = document.execCommand("copy");
		    area.remove();
		    return copied;
		  } catch (error) {
		    console.error("[dsh-copy-document] clipboard write failed", error);
		    return false;
		  }
		}
		function ensureStyles() {
		  if (document.getElementById(STYLE_ID) !== null) return;
		  const style = document.createElement("style");
		  style.id = STYLE_ID;
		  style.textContent = `
		[${MARK}] {
		  display: inline-flex;
		  align-items: center;
		  justify-content: center;
		  width: 28px;
		  height: 28px;
		  padding: 0;
		  border: none;
		  border-radius: 50%;
		  background: transparent;
		  color: var(--dsw-alias-label-secondary);
		  cursor: pointer;
		  flex: none;
		}
		[${MARK}]:hover:not(:disabled) {
		  background: var(--dsw-alias-interactive-bg-hover);
		  color: var(--dsw-alias-label-primary);
		}
		[${MARK}]:disabled { opacity: 0.4; cursor: default; }
		[${MARK}]:focus-visible {
		  outline: 2px solid var(--dsw-alias-brand-primary, #4d6bfe);
		  outline-offset: 1px;
		}
		[${MARK}][data-state="copied"] { color: var(--dsw-alias-state-success-primary, #3fb950); }
		[${MARK}][data-state="failed"],
		[${MARK}][data-state="unavailable"] { color: var(--dsw-alias-state-warn-primary, #d29922); }
		`;
		  document.head.append(style);
		}
		function pathOf(header) {
		  return header.querySelector("input[title]")?.getAttribute("title") ?? "";
		}
		function headersIn(root) {
		  const headers = [];
		  for (const input of root.querySelectorAll("input[title]")) {
		    if ((input.getAttribute("title") ?? "") === "") continue;
		    const header = input.parentElement;
		    if (header === null || !header.querySelector("button[aria-pressed]")) continue;
		    headers.push(header);
		  }
		  return headers;
		}
		function anchorOf(header) {
		  const save = header.querySelector('button[title*="(Ctrl/Cmd+S)"]');
		  if (save !== null) return save;
		  const treeToggle = header.querySelector("button[aria-pressed]");
		  const previous = treeToggle?.previousElementSibling;
		  return previous instanceof HTMLButtonElement ? previous : null;
		}
		function install(options) {
		  ensureStyles();
		  const timers = /* @__PURE__ */ new Set();
		  const later = (run, delay) => {
		    const timer = window.setTimeout(() => {
		      timers.delete(timer);
		      run();
		    }, delay);
		    timers.add(timer);
		  };
		  const paint = (button, state) => {
		    button.dataset.state = state;
		    button.disabled = state === "busy";
		    const label = state === "copied" ? options.t("copied") : state === "failed" ? options.t("failed") : state === "unavailable" ? options.t("unavailable") : options.t("copyAll");
		    button.setAttribute("aria-label", label);
		    button.title = label;
		    button.innerHTML = state === "copied" ? CHECK_GLYPH : state === "failed" || state === "unavailable" ? WARN_GLYPH : COPY_GLYPH;
		  };
		  const flash = (button, state) => {
		    paint(button, state);
		    later(() => {
		      if (button.isConnected) paint(button, "idle");
		    }, CONFIRMED_MS);
		  };
		  const create = (header) => {
		    const button = document.createElement("button");
		    button.type = "button";
		    button.setAttribute(MARK, "");
		    paint(button, "idle");
		    button.addEventListener("click", (event) => {
		      event.preventDefault();
		      event.stopPropagation();
		      if (button.dataset.state === "busy") return;
		      const path = pathOf(header);
		      if (path === "") {
		        flash(button, "unavailable");
		        return;
		      }
		      paint(button, "busy");
		      void options.read(path).then((outcome) => {
		        if (outcome.kind !== "text") {
		          flash(button, "unavailable");
		          return;
		        }
		        return writeClipboard(outcome.text).then((ok) => {
		          flash(button, ok ? "copied" : "failed");
		        });
		      }).catch((error) => {
		        console.error("[dsh-copy-document] copy failed", error);
		        flash(button, "failed");
		      });
		    });
		    return button;
		  };
		  const reconcile = () => {
		    const live = /* @__PURE__ */ new Set();
		    for (const header of headersIn(document)) {
		      const anchor = anchorOf(header);
		      if (anchor === null) continue;
		      live.add(header);
		      const existing = header.querySelector(`[${MARK}]`);
		      const button = existing ?? create(header);
		      if (anchor.nextElementSibling !== button) anchor.after(button);
		    }
		    for (const stale of document.querySelectorAll(`[${MARK}]`)) {
		      const header = stale.parentElement;
		      if (header === null || !live.has(header)) stale.remove();
		    }
		  };
		  let scheduled = 0;
		  const schedule = () => {
		    if (scheduled !== 0) return;
		    scheduled = window.setTimeout(() => {
		      scheduled = 0;
		      reconcile();
		    }, 80);
		  };
		  const observer = new MutationObserver(schedule);
		  observer.observe(document.documentElement, { childList: true, subtree: true });
		  reconcile();
		  return () => {
		    observer.disconnect();
		    if (scheduled !== 0) window.clearTimeout(scheduled);
		    for (const timer of timers) window.clearTimeout(timer);
		    timers.clear();
		    for (const button of document.querySelectorAll(`[${MARK}]`)) button.remove();
		    document.getElementById(STYLE_ID)?.remove();
		  };
		}
		function apply(ctx) {
		  if (typeof document === "undefined") return;
		  const t = translate(ctx);
		  const read = (path) => readDocument(ctx.get?.("betterSidebar"), path);
		  const dispose = install({ t, read });
		  if (typeof ctx.effect === "function") ctx.effect(() => dispose);
		  else dispose();
		}

		return module.exports
	}
})
