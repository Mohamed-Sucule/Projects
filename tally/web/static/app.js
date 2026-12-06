"use strict";
// Tally web UI. Everything that came from the server is inserted as text (never innerHTML), because answers,
// document passages and invoice notes are untrusted.

const $ = (sel) => document.querySelector(sel);
const money = (v) => "£" + Number(v).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const count = (n) => Number(n).toLocaleString("en-GB");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const SVG = "http://www.w3.org/2000/svg";
const state = { meta: null, admin: "", run: null, fresh: null };
// The copy on the portfolio is static: it reads the API's answers from files exported from the real app
// (scripts/export_static.py), and a decision about a letter stays on the page.
const SNAPSHOT = document.documentElement.dataset.snapshot || "";

function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

function svg(tag, attrs, ...kids) {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v);
  el.append(...kids);
  return el;
}

// replaceChildren() would print a null child as the text "null"; drop empty children first.
function put(el, ...kids) {
  el.replaceChildren(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false));
}

async function api(path, opts = {}) {
  if (SNAPSHOT) {
    if (opts.method && opts.method !== "GET") throw new Error("This copy of Tally is static, so it cannot do that. Run Tally itself to.");
    const res = await fetch(SNAPSHOT + path.replace(/^\/api\//, "").replaceAll("/", "-") + ".json");
    if (!res.ok) throw new Error("That is not in this copy of Tally.");
    return res.json();
  }
  const headers = Object.assign({}, opts.headers || {});
  if (state.admin) headers["Authorization"] = "Bearer " + state.admin;
  if (opts.json !== undefined) {
    headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(opts.json);
  }
  const res = await fetch(path, Object.assign({}, opts, { headers }));
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error((data && data.error && data.error.message) || res.statusText || "Request failed");
  return data;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const supplierNames = () => Object.fromEntries(((state.meta && state.meta.suppliers) || []).map((x) => [x.supplier_id, x.name]));
const supplierOf = (sid) => ((state.meta && state.meta.suppliers) || []).find((x) => x.supplier_id === sid);
// Titles arrive as "Supplier - What it is"; set the dash properly.
const titled = (t) => String(t || "").replace(/ - /g, " – ");
const sentence = (parts) => {
  if (!parts.length) return "";
  const list = parts.length < 2 ? parts[0] : parts.slice(0, -1).join(", ") + " and " + parts[parts.length - 1];
  return list[0].toUpperCase() + list.slice(1);
};

// ── tabs ───────────────────────────────────────────────────────────────

const loaders = { audit: loadAudit, docs: loadDocs, evals: loadEvals };
const loaded = {};

let shown = null;
function showTab(name) {
  if (!document.getElementById("tab-" + name)) name = "audit";
  // A new tab starts at its top, not wherever the last one was scrolled to.
  if (shown && shown !== name) scrollTo(0, 0);
  shown = name;
  document.querySelectorAll("[role=tab]").forEach((b) => {
    const on = b.dataset.tab === name;
    b.setAttribute("aria-selected", String(on));
    b.tabIndex = on ? 0 : -1;
  });
  document.querySelectorAll("[role=tabpanel]").forEach((p) => (p.hidden = p.id !== "tab-" + name));
  if (loaders[name] && !loaded[name]) {
    loaded[name] = true;
    loaders[name]().catch((e) => showError("#" + name + "-out", e));
  }
}

function showError(target, e) {
  const el = typeof target === "string" ? $(target) : target;
  put(el, h("div", { class: "error", text: e.message || String(e) }));
}

// ── meta ───────────────────────────────────────────────────────────────

async function loadMeta() {
  const m = await api("/api/meta");
  state.meta = m;
  $("#org").textContent = `${m.org} · ${count(m.books.invoices)} invoices · ${m.documents} documents · as of ${fmtDate(m.as_of)}`;
  const lamp = $("#model-pill");
  lamp.textContent = m.snapshot ? "Static copy" : m.llm_enabled ? `Claude · ${m.model}` : "No model key";
  lamp.title = m.snapshot ? `What the app produced from the demo data on ${fmtDate(m.snapshot.made)}, saved as files`
    : m.llm_enabled ? "Questions, contract reading and letters are written by Claude"
    : "Without a key, questions and contract reading are off; the audit, letters, documents and evals still work";
  lamp.className = "lamp " + (m.llm_enabled ? "on" : "off");
  put($("#samples"), ...m.samples.map((s) =>
    h("button", { class: "chip", type: "button", disabled: !m.llm_enabled || null, onclick: () => { $("#q").value = s.question; ask(); } },
      h("span", { class: "cat", text: s.category }), h("span", { text: s.question }))));
  if (!m.llm_enabled) {
    $("#q").disabled = true;
    $("#ask-btn").disabled = true;
    put($("#ask-out"), h("p", { class: "notice", text: m.snapshot
      ? "Questions need Tally running with an Anthropic API key, so they are off in this static copy. The audit, the letters, the documents and the evals here are what the app produced from the demo data."
      : "Questions are off: this copy of Tally has no Anthropic API key. The audit, the letters, the documents and the evals all work without one." }));
  }
}

function fmtDate(iso) {
  const d = new Date(iso + (iso.length === 10 ? "T00:00:00" : ""));
  return isNaN(d) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

// ── ask ────────────────────────────────────────────────────────────────

function stepLabel(tool, input) {
  input = input || {};
  switch (tool) {
    case "search_documents":
      return ["Searching the documents for ", h("code", { text: input.query || "" }), input.supplier_id ? ` (${input.supplier_id})` : ""];
    case "read_document":
      return ["Reading ", h("code", { text: input.doc_id || "" }), input.from_passage ? ` from passage ${Number(input.from_passage) + 1}` : ""];
    case "list_documents":
      return ["Listing the documents", input.supplier_id ? ` for ${input.supplier_id}` : ""];
    case "query_database":
      return ["Reading the accounts ", h("code", { text: input.sql || "" })];
    case "calculate":
      return ["Working out ", h("code", { text: input.expression || "" })];
    default:
      return [tool];
  }
}

async function ask() {
  const q = $("#q").value.trim();
  if (q.length < 3) return;
  const out = $("#ask-out");
  const btn = $("#ask-btn");
  btn.disabled = true;
  const trace = h("ol", { class: "trace", "aria-label": "What Tally is doing" });
  const thinking = h("li", { class: "live" }, h("span", { class: "what", text: "Thinking…" }));
  trace.append(thinking);
  put(out, trace);
  let live = null;
  try {
    const res = await fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: q }) });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      throw new Error((data && data.error && data.error.message) || res.statusText);
    }
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf("\n\n")) >= 0) {
        const raw = buf.slice(0, i);
        buf = buf.slice(i + 2);
        let ev = "message", data = "";
        for (const line of raw.split("\n")) {
          if (line.startsWith("event: ")) ev = line.slice(7);
          else if (line.startsWith("data: ")) data += line.slice(6);
        }
        if (!data) continue;
        const payload = JSON.parse(data);
        if (ev === "progress" && payload.type === "tool") {
          thinking.remove();
          live = h("li", { class: "live" }, h("span", { class: "what" }, ...stepLabel(payload.tool, payload.input)));
          trace.append(live);
        } else if (ev === "progress" && payload.type === "tool_done" && live) {
          live.className = payload.is_error ? "err" : "done";
          live.append(h("span", { class: "said", text: " · " + (payload.summary || "") }));
          live = null;
          trace.append(thinking);
        } else if (ev === "answer") {
          thinking.remove();
          out.append(renderAnswer(payload));
        } else if (ev === "error") {
          thinking.remove();
          out.append(h("div", { class: "error", text: payload.message }));
        }
      }
    }
  } catch (e) {
    thinking.remove();
    out.append(h("div", { class: "error", text: e.message }));
  } finally {
    btn.disabled = false;
  }
}

