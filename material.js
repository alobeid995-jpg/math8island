// "My material": each teacher keeps lists of lessons (one per quarter or term) and adds a link as each lesson is taught.
// A list is one document, <base>/work/material-<id> (the folder students already read for classwork, so no new database rules).
// Students see every lesson of every list; a lesson with links is "Available", the others are greyed as "Coming soon".
import { getDocs, setDoc, updateDoc, deleteDoc, bcol, bdoc } from "./fb.js?v=1207p";

const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- turn pasted text (from Excel, Word or plain lines) into units and lessons ---------- */
export function parseTable(text) {
  const rows = []; let row = [], cell = "", q = false;
  const t = String(text || "").replace(/\r\n?/g, "\n");
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"' && cell === "") q = true;
    else if (c === "\t") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  row.push(cell); rows.push(row);
  const units = []; let cur = null, seq = 0;
  const isLesson = s => /^\d+(\.\d+)*[\s.:)\-–]/.test(s + " ") && !/^unit\b/i.test(s);
  const addUnit = title => { cur = units.find(u => u.title === title) || (units.push({ id: "u" + Date.now().toString(36) + "_" + (seq++), title, lessons: [] }), units[units.length - 1]); };
  const addLesson = s => {
    if (!cur) addUnit("Lessons");
    const m = s.match(/^(\d+(?:\.\d+)*)[\s.:)\-–]*(.*)$/); const code = m ? m[1] : "", title = (m ? m[2] : s).trim() || s;
    cur.lessons.push({ id: "l" + Date.now().toString(36) + "_" + (seq++), code, title, links: [], date: 0 });
  };
  for (const r of rows) {
    const cells = r.map(x => x.replace(/\s+/g, " ").trim()).filter(Boolean);
    if (!cells.length) continue;
    if (cells.length === 1) { isLesson(cells[0]) ? addLesson(cells[0]) : addUnit(cells[0]); }
    else { if (!isLesson(cells[0])) { addUnit(cells[0]); cells.slice(1).forEach(addLesson); } else cells.forEach(addLesson); }
  }
  return units.filter(u => u.lessons.length);
}
const mergeUnits = (base, add) => { add.forEach(u => { const m = base.find(x => x.title === u.title); if (m) m.lessons.push(...u.lessons); else base.push(u); }); return base; };

