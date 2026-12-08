// Assessment: graded worksheets, tests (typed, Excel or HTML) with released marks, quizzes. Also the live warning alerts from tests.
import { openWork, markOf } from "./teacherwork.js?v=1207i";
import { openLiveWs } from "./liveteacher.js?v=1207i";
import { openLive } from "./live.js?v=1207i";
import { getDocs, updateDoc, onSnapshot, bcol, bdoc, query, where } from "./fb.js?v=1207i";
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
      snap.docs.forEach(d => { const v = d.data() || {}, a = v.ans || {}; if (!a.at || a.at < t0 - 5000) return; const key = d.id + "_" + a.at; if (seen.has(key)) return; seen.add(key); showAlert({ name: v.name || "Student", cls: v.cls, k: a.k, n: a.n, max: a.max, t: a.t }); });
    }, () => {});
  } catch { started = false; }
}

/* ---------- the Assessment window ---------- */
async function loadTests() {
  const docs = (await getDocs(bcol("work"))).docs.map(d => ({ id: d.id, ...d.data() }));
  tests = docs.filter(x => x.test && x.test.on && x.title).sort((a, b) => (b.created || 0) - (a.created || 0)).map(x => ({ id: x.id, title: x.title, html: x.kind === "htmlws", released: !!x.released, esu: !!x.esu, cls: (x.classes || []).join(", ") }));
}
function body() {
  const back = '<button class="ghost small" type="button" data-as="home" style="margin-bottom:8px">← Back</button>';
  if (view === "home") return '<p style="margin:4px 0 10px">Everything you give to be marked.</p><div style="display:grid;gap:8px"><button class="primary" type="button" data-as="gw">Graded worksheets</button><button class="primary" type="button" data-as="tests">Tests</button><button class="primary" type="button" data-as="quiz">Quizzes (live quiz)</button></div>';
  if (view === "tests") return back + '<div style="display:grid;gap:8px"><button class="primary" type="button" data-as="newt">＋ New test (type it or load an Excel file)</button><button class="primary" type="button" data-as="htmlt">＋ Upload an HTML test</button><button class="ghost" type="button" data-as="rel">Release marks</button><button class="ghost" type="button" data-as="watch">Watch & help</button></div><p class="rep-note" style="margin-top:10px">In a test the student sees no mark. You release the marks when you want. Any warning (leaving the page, copying, screenshot key) pops up on your screen at once and is saved in the results.</p>';
  if (view === "rel") return back + '<p style="margin:0 0 8px">Release shows every handed-in student their mark. Hide takes it away. If more students hand in later, press Release again.</p>' + (tests.length ? tests.map(x => `<div class="esu-row"><span><b>${esc(x.title)}</b> <small>${x.html ? "HTML test" : "Test"}${x.esu ? " · ESU" : ""} · ${esc(x.cls)} · ${x.released ? "marks released" : "marks hidden"}</small></span><button class="${x.released ? "ghost" : "primary"} small" type="button" data-as="do" data-id="${esc(x.id)}" data-on="${x.released ? 0 : 1}">${x.released ? "Hide marks" : "Release marks"}</button></div>`).join("") : "<p>No tests yet.</p>");
  return "";
}
function paint() { modal.querySelector("#asBody").innerHTML = body(); modal.querySelector("#asMsg").textContent = msg; }
function ui() {
  if (modal) return;
  modal = document.createElement("div"); modal.className = "modal"; modal.id = "asModal"; modal.hidden = true;
  modal.innerHTML = '<style>#asModal .esu-row{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--line,#e3e8f2)}</style><div class="sheet" role="dialog" aria-modal="true" aria-label="Assessment" style="width:min(620px,100%);max-height:90vh;overflow:auto"><h3>Assessment</h3><div id="asBody"></div><p id="asMsg" style="min-height:18px;color:#1f9d55;font-weight:600"></p><div class="sbtns"><button class="ghost" type="button" data-as="close">Close</button></div></div>';
  document.body.appendChild(modal);
  modal.addEventListener("click", async e => {
    if (e.target === modal) { modal.hidden = true; return; }
    const b = e.target.closest("[data-as]"); if (!b) return; const a = b.dataset.as;
    if (a === "close") { modal.hidden = true; return; }
    if (a === "home" || a === "tests") { view = a; msg = ""; return paint(); }
    if (a === "rel") { view = "rel"; msg = "Loading…"; paint(); try { await loadTests(); msg = ""; } catch { msg = "Could not load."; } return paint(); }
    if (a === "do") {
      const x = tests.find(t => t.id === b.dataset.id), on = b.dataset.on === "1"; if (!x) return; b.disabled = true; msg = on ? "Releasing…" : "Hiding…"; modal.querySelector("#asMsg").textContent = msg;
      try {
        const subs = (await getDocs(query(bcol("subs"), where("wid", "==", x.id)))).docs.map(d => ({ id: d.id, ...d.data() }));
        for (const sb of subs) { let rel = null; if (on) { if (x.html) { const h = sb.hr || { r: 0, w: 0 }; rel = { r: h.r || 0, n: (h.r || 0) + (h.w || 0) }; } else { const m = await markOf({ id: x.id }, sb); rel = { r: m.r, n: m.n }; } } await updateDoc(bdoc("subs", sb.id), { rel }); }
        await updateDoc(bdoc("work", x.id), { released: on }); x.released = on; msg = on ? `Released to ${subs.length} student(s) ✓` : "Marks hidden ✓";
      } catch (er) { msg = "Could not do it: " + ((er && (er.code || er.message)) || "error"); }
      return paint();
    }
    modal.hidden = true;
    if (a === "gw") openWork("graded", false); else if (a === "newt") openWork("newt", false); else if (a === "htmlt") openLiveWs(false, true); else if (a === "quiz") openLive(); else if (a === "watch" && window.__openWatch) window.__openWatch();
  });
}
export function openAssess() { ui(); view = "home"; msg = ""; paint(); modal.hidden = false; }