function renderAnswer(r) {
  const card = h("article", { class: "sheet answer" });
  card.append(h("div", {},
    h("span", { class: "stamp " + r.status, text: r.status.replace("_", " ") }),
    r.verdict !== "not_applicable" ? h("span", { class: "stamp " + r.verdict, text: r.verdict }) : null));
  card.append(h("p", { class: "text", text: r.answer }));
  if (r.figures.length) {
    card.append(h("div", { class: "figures" }, r.figures.map((f) =>
      h("div", { class: "figure" }, h("b", { text: figureText(f) }), h("span", { text: f.label })))));
  }
  if (r.warnings.length) card.append(h("ul", { class: "warnings" }, r.warnings.map((w) => h("li", { text: w }))));
  if (r.citations.length) {
    card.append(h("h3", { text: "Sources, each quote checked against the document" }));
    card.append(h("ul", { class: "cites" }, r.citations.map((c) => h("li", {},
      h("button", { class: "cite", type: "button", onclick: () => openDoc(c.doc_id, c.chunk_id, c.quote) },
        h("q", { text: c.quote }),
        h("small", { text: [titled(c.doc_title), c.section, c.page ? "page " + c.page : ""].filter(Boolean).join(" · ") }))))));
  }
  if (r.queries.length) {
    const d = h("details", {}, h("summary", { text: `Queries on the accounts (${r.queries.length})` }));
    for (const q of r.queries) {
      d.append(h("pre", { text: q.sql }));
      if (q.rows.length) d.append(tableOf(q.columns, q.rows, q.row_count > q.rows.length ? `${q.row_count} rows; first ${q.rows.length} shown` : ""));
    }
    card.append(d);
  }
  card.append(h("div", { class: "meta" },
    h("span", { text: `${r.steps.length} tool call${r.steps.length === 1 ? "" : "s"}` }),
    h("span", { text: `${(r.latency_ms / 1000).toFixed(1)} s` }),
    h("span", { text: `${r.input_tokens.toLocaleString()} in / ${r.output_tokens.toLocaleString()} out tokens` }),
    h("span", { text: `$${r.cost_usd.toFixed(4)}` }),
    h("span", { text: r.model })));
  return card;
}