let pk = null;   // the open "Add from My lessons" picker: { lid, items, msg, bad }
function pkPanel() {
  if (!pk.items) return `<div class="mt-gc"><p>Loading your lessons…</p></div>`;
  return `<div class="mt-gc"><b>Pick one of your lessons</b>${pk.items.length ? pk.items.map((it, i) => `<div class="mt-form"><span style="flex:1;min-width:0"><b>${esc(it.title)}</b><br><small>${esc(it.sub || "")}</small></span><button class="primary small" type="button" data-mt="pkadd" data-i="${i}">Add</button></div>`).join("") : `<p class="none">No lessons in My lessons yet. Upload one there first.</p>`}
    <div class="mt-form"><button class="ghost small" type="button" data-mt="pkx">Close</button></div><p class="lg-msg${pk.bad ? " bad" : ""}">${esc(pk.msg || "")}</p></div>`;
}
async function pkOpen() { try { pk.items = (window.__mlItems ? await window.__mlItems() : []) || []; } catch { pk.items = []; pk.msg = "Could not load your lessons."; pk.bad = true; } render(); }
// turns a lesson from My lessons into a link the students can open
async function pkLink(it, l) {
  if (it.doc) {   // an uploaded HTML lesson: share it with this list's classes, then link to the lesson viewer
    await updateDoc(bdoc("lessons", it.doc), { classes: [...new Set([...(l.classes || [])])] });
    return { label: "Lesson", url: location.origin + "/lessonview.html?b=" + encodeURIComponent(window.__lessonBase || "") + "&id=" + encodeURIComponent(it.doc) };
  }
  if (it.file) return { label: "Lesson", url: new URL(it.file, location.href).href };
  const u = cleanUrl(it.orig || it.url); return u ? { label: "Slides", url: u } : null;
}
let gc = null;   // the open "Post to Google Classroom" panel: { lid, courses, sel, text, draft, msg, bad, busy }
const GC = () => window.MathknClassroom;
function gcPanel(x) {
  if (!GC()) return `<p class="lg-msg">Google Classroom is not available on this page.</p>`;
  if (!GC().signedIn()) return `<div class="mt-gc"><p>Sign in once with your school Google account. Student Island only sees your class list and posts what you send.</p><button class="primary small" type="button" data-mt="gcsign">Sign in with Google</button><p class="lg-msg">${esc(gc.msg || "")}</p></div>`;
  if (!gc.courses) return `<div class="mt-gc"><p>Loading your Google Classroom classes…</p></div>`;
  if (!gc.courses.length) return `<div class="mt-gc"><p class="lg-msg">No active classes found in your Google Classroom.</p></div>`;
  return `<div class="mt-gc"><b>Post to Google Classroom</b><div class="mt-cls">${gc.courses.map(c => `<label><input type="checkbox" data-gcc="${esc(c.id)}"${gc.sel.has(c.id) ? " checked" : ""}> ${esc(c.name)}${c.section ? " · " + esc(c.section) : ""}</label>`).join("")}</div>
    <textarea class="mt-ta" id="gcText" rows="3" maxlength="1500">${esc(gc.text)}</textarea>
    <label>When <select id="gcState"><option value="now"${gc.draft ? "" : " selected"}>Post now</option><option value="draft"${gc.draft ? " selected" : ""}>Save as draft (I will check it in Classroom first)</option></select></label>
    <div class="mt-form"><button class="primary small" type="button" data-mt="gcgo"${gc.busy ? " disabled" : ""}>Post to ${gc.sel.size} class${gc.sel.size === 1 ? "" : "es"}</button><button class="ghost small" type="button" data-mt="gcx">Close</button></div>
    <p class="lg-msg${gc.bad ? " bad" : ""}">${gc.msg || ""}</p></div>`;
}
async function gcLoad(x) {
  const l = L(); try {
    gc.courses = await GC().listCourses();
    const want = (l && l.classes || []).map(c => String(c).toUpperCase());
    gc.sel = new Set(gc.courses.filter(c => want.some(w => (c.name + " " + c.section).toUpperCase().includes(w))).map(c => c.id));
  } catch (e) { gc.courses = []; gc.msg = esc(e.message); gc.bad = true; }
  render();
}
let lists = [], cur = "", adding = "", addUnit = "", msg = "", draft = { name: "", text: "", classes: null };
const modal = document.createElement("div");
modal.className = "modal"; modal.id = "matModal"; modal.hidden = true;
modal.innerHTML = '<div class="sheet wk-sheet" role="dialog" aria-modal="true" aria-label="My material"><div id="matBody"></div></div>';
document.body.appendChild(modal);
{ const st = document.createElement("style"); st.textContent = ".mt-grip{cursor:grab;touch-action:none;user-select:none;font-size:20px;line-height:1;padding:4px 6px;border-radius:8px;border:2px solid var(--line,#ccd);align-self:center}.mt-row.mt-drag{opacity:.45}.mt-row.mt-before{box-shadow:0 -4px 0 0 #2563eb}.mt-row.mt-after{box-shadow:0 4px 0 0 #2563eb}.mt-unit.mt-in{box-shadow:0 4px 0 0 #2563eb}.mt-unit{margin:16px 0 6px;font-size:17px}.mt-row{display:grid;gap:6px;padding:10px 12px;border:1px solid var(--line,#dde);border-radius:12px;margin:8px 0;background:var(--card,#fff)}.mt-row.soon{opacity:.8}.mt-h{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}.mt-code{font-weight:800;min-width:2.4em}.mt-chip{font-size:12px;padding:2px 9px;border-radius:99px;background:#e8eefc;color:#27418a;font-weight:700}.mt-chip.ok{background:#dcf5e5;color:#13683a}.mt-links{display:flex;gap:8px;flex-wrap:wrap}.mt-link{display:inline-flex;gap:6px;align-items:center;padding:4px 10px;border:1px solid var(--line,#dde);border-radius:99px;font-size:13px}.mt-link a{color:inherit;font-weight:700}.mt-x{border:0;background:none;cursor:pointer;font-size:15px;padding:0 2px;color:#a33}.mt-form{display:flex;gap:8px;flex-wrap:wrap}.mt-form input{flex:1 1 150px;min-width:0}.mt-cls{display:flex;gap:12px;flex-wrap:wrap;margin:8px 0}.mt-cls label{display:flex;gap:6px;align-items:center}.mt-ta{width:100%;min-height:130px;box-sizing:border-box;font:inherit;padding:10px;border-radius:10px;border:1px solid var(--line,#ccd)}.mt-card{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:12px 14px;border:1px solid var(--line,#dde);border-radius:12px;margin:8px 0;background:var(--card,#fff)}"; document.head.appendChild(st); }

