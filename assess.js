// Assessment: graded worksheets, tests (typed, Excel or HTML) with released marks, quizzes. Also the live warning alerts from tests.
import { openWork, markOf } from "./teacherwork.js?v=1208o";
import { openNewTest } from "./newtest.js?v=1208o";
import { openLive } from "./live.js?v=1208o";
import { getDocs, deleteDoc, updateDoc, onSnapshot, bcol, bdoc, query, where } from "./fb.js?v=1208o";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let modal = null, view = "home", tests = [], msg = "";

/* ---------- live warnings from students taking a test ---------- */
const KIND = { tab: "left the tab", fs: "left full screen", blur: "left the window", reload: "reloaded the page", shot: "pressed the screenshot key", copy: "tried to copy", paste: "tried to paste", menu: "used right-click", locked: "was locked out" };
let alertBox = null, seen = new Set(), t0 = Date.now(), started = false;
function beep() { try { const c = new (window.AudioContext || window.webkitAudioContext)(), o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; g.gain.value = .08; o.connect(g); g.connect(c.destination); o.start(); setTimeout(() => { o.stop(); c.close(); }, 220); } catch {} }
function showAlert(a) {
  if (!alertBox) { alertBox = document.createElement("div"); alertBox.style.cssText = "position:fixed;top:12px;right:12px;z-index:2147483200;display:grid;gap:8px;max-width:min(380px,92vw)"; document.body.appendChild(alertBox); }
  const el = document.createElement("div"); el.style.cssText = "background:#b3261e;color:#fff;border-radius:14px;padding:12px 14px;font:600 14px/1.4 system-ui;box-shadow:0 8px 24px rgba(0,0,0,.3);cursor:pointer";
  el.innerHTML = `<b>⚠ ${esc(a.name)}</b> <small>${esc(a.cls || "")}</small><br>${esc(KIND[a.k] || a.k)} · warning ${a.n}${a.max ? " of " + a.max : ""}<br><small>${esc(a.t || "")}</small>`;
  el.onclick = () => el.remove(); alertBox.appendChild(el); beep(); setTimeout(() => el.remove(), 15000);
}
export function startAlerts() {
  if (started) return; started = true;
  try {
    onSnapshot(query(bcol("liveplayers"), where("sess", "==", "tst")), snap => {
      snap.docs.forEach(d => { const v = d.data() || {}, a = v.ans || {}; if (!a.at || a.at < t0 - 5000) return; const key = d.id + "_" + a.at; if (seen.has(key)) return; seen.add(key); showAlert({ name: v.name || "Student", cls: v.cls || ((typeof students !== "undefined" && Array.isArray(students) ? students : []).find(s => s.id === v.sid) || {}).cls, k: a.k, n: a.n, max: a.max, t: a.t }); });
    }, () => {});
  } catch { started = false; }
}