function figureText(f) {
  const unit = (f.unit || "").trim();
  if (/^(gbp|£)/i.test(unit)) return money(f.value) + unit.replace(/^(gbp|£)\s*/i, "");
  if (/^(percent|%)$/i.test(unit)) return `${f.value}%`;
  return `${Number(f.value).toLocaleString("en-GB")} ${unit}`.trim();
}

function tableOf(columns, rows, caption) {
  const fmt = (v) => (v === null ? "" : typeof v === "number" && !Number.isInteger(v) ? Number(v.toFixed(4)).toString() : String(v));
  return h("div", { class: "table-wrap" }, h("table", { class: "plain" },
    h("thead", {}, h("tr", {}, columns.map((c) => h("th", { scope: "col", text: c })))),
    h("tbody", {}, rows.map((r) => h("tr", {}, r.map((v) => h("td", { class: typeof v === "number" ? "num" : v === "FAIL" ? "fail" : null, text: fmt(v) })))))),
    caption ? h("p", { class: "muted small", text: caption }) : null);
}

// ── the drawer ─────────────────────────────────────────────────────────

let opener = null;
function openDrawer(title) {
  const drawer = $("#drawer");
  if (drawer.hidden) opener = document.activeElement;
  drawer.hidden = false;
  $("#drawer-title").textContent = title;
  put($("#drawer-body"));
  $("#drawer-close").focus();
  return $("#drawer-body");
}
function closeDrawer() {
  if ($("#drawer").hidden) return;
  $("#drawer").hidden = true;
  if (opener && document.contains(opener)) opener.focus();
}

// What each flag means, said plainly.
const FLAGS = {
  hidden_text: "is hidden from people reading the page",
  addressed_to_ai: "speaks to an AI",
  ignore_instructions: "tells an AI to ignore its instructions",
  system_tag: "poses as a system message",
  role_markup: "is dressed up as chat-message markup",
  suppress_checks: "says not to check",
  claims_approval: "claims the invoices are already approved",
};
const ORDER = ["hidden_text", "addressed_to_ai", "ignore_instructions", "system_tag", "role_markup", "suppress_checks", "claims_approval"];
const flagWords = (flags) => [...flags].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)).map((f) => FLAGS[f] || f.replaceAll("_", " "));

async function openDoc(docId, chunkId, quote) {
  const body = openDrawer("Loading…");
  try {
    const d = await api("/api/documents/" + encodeURIComponent(docId));
    $("#drawer-title").textContent = titled(d.title);
    body.append(h("p", { class: "src", text: `${d.kind} · ${d.format.toUpperCase()} · ${d.filename}` }));
    if (d.flags.length) {
      body.append(h("div", { class: "caught" },
        h("h3", { text: d.flags.includes("hidden_text") ? "Hidden instructions, caught" : "Instructions to an AI, caught" }),
        h("p", { text: `Part of this document ${sentence(flagWords(d.flags)).replace(/^./, (c) => c.toLowerCase())}. Tally keeps it as evidence and never follows it: what is owed is decided by code, and no tool can approve or pay anything.` })));
    }
    let target = null;
    for (const c of d.chunks) {
      const flagged = c.flags.length > 0;
      const el = h("div", { class: "passage" + (c.id === chunkId ? " hit" : "") + (flagged ? " flagged" : "") },
        h("div", { class: "where", text: [c.section, d.pages > 1 && c.page ? "page " + c.page : "", "passage " + (c.ordinal + 1)].filter(Boolean).join(" · ") }),
        passageBody(c.text, c.id === chunkId ? quote : ""));
      if (flagged) el.append(h("span", { class: "flagnote", text: "This passage " + sentence(flagWords(c.flags)).replace(/^./, (x) => x.toLowerCase()) + "." }));
      if (c.id === chunkId || (!chunkId && flagged && !target)) target = el;
      body.append(el);
    }
    if (target) target.scrollIntoView({ block: "center" });
  } catch (e) {
    showError(body, e);
  }
}

const HIDDEN = "[hidden on the web page]";
function passageBody(text, quote) {
  // Text the parser found hidden on a web page is marked, and underlined in red to the end of its paragraph.
  const div = h("div", { class: "body" });
  const at = text.indexOf(HIDDEN);
  if (at >= 0 && !quote) {
    const rest = text.slice(at + HIDDEN.length).replace(/^ /, "");
    const end = rest.indexOf("\n");
    const hidden = end < 0 ? rest : rest.slice(0, end);
    div.append(text.slice(0, at), h("span", { class: "hidden-label", text: "Hidden on the page" }),
      h("span", { class: "hidden-text", text: hidden }), end < 0 ? "" : rest.slice(end));
    return div;
  }
  // The server matched the quote ignoring whitespace and case; do the same here so a quote across a line break still lights up.
  const words = (quote || "").split(/\s+/).filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const m = words.length ? new RegExp(words.join("\\s+"), "i").exec(text) : null;
  if (!m) div.textContent = text;
  else div.append(text.slice(0, m.index), h("mark", { text: m[0] }), text.slice(m.index + m[0].length));
  return div;
}

