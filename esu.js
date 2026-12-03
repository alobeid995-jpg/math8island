// ESU department + Archive manager (teacher side).
//  ESU: classes the teacher marks as ESU live apart from the Grade lists. Their live worksheets, interactive lessons and game sets are uploaded here
//  (work/<id>, kind "htmlws", esu:true, classes = ESU classes only) so no other class ever sees them. State of "marked as ESU" = work/esu { kind:"esu", classes:[...] }.
//  Archive manager: one list of everything with a 📦 button (the same work/archive document the student page reads).
import { getDoc, getDocs, setDoc, updateDoc, deleteDoc, bcol, bdoc } from "./fb.js?v=1203g";
import { LIVE_WS, setUploaded, withBridge } from "./liveworks.js?v=1203g";
import { isArch, loadArch, setArch } from "./archive.js?v=1203g";
import { catalog } from "./islandmap.js?v=1203g";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let ESU = [];
export const isEsu = c => ESU.some(x => String(x).toUpperCase() === String(c).toUpperCase());
export async function loadEsu() { try { const s = await getDoc(bdoc("work", "esu")); ESU = (s.exists() && s.data().classes) || []; } catch {} return ESU; }
export async function setEsu(cls, on) {
  const n = on ? [...new Set([...ESU, cls])] : ESU.filter(x => x !== cls);
  await setDoc(bdoc("work", "esu"), { kind: "esu", classes: n, created: Date.now() }); ESU = n;
  if (on) { try { const s = await getDocs(bcol("work")); await Promise.all(s.docs.filter(d => d.data().kind === "htmlws" && d.data().esu && !(d.data().classes || []).includes(cls)).map(d => updateDoc(bdoc("work", d.id), { classes: [...(d.data().classes || []), cls] }))); } catch {} }
}
const allClasses = () => [...new Set([...(typeof CLASSES !== "undefined" ? CLASSES : []), "8G", "8D"])];
let modal = null, mode = "esu", msg = "", busy = false, open = {}, works = [], gl = [], exp = "";
const when = t => new Date(t).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const typeOf = w => w.gm ? "🎮 Game set" : w.il ? "🎓 Interactive lesson" : "📄 Live worksheet";