const cleanUrl = u => { u = String(u || "").trim(); if (u && !/^https?:\/\//i.test(u)) u = "https://" + u; try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ""; } catch { return ""; } };
const G8 = /^8[BYMS]$/i;   // 8D (the demo class) always sees what the other Grade 8 classes see
const withD = l => { const cs = Array.isArray(l.classes) ? l.classes : []; return (cs.some(c => G8.test(c)) && !cs.some(c => /^8D$/i.test(c)) && CLASSES.some(c => /^8D$/i.test(c))) ? [...cs, "8D"] : cs; };
const saveList = l => { l.classes = withD(l); return setDoc(bdoc("work", l.id), { kind: "material", open: false, title: l.title, classes: l.classes, units: l.units, created: l.created || Date.now(), updated: Date.now() }); };
const count = l => { const all = l.units.flatMap(u => u.lessons); return [all.filter(x => (x.links || []).length).length, all.length]; };
const L = () => lists.find(l => l.id === cur);

async function load() {
  const s = await getDocs(bcol("work"));
  lists = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(x => x.kind === "material" && Array.isArray(x.units))
    .map(x => ({ ...x, title: x.title || "Quarter 2", classes: x.classes || [], created: x.created || 0 })).sort((a, b) => (b.created || 0) - (a.created || 0));
  lists.forEach(l => { if (withD(l).length !== l.classes.length) saveList(l).catch(() => {}); });   // add 8D to existing Grade 8 lists
}
const clsBoxes = (sel, attr) => `<div class="mt-cls">${CLASSES.map(c => `<label><input type="checkbox" ${attr}="${esc(c)}"${sel.includes(c) ? " checked" : ""}> ${esc(c)}</label>`).join("")}</div>`;

function render() {
  const b = $("matBody"); if (!b) return;
  if (!cur) {
    const pv = parseTable(draft.text), nl = pv.reduce((a, u) => a + u.lessons.length, 0);
    if (!draft.classes) draft.classes = [...CLASSES];
    b.innerHTML = `<h3>My material</h3>
      <p>Make a list of lessons for each quarter. Students see every lesson, and a lesson opens for them when you add a link to it. Old quarters stay where they are.</p>
      ${lists.length ? lists.map(l => { const [h, n] = count(l); return `<div class="mt-card"><div><b>${esc(l.title)}</b><br><small>${h} of ${n} lessons have material · shown to ${esc((l.classes || []).join(", ") || "no class")}</small></div><div class="mt-form"><button class="primary small" type="button" data-mt="open" data-id="${esc(l.id)}">Open</button><button class="ghost small" type="button" data-mt="rename" data-id="${esc(l.id)}">Rename</button><button class="ghost small" type="button" data-mt="deletelist" data-id="${esc(l.id)}">Delete</button></div></div>`; }).join("") : `<p class="none">No lists yet. Make your first one below.</p>`}
      <h4 class="mt-unit">New list</h4>
      <input id="mtName" placeholder="Name, for example Quarter 3" maxlength="60" value="${esc(draft.name)}" style="width:100%;box-sizing:border-box;margin-bottom:8px">
      <textarea class="mt-ta" id="mtPaste" placeholder="Copy the units and lessons from your Excel sheet or Word table and paste them here.">${esc(draft.text)}</textarea>
      <p id="mtPrev">${nl ? `<b>${pv.length} unit${pv.length === 1 ? "" : "s"}, ${nl} lesson${nl === 1 ? "" : "s"}</b> found.` : "Nothing found yet. You can also make an empty list and add lessons one by one."}</p>
      <div><b>Shown to:</b>${clsBoxes(draft.classes, "data-mtnew")}</div>
      <div class="lg-bar"><button class="primary" type="button" data-mt="create">Make the list</button><button class="ghost" type="button" data-mt="close">Close</button></div>
      <p class="lg-msg" id="matMsg">${esc(msg)}</p>`;
    return;
  }
  const l = L(); if (!l) { cur = ""; return render(); }
  const [have, all] = count(l);
  b.innerHTML = `<div class="lg-bar"><button class="ghost small" type="button" data-mt="back">← All lists</button></div><h3>${esc(l.title)}</h3>
    <p>A lesson turns green for students, with its links, as soon as you add one. Use a share link from Google Drive (set to "Anyone with the link can view").</p>
    <p><b>${have} of ${all}</b> lessons have material.</p>
    <p><small>To change the order, drag a lesson by its ⠿ handle and drop it where you want it (or use ▲ ▼). Students see the same order.</small></p>
    <div><b>Shown to:</b>${clsBoxes(l.classes, "data-mtcls")}</div>
    ${l.units.map(u => `<h4 class="mt-unit" data-unit="${esc(u.id)}">${esc(u.title)}</h4>${u.lessons.map(x => {
      const K = x.links || [];
      return `<div class="mt-row${K.length ? "" : " soon"}" data-row="${esc(x.id)}"><div class="mt-h"><span class="mt-grip" data-grip="${esc(x.id)}" role="button" aria-label="Drag to move this lesson" title="Drag to move this lesson">⠿</span><span class="mt-code">${esc(x.code)}</span><b>${esc(x.title)}</b><span class="mt-chip${K.length ? " ok" : ""}">${K.length ? "Available" : "Coming soon"}</span></div>
        ${K.length ? `<div class="mt-links">${K.map((k, i) => `<span class="mt-link"><a href="${esc(k.url)}" target="_blank" rel="noopener">${esc(k.label)}</a><button class="mt-x" type="button" data-mt="rmlink" data-l="${esc(x.id)}" data-i="${i}" aria-label="Remove link">✕</button></span>`).join("")}</div>` : ""}
        ${gc && gc.lid === x.id ? gcPanel(x) : ""}
        ${pk && pk.lid === x.id ? pkPanel() : ""}
        ${adding === x.id ? `<div class="mt-form"><input id="mtLabel" placeholder="Name (Slides, Worksheet…)" maxlength="40"><input id="mtUrl" placeholder="Paste the link" inputmode="url"><button class="primary small" type="button" data-mt="savelink" data-l="${esc(x.id)}">Add</button><button class="ghost small" type="button" data-mt="cancel">Cancel</button></div>`
          : `<div class="mt-form"><button class="ghost small" type="button" data-mt="addlink" data-l="${esc(x.id)}">+ Add link</button><button class="ghost small" type="button" data-mt="pk" data-l="${esc(x.id)}">+ From My lessons</button>${K.length ? `<button class="ghost small" type="button" data-mt="gc" data-l="${esc(x.id)}">Post to Google Classroom</button>` : ""}<button class="ghost small" type="button" data-mt="rmlesson" data-l="${esc(x.id)}">Remove lesson</button><button class="ghost small" type="button" data-mt="up" data-l="${esc(x.id)}" aria-label="Move up">▲</button><button class="ghost small" type="button" data-mt="down" data-l="${esc(x.id)}" aria-label="Move down">▼</button></div>`}</div>`; }).join("")}
      ${addUnit === u.id ? `<div class="mt-form"><input id="mtCode" placeholder="Number (e.g. 4.4)" maxlength="8" style="flex:0 1 120px"><input id="mtTitle" placeholder="Lesson name" maxlength="80"><button class="primary small" type="button" data-mt="savelesson" data-u="${esc(u.id)}">Add lesson</button><button class="ghost small" type="button" data-mt="cancel">Cancel</button></div>` : `<button class="ghost small" type="button" data-mt="addlesson" data-u="${esc(u.id)}">+ Add lesson to this unit</button>`}`).join("")}
    <h4 class="mt-unit">Add more units and lessons</h4>
    <textarea class="mt-ta" id="mtMore" placeholder="Paste more units and lessons here."></textarea>
    <div class="lg-bar"><button class="ghost small" type="button" data-mt="addpaste">Add them to this list</button></div>
    <p class="lg-msg" id="matMsg">${esc(msg)}</p>
    <div class="lg-bar"><button class="ghost" type="button" data-mt="back">← All lists</button><button class="ghost" type="button" data-mt="close">Close</button></div>`;
}
async function commit(l, ok) { msg = "Saving…"; render(); try { await saveList(l); msg = ok || "Saved."; } catch (e) { msg = "Could not save (" + (e.code || e.message) + ")."; } render(); }
const find = id => { const l = L(); if (!l) return []; for (const u of l.units) { const x = u.lessons.find(y => y.id === id); if (x) return [u, x]; } return []; };

document.addEventListener("input", e => {
  if (e.target.id === "mtPaste") { draft.text = e.target.value; const pv = parseTable(draft.text), nl = pv.reduce((a, u) => a + u.lessons.length, 0); $("mtPrev").innerHTML = nl ? `<b>${pv.length} unit${pv.length === 1 ? "" : "s"}, ${nl} lesson${nl === 1 ? "" : "s"}</b> found.` : "Nothing found yet. You can also make an empty list and add lessons one by one."; }
  if (e.target.id === "mtName") draft.name = e.target.value;
});
document.addEventListener("click", async e => {
  const b = e.target.closest("[data-mt]"); if (!b || modal.hidden) return;
  const a = b.dataset.mt, [u, x] = find(b.dataset.l), l = L();
  if (a === "close") { modal.hidden = true; return; }
  if (a === "back") { cur = ""; adding = ""; addUnit = ""; msg = ""; render(); return; }
  if (a === "open") { cur = b.dataset.id; msg = ""; render(); return; }
  if (a === "create") {
    const name = ($("mtName").value || "").trim(); if (!name) { msg = "Type a name for the list, for example Quarter 3."; render(); return; }
    const nl = { id: "material-" + Date.now().toString(36), title: name, classes: [...draft.classes], units: parseTable(draft.text), created: Date.now() };
    if (!nl.units.length) nl.units = [{ id: "u" + Date.now().toString(36), title: "Lessons", lessons: [] }];
    msg = "Saving…"; render();
    try { await saveList(nl); lists.unshift(nl); cur = nl.id; draft = { name: "", text: "", classes: null }; msg = "List made. Students can see it now."; } catch (er) { msg = "Could not save (" + (er.code || er.message) + ")."; }
    render(); return;
  }
  if (a === "rename") { const t = prompt("New name for this list", (lists.find(y => y.id === b.dataset.id) || {}).title || ""); const li = lists.find(y => y.id === b.dataset.id); if (li && t && t.trim()) { li.title = t.trim().slice(0, 60); await commit(li, "Renamed."); } return; }
  if (a === "deletelist") { const li = lists.find(y => y.id === b.dataset.id); if (!li || !confirm('Delete "' + li.title + '" and all its links? Students will no longer see it.')) return; try { await deleteDoc(bdoc("work", li.id)); lists = lists.filter(y => y.id !== li.id); msg = "Deleted."; } catch (er) { msg = "Could not delete (" + (er.code || er.message) + ")."; } render(); return; }
  if (a === "pk" && x) { if (pk && pk.lid === x.id) { pk = null; render(); return; } pk = { lid: x.id, items: null, msg: "", bad: false }; render(); pkOpen(); return; }
  if (a === "pkx") { pk = null; render(); return; }
  if (a === "pkadd" && pk && l) {
    const it = (pk.items || [])[+b.dataset.i], [, lx] = find(pk.lid); if (!it || !lx) return;
    pk.msg = "Adding…"; pk.bad = false; render();
    try {
      const k = await pkLink(it, l); if (!k) { pk.msg = "That lesson has no link."; pk.bad = true; render(); return; }
      if ((lx.links || []).some(y => y.url === k.url)) { pk.msg = "It is already on this lesson."; pk.bad = true; render(); return; }
      lx.links = [...(lx.links || []), { label: k.label, url: k.url }]; if (!lx.date) lx.date = Date.now(); pk = null; await commit(l, "Added. Students can open it now.");
    } catch (er) { pk.msg = "Could not add it (" + (er.code || er.message) + ")."; pk.bad = true; render(); }
    return;
  }
  if (a === "gc" && x) {
    if (gc && gc.lid === x.id) { gc = null; render(); return; }
    gc = { lid: x.id, courses: null, sel: new Set(), text: "New lesson: " + (x.code ? x.code + " " : "") + x.title, draft: false, msg: "", bad: false, busy: false }; render();
    if (GC() && GC().signedIn()) gcLoad(x); return;
  }
  if (a === "gcx") { gc = null; render(); return; }
  if (a === "gcsign" && gc) { gc.msg = "Waiting for Google…"; render(); try { await GC().getToken(); gc.msg = ""; render(); gcLoad(x); } catch (er) { gc.msg = esc(er.message); gc.bad = true; render(); } return; }
  if (a === "gcgo" && gc) {
    const lesson = (find(gc.lid)[1]) || {}, links = lesson.links || [], t = $("gcText"), st = $("gcState"); if (t) gc.text = t.value.trim(); if (st) gc.draft = st.value === "draft";
    if (!gc.sel.size) { gc.msg = "Tick at least one class."; gc.bad = true; render(); return; }
    if (!links.length) { gc.msg = "This lesson has no link yet."; gc.bad = true; render(); return; }
    gc.busy = true; gc.bad = false; const names = []; let done = 0, fail = "";
    try { await GC().getToken(); } catch (er) { gc.busy = false; gc.msg = esc(er.message); gc.bad = true; render(); return; }
    for (const id of [...gc.sel]) { const c = gc.courses.find(y => y.id === id); gc.msg = "Posting to " + esc(c ? c.name : id) + "…"; render();
      try { await GC().announceLinks(id, gc.text, links, gc.draft); done++; } catch (er) { fail = (c ? c.name + ": " : "") + er.message; break; } }
    gc.busy = false; gc.bad = !!fail; gc.msg = fail ? esc(fail) + (done ? " (" + done + " posted before that.)" : "") : (gc.draft ? "Saved as a draft in " : "Posted to ") + "<b>" + done + "</b> class" + (done === 1 ? "" : "es") + "."; render(); return;
  }
  if (!l) return;
  if (a === "addlink") { adding = b.dataset.l; render(); const i = $("mtLabel"); if (i) i.focus(); return; }
  if (a === "cancel") { adding = ""; addUnit = ""; render(); return; }
  if (a === "savelink" && x) {
    const url = cleanUrl($("mtUrl").value), label = ($("mtLabel").value || "").trim() || "Material";
    if (!url) { msg = "That does not look like a web link."; render(); return; }
    x.links = [...(x.links || []), { label, url }]; if (!x.date) x.date = Date.now(); adding = ""; await commit(l, "Added. Students can open it now."); return;
  }
  if (a === "rmlink" && x) { if (!confirm("Remove this link?")) return; x.links.splice(+b.dataset.i, 1); await commit(l, "Removed."); return; }
  if (a === "rmlesson" && u) { if (!confirm("Remove this lesson from the list?")) return; u.lessons = u.lessons.filter(y => y.id !== x.id); await commit(l, "Removed."); return; }
  if ((a === "up" || a === "down") && x) {
    const flat = l.units.flatMap(y => y.lessons.map(z => ({ u: y, z }))), i = flat.findIndex(f => f.z.id === x.id), n = flat[a === "up" ? i - 1 : i + 1]; if (!n) return;
    if (n.u.id === u.id) { const i1 = u.lessons.indexOf(x), i2 = u.lessons.indexOf(n.z); u.lessons[i1] = n.z; u.lessons[i2] = x; }
    else { u.lessons = u.lessons.filter(y => y.id !== x.id); if (a === "up") n.u.lessons.push(x); else n.u.lessons.unshift(x); }
    await commit(l, "Moved. Students see the new order."); return;
  }
  if (a === "addlesson") { addUnit = b.dataset.u; render(); const i = $("mtCode"); if (i) i.focus(); return; }
  if (a === "savelesson") {
    const un = l.units.find(y => y.id === b.dataset.u), code = ($("mtCode").value || "").trim(), title = ($("mtTitle").value || "").trim();
    if (!un || !title) { msg = "Type the lesson name."; render(); return; }
    un.lessons.push({ id: "l" + Date.now().toString(36), code, title, links: [], date: 0 }); addUnit = ""; await commit(l, "Lesson added."); return;
  }
  if (a === "addpaste") {
    const add = parseTable($("mtMore").value); if (!add.length) { msg = "Nothing found to add."; render(); return; }
    mergeUnits(l.units, add); await commit(l, "Added."); return;
  }
});
document.addEventListener("change", async e => {
  const g = e.target.closest && e.target.closest("[data-gcc]"); if (g && gc) { g.checked ? gc.sel.add(g.dataset.gcc) : gc.sel.delete(g.dataset.gcc); const t = $("gcText"); if (t) gc.text = t.value; render(); return; }
  const n = e.target.closest && e.target.closest("[data-mtnew]"); if (n) { const k = n.dataset.mtnew; draft.classes = n.checked ? [...new Set([...draft.classes, k])] : draft.classes.filter(y => y !== k); return; }
  const c = e.target.closest && e.target.closest("[data-mtcls]"), l = L(); if (!c || !l) return;
  const k = c.dataset.mtcls; l.classes = c.checked ? [...new Set([...l.classes, k])] : l.classes.filter(y => y !== k);
  await commit(l, "Saved.");
});
modal.addEventListener("click", e => { if (e.target === modal) modal.hidden = true; });

/* ---------- change the order of lessons: drag the handle (mouse or finger) or use the arrows ---------- */
function moveLesson(l, id, unitId, beforeId) {   // put lesson `id` in unit `unitId`, just before lesson `beforeId` (or at the end)
  let item = null;
  for (const u of l.units) { const i = u.lessons.findIndex(y => y.id === id); if (i >= 0) { item = u.lessons.splice(i, 1)[0]; break; } }
  const to = l.units.find(u => u.id === unitId); if (!item || !to) return false;
  const j = beforeId ? to.lessons.findIndex(y => y.id === beforeId) : -1;
  to.lessons.splice(j >= 0 ? j : to.lessons.length, 0, item); return true;
}
let drag = null;
const clearDrop = () => modal.querySelectorAll(".mt-before,.mt-after,.mt-in,.mt-drag").forEach(n => n.classList.remove("mt-before", "mt-after", "mt-in", "mt-drag"));
document.addEventListener("pointerdown", e => {
  const g = e.target.closest && e.target.closest(".mt-grip"); if (!g || modal.hidden) return;
  e.preventDefault(); drag = { id: g.dataset.grip, drop: null };
  const r = g.closest(".mt-row"); if (r) r.classList.add("mt-drag");
});
document.addEventListener("pointermove", e => {
  if (!drag) return; e.preventDefault();
  const sh = modal.querySelector(".sheet"); if (sh) { const b = sh.getBoundingClientRect(); if (e.clientY < b.top + 60) sh.scrollTop -= 14; else if (e.clientY > b.bottom - 60) sh.scrollTop += 14; }
  modal.querySelectorAll(".mt-before,.mt-after,.mt-in").forEach(n => n.classList.remove("mt-before", "mt-after", "mt-in"));
  const t = document.elementFromPoint(e.clientX, e.clientY), row = t && t.closest && t.closest("[data-row]"), un = t && t.closest && t.closest("[data-unit]");
  drag.drop = null;
  if (row && row.dataset.row !== drag.id) {
    const rc = row.getBoundingClientRect(), after = e.clientY > rc.top + rc.height / 2; row.classList.add(after ? "mt-after" : "mt-before");
    drag.drop = { row: row.dataset.row, after };
  } else if (un) { un.classList.add("mt-in"); drag.drop = { unit: un.dataset.unit }; }
}, { passive: false });
async function endDrag(ok) {
  if (!drag) return; const d = drag; drag = null; clearDrop();
  const l = L(); if (!ok || !l || !d.drop) return;
  const all = l.units.flatMap(u => u.lessons.map(x => ({ u, x })));
  if (d.drop.unit) { if (!moveLesson(l, d.id, d.drop.unit, (l.units.find(u => u.id === d.drop.unit).lessons.find(y => y.id !== d.id) || {}).id)) return; }
  else {
    const tgt = all.find(a => a.x.id === d.drop.row); if (!tgt) return;
    const rest = tgt.u.lessons.filter(y => y.id !== d.id), k = rest.findIndex(y => y.id === d.drop.row), nxt = d.drop.after ? rest[k + 1] : rest[k];
    moveLesson(l, d.id, tgt.u.id, nxt && nxt.id);
  }
  await commit(l, "Moved. Students see the new order.");
}
document.addEventListener("pointerup", () => endDrag(true));
document.addEventListener("pointercancel", () => endDrag(false));

export async function openMaterial() {
  gc = null; pk = null; modal.hidden = false; $("matBody").innerHTML = "<p>Loading…</p>"; cur = ""; adding = ""; addUnit = ""; msg = "";
  try { await load(); } catch (e) { $("matBody").innerHTML = `<p class="lg-msg">Could not load (${esc(e.code || e.message)}).</p><button class="ghost" data-mt="close">Close</button>`; return; }
  render();
}