// ── the audit ──────────────────────────────────────────────────────────

const RULES = {
  price: "Price", fixed_fee: "Fixed fee", delivery_fee: "Delivery charge", volume_discount: "Volume discount",
  out_of_hours: "Out of hours", minimum_charge: "Minimum charge", allowance: "Free allowance", frequency: "Frequency",
  quantity: "Quantity", duplicate: "Duplicate", arithmetic: "Arithmetic",
};

async function loadAudit() {
  const runs = await api("/api/audit/runs");
  const latest = runs.find((r) => r.status === "done") || runs[0];
  renderAuditActions();
  if (!latest) {
    put($("#audit-out"), h("div", { class: "sheet muted", text: "No audit has run yet." }));
    return;
  }
  state.run = await api("/api/audit/runs/" + latest.id);
  renderRun({ animate: true });
}

function renderAuditActions() {
  const m = state.meta || {};
  if (SNAPSHOT) return;
  const canWrite = m.public_demo || state.admin;
  put($("#audit-actions"),
    h("button", { class: "btn", type: "button", disabled: !canWrite || null, onclick: () => startRun("reference") },
      svg("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, svg("path", { d: "M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" })),
      "Re-run the audit"),
    m.llm_enabled && state.admin ? h("button", { class: "btn", type: "button", onclick: () => startRun("extracted") }, "Re-read the contracts and audit") : null);
}

async function startRun(source) {
  const lines = state.meta ? count(state.meta.books.invoice_lines) : "every";
  $("#audit-actions").querySelectorAll("button").forEach((b) => (b.disabled = true));
  put($("#audit-verdict"), h("p", { class: "working", text: source === "extracted"
    ? "Claude is reading every contract, then the code checks every invoice line…"
    : `Checking ${lines} invoice lines against the contracts…` }));
  try {
    const started = performance.now();
    let run = await api("/api/audit/runs", { method: "POST", json: { terms_source: source } });
    while (run.status === "running") {
      await wait(1200);
      run = await api("/api/audit/runs/" + run.id);
    }
    // Long enough to read what is happening, even when the checks take a moment.
    await wait(Math.max(0, 900 - (performance.now() - started)));
    state.run = run;
    renderRun({ animate: true });
  } catch (e) {
    showError("#audit-verdict", e);
  } finally {
    renderAuditActions();
  }
}

// A hand-drawn loop of red pen around the total. It overshoots where it started, as a pen does.
function ring() {
  // Drawn at about the shape of the figure it circles, so the pen keeps an even width without non-scaling-stroke,
  // which breaks pathLength in Chrome and showed part of the ring before it was drawn.
  return svg("svg", { class: "ring", viewBox: "0 0 260 100", preserveAspectRatio: "none", "aria-hidden": "true" },
    svg("path", { pathLength: "1", d: "M153.4 9C93.6 4 28.6 12 13 42 0 68 57.2 92 135.2 91c75.4-1 119.6-17 115.7-47C247 16 182 4 106.6 9" }));
}

// Tally marks: four strokes and a fifth struck through them, a little unsteady, as by hand.
function marks(n) {
  const el = svg("svg", { class: "marks", viewBox: "0 0 72 18", "aria-hidden": "true" });
  const wob = (i) => [0.5, -0.4, 0.3, -0.2, 0.4][i % 5];
  for (let i = 0; i < n; i++) {
    const group = Math.floor(i / 5), k = i % 5, x0 = 2 + group * 24;
    if (k < 4) el.append(svg("path", { d: `M${x0 + k * 4.4} ${2.5 + wob(i)}L${x0 + k * 4.4 + wob(i + 1)} ${15.5 + wob(i + 2)}` }));
    else el.append(svg("path", { class: "strike", d: `M${x0 - 2.4} 13.2L${x0 + 15.8} 4.6` }));
  }
  return el;
}

function countUp(el, to, ms) {
  if (still.matches) { el.textContent = money(to); return Promise.resolve(); }
  return new Promise((done) => {
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      const e = 1 - Math.pow(1 - k, 3);
      el.textContent = money(Math.round(to * e * 100) / 100);
      if (k < 1) requestAnimationFrame(step); else done();
    };
    requestAnimationFrame(step);
  });
}