/* ---------- the Assessment window ---------- */
let testsAt = 0;
async function loadTests(force) {
  if (!force && tests.length && Date.now() - testsAt < 30000) return;
  const docs = (await getDocs(query(bcol("work"), where("test.on", "==", true)))).docs.map(d => ({ id: d.id, ...d.data() }));
  tests = docs.filter(x => x.title).sort((a, b) => (b.created || 0) - (a.created || 0)).map(x => ({ id: x.id, title: x.title, html: x.kind === "htmlws", released: !!x.released, esu: !!x.esu, cls: (x.classes || []).join(", "), classes: Array.isArray(x.classes) ? x.classes : [], lv: Array.isArray(x.lv) ? x.lv : null, t: x.test, n: 0 }));
  testsAt = Date.now();
  try { const c = {}; for (let k = 0; k < tests.length; k += 10) { const ids = tests.slice(k, k + 10).map(t => t.id); (await getDocs(query(bcol("subs"), where("wid", "in", ids)))).docs.forEach(d => { const s = d.data(); (c[s.wid] = c[s.wid] || new Set()).add(s.sid); }); } tests.forEach(t => { t.n = c[t.id] ? c[t.id].size : 0; }); } catch (e) { console.error("tests count failed", e); window.__asErr = "Could not load handed-in counts."; }
}
function testList() {
  const now = Date.now(), st = t => { const T = t.t || {}; return T.from && now < T.from ? "Opens " + new Date(T.from).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : T.to && now > T.to ? "Closed" : "Open now"; };
  return '<h4 style="margin:22px 0 10px;color:#0c2a5e">Your tests (' + tests.length + ')</h4>' + (window.__asErr ? '<p style="color:#9A2F1A;margin:0 0 8px">' + window.__asErr + ' Counts may be missing.</p>' : '') + (tests.length ? tests.map(x => `<div class="esu-row"><span><b>${esc(x.title)}</b> <small>${x.html ? "HTML" : "Typed"} · ${x.lv ? "ESU levels " + esc(x.lv.join(", ")) : esc(x.cls)} · ${(x.t && x.t.min) || 30} min · ${(x.t && x.t.att) || 1} attempt(s) · ${st(x)} · ${x.n} handed in · ${x.released ? "marks released" : "marks hidden"}</small></span><button class="ghost small" type="button" data-as="del" data-id="${esc(x.id)}">Delete</button></div>`).join("") : "<p>No tests yet. They appear here as soon as you create one.</p>");
}