function ui() {
  if (modal) return;
  modal = document.createElement("div"); modal.className = "modal"; modal.hidden = true;
  modal.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" style="width:min(720px,100%);max-height:94vh;overflow:auto"><div id="esuBody"></div><input type="file" id="esuFile" accept=".html,.htm,text/html" hidden></div>';
  document.body.appendChild(modal);
  const st = document.createElement("style");
  st.textContent = ".es-card{border:1px solid var(--line,#d7deea);border-radius:14px;padding:10px 14px;margin:8px 0;background:var(--card,#fff);color:var(--ink,#13213f)}.es-card b{font-size:15px}.es-card small{display:block;color:var(--muted,#5d6a82)}.es-row{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;align-items:center}"
    + ".es-b{all:unset;box-sizing:border-box;cursor:pointer;padding:5px 12px;border-radius:99px;border:1.5px solid var(--line,#cdd5e3);font-size:13.5px;font-weight:700}.es-b.on{background:#1f9d55;border-color:#1f9d55;color:#fff}.es-b.pri{background:var(--accent,#2f4fd6);border-color:var(--accent,#2f4fd6);color:#fff}.es-b[disabled]{opacity:.5}"
    + ".es-tag{font-size:11.5px;font-weight:700;padding:2px 8px;border-radius:99px;background:#e1f4ec;color:#11865a}.es-ar{background:#fff1d6;color:#9a6100}.es-h{margin:16px 0 4px;font-size:16px}";
  document.head.appendChild(st);
  modal.addEventListener("click", async e => {
    if (e.target === modal) { modal.hidden = true; return; }
    const b = e.target.closest("[data-es]"); if (!b || busy) return;
    const a = b.dataset.es, id = b.dataset.id, c = b.dataset.c;
    if (a === "close") { modal.hidden = true; return; }
    if (a === "exp") { exp = exp === id ? "" : id; return paint(); }
    if (a === "preview") return preview(id);
    if (a === "up") return pick(b.dataset.k);
    busy = true; msg = ""; paint();
    try {
      if (a === "cls") { await setEsu(c, !isEsu(c)); msg = isEsu(c) ? c + " is now an ESU class." : c + " is a normal class again."; }
      else if (a === "arch") { await setArch(id, !isArch(id), allClasses()); msg = isArch(id) ? "Archived." : "Moved back to New work."; }
      else if (a === "tog") await toggleOpen(id, c);
      else if (a === "del") { const w = LIVE_WS.find(x => x.id === id); if (w && confirm('Delete "' + w.title + '"? Students will no longer see it. Their results stay.')) { await deleteDoc(bdoc("work", id)); await refresh(); } }
    } catch (er) { msg = "Could not save: " + ((er && (er.code || er.message)) || "error"); }
    busy = false; paint();
  });
}
async function toggleOpen(id, c) {
  const s = await getDoc(bdoc("work", "liveopen")), d = s.exists() ? s.data() : { kind: "liveopen", open: {} }, o = { ...(d.open || {}) };
  o[id] = { ...(o[id] || {}) }; if (o[id][c]) delete o[id][c]; else o[id][c] = Date.now();
  const classes = [...new Set(Object.values(o).flatMap(m => Object.keys(m || {})))];
  await setDoc(bdoc("work", "liveopen"), { ...d, kind: "liveopen", open: o, classes, created: Date.now() }); open = o;
  const w = LIVE_WS.find(x => x.id === id); if (w && !(w.classes || []).includes(c)) { await updateDoc(bdoc("work", id), { classes: [...(w.classes || []), c] }); w.classes = [...(w.classes || []), c]; }
  msg = o[id][c] ? `Started for ${c}. They can see it now.` : `Stopped for ${c}.`;
}
async function refresh() {
  const s = await getDocs(bcol("work")), d = s.docs.map(x => ({ id: x.id, ...x.data() }));
  setUploaded(d); d.filter(x => x.kind === "htmlws").forEach(x => { const w = LIVE_WS.find(y => y.id === x.id); if (w) w.classes = x.classes || []; });
  works = d.filter(x => !["material", "announcement", "funpark", "liveopen", "remind", "mylessons", "archive", "esu", "htmlws"].includes(x.kind) && Array.isArray(x.questions));
  const lo = d.find(x => x.id === "liveopen"); open = (lo && lo.open) || {};
}
function pick(k) {
  const f = document.getElementById("esuFile"); f.value = "";
  f.onchange = async () => {
    const file = f.files[0]; if (!file) return;
    if (!ESU.length) { msg = "First mark a class as ESU (the buttons at the top)."; return paint(); }
    if (file.size > 3e6) { msg = "That file is too big (over 3 MB)."; return paint(); }
    const html = await file.text(), t0 = ((html.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || file.name.replace(/\.html?$/i, "")).trim();
    const title = (prompt("Title (students see it):", t0) || "").trim(); if (!title) return;
    const sub = (prompt("Short line under the title (for example: Topic · Week 3). You can leave it empty.", "") || "").trim();
    busy = true; msg = "Uploading…"; paint();
    try { const id = "h" + Date.now().toString(36); await setDoc(bdoc("work", id), { kind: "htmlws", esu: true, title: title.slice(0, 80), sub: sub.slice(0, 80), html, classes: ESU.slice(), created: Date.now(), ...(k === "il" ? { il: true } : k === "gm" ? { gm: true } : {}) });
      await refresh(); exp = id; msg = `Uploaded "${title}". Press Start for an ESU class when you want them to see it.`; }
    catch (e) { msg = "Could not upload: " + ((e && (e.code || e.message)) || "error"); }
    busy = false; paint();
  };
  f.click();
}
async function preview(id) {
  let html = ""; try { const s = await getDoc(bdoc("work", id)); html = s.exists() ? s.data().html || "" : ""; } catch {}
  if (!html) { msg = "Could not open it."; return paint(); }
  const ov = document.createElement("div"); ov.style.cssText = "position:fixed;inset:0;z-index:99990;background:#000;display:flex;flex-direction:column";
  ov.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 12px;background:#141b2b;color:#fff;font:600 14px system-ui"><span>Preview (nothing is saved)</span><button type="button" style="all:unset;cursor:pointer;padding:6px 14px;background:#fff;color:#111;border-radius:8px">Close</button></div><iframe style="flex:1;border:0;background:#fff" sandbox="allow-scripts"></iframe>';
  ov.querySelector("iframe").srcdoc = withBridge(html); ov.querySelector("button").onclick = () => ov.remove(); document.body.appendChild(ov);
}
const archBtn = id => `<button type="button" class="es-b" data-es="arch" data-id="${esc(id)}" ${busy ? "disabled" : ""}>${isArch(id) ? "Move back to New work" : "📦 Archive (finished)"}</button>`;
function paintEsu(b) {
  const items = LIVE_WS.filter(w => w.esu), mark = a => items.filter(w => !!isArch(w.id) === a);
  const card = w => `<div class="es-card"><b>${esc(w.title)}</b> ${isArch(w.id) ? '<span class="es-tag es-ar">📦 Archived</span>' : ""}<small>${typeOf(w)}${w.sub ? " · " + esc(w.sub) : ""}</small>
    <div class="es-row"><span style="font-size:13px;font-weight:700">Start for:</span>${ESU.map(c => `<button type="button" class="es-b${open[w.id] && open[w.id][c] ? " on" : ""}" data-es="tog" data-id="${esc(w.id)}" data-c="${esc(c)}" ${busy ? "disabled" : ""}>${open[w.id] && open[w.id][c] ? "● " : ""}${esc(c)}</button>`).join("") || "<small>Mark a class as ESU first.</small>"}</div>
    <div class="es-row">${archBtn(w.id)}<button type="button" class="es-b" data-es="preview" data-id="${esc(w.id)}">Preview</button><button type="button" class="es-b" data-es="del" data-id="${esc(w.id)}" ${busy ? "disabled" : ""}>Delete</button></div></div>`;
  b.innerHTML = `<h3>ESU department</h3><p style="margin:4px 0 8px">ESU classes are kept apart from the Grade lists. Only ESU classes see what you upload here.</p>
    <h4 class="es-h">1. Which classes are ESU?</h4><div class="es-row">${allClasses().map(c => `<button type="button" class="es-b${isEsu(c) ? " on" : ""}" data-es="cls" data-c="${esc(c)}" ${busy ? "disabled" : ""}>${isEsu(c) ? "✓ " : ""}${esc(c)}${isEsu(c) ? " (ESU)" : ""}</button>`).join("")}</div>
    <h4 class="es-h">2. Upload for ESU</h4><div class="es-row"><button type="button" class="es-b pri" data-es="up" data-k="ws">+ Live worksheet</button><button type="button" class="es-b pri" data-es="up" data-k="il">+ Interactive lesson</button><button type="button" class="es-b pri" data-es="up" data-k="gm">+ Game set</button></div>
    <h4 class="es-h">3. New work (${mark(false).length})</h4>${mark(false).map(card).join("") || '<p class="none">Nothing uploaded yet.</p>'}
    ${mark(true).length ? `<h4 class="es-h">📦 Archived (${mark(true).length})</h4>${mark(true).map(card).join("")}` : ""}
    <h4 class="es-h">4. 9S Island games already posted</h4><small>Archive a lesson when you are finished with it. Students still see it under Archived.</small>${gl.map(l => `<div class="es-card"><b>${esc(l.title)}</b> ${isArch(l.id) ? '<span class="es-tag es-ar">📦 Archived</span>' : ""}<small>${esc(l.date || "")}</small><div class="es-row">${archBtn(l.id)}</div></div>`).join("") || '<p class="none">No games found.</p>'}`;
}
function paintArc(b) {
  const row = (id, title, sub, kind) => `<div class="es-card"><b>${esc(title)}</b> ${isArch(id) ? '<span class="es-tag es-ar">📦 Archived</span>' : ""}<small>${kind}${sub ? " · " + esc(sub) : ""}</small><div class="es-row">${archBtn(id)}</div></div>`;
  const all = [...LIVE_WS.map(w => [w.id, w.title, w.sub, typeOf(w) + (w.esu ? " (ESU)" : "")]), ...works.map(w => [w.id, w.title, w.created ? when(w.created) : "", "📝 Classwork worksheet"]), ...gl.map(l => [l.id, l.title, l.date, "🎮 9S Island games"])];
  const nw = all.filter(x => !isArch(x[0])), ar = all.filter(x => isArch(x[0]));
  b.innerHTML = `<h3>📦 Archive</h3><p style="margin:4px 0 8px">Press <b>Archive</b> on anything you are finished with. Students still see it under <b>Archived work</b> and can finish it, and their marks are kept. New work stays short.</p>
    <h4 class="es-h">New work (${nw.length})</h4>${nw.map(x => row(...x)).join("") || '<p class="none">Nothing here.</p>'}
    <h4 class="es-h">📦 Archived (${ar.length})</h4>${ar.map(x => row(...x)).join("") || '<p class="none">Nothing archived yet.</p>'}`;
}
function paint() {
  const b = document.getElementById("esuBody"); if (!b) return;
  (mode === "esu" ? paintEsu : paintArc)(b);
  b.insertAdjacentHTML("beforeend", (msg ? `<p role="status" style="font-weight:700">${esc(msg)}</p>` : "") + '<div class="sbtns"><button class="ghost" type="button" data-es="close">Close</button></div>');
}
async function openIt(m) {
  ui(); mode = m; modal.hidden = false; msg = "Loading…"; paint();
  try { await Promise.all([refresh(), loadArch(), loadEsu()]); gl = (await catalog()).lessons || []; msg = ""; } catch { msg = "Could not read everything. Check your connection."; }
  paint();
}
export const openEsu = () => openIt("esu");
export const openArchive = () => openIt("arc");