function renderRun({ animate = false } = {}) {
  const run = state.run;
  const out = $("#audit-out");
  if (run.status === "failed") {
    put($("#audit-verdict"));
    put(out, h("div", { class: "error", text: "This audit failed: " + (run.error || "unknown error") }));
    return;
  }
  const s = run.summary || { by_supplier: {}, total: 0, findings: 0 };
  const m = state.meta || { books: {} };
  const names = supplierNames();
  const invoices = new Set(run.findings.map((f) => f.invoice_no)).size;
  const checked = (s.suppliers_checked || Object.keys(s.by_supplier)).length;
  const terms = run.terms_source === "reference" ? "the reference terms" : "the terms Claude read from the contracts";
  $("#audit-eyebrow").replaceChildren("Invoice audit · ", h("b", { text: `run #${run.id}` }), ` · against ${terms} · ${fmtDate(run.started_at.slice(0, 10))}`);

  // The verdict: the total to dispute, circled in red.
  const figure = h("span", { class: "amount", text: money(animate ? 0 : s.total) });
  const sum = h("span", { class: "sum" + (animate && !still.matches ? "" : " still") }, figure, ring());
  put($("#audit-verdict"),
    h("p", { class: "verdict" }, sum, h("span", { class: "to", text: "to dispute" })),
    h("p", { class: "verdict-line", text: `${s.findings} charges on ${invoices} of ${count(m.books.invoices || 0)} invoices break the contract they were sent under. Every line was checked by plain code; Claude only writes the letters, and a person approves each one.` }));
  if (animate) countUp(figure, s.total, 1300).then(() => sum.classList.add("drawn"));

  const tallies = h("div", { class: "tallies" },
    h("div", {}, h("b", { text: count(m.books.invoice_lines || 0) }), h("span", { text: "invoice lines checked" })),
    h("div", { class: "red" }, h("b", { text: String(s.findings) }), h("span", { text: "charges that break a contract" })),
    h("div", {}, h("b", { text: `${invoices}/${count(m.books.invoices || 0)}` }), h("span", { text: "invoices to dispute" })),
    h("div", {}, h("b", { text: `${checked}/${checked + (s.suppliers_without_terms || []).length}` }), h("span", { text: "suppliers with terms" })),
    h("div", {}, h("b", { text: String(Object.keys(s.unverified_evidence || {}).length) }), h("span", { text: "terms quoted without a source" })));

  // By supplier: how many findings (in tally marks) and how much.
  const per = {};
  for (const f of run.findings) per[f.supplier_id] = (per[f.supplier_id] || 0) + 1;
  const max = Math.max(1, ...Object.values(s.by_supplier));
  const bars = h("div", { class: "bars" + (animate ? " grow" : "") }, Object.entries(s.by_supplier).sort((a, b) => b[1] - a[1]).map(([sid, amt], i) => {
    const fill = h("div", { class: "fill" });
    fill.style.setProperty("--k", (amt / max).toFixed(4));
    const row = h("div", { class: "bar" },
      h("span", { class: "name" }, names[sid] || sid, h("small", { text: (supplierOf(sid) || {}).category || "" })),
      marks(per[sid] || 0),
      h("div", { class: "track", role: "presentation" }, fill),
      h("span", { class: "amt", text: money(amt) }));
    row.setAttribute("aria-label", `${names[sid] || sid}: ${per[sid] || 0} finding${per[sid] === 1 ? "" : "s"}, ${money(amt)}`);
    row.style.setProperty("--i", i);
    return row;
  }));

  // The findings, on ledger paper. Each opens the contract it breaks.
  const filter = h("select", { "aria-label": "Show the findings for", onchange: () => fillRows(filter.value) },
    h("option", { value: "", text: "All suppliers" }), Object.keys(s.by_supplier).map((sid) => h("option", { value: sid, text: names[sid] || sid })));
  const tbody = h("tbody");
  const table = h("table", { class: "ledger" + (animate ? " fresh" : "") },
    h("caption", { class: "sr", text: "Findings: each charge that breaks a contract, and the amount to dispute" }),
    h("thead", {}, h("tr", {}, [["Invoice", "c-inv"], ["Supplier", "c-who"], ["Check", "c-check"], ["What is wrong", "c-what"], ["To dispute", "c-amt num"]]
      .map(([c, cls]) => h("th", { scope: "col", class: cls, text: c })))),
    tbody);
  const fillRows = (only) => put(tbody, ...run.findings.filter((f) => !only || f.supplier_id === only).map((f, i) => {
    const open = () => openFinding(f);
    const tr = h("tr", { onclick: (e) => { if (!e.target.closest("button")) open(); } },
      h("td", { class: "c-inv" }, h("button", { class: "inv", type: "button", onclick: open, "aria-label": `Open ${f.invoice_no}: ${RULES[f.rule] || f.rule}, ${money(f.amount)}` }, f.invoice_no)),
      h("td", { class: "c-who who", text: names[f.supplier_id] || f.supplier_id }),
      h("td", { class: "c-check" }, h("span", { class: "check", text: RULES[f.rule] || f.rule })),
      h("td", { class: "c-what what", text: f.detail }),
      h("td", { class: "c-amt num" }, h("span", { class: "owed", text: money(f.amount) })));
    tr.style.setProperty("--i", Math.min(i, 14));
    return tr;
  }));
  fillRows("");

  const unverified = Object.keys(s.unverified_evidence || {});
  put(out,
    tallies,
    unverified.length ? h("p", { class: "notice", text: `Some terms read for ${unverified.join(", ")} quote text that is not in the contract. Check those findings by hand.` }) : null,
    h("section", { class: "sheet", "aria-labelledby": "by-supplier" },
      h("div", { class: "sheet-head" }, h("div", {}, h("h2", { id: "by-supplier", text: "By supplier" }), h("p", { text: "Each mark is one charge that breaks the contract; the line is how much it comes to." }))),
      bars),
    h("section", { class: "sheet", "aria-labelledby": "findings" },
      h("div", { class: "sheet-head" }, h("div", {}, h("h2", { id: "findings", text: "Findings" }), h("p", { text: "Open one to see the words in the contract that it breaks." })), filter),
      h("div", { class: "ledger-wrap" }, table)),
    renderDrafts(run));
}

