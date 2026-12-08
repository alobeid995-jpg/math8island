/* New test: one page with every setting, for the three kinds of test (typed, HTML file, Excel/CSV file). Only reached from Assessment > Tests. */
import { startManual } from "./teacherwork.js?v=1207u";
import { uploadHtmlTest } from "./liveteacher.js?v=1207u";

const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const KINDS = { manual: ["✍️", "Typed test", "You type the questions on the next screen."], html: ["📄", "HTML test", "Your own interactive test file."], excel: ["📊", "Excel / CSV test", "One row per question, from a file."] };
let modal = null, kind = "manual", aud = "main", sel = { cls: new Set(), lv: new Set() }, msg = "", busy = false, keep = {};
const classes = () => [...new Set([...(typeof CLASSES !== "undefined" ? CLASSES : []), "8G", "8D"])];
const esuClasses = () => [...new Set((window.__esuStudents ? window.__esuStudents() : []).map(s => s.cls).filter(Boolean))];

function chip(name, val, on, label) { return `<label class="nt-chip${on ? " on" : ""}"><input type="checkbox" data-nt-${name}="${esc(val)}" ${on ? "checked" : ""}>${esc(label == null ? val : label)}</label>`; }
function body() {
  const k = KINDS[kind], file = kind !== "manual", hasEsu = !!(window.__esuStudents && window.__esuStudents().length);
  const grp = aud === "esu"
    ? `<div class="nt-chips">${chip("all", "lv", sel.lv.size === 12, "All levels")}${Array.from({ length: 12 }, (_, i) => chip("lv", i + 1, sel.lv.has(i + 1), "Level " + (i + 1))).join("")}</div>`
    : `<div class="nt-chips">${chip("all", "cls", classes().length && classes().every(c => sel.cls.has(c)), "All my classes")}${classes().map(c => chip("cls", c, sel.cls.has(c))).join("")}</div>`;
  return `<div class="nt-top"><span class="nt-ic">${k[0]}</span><div><b>${k[1]}</b><small>${k[2]}</small></div><button type="button" class="ghost small" data-nt="back">Change</button></div>
  <section class="nt-sec"><h4>Who is it for?</h4>
    <div class="nt-seg"><button type="button" class="${aud === "main" ? "on" : ""}" data-nt="aud" data-v="main">Main stream</button><button type="button" class="${aud === "esu" ? "on" : ""}" data-nt="aud" data-v="esu"${hasEsu ? "" : " disabled title=\"No ESU students yet\""}>ESU</button></div>
    <p class="nt-hint">${aud === "esu" ? "Choose the levels that will see this test." : "Choose the classes that will see this test."}</p>${grp}</section>
  <section class="nt-sec"><h4>When</h4><div class="nt-row"><label>Opens<input id="ntFrom" type="datetime-local" value="${esc(keep.from || "")}"></label><label>Closes<input id="ntTo" type="datetime-local" value="${esc(keep.to || "")}"></label></div><p class="nt-hint">Leave empty for no time window. Students can start only between these two times.</p></section>
  <section class="nt-sec"><h4>Rules</h4><p class="nt-hint" style="margin-top:0">Warnings (leaving the page, copying, screenshot key) are only recorded and sent to you. The student is never kicked out, and cannot hand in until every question is answered.</p><div class="nt-row"><label>Minutes<input id="ntMin" type="number" min="1" max="180" value="${esc(keep.min || 30)}"></label><label>Attempts<input id="ntAtt" type="number" min="1" max="5" value="${esc(keep.att || 1)}"></label></div>
    ${kind === "html" ? "" : `<label class="nt-chk"><input type="checkbox" id="ntOne" ${keep.one ? "checked" : ""}> One question per screen, no going back</label>`}
    <label class="nt-chk"><input type="checkbox" id="ntHold" ${keep.hold === false ? "" : "checked"}> Hide marks until I release them</label></section>
  <section class="nt-sec"><h4>${file ? "The test" : "Title"}</h4><label class="nt-full">Title <small>${file ? "(empty = the title inside the file)" : ""}</small><input id="ntTitle" maxlength="80" value="${esc(keep.title || "")}" placeholder="e.g. Unit 4 test"></label>
    ${file ? `<label class="nt-full">${kind === "html" ? "HTML file" : "Excel or CSV file"}<input id="ntFile" type="file" accept="${kind === "html" ? ".html,.htm,text/html" : ".xlsx,.csv,text/csv"}"></label>` : ""}</section>
  <p id="ntMsg" role="status" class="nt-msg">${esc(msg)}</p>
  <div class="nt-bar"><button type="button" class="primary" data-nt="go" ${busy ? "disabled" : ""}>${kind === "manual" ? "Next: write the questions" : busy ? "Creating…" : "Create the test"}</button><button type="button" class="ghost" data-nt="close">Cancel</button></div>`;
}
function remember() {
  const v = id => (document.getElementById(id) || {}).value;
  keep = { from: v("ntFrom") || "", to: v("ntTo") || "", min: v("ntMin") || 30, warn: v("ntWarn") === "" ? 3 : +v("ntWarn"), att: v("ntAtt") || 1, title: v("ntTitle") || "", one: !!(document.getElementById("ntOne") || {}).checked, hold: (document.getElementById("ntHold") || { checked: true }).checked };
}
function paint() { modal.querySelector("#ntBody").innerHTML = body(); }
function ui() {
  if (modal) return;
  modal = document.createElement("div"); modal.className = "modal"; modal.id = "ntModal"; modal.hidden = true;
  modal.innerHTML = `<style>
#ntModal .nt-wrap{max-width:860px}#ntModal h3{font-size:30px;margin:0 0 4px}#ntModal .nt-top{display:flex;align-items:center;gap:14px;padding:14px 16px;border-radius:16px;background:#fff;border:1px solid #d6e2f6;margin:12px 0 18px}
#ntModal .nt-top div{flex:1;display:flex;flex-direction:column}#ntModal .nt-top small{color:#5a6b8a}#ntModal .nt-ic{width:46px;height:46px;border-radius:14px;background:#dbe9ff;display:grid;place-items:center;font-size:22px}
#ntModal .nt-sec{background:#fff;border:1px solid #d6e2f6;border-radius:18px;padding:18px 20px;margin-bottom:14px;box-shadow:0 8px 20px rgba(12,42,94,.05)}#ntModal .nt-sec h4{margin:0 0 10px;font-size:17px;color:#0c2a5e}
#ntModal .nt-seg{display:inline-flex;background:#eaf2ff;border-radius:14px;padding:4px;gap:2px}#ntModal .nt-seg button{all:unset;cursor:pointer;padding:9px 22px;border-radius:11px;font-weight:700;color:#0c2a5e}#ntModal .nt-seg button.on{background:#0c2a5e;color:#fff}#ntModal .nt-seg button[disabled]{opacity:.4;cursor:not-allowed}
#ntModal .nt-hint{margin:10px 0;color:#5a6b8a;font-size:14px}#ntModal .nt-chips{display:flex;flex-wrap:wrap;gap:8px}
#ntModal .nt-chip{display:inline-flex;align-items:center;padding:8px 14px;border-radius:99px;border:1.5px solid #cfdcf3;background:#f6faff;cursor:pointer;font-weight:600;user-select:none}#ntModal .nt-chip input{position:absolute;opacity:0;pointer-events:none}#ntModal .nt-chip.on{background:#1f5bbd;border-color:#1f5bbd;color:#fff}
#ntModal .nt-row{display:flex;flex-wrap:wrap;gap:14px}#ntModal .nt-row label,#ntModal .nt-full{display:flex;flex-direction:column;gap:5px;font-weight:600;font-size:14px;color:#0c2a5e}#ntModal .nt-full{margin-bottom:10px}
#ntModal input[type=number]{width:110px}#ntModal input:not([type=checkbox]){padding:9px 11px;border-radius:10px;border:1.5px solid #cfdcf3;font:inherit}#ntModal .nt-full input{width:100%;box-sizing:border-box}
#ntModal .nt-chk{display:flex;gap:9px;align-items:center;margin-top:12px;font-weight:600}#ntModal .nt-msg{min-height:20px;font-weight:700;color:#b3261e}#ntModal .nt-bar{display:flex;gap:10px;margin:6px 0 40px}
</style><div class="sheet nt-wrap" role="dialog" aria-modal="true" aria-label="New test"><h3>New test</h3><div id="ntBody"></div></div>`;
  document.body.appendChild(modal);
  modal.addEventListener("change", e => {
    const t = e.target;
    if (t.dataset.ntCls != null) { remember(); t.checked ? sel.cls.add(t.dataset.ntCls) : sel.cls.delete(t.dataset.ntCls); paint(); }
    else if (t.dataset.ntLv != null) { remember(); const n = +t.dataset.ntLv; t.checked ? sel.lv.add(n) : sel.lv.delete(n); paint(); }
    else if (t.dataset.ntAll != null) { remember(); if (t.dataset.ntAll === "cls") sel.cls = t.checked ? new Set(classes()) : new Set(); else sel.lv = t.checked ? new Set(Array.from({ length: 12 }, (_, i) => i + 1)) : new Set(); paint(); }
  });
  modal.addEventListener("click", async e => {
    const b = e.target.closest("[data-nt]"); if (!b) return; const a = b.dataset.nt;
    if (a === "close") { modal.hidden = true; return; }
    if (a === "back") { modal.hidden = true; if (window.__openAssessTests) window.__openAssessTests(); return; }
    if (a === "aud") { remember(); aud = b.dataset.v; paint(); return; }
    if (a !== "go" || busy) return;
    remember();
    const esu = aud === "esu", cls = esu ? esuClasses() : [...sel.cls], lv = [...sel.lv].sort((x, y) => x - y);
    const fail = t => { msg = t; paint(); };
    if (esu ? !lv.length : !cls.length) return fail(esu ? "Choose at least one level." : "Choose at least one class.");
    if (esu && !cls.length) return fail("No ESU students found.");
    const from = keep.from ? new Date(keep.from).getTime() : 0, to = keep.to ? new Date(keep.to).getTime() : 0;
    if (from && to && to <= from) return fail("The test must close after it opens.");
    const cfg = { esu, classes: cls, lv: esu ? lv : [], title: keep.title.trim(), min: Math.max(1, Math.min(180, +keep.min || 30)), warn: 99, att: Math.max(1, Math.min(5, +keep.att || 1)), one: !!keep.one, hold: keep.hold !== false, from: keep.from, to: keep.to };
    const f = (document.getElementById("ntFile") || {}).files;
    if (kind !== "manual" && !(f && f[0])) return fail(kind === "html" ? "Choose the HTML file." : "Choose the Excel or CSV file.");
    if (kind === "manual") { modal.hidden = true; return startManual(cfg, null); }
    if (kind === "excel") { modal.hidden = true; return startManual(cfg, f[0]); }
    busy = true; msg = ""; paint();
    try { const r = await uploadHtmlTest(f[0], cfg); busy = false; modal.hidden = true; window.__ntDone && window.__ntDone(`Test "${r.title}" created.` + (r.reports ? "" : " Note: this file does not report results to the site.")); }
    catch (er) { busy = false; fail("Could not create: " + ((er && (er.code || er.message)) || "error")); }
  });
}
export function openNewTest(k) { ui(); kind = KINDS[k] ? k : "manual"; aud = "main"; sel = { cls: new Set(), lv: new Set() }; msg = ""; busy = false; keep = {}; paint(); modal.hidden = false; }
