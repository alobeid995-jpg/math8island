// ESU tab: everything made for the ESU classes lives here, apart from the normal lists.
// Levels 1-12: each ESU student has one level; work and games chosen for that level show only to those students.
import { openWork, markOf } from "./teacherwork.js?v=1207z";
import { openLiveWs } from "./liveteacher.js?v=1207z";
import { getDocs, setDoc, updateDoc, bcol, bdoc, query, where } from "./fb.js?v=1207z";
import { askLevels } from "./levels.js?v=1207z";
import { catalog, playerOf } from "./islandmap.js?v=1207z";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const LV = Array.from({ length: 12 }, (_, i) => i + 1);
let modal = null, view = "home", items = [], gameLv = {}, cat = null, msg = "";
const stus = () => (window.__esuStudents ? window.__esuStudents() : []);

async function seed() {   // one time: students with no level yet get the levels agreed with the teacher (9S boys by their game player, class 8G = 9)
  const todo = { 2: [], 5: [], 9: [] };
  stus().filter(s => !s.level).forEach(s => { const p = playerOf({ enrollment: s.enrollment, cls: s.cls, name: s.name }); const l = p === "saud" ? 5 : p ? 2 : /^8G$/i.test(s.cls) ? 9 : 0; if (l) todo[l].push(s.id); });
  for (const l of [2, 5, 9]) if (todo[l].length && window.__setEsuLevel) await window.__setEsuLevel(todo[l], l);
}
async function loadItems() {
  const docs = (await getDocs(bcol("work"))).docs.map(d => ({ id: d.id, ...d.data() }));
  items = docs.filter(x => x.esu && x.title && x.kind !== "esugames").sort((a, b) => (b.created || 0) - (a.created || 0)).map(x => ({ id: x.id, title: x.title, kind: x.kind === "htmlws" ? (x.il ? "Interactive lesson" : "HTML worksheet") : x.test && x.test.on ? "Test" : "Worksheet", lv: Array.isArray(x.lv) ? x.lv : null, test: !!(x.test && x.test.on), hold: !!(x.test && x.test.hold), released: !!x.released, html: x.kind === "htmlws", doc: x }));
  const g = docs.find(x => x.id === "esugames"); gameLv = (g && g.lv) || {};
  cat = await catalog();
}
const gameDefault = (g, l) => Array.isArray(gameLv[g.id]) ? gameLv[g.id] : ({ g2: [2], g4: [5] }[l.group] || []);
const chips = (id, cur, kind) => `<div class="esu-chips">${LV.map(n => `<button type="button" class="esu-chip${cur.includes(n) ? " on" : ""}" data-esu="chip" data-k="${kind}" data-id="${esc(id)}" data-n="${n}">${n}</button>`).join("")}</div>`;
function body() {
  if (view === "home") return '<p class="es-lead">Work for your ESU classes. It stays here and never mixes with the normal lists. Each student has a level (1 to 12). Work and games with a level show only to students of that level.</p><h4 class="es-h">Students</h4><div class="es-grid"><button type="button" class="es-card" data-esu="students"><span class="es-ic">🧑‍🎓</span><b>Students and levels</b><small>Set the level of every student.</small></button><button type="button" class="es-card" data-esu="items"><span class="es-ic">🎚️</span><b>Levels of items</b><small>Choose which levels see each worksheet or lesson.</small></button></div><h4 class="es-h">Teach</h4><div class="es-grid"><button type="button" class="es-card" data-esu="live"><span class="es-ic">📄</span><b>Interactive lessons and HTML worksheets</b><small>Upload a lesson or worksheet file.</small></button><button type="button" class="es-card" data-esu="games"><span class="es-ic">🎮</span><b>Games</b><small>Each game is its own card, with its levels.</small></button></div><h4 class="es-h">Worksheets</h4><div class="es-grid"><button type="button" class="es-card" data-esu="new"><span class="es-ic">＋</span><b>New worksheet</b><small>Type the questions.</small></button><button type="button" class="es-card es-soft" data-esu="work"><span class="es-ic">📋</span><b>Worksheets</b><small>See answers and marks.</small></button><button type="button" class="es-card es-soft" data-esu="graded"><span class="es-ic">📝</span><b>Graded worksheets</b><small>Marked worksheets that count in grades.</small></button></div><h4 class="es-h">Tests</h4><div class="es-grid"><button type="button" class="es-card" data-esu="assess"><span class="es-ic">⏱️</span><b>Tests and release marks</b><small>Create tests, release marks and watch alerts in Assessment.</small></button></div>';
  const back = '<button class="ghost small" type="button" data-esu="home" style="margin-bottom:8px">← Back</button>';
  if (view === "students") {
    const L = stus(); if (!L.length) return back + '<p>No ESU students yet. In My classes, make a class an ESU class first.</p>';
    const byCls = {}; L.forEach(s => (byCls[s.cls] = byCls[s.cls] || []).push(s));
    return back + '<p style="margin:0 0 8px">Choose the level of each student. "Whole class" sets every student of that class.</p>' + Object.keys(byCls).sort().map(c => `<div class="esu-cls"><div class="esu-ch"><b>${esc(c)}</b><span>Whole class: <select data-esu="clslv" data-c="${esc(c)}"><option value="">—</option>${LV.map(n => `<option value="${n}">Level ${n}</option>`).join("")}</select></span></div>`
      + byCls[c].sort((a, b) => a.name.localeCompare(b.name)).map(s => `<div class="esu-row"><span>${esc(s.name)}</span><select data-esu="stlv" data-id="${esc(s.id)}"><option value="0">No level</option>${LV.map(n => `<option value="${n}"${s.level === n ? " selected" : ""}>Level ${n}</option>`).join("")}</select></div>`).join("") + "</div>").join("");
  }
  if (view === "tests") { const T = items.filter(x => x.test); return back + '<p style="margin:0 0 8px">Students hand in a test and see no mark. Press Release to show every handed-in student their mark. Press Hide to take it away again. If more students hand in later, press Release again.</p>' + (T.length ? T.map(x => `<div class="esu-row"><span><b>${esc(x.title)}</b> <small>${x.html ? "HTML test" : "Test"} · ${x.released ? "marks released" : "marks hidden"}</small></span><button class="${x.released ? "ghost" : "primary"} small" type="button" data-esu="rel" data-id="${esc(x.id)}" data-on="${x.released ? 0 : 1}">${x.released ? "Hide marks" : "Release marks"}</button></div>`).join("") : "<p>No tests yet. Make a test from New worksheet or test (Test mode), or upload an HTML test.</p>"); }
  if (view === "items") return back + '<p style="margin:0 0 8px">Tap the levels that should see it. No level selected = hidden from everyone.</p>' + (items.length ? items.map(x => `<div class="esu-row col"><span><b>${esc(x.title)}</b> <small>${x.kind}${x.lv ? "" : " · old item: shown to its whole class"}</small></span>${chips(x.id, x.lv || [], "item")}</div>`).join("") : "<p>Nothing uploaded in ESU yet.</p>");
  if (view === "games") return back + '<p style="margin:0 0 8px">Every game shows to the students of the levels you tap. Today\'s games were set from the old groups (Ali and Abood = level 2, Saud = level 5).</p>' + (cat ? cat.lessons.map(l => { const gs = cat.games.filter(g => g.sec === l.id); if (!gs.length) return ""; return `<details class="esu-ls"><summary><b>${esc(l.title)}</b> <small>${esc(l.date)}</small></summary>${gs.map(g => `<div class="esu-row col"><span><b>${esc(g.title)}</b> <small>${esc(g.desc)}</small></span>${chips(g.id, gameDefault(g, l), "game")}</div>`).join("")}</details>`; }).join("") : "<p>Loading…</p>");
  return "";
}
function paint() {
  modal.querySelector("#esuBody").innerHTML = body();
  modal.querySelector("#esuMsg").textContent = msg;
}
async function saveGames() {
  const classes = [...new Set(stus().map(s => s.cls))];
  await setDoc(bdoc("work", "esugames"), { kind: "esugames", lv: gameLv, classes, created: Date.now() });
}
function ui() {
  if (modal) return;
  modal = document.createElement("div"); modal.className = "modal"; modal.id = "esuModal"; modal.hidden = true;
  modal.innerHTML = '<style>.es-lead{margin:2px 0 8px;color:#5a6b8a;font-size:15px;max-width:680px}.es-h{margin:18px 0 10px;font-size:16px;color:#0c2a5e}.es-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px}.es-card{all:unset;box-sizing:border-box;cursor:pointer;display:flex;flex-direction:column;gap:6px;padding:20px 18px;border-radius:20px;background:#fff;border:1px solid #d6e2f6;box-shadow:0 2px 0 #d6e2f6,0 10px 24px rgba(12,42,94,.07);transition:transform .15s,box-shadow .15s}.es-card:hover{transform:translateY(-3px);box-shadow:0 2px 0 #3d8bf0,0 14px 28px rgba(12,42,94,.14)}.es-card:focus-visible{outline:3px solid #f6b91c}.es-card b{font-size:17px;color:#0c2a5e}.es-card small{font-size:14px;line-height:1.45;color:#5a6b8a}.es-ic{width:46px;height:46px;border-radius:14px;background:#dbe9ff;display:grid;place-items:center;font-size:22px;margin-bottom:4px}.es-soft .es-ic{background:#fff3cf}.esu-chips{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}.esu-chip{all:unset;cursor:pointer;min-width:30px;text-align:center;padding:6px 4px;border-radius:8px;border:1.5px solid var(--line,#cdd5e3);font:700 13px system-ui}.esu-chip.on{background:#1f9d55;color:#fff;border-color:#1f9d55}.esu-row{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--line,#e3e8f2)}.esu-row.col{flex-direction:column;align-items:flex-start}.esu-ch{display:flex;justify-content:space-between;align-items:center;margin:10px 0 2px}.esu-ls{border:1px solid var(--line,#cdd5e3);border-radius:10px;padding:6px 10px;margin:6px 0}.esu-ls summary{cursor:pointer}#esuModal select{padding:6px;border-radius:8px}</style>'
    + '<div class="sheet" role="dialog" aria-modal="true" aria-label="ESU" style="width:min(640px,100%);max-height:90vh;overflow:auto"><h3>ESU</h3><div id="esuBody"></div><p id="esuMsg" style="min-height:18px;color:#1f9d55;font-weight:600"></p>'
    + '<div class="sbtns"><button class="ghost" type="button" data-esu="close">Close</button></div></div>';
  document.body.appendChild(modal);
  modal.addEventListener("click", async e => {
    if (e.target === modal) { modal.hidden = true; return; }
    const b = e.target.closest("[data-esu]"); if (!b || b.tagName === "SELECT") return; const a = b.dataset.esu;
    if (a === "close") { modal.hidden = true; return; }
    if (a === "home") { view = "home"; msg = ""; return paint(); }
    if (a === "students") { view = "students"; msg = "Setting levels…"; paint(); await seed(); msg = ""; return paint(); }
    if (a === "items") { view = "items"; msg = "Loading…"; paint(); try { await loadItems(); msg = ""; } catch { msg = "Could not load."; } return paint(); }
    if (a === "tests") { view = "tests"; msg = "Loading…"; paint(); try { await loadItems(); msg = ""; } catch { msg = "Could not load."; } return paint(); }
    if (a === "rel") {
      const x = items.find(i => i.id === b.dataset.id), on = b.dataset.on === "1"; if (!x) return; msg = on ? "Releasing…" : "Hiding…"; modal.querySelector("#esuMsg").textContent = msg; b.disabled = true;
      try {
        const subs = (await getDocs(query(bcol("subs"), where("wid", "==", x.id)))).docs.map(d => ({ id: d.id, ...d.data() }));
        for (const sb of subs) { let rel = null; if (on) { if (x.html) { const h = sb.hr || { r: 0, w: 0 }; rel = { r: h.r || 0, n: (h.r || 0) + (h.w || 0) }; } else { const m = await markOf({ id: x.id }, sb); rel = { r: m.r, n: m.n }; } } await updateDoc(bdoc("subs", sb.id), { rel }); }
        await updateDoc(bdoc("work", x.id), { released: on }); x.released = on; msg = on ? `Released to ${subs.length} student(s) ✓` : "Marks hidden ✓";
      } catch (e) { msg = "Could not do it: " + ((e && (e.code || e.message)) || "error"); }
      return paint();
    }
    if (a === "games") { view = "games"; msg = "Loading…"; paint(); try { await loadItems(); msg = ""; } catch { msg = "Could not load."; } return paint(); }
    if (a === "chip") {
      const id = b.dataset.id, n = +b.dataset.n, on = !b.classList.contains("on");
      try {
        if (b.dataset.k === "item") { const x = items.find(i => i.id === id), cur = new Set(x.lv || []); on ? cur.add(n) : cur.delete(n); x.lv = [...cur].sort((p, q) => p - q); await updateDoc(bdoc("work", id), { lv: x.lv }); }
        else { const l = cat.lessons.find(l => cat.games.some(g => g.id === id && g.sec === l.id)); const g = cat.games.find(g => g.id === id), cur = new Set(gameDefault(g, l || {})); on ? cur.add(n) : cur.delete(n); gameLv[id] = [...cur].sort((p, q) => p - q); await saveGames(); }
        b.classList.toggle("on", on); msg = "Saved ✓";
      } catch { msg = "Could not save. Try again."; }
      modal.querySelector("#esuMsg").textContent = msg; return;
    }
    modal.hidden = true;
    if (a === "assess") { if (window.__openAssessTests) window.__openAssessTests(); return; }
    if (a === "new") openWork("new", true); else if (a === "work") openWork("", true); else if (a === "graded") openWork("graded", true); else if (a === "live") openLiveWs(true);
  });
  modal.addEventListener("change", async e => {
    const s = e.target.closest("select[data-esu]"); if (!s || !window.__setEsuLevel) return;
    if (s.dataset.esu === "stlv") { await window.__setEsuLevel([s.dataset.id], s.value); msg = "Saved ✓"; }
    else if (s.dataset.esu === "clslv" && s.value) { const ids = stus().filter(x => x.cls === s.dataset.c).map(x => x.id); await window.__setEsuLevel(ids, s.value); msg = `Level ${s.value} set for ${s.dataset.c} ✓`; paint(); return; }
    modal.querySelector("#esuMsg").textContent = msg;
  });
}
export function openEsu() { ui(); view = "home"; msg = ""; paint(); modal.hidden = false; }