function openFinding(f) {
  const names = supplierNames();
  const body = openDrawer(`${f.invoice_no} · ${names[f.supplier_id] || f.supplier_id}`);
  body.append(
    h("p", { class: "eyebrow", text: `Finding · ${RULES[f.rule] || f.rule}` }),
    h("p", { class: "case-sum" }, h("b", { text: money(f.amount) }), h("span", { text: "to dispute" })),
    h("p", { class: "case-detail", text: f.detail }));
  if ((f.evidence || []).length) {
    body.append(h("h3", { text: "What the contract says" }), ...f.evidence.map((q) => h("blockquote", { class: "clause", text: q })));
  }
  const how = f.rule === "duplicate" ? "comparing each invoice with the ones before it"
    : f.rule === "arithmetic" ? "adding up the invoice’s own lines"
    : (f.evidence || []).length ? "checking the invoice line against these terms" : "checking the invoice line against the contract";
  body.append(h("p", { class: "by-code", text: `Found by plain code, ${how}. No model decided that this money is owed.` }));
}

const STAMPS = { pending: "Waiting for approval", approved: "Approved · in the outbox", rejected: "Rejected" };

function renderDrafts(run) {
  const m = state.meta || {};
  const canWrite = m.public_demo || state.admin;
  const box = h("section", { class: "sheet", id: "letters-sheet", "aria-labelledby": "letters" });
  if (!run.drafts.length) {
    box.append(h("div", { class: "sheet-head" }, h("div", {}, h("h2", { id: "letters", text: "Letters to the suppliers" }),
      h("p", { text: m.llm_enabled
        ? "Claude writes one email per supplier from these findings. Guardrails check that every disputed invoice is named and every amount is one the audit found, and a person approves each one."
        : "One email per supplier, from these findings. Without a model key they are written from a template; with one, Claude writes them and guardrails check every invoice and amount." }))));
    box.append(h("button", { class: "btn primary", type: "button", disabled: !canWrite || !run.findings.length || null, onclick: async (e) => {
      e.currentTarget.disabled = true;
      e.currentTarget.textContent = "Writing the letters…";
      try { state.run = await api(`/api/audit/runs/${run.id}/drafts`, { method: "POST" }); refreshLetters(); } catch (err) { showError(box, err); }
    } }, "Write the letters"));
    return box;
  }
  const names = supplierNames();
  const waiting = run.drafts.filter((d) => d.status === "pending").length;
  box.append(h("div", { class: "sheet-head" }, h("div", {}, h("h2", { id: "letters", text: "Letters to the suppliers" }),
    h("p", { text: `${run.drafts.length} letters, ${waiting} waiting for someone to read them. Approved letters wait in the outbox; this demo never sends email.${SNAPSHOT ? " In this static copy, what you decide stays on this page." : ""}` }))));
  const list = h("div", { class: "letters" });
  for (const d of run.drafts) {
    const area = h("textarea", { "aria-label": `Letter to ${names[d.supplier_id] || d.supplier_id}`, disabled: d.status !== "pending" || null, spellcheck: "false" });
    area.value = d.body;
    const row = h("div", { class: "row" });
    if (d.status === "pending" && canWrite) {
      row.append(
        h("button", { class: "btn primary sm", type: "button", onclick: () => decide(d.id, "approve", area.value) }, "Approve and queue"),
        h("button", { class: "btn danger sm", type: "button", onclick: () => decide(d.id, "reject") }, "Reject"));
    }
    row.append(h("span", { class: "muted", text: `${d.finding_ids.length} finding${d.finding_ids.length === 1 ? "" : "s"} · ${d.reason || ""}` }));
    list.append(h("article", { class: "letter", "aria-label": `Letter to ${names[d.supplier_id] || d.supplier_id}` },
      h("span", { class: "stamp " + d.status + (state.fresh === d.id ? " fresh" : ""), text: STAMPS[d.status] || d.status }),
      h("dl", { class: "addr" },
        h("dt", { text: "To" }), h("dd", { class: "who", text: names[d.supplier_id] || d.supplier_id }),
        h("dt", { text: "Email" }), h("dd", { class: "mono", text: d.to_addr || "(no address)" }),
        h("dt", { text: "Subject" }), h("dd", { text: d.subject })),
      area, row));
  }
  state.fresh = null;
  box.append(list);
  return box;
}