/* ---------- Test Center: every test in three groups (coming soon / ongoing / done) ---------- */
const fmtT = t => new Date(t).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const inT = ms => { const m = Math.max(1, Math.round(ms / 60000)); return m < 60 ? m + " min" : m < 1440 ? Math.floor(m / 60) + " h " + (m % 60) + " min" : Math.floor(m / 1440) + " d " + Math.floor((m % 1440) / 60) + " h"; };
let editId = null;
function centerView() {
  const now = Date.now(), soon = [], on = [], done = [];
  tests.forEach(x => { const T = x.t || {}; (T.from && now < T.from ? soon : T.to && now > T.to ? done : on).push(x); });
  soon.sort((a, b) => a.t.from - b.t.from); on.sort((a, b) => ((a.t && a.t.to) || 9e15) - ((b.t && b.t.to) || 9e15)); done.sort((a, b) => ((b.t && b.t.to) || 0) - ((a.t && a.t.to) || 0));
  const roster = typeof students !== "undefined" && Array.isArray(students) ? students : [];
  const of = x => { if (x.lv || !x.classes.length || !roster.length) return String(x.n); const N = roster.filter(s => x.classes.includes(s.cls) && !s.hidden).length; return N ? x.n + " of " + N : String(x.n); };
  const row = (x, k) => {
    const T = x.t || {}, who = x.lv ? "ESU levels " + esc(x.lv.join(", ")) : esc(x.cls);
    const when = k === "soon" ? "Opens <b>" + fmtT(T.from) + "</b> · in " + inT(T.from - now) + (T.to ? " · closes " + fmtT(T.to) : "")
      : k === "on" ? (T.to ? "Closes <b>" + fmtT(T.to) + "</b> · " + inT(T.to - now) + " left" : "No closing time") + " · " + of(x) + " handed in"
      : "Closed " + fmtT(T.to) + " · " + of(x) + " handed in · " + (x.released ? "marks released" : "marks hidden");
    const rel = k === "soon" ? "" : `<button class="ghost small" type="button" data-as="do" data-id="${esc(x.id)}" data-on="${x.released ? 0 : 1}">${x.released ? "Hide marks" : "Release marks"}</button>`;
    const loc = ms => { if (!ms) return ""; const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); };
    const ed = editId === x.id ? `<div class="tc-ed" style="flex-basis:100%;display:flex;gap:10px;flex-wrap:wrap;align-items:end;padding-top:8px"><label>Opens<br><input id="tcFrom" type="datetime-local" value="${loc(T.from)}"></label><label>Closes<br><input id="tcTo" type="datetime-local" value="${loc(T.to)}"></label><label>Mark out of<br><input id="tcMax" type="number" min="1" max="1000" placeholder="e.g. 30" value="${T.max || ""}" style="width:90px"></label><button class="primary small" type="button" data-as="sched-save" data-id="${esc(x.id)}">Save</button><button class="ghost small" type="button" data-as="sched-x">Cancel</button></div>` : "";
    return `<div class="tc-row"><div><b>${esc(x.title)}</b><small>${x.html ? "HTML" : "Typed"} · ${who} · ${T.min || 30} min · ${T.att || 1} attempt(s)</small><span class="tc-when">${when}</span></div><div class="tc-acts"><button class="ghost small" type="button" data-as="sched" data-id="${esc(x.id)}">Schedule / mark out of</button>${rel}<button class="ghost small" type="button" data-as="del" data-id="${esc(x.id)}">Delete</button></div>${ed}</div>`;
  };
  const sec = (key, title, list, empty) => `<section class="tc-sec tc-${key}"><h4>${title} <span>${list.length}</span></h4>${list.length ? list.map(x => row(x, key)).join("") : '<p class="tc-none">' + empty + "</p>"}</section>`;
  return '<button class="ghost small" type="button" data-as="home" style="margin-bottom:8px">← Back</button><h3 style="margin:0 0 4px;color:#0c2a5e">Test Center</h3><p class="as-lead" style="margin-bottom:12px">All your tests in one place. It updates by itself every half minute.</p>'
    + (msg ? '<p class="as-ok">' + esc(msg) + "</p>" : "") + (window.__asErr ? '<p style="color:#9A2F1A;margin:0 0 8px">' + window.__asErr + " Counts may be missing.</p>" : "")
    + sec("on", "Ongoing tests", on, "No test is open for students right now.") + sec("soon", "Coming soon tests", soon, "No test is waiting to open.") + sec("done", "Done tests", done, "No test has closed yet.");
}
function body() {
  const back = '<button class="ghost small" type="button" data-as="home" style="margin-bottom:8px">← Back</button>';
  if (view === "home") return '<p class="as-lead">Everything you give your students to be marked.</p><div class="as-grid"><button type="button" class="as-card" data-as="gw"><span class="as-ic">📝</span><b>Graded worksheets</b><small>Marked once or twice a quarter. Goes into Grades book.</small></button><button type="button" class="as-card" data-as="tests"><span class="as-ic">⏱️</span><b>Tests</b><small>Timed, full screen, warnings. Marks stay hidden until you release them.</small></button><button type="button" class="as-card" data-as="center"><span class="as-ic">🗂️</span><b>Test Center</b><small>Coming soon, ongoing and done tests in one place.</small></button><button type="button" class="as-card" data-as="quiz"><span class="as-ic">⚡</span><b>Quizzes</b><small>Live quiz in class with instant results.</small></button></div>';
  if (view === "tests") return back + (msg ? '<p class="as-ok">' + esc(msg) + '</p>' : '') + '<p class="as-lead">Choose how you want to make the test. After that you set everything on one page: who, when, how long.</p><div class="as-grid"><button type="button" class="as-card" data-as="nt-manual"><span class="as-ic">✍️</span><b>Type it myself</b><small>Write the questions in the editor.</small></button><button type="button" class="as-card" data-as="nt-html"><span class="as-ic">📄</span><b>Upload an HTML test</b><small>Your own interactive test file.</small></button><button type="button" class="as-card" data-as="nt-excel"><span class="as-ic">📊</span><b>Excel / CSV file</b><small>One row per question.</small></button><button type="button" class="as-card as-soft" data-as="rel"><span class="as-ic">🔓</span><b>Release marks</b><small>Show or hide the marks after a test.</small></button><button type="button" class="as-card as-soft" data-as="watch"><span class="as-ic">👀</span><b>Watch &amp; help</b><small>See what students are doing right now.</small></button></div><p class="as-lead" style="margin-top:16px">In a test the student sees no mark until you release it. Any warning pops up on your screen at once.</p>' + testList();
  if (view === "center") return centerView();
  if (view === "rel") return back + '<p style="margin:0 0 8px">Release shows every handed-in student their mark. Hide takes it away. If more students hand in later, press Release again.</p>' + (tests.length ? tests.map(x => `<div class="esu-row"><span><b>${esc(x.title)}</b> <small>${x.html ? "HTML test" : "Test"}${x.esu ? " · ESU" : ""} · ${esc(x.cls)} · ${x.released ? "marks released" : "marks hidden"}</small></span><button class="${x.released ? "ghost" : "primary"} small" type="button" data-as="do" data-id="${esc(x.id)}" data-on="${x.released ? 0 : 1}">${x.released ? "Hide marks" : "Release marks"}</button></div>`).join("") : "<p>No tests yet.</p>");
  return "";
}
function paint() { modal.querySelector("#asBody").innerHTML = body(); modal.querySelector("#asMsg").textContent = msg; }
function ui() {
  if (modal) return;
  modal = document.createElement("div"); modal.className = "modal"; modal.id = "asModal"; modal.hidden = true;
  modal.innerHTML = '<style>#asModal .tc-sec{margin:18px 0}#asModal .tc-sec h4{margin:0 0 8px;color:#0c2a5e;font-size:17px}#asModal .tc-sec h4 span{display:inline-block;min-width:22px;padding:1px 8px;border-radius:99px;background:#eaf2ff;color:#1f5bbd;font-size:13px;text-align:center}#asModal .tc-on h4 span{background:#dff3ec;color:#0b7a5a}#asModal .tc-row{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding:10px 12px;margin:6px 0;border:1px solid #d6e2f6;border-radius:14px;background:#fff}#asModal .tc-row small{display:block;color:#5a6b8a;font-size:13px}#asModal .tc-when{display:block;margin-top:2px;font-size:14px;color:#0c2a5e}#asModal .tc-acts{display:flex;gap:6px;flex-wrap:wrap}#asModal .tc-none{margin:0;color:#5a6b8a}#asModal .esu-row{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--line,#e3e8f2)}#asModal .as-lead{margin:2px 0 18px;color:#5a6b8a;font-size:15px;max-width:640px}#asModal .as-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px}#asModal .as-card{all:unset;box-sizing:border-box;cursor:pointer;display:flex;flex-direction:column;gap:6px;padding:22px 20px;border-radius:20px;background:#fff;border:1px solid #d6e2f6;box-shadow:0 2px 0 #d6e2f6,0 10px 24px rgba(12,42,94,.07);transition:transform .15s,box-shadow .15s}#asModal .as-card:hover{transform:translateY(-3px);box-shadow:0 2px 0 #3d8bf0,0 14px 28px rgba(12,42,94,.14)}#asModal .as-card:focus-visible{outline:3px solid #f6b91c}#asModal .as-card b{font-size:18px;color:#0c2a5e}#asModal .as-card small{font-size:14px;line-height:1.45;color:#5a6b8a}#asModal .as-ic{width:48px;height:48px;border-radius:14px;background:#dbe9ff;display:grid;place-items:center;font-size:24px;margin-bottom:6px}#asModal .as-soft .as-ic{background:#fff3cf}#asModal .as-ok{background:#dff3ec;color:#0b7a5a;font-weight:700;padding:10px 14px;border-radius:12px;margin:0 0 12px}</style><div class="sheet" role="dialog" aria-modal="true" aria-label="Assessment" style="width:min(620px,100%);max-height:90vh;overflow:auto"><h3>Assessment</h3><div id="asBody"></div><p id="asMsg" style="min-height:18px;color:#1f9d55;font-weight:600"></p><div class="sbtns"><button class="ghost" type="button" data-as="close">Close</button></div></div>';
  document.body.appendChild(modal);
  modal.addEventListener("click", async e => {
    if (e.target === modal) { modal.hidden = true; return; }
    const b = e.target.closest("[data-as]"); if (!b) return; const a = b.dataset.as;
    if (a === "close") { modal.hidden = true; return; }
    if (a === "tests") { view = a; msg = ""; paint(); try { await loadTests(true); } catch {} return paint(); }
    if (a === "center") { view = a; msg = ""; window.__asCenter = true; paint(); try { await loadTests(true); } catch {} return paint(); }
    if (a === "home") { view = a; msg = ""; window.__asCenter = false; return paint(); }
    if (a === "sched") { editId = b.dataset.id; return paint(); }
    if (a === "sched-x") { editId = null; return paint(); }
    if (a === "sched-save") {
      const x = tests.find(t => t.id === b.dataset.id); if (!x) return;
      const f = modal.querySelector("#tcFrom").value, t2 = modal.querySelector("#tcTo").value, from = f ? new Date(f).getTime() : 0, to = t2 ? new Date(t2).getTime() : 0;
      if (from && to && to <= from) { msg = "Closing time must be after opening time."; return paint(); }
      try { const mx = Math.max(0, Math.min(1000, +modal.querySelector("#tcMax").value || 0)), T = { ...(x.t || {}), from, to, max: mx }; await updateDoc(bdoc("work", x.id), { test: T }); x.t = T; editId = null; testsAt = 0; msg = "Schedule saved ✓"; } catch (er) { msg = "Could not save: " + ((er && (er.code || er.message)) || "error"); }
      return paint();
    }
    if (a === "del") { const x = tests.find(t => t.id === b.dataset.id); if (!x || !confirm(`Delete "${x.title}"? Students will not see it any more and their answers are lost.`)) return; try { await deleteDoc(bdoc("work", x.id)); tests = tests.filter(t => t !== x); testsAt = 0; msg = "Deleted."; } catch (er) { msg = "Could not delete."; } return paint(); }
    if (a === "rel") { view = "rel"; msg = "Loading…"; paint(); try { await loadTests(); msg = ""; } catch { msg = "Could not load."; } return paint(); }
    if (a === "do") {
      const x = tests.find(t => t.id === b.dataset.id), on = b.dataset.on === "1"; if (!x) return; b.disabled = true; msg = on ? "Releasing…" : "Hiding…"; modal.querySelector("#asMsg").textContent = msg;
      try {
        const subs = (await getDocs(query(bcol("subs"), where("wid", "==", x.id)))).docs.map(d => ({ id: d.id, ...d.data() }));
        for (const sb of subs) { let rel = null; if (on) { if (x.html) { const h = sb.hr || { r: 0, w: 0 }; rel = { r: h.r || 0, n: (h.r || 0) + (h.w || 0) }; } else { const m = await markOf({ id: x.id }, sb); rel = { r: m.r, n: m.n }; } } const mx = x.t && x.t.max; if (rel && mx && rel.n) rel = { r: Math.round(rel.r / rel.n * mx * 10) / 10, n: mx }; await updateDoc(bdoc("subs", sb.id), { rel }); }
        await updateDoc(bdoc("work", x.id), { released: on }); x.released = on; msg = on ? `Released to ${subs.length} student(s) ✓` : "Marks hidden ✓";
      } catch (er) { msg = "Could not do it: " + ((er && (er.code || er.message)) || "error"); }
      return paint();
    }
    modal.hidden = true;
    if (a === "gw") openWork("graded", false); else if (a.startsWith("nt-")) openNewTest(a.slice(3)); else if (a === "quiz") openLive(); else if (a === "watch" && window.__openWatch) window.__openWatch();
  });
}
export async function openAssess(v, m) { ui(); view = v || "home"; msg = m || ""; window.__asCenter = view === "center"; paint(); modal.hidden = false; if (view === "tests" || view === "center") { try { await loadTests(true); } catch {} paint(); } }
// the Test Center keeps itself current: a test moves from "coming soon" to "ongoing" to "done" by the clock
setInterval(() => { if (modal && !modal.hidden && view === "center" && !editId) loadTests(true).then(paint, paint); }, 30000);
window.__openAssessTests = () => openAssess("tests");
window.__ntDone = m => openAssess("tests", m);