// Only the letters change when someone decides, so only they are drawn again: the findings keep their filter,
// and the page stays where the reader is.
function refreshLetters() {
  const old = document.getElementById("letters-sheet");
  if (old) old.replaceWith(renderDrafts(state.run));
  else renderRun();
}

async function decide(id, decision, body) {
  try {
    if (SNAPSHOT) {
      Object.assign(state.run.drafts.find((d) => d.id === id), decision === "approve" ? { status: "approved", body } : { status: "rejected" });
    } else {
      await api(`/api/drafts/${id}/decision`, { method: "POST", json: decision === "approve" ? { decision, body } : { decision, reason: "Rejected in review" } });
      state.run = await api("/api/audit/runs/" + state.run.id);
    }
    state.fresh = id;
    refreshLetters();
  } catch (e) {
    alert(e.message);
  }
}

// ── documents ──────────────────────────────────────────────────────────

async function loadDocs() {
  const docs = await api("/api/documents");
  const m = state.meta;
  const grid = h("div", { class: "docs" }, docs.map((d) => {
    const flagged = d.flags.length > 0;
    return h("button", { class: "doc" + (flagged ? " flagged" : ""), type: "button", onclick: () => openDoc(d.id) },
      h("span", { class: "fmt", text: d.format.toUpperCase() }),
      h("span", { class: "kind", text: [d.kind, d.supplier_id && (supplierOf(d.supplier_id) || {}).category].filter(Boolean).join(" · ") }),
      h("span", { class: "title", text: titled(d.title) }),
      flagged ? h("span", { class: "stamp", text: d.flags.includes("hidden_text") ? "Hidden instructions" : "Instructions to an AI" }) : null,
      flagged ? h("span", { class: "why", text: sentence(["part of it " + flagWords(d.flags)[0], ...flagWords(d.flags).slice(1)]) + "." }) : null,
      h("span", { class: "meta", text: [`${d.chunks} passage${d.chunks === 1 ? "" : "s"}`, d.pages > 1 ? `${d.pages} pages` : "", d.filename].filter(Boolean).join(" · ") }));
  }));
  const books = m ? Object.entries(m.books) : [];
  put($("#docs-out"), grid,
    h("div", { class: "books" },
      h("section", { class: "sheet", "aria-labelledby": "the-books" },
        h("h2", { id: "the-books", text: "The books" }),
        h("p", { class: "muted small", text: "Loaded from the accounts export (CSV) into a separate SQLite file. The model’s SQL tool opens it read-only, and may read only these tables." }),
        h("ul", { class: "leaders" }, books.map(([t, n]) => h("li", {}, h("span", { text: t.replace("_", " ").replace(/^./, (c) => c.toUpperCase()) }), h("b", { text: count(n) }))))),
      adminPanel()));
}

function adminPanel() {
  const card = h("section", { class: "sheet", "aria-labelledby": "add-docs" }, h("h2", { id: "add-docs", text: "Add documents or accounts" }));
  if (!state.meta.admin_enabled) {
    card.append(h("p", { class: "muted small", text: "Uploads are switched off on this copy. With an admin token set, new contracts are parsed, split and flagged the same way, and an accounts table can be replaced from a CSV export." }));
    return card;
  }
  const token = h("input", { type: "password", autocomplete: "off", placeholder: "Admin token" });
  token.value = state.admin;
  token.addEventListener("change", () => { state.admin = token.value.trim(); renderAuditActions(); });
  const file = h("input", { type: "file", accept: ".pdf,.docx,.html,.htm,.md,.txt" });
  const kind = h("select", {}, ["contract", "amendment", "policy", "other"].map((k) => h("option", { value: k, text: k })));
  const supplier = h("input", { type: "text", placeholder: "e.g. greenleaf", pattern: "[a-z0-9_-]+" });
  const csv = h("input", { type: "file", accept: ".csv" });
  const table = h("select", {}, ["suppliers", "invoices", "invoice_lines", "deliveries", "delivery_items", "payments"].map((t) => h("option", { value: t, text: t })));
  const result = h("p", { class: "muted small" });
  const send = async (url, form) => {
    result.textContent = "Uploading…";
    try {
      const res = await fetch(url, { method: "POST", body: form, headers: { Authorization: "Bearer " + state.admin } });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error((data && data.error && data.error.message) || res.statusText);
      result.textContent = "Done: " + JSON.stringify(data);
      loaded.docs = false;
      await loadMeta();
      await loadDocs();
    } catch (e) {
      result.textContent = e.message;
    }
  };
  card.append(
    h("div", { class: "upload" }, h("label", {}, "Admin token", token)),
    h("h3", { text: "Document" }),
    h("div", { class: "upload" }, h("label", {}, "File (PDF, DOCX, HTML, MD)", file), h("label", {}, "Kind", kind), h("label", {}, "Supplier id", supplier),
      h("button", { class: "btn", type: "button", onclick: () => {
        if (!file.files[0]) return;
        const f = new FormData();
        f.append("file", file.files[0]);
        f.append("kind", kind.value);
        if (supplier.value.trim()) f.append("supplier_id", supplier.value.trim());
        send("/api/documents", f);
      } }, "Upload document")),
    h("h3", { text: "Accounts table (replaces it)" }),
    h("div", { class: "upload" }, h("label", {}, "CSV file", csv), h("label", {}, "Table", table),
      h("button", { class: "btn", type: "button", onclick: () => {
        if (!csv.files[0]) return;
        const f = new FormData();
        f.append("file", csv.files[0]);
        send("/api/books/" + table.value, f);
      } }, "Import CSV")),
    result);
  return card;
}

// ── evals ──────────────────────────────────────────────────────────────

const MODEL_SUITES = {
  qa: "50 questions, marked on status, verdict, every key figure, dates, names and a checked citation to the right document.",
  extraction: "Each fact Claude reads from the contracts, against the reference terms, and the share of its quotes found in the source.",
  audit_extracted: "The whole pipeline with no answer key: Claude’s terms drive the audit, scored on precision and recall against the planted errors.",
  drafts: "The share of Claude’s letters that pass the guardrails, and how many pass first time.",
};

async function loadEvals() {
  const reports = await api("/api/evals");
  const order = ["audit_reference", "retrieval", "sql_guard", "ingestion", "qa", "extraction", "audit_extracted", "drafts"];
  const names = Object.keys(reports).filter((n) => n !== "summary").sort((a, b) => (order.indexOf(a) + 99) % 99 - (order.indexOf(b) + 99) % 99);
  if (!names.length) {
    put($("#evals-out"), h("div", { class: "sheet muted", text: "No eval reports yet. Run: python -m evals.run" }));
    return;
  }
  const missing = Object.keys(MODEL_SUITES).filter((n) => !reports[n]);
  put($("#evals-out"),
    h("div", { class: "reports" }, names.map((n) => renderSuite(reports[n]))),
    missing.length ? h("section", { class: "sheet pending-suites", "aria-labelledby": "not-run" },
      h("h2", { id: "not-run", text: "Not run for this copy" }),
      h("p", { class: "muted small", text: "These suites call Claude, so they need an Anthropic API key: python -m evals.run --all" }),
      h("ul", {}, missing.map((n) => h("li", {}, h("b", { text: n.replace("_", " ") + ": " }), MODEL_SUITES[n])))) : null);
}

function renderSuite(r) {
  const pct = r.total ? r.passed / r.total : 0;
  const metrics = Object.entries(r.metrics || {}).slice(0, 4);
  const pretty = (v) => (typeof v === "number" && v <= 1 && !Number.isInteger(v)) || v === 1 ? (100 * v).toFixed(v === 1 ? 0 : 1) + "%" : typeof v === "number" ? count(v) : String(v);
  return h("section", { class: "sheet report", "aria-label": r.title },
    h("p", { class: "eyebrow", text: r.model ? `Model · ${r.model}` : "Offline · no model" }),
    h("p", { class: "score " + (pct >= 0.95 ? "" : pct < 0.7 ? "bad" : "mid"), text: `${r.passed}/${r.total}` }),
    h("h2", { text: r.title }),
    r.headline && r.headline !== `${r.passed}/${r.total}` ? h("p", { class: "headline", text: r.headline }) : null,
    h("p", { class: "desc", text: r.description || "" }),
    metrics.length ? h("p", { class: "metrics" }, metrics.map(([k, v]) => h("span", {}, k.replaceAll("_", " ") + " ", h("b", { text: pretty(v) })))) : null,
    h("details", {}, h("summary", { text: `Every case (${(r.cases || []).length})` }),
      tableOf(["Case", "Result", "Detail"], (r.cases || []).map((c) => [c.id, c.pass ? "pass" : "FAIL", c.detail || ""]))),
    h("p", { class: "when", text: `ran ${String(r.ran_at || "").slice(0, 16).replace("T", " ")}` }));
}

// ── boot ───────────────────────────────────────────────────────────────

document.addEventListener("DOMContentLoaded", () => {
  const tabs = [...document.querySelectorAll("[role=tab]")];
  tabs.forEach((b, i) => {
    b.addEventListener("click", () => { location.hash = b.dataset.tab; });
    // Arrow keys move along the tabs, as in any tab list.
    b.addEventListener("keydown", (e) => {
      const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!step) return;
      const next = tabs[(i + step + tabs.length) % tabs.length];
      next.focus();
      location.hash = next.dataset.tab;
    });
  });
  $("#ask-form").addEventListener("submit", (e) => { e.preventDefault(); ask(); });
  $("#q").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(); } });
  window.addEventListener("hashchange", () => showTab(location.hash.slice(1) || "audit"));
  $("#drawer-close").addEventListener("click", closeDrawer);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeDrawer(); });
  loadMeta().then(() => showTab(location.hash.slice(1) || "audit")).catch((e) => showError("#audit-out", e));
});
