// "My classwork" on the student page: worksheets from the teacher, and (for the 9S boys) the lesson games.
import { fs, doc, getDoc, setDoc, collection, getDocs, query, where } from "./fb.js?v=1208n";
import { playerOf, catalog } from "./islandmap.js?v=1208n";
import { SCR, layer, rt } from "./screenpen.js?v=1208n";
import { logEv } from "./presence.js?v=1208n";
import { LIVE_WS, isLive, liveScope, setUploaded, withBridge, reportsItself, WATCH_JS } from "./liveworks.js?v=1208n";

const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const when = t => new Date(t).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
let materials = [], lxs = {}, P = null, base = [], works = [], mine = new Map(), openId = "", me = null, toast = () => {};
const okLv = x => !Array.isArray(x.lv) || (!!me && me.esuLevel > 0 && x.lv.includes(me.esuLevel));   // work with levels shows only to ESU students of those levels
let gameLv = {};
let isEsu = false, liveOpen = {}, player = "", lessons = [], played = new Map(), showAll = false, agPlays = new Set(), isAG = false, isEL = false, isSB = false;

export async function initWork(profile, getMe, toastFn) {
  P = profile; base = profile.tid ? ["teachers", profile.tid] : []; liveScope(!profile.tid); toast = toastFn || toast;
  for (let i = 0; i < 50 && !(me = getMe()); i++) await new Promise(r => setTimeout(r, 200));   // wait for his record (class)
  if (!me) return;
  await load(); draw();
}
const liveList = () => LIVE_WS.filter(w => okLv(w) && isLive(w, liveOpen, String((me && me.cls) || "").trim()));
let remindOn = false, htmlOf = new Map();   // the teacher pressed "Remind about missing work" for this class
async function load() {
  try {
    const w = await getDocs(query(collection(fs, ...base, "work"), where("classes", "array-contains", me.cls)));
    const all = w.docs.map(d => ({ id: d.id, ...d.data() }));
    materials = all.filter(x => x.kind === "material" && Array.isArray(x.units)).sort((a, b) => (b.created || 0) - (a.created || 0));
    works = all.filter(x => x.kind !== "material" && x.kind !== "announcement" && x.kind !== "funpark" && x.kind !== "liveopen" && x.kind !== "remind" && x.kind !== "calcoff" && x.kind !== "esugames" && x.kind !== "mylessons" && x.kind !== "htmlws").filter(okLv).sort((a, b) => (b.created || 0) - (a.created || 0));
    setUploaded(all); htmlOf = new Map(all.filter(x => x.kind === "htmlws").map(x => [x.id, x.html || ""]));
    gameLv = ((all.find(x => x.id === "esugames" && x.kind === "esugames") || {}).lv) || {};
    window.__calcOff = all.some(x => x.id === "calcoff" && x.kind === "calcoff");
    { const lo = all.find(x => x.id === "liveopen" && x.kind === "liveopen"); liveOpen = (lo && lo.open) || {}; }
    { const rd = all.find(x => x.id === "remind" && x.kind === "remind"), at = (rd && rd.at) || {}; remindOn = Object.keys(at).some(k => at[k] && k.toUpperCase() === String(me.cls || "").trim().toUpperCase()); }
    const s = await getDocs(query(collection(fs, ...base, "subs"), where("sid", "==", P.sid)));
    mine = new Map(); s.docs.forEach(d => { const x = d.data(), o = mine.get(x.wid); if (!o || (x.tn || 1) >= (o.tn || 1)) mine.set(x.wid, x); });
  } catch { works = []; }
  player = playerOf(me);
  isAG = /^8G$/i.test(String(me.cls || "").trim());   // this lesson is only for class 8G
  isSB = /^(8Y|8S|8M|8D)$/i.test(String(me.cls || "").trim());   // extra substitution practice: 8Y, 8S, 8M, 8D
  isEL = /^(8B|8Y|8S|8M|8D)$/i.test(String(me.cls || "").trim());   // elimination lesson: only these four classes
  if (liveList().length) { try { const pl = await getDocs(query(collection(fs, ...base, "plays"), where("sid", "==", P.sid))); let rt = {}; try { const sd = await getDoc(doc(fs, ...base, "students", P.sid)); rt = (sd.exists() && sd.data().rt) || {}; lxs = (sd.exists() && sd.data().lx) || {}; } catch {}
      agPlays = new Set(pl.docs.map(d => d.data()).filter(v => (v.u || v.t || 0) > (rt[v.g] || 0)).map(v => v.g)); } catch {} }
  const gl = (me.esuLevel > 0 ? me.esuLevel : 0) || (player ? 1 : 0);
  isEsu = !!gl;
  if (gl) {
    try {
      const c = await catalog(), grp = (c.players.find(x => x.id === player) || {}).group;
      const lvOfGame = (g, l) => Array.isArray(gameLv[g.id]) ? gameLv[g.id] : ({ g2: [2], g4: [5] }[l.group] || []);   // no choice saved yet: the old group decides
      const want = me.esuLevel > 0 ? me.esuLevel : ({ g2: 2, g4: 5 }[grp] || 0);
      lessons = c.lessons.map(l => ({ ...l, games: c.games.filter(g => g.sec === l.id && lvOfGame(g, l).includes(want)) })).filter(l => l.games.length);
      const pl = await getDocs(query(collection(fs, ...base, "plays"), where("sid", "==", P.sid)));
      played = new Map();
      pl.docs.forEach(d => { const v = d.data(), a = played.get(v.g) || { r: 0, w: 0 }; a.r += +v.r || 0; a.w += +v.w || 0; played.set(v.g, a); });
    } catch { lessons = []; }
  }
}
function draw() {
  const box = $("work"); if (!box) return;
  const w = works.find(x => x.id === openId);
  if (w && (!mine.has(w.id) || retry.has(w.id))) return drawSheet(box, w);
  const homeOnly = document.documentElement.getAttribute("data-sn") === "home";   // Home shows only what was posted today; everything older lives in My work
  const sameDay = ms => !!ms && new Date(ms).toDateString() === new Date().toDateString();
  const startOf = w => { const o = liveOpen[w.id] || {}, k = Object.keys(o).find(c => c.toUpperCase() === String((me && me.cls) || "").trim().toUpperCase()); return typeof o[k] === "number" ? o[k] : (w.created || 0); };
  const dayOfStr = t => { const m = String(t || "").match(/(\d{1,2})\s+([A-Za-z]{3})\w*\s+(\d{4})/); return m ? new Date(m[1] + " " + m[2] + " " + m[3]).getTime() : 0; };
  const listAll = works.filter(x => x.open !== false || mine.has(x.id)), list = homeOnly ? listAll.filter(x => sameDay(x.created)) : listAll;
  const sheets = list.map(x => { const s = mine.get(x.id);
    return `<div class="wk-card${s ? " done" : ""}"><div><b>${esc(x.title)}</b><small>${x.test && x.test.on ? `<b>TEST · ${x.test.min} minutes</b>` : "Worksheet"} · ${(x.questions || []).length} questions${s ? ` · handed in ${esc(when(s.at))}` : ""}</small></div>
      ${s ? `<span class="wk-tick">${s.rel ? `Mark ${s.rel.r} / ${s.rel.n}` : x.test && x.test.hold ? "Handed in ✓ · mark comes later" : "Done ✓"}</span>${x.test && x.test.on && (x.test.att || 1) > (s.tn || 1) && winOf(x) !== 2 && !s.rel ? `<button class="ghost small" type="button" data-wkact="retry" data-id="${x.id}">Attempt ${(s.tn || 1) + 1} of ${x.test.att}</button>` : ""}` : (w0 => w0 === 1 ? `<small>Opens ${esc(new Date(x.test.from).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}</small>` : w0 === 2 ? `<small>Closed</small>` : `<button class="primary small" type="button" data-wkact="open" data-id="${x.id}">${x.test && x.test.on ? "Start test" : "Start"}</button>`)(winOf(x))}</div>`; }).join("");
  const gcardsAll = lessons.flatMap(l => l.games.map(g => ({ g, l }))), gcards = homeOnly ? gcardsAll.filter(x => sameDay(dayOfStr(x.l.date))) : gcardsAll;
  const games = gcards.length ? `<div class="wk-games">${gcards.map(({ g, l }) => { const a = played.get(g.id), p = a && (a.r + a.w) ? Math.round(100 * a.r / (a.r + a.w)) : null;
    return `<button class="wk-game${a ? " done" : ""}" type="button" data-wkact="game" data-id="${esc(g.id)}"><b>${esc(g.title)}</b><small>${esc(g.desc)}</small><small>${esc(l.title)} · ${esc(l.date)}</small>${a ? `<span class="wk-tick">${p}% ✓</span>` : ""}</button>`; }).join("")}</div>` : "";
  const xpNote = k => { const r = lxs[k] || {}; return `<small class="wk-xpnote">${r.perfect ? "⭐ +200 XP earned: all correct!" : r.done ? "✓ +100 XP earned. Get the worksheet 100% right for +100 more." : "Finish everything for +100 XP. Get the worksheet 100% right for +100 more."}</small>`; };
  const agPart = (g, l) => `<span class="wk-tick" style="margin-left:6px;opacity:${agPlays.has(g) ? 1 : .35}">${agPlays.has(g) ? "✓ " : ""}${l}</span>`;
  const lvAll = liveList().filter(w => !w.il), ilsAll = liveList().filter(w => w.il), lv = homeOnly ? lvAll.filter(w => sameDay(startOf(w))) : lvAll, ils = homeOnly ? ilsAll.filter(w => sameDay(startOf(w))) : ilsAll;
  const liveCards = lv.map(w => w.pages ? `<div class="wk-lesson"><div class="wk-lh"><b>${esc(w.title)}</b><small>${esc(w.sub || "")}</small></div>
      <small>${esc(w.desc || "")}</small><div class="wk-games">${w.pages.map(([f, l], k) => `<button class="wk-game" type="button" data-wkact="live" data-id="${esc(w.id)}" data-p="${k}"><b>${esc(l)}</b></button>`).join("")}</div></div>` : `<div class="wk-lesson"><div class="wk-lh"><b>${esc(w.title)}</b><small>${esc(w.sub || "")}</small></div>
      <div class="wk-games">${w.up ? `<button class="wk-game${agPlays.has(w.id + "-ws") ? " done" : ""}" type="button" data-wkact="live" data-id="${esc(w.id)}"><b>Open the worksheet</b><small>${esc(w.desc)}</small>${agPlays.has(w.id + "-ws") ? (sb => sb && sb.rel ? `<span class="wk-tick">Mark ${sb.rel.r} / ${sb.rel.n}</span>` : w.test && w.test.hold ? '<span class="wk-tick">Handed in ✓ · mark comes later</span>' : '<span class="wk-tick">Done ✓</span>')(mine.get(w.id)) : ""}</button>` : `<button class="wk-game${agPlays.has(w.id + "-ws") ? " done" : ""}" type="button" data-wkact="live" data-id="${esc(w.id)}"><b>${w.games ? "Examples, games and worksheet" : w.noWs ? "Worked example" : "Worked examples, then a worksheet"}</b><small>${esc(w.desc || "Go through the worked examples first. Then the worksheet opens.")}</small>${w.noWs ? "" : xpNote(w.xp || w.id)}
      <span>${agPart(w.id + "-examples", "Examples")}${(w.games || []).map(([k, l]) => agPart(w.id + "-" + k, l)).join("")}${w.noWs ? "" : agPart(w.id + "-ws", "Worksheet")}</span></button>`}</div></div>`).join("");
  const matCard = (() => {
    if (!materials.length || homeOnly) return "";
    return `<section class="card wk-box mt-box"><h3>My material</h3>` + materials.map((m, i) => {
      const ls = m.units.flatMap(u => u.lessons || []), have = ls.filter(l => (l.links || []).length).length;
      return `<details class="mt-list"${i === 0 ? " open" : ""}><summary><b>${esc(m.title || "Quarter 2")}</b><small>${have} of ${ls.length} lessons ready</small></summary>
        ${m.units.map(u => `<h4 class="mt-un">${esc(u.title)}</h4>${(u.lessons || []).map(l => { const L = (l.links || []).filter(k => /^https?:\/\//i.test(k.url));
          return `<div class="mt-ls${L.length ? " ok" : ""}"><span class="mt-n">${esc(l.code)}</span><div><b>${esc(l.title)}</b>${L.length ? `<div class="mt-lk">${L.map(k => `<a class="mt-a" href="${esc(k.url)}" target="_blank" rel="noopener">${esc(k.label)}</a>`).join("")}</div>` : `<small>Coming soon</small>`}</div></div>`; }).join("")}`).join("")}</details>`; }).join("") + `</section>`;
  })();
  const pend = listAll.filter(x => !mine.has(x.id)).length
    + lvAll.filter(w => !agPlays.has(w.id + "-ws")).length + gcardsAll.filter(x => !played.has(x.g.id)).length;
  const cwN = (sheets ? 1 : 0) + lv.length + (gcards.length ? 1 : 0);
  const ilPend = ilsAll.filter(w => !agPlays.has(w.id + "-ws")).length;
  const ilCard = ils.length ? `<section class="card wk-box cw-box" id="ilBox"><h3>My Interactive Lessons${ilPend ? ` <span class="cw-badge">${ilPend} to do</span>` : ` <span class="cw-badge ok">All done ✓</span>`}</h3><div class="cw-scroll">${ils.map(w => `<div class="wk-lesson"><div class="wk-lh"><b>${esc(w.title)}</b><small>${esc(w.sub || "")}</small></div><small>${esc(w.desc)}</small><div class="wk-games"><button class="wk-game${agPlays.has(w.id + "-ws") ? " done" : ""}" type="button" data-wkact="live" data-id="${esc(w.id)}"><b>${agPlays.has(w.id + "-ws") ? "Open the lesson again" : "Start the lesson"}</b><small>Example → Practice → Worksheet</small>${agPlays.has(w.id + "-ws") ? '<span class="wk-tick">Done ✓</span>' : ""}</button></div></div>`).join("")}</div></section>` : "";
  const nudge = pend && remindOn ? `<button class="cw-nudge" type="button" data-wkact="jump"><span class="cw-dot">${pend}</span> Your teacher says: you have ${pend === 1 ? "1 missing classwork" : pend + " missing classwork"}. Please finish ${pend === 1 ? "it" : "them"}. Tap to open.</button>` : "";
  const ttcCard = isEsu ? `<section class="card wk-box" id="ttcBox"><button type="button" class="wk-game" data-wkact="ttc" style="width:100%;text-align:center"><b style="font-size:22px">🔢 TIMES TABLE CENTER</b><small>Pick a table (1 to 12) and play games: quiz, speed rush, balloons and more.</small></button></section>` : "";
  box.innerHTML = nudge + ttcCard + ilCard + matCard + `<section class="card wk-box cw-box" id="cwBox"><h3>My classwork${pend ? ` <span class="cw-badge">${pend} to do</span>` : cwN ? ` <span class="cw-badge ok">All done ✓</span>` : ""}</h3>
    <div class="cw-scroll">${liveCards}
    ${sheets ? `<div class="wk-list">${sheets}</div>` : ""}
    ${games}</div>${cwN > 1 ? `<small class="cw-hint">Scroll down inside the box to see more ↓</small>` : ""}
    ${!sheets && !games && !lv.length ? `<p class="none">${homeOnly ? "Nothing new today. Older work is in My work." : "Nothing to do right now. Your teacher's work will appear here."}</p>` : ""}</section>`;
}
/* ---------- Test mode: full screen, timer, shuffled questions, warnings when the student leaves the page ---------- */
const hashSeed = str => { let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; };
const shuf = (a, rnd) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
let testOff = null, activeTest = "", retry = new Set();
const tellTeacher = (w, k, n, max) => { try { setDoc(doc(fs, ...base, "liveplayers", "tst_" + P.sid), { sess: "tst", sid: P.sid, name: String((me && me.name) || "").slice(0, 80), joined: Date.now(), ans: { wid: w.id, t: String(w.title || "").slice(0, 60), k, n, max, at: Date.now() } }).catch(() => {}); } catch {} };   // the teacher's screen pops this up at once
const winOf = x => { const T = x && x.test; if (!T || !T.on) return 0; const n = Date.now(); return T.from && n < T.from ? 1 : T.to && n > T.to ? 2 : 0; };   // 1 = not open yet, 2 = closed
function drawTest(box, w) {
  const T = w.test, mins = Math.max(1, +T.min || 30), maxW = Math.max(0, +T.warn >= 0 ? +T.warn : 3), KEY = `mi_test_${w.id}_${P.sid}`, qs = w.questions || [];
  let st = null; try { st = JSON.parse(localStorage.getItem(KEY) || "null"); } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} };
  const fsOk = !!(document.documentElement.requestFullscreen), goFs = () => { try { if (fsOk && !document.fullscreenElement) return document.documentElement.requestFullscreen().catch(() => {}); } catch {} };
  if (!st) {
    box.innerHTML = `<section class="card wk-do"><h3>${esc(w.title)} · TEST</h3>
      <p><b>${qs.length} questions · ${mins} minutes.</b> Read the rules before you start:</p>
      <ul style="line-height:1.7;padding-left:20px"><li>The test opens in <b>full screen</b>. Stay in it until you hand in.</li><li>If you leave the page, change the tab or leave full screen, you get a <b>warning</b>. Your teacher can see every warning.</li><li>Every warning is saved for your teacher. You can hand in only when <b>all questions are answered</b>.</li><li>The timer keeps running. When it reaches zero your test is handed in by itself.</li><li>You cannot copy or paste. You can hand in only once.</li>${fsOk ? "" : "<li><b>This device cannot use full screen. Please use a laptop or computer if your teacher asks.</b></li>"}</ul>
      <div class="sbtns"><button class="primary" type="button" id="tStart">Start the test</button><button class="ghost" type="button" data-wkact="back">Back</button></div></section>`;
    $("tStart").onclick = () => { if (winOf(w)) { toast("This test is not open now."); return; } st = { start: Date.now(), log: [], ans: {}, seen: Date.now() }; save(); goFs(); run(); };
    return;
  }
  run(activeTest !== w.id);
  function run(resume) {
    activeTest = w.id; let inFs = !!document.fullscreenElement, fsT = Date.now();
    const rnd = hashSeed(w.id + "|" + P.sid), order = shuf(qs.map((_, i) => i), rnd), optOrd = qs.map(q => q.type === "mc" ? shuf(q.opts || [], hashSeed(w.id + "|" + P.sid + "|" + (q.q || ""))) : null);
    let done = false, busy = false, lastW = 0, ov = null;
    const secsUsed = () => Math.round((Date.now() - st.start) / 1000), left = () => st.start + mins * 60000 - Date.now();
    const cleanup = () => { clearInterval(tm); document.removeEventListener("visibilitychange", onVis); window.removeEventListener("blur", onBlur); document.removeEventListener("fullscreenchange", onFs); document.removeEventListener("keyup", onShot, true); document.removeEventListener("copy", block, true); document.removeEventListener("cut", block, true); document.removeEventListener("paste", block, true); document.removeEventListener("contextmenu", block, true); document.removeEventListener("selectstart", block, true); document.removeEventListener("keydown", onKey, true); testOff = null; activeTest = ""; if (ov) ov.remove(); try { if (document.fullscreenElement) document.exitFullscreen(); } catch {} document.body.classList.remove("wk-noscroll"); };
    testOff = cleanup;
    const answersOf = () => qs.map((q, i) => String(st.ans[i] ?? "").trim());
    async function finish(reason) {
      if (done) return; done = true; busy = true;
      const answers = answersOf().concat(["@@test " + JSON.stringify({ w: st.log.length, l: st.log.slice(0, 25), s: Math.min(secsUsed(), mins * 60), r: reason })]);
      const tn = ((mine.get(w.id) || {}).tn || (mine.has(w.id) ? 1 : 0)) + 1, sub = { wid: w.id, sid: P.sid, name: me.name, cls: me.cls, answers, at: Date.now(), tn };
      try { await setDoc(doc(fs, ...base, "subs", w.id + "_" + P.sid + (tn > 1 ? "_" + tn : "")), sub); mine.set(w.id, sub); retry.delete(w.id); try { localStorage.removeItem(KEY); } catch {} logEv("Handed in test: " + String(w.title || "test").slice(0, 40)); cleanup(); openId = ""; toast(reason === "hand" ? "Handed in. Well done!" : "Your test was handed in."); draw(); }
      catch (er) { done = false; busy = false; const n = $("wkNote"); if (n) n.textContent = er && er.code === "permission-denied" ? "This test is closed or was already handed in." : "Could not hand in. Check your internet. Tap Hand in again."; }
    }
    function warn(kind) {
      if (done || busy || Date.now() - lastW < 1200) return; lastW = Date.now();
      st.log.push({ t: secsUsed(), k: kind }); save(); tellTeacher(w, kind, st.log.length, 0);
      showWarn(kind);
    }
    function showWarn(kind) {
      if (ov) ov.remove();
      ov = document.createElement("div"); ov.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(150,20,10,.96);color:#fff;display:grid;place-items:center;text-align:center;padding:24px";
      ov.innerHTML = `<div style="max-width:420px"><div style="font-size:54px">⚠️</div><h2 style="margin:6px 0">Warning ${st.log.length}</h2><p style="font-size:18px">${kind === "reload" ? "You reloaded the page." : "You left the test screen."} Your teacher can see this.</p><button type="button" id="tBack" style="font:inherit;font-weight:800;padding:12px 22px;border-radius:12px;border:0;cursor:pointer">Back to the test</button></div>`;
      document.body.appendChild(ov); $("tBack").onclick = () => { ov.remove(); ov = null; goFs(); };
    }
    const onVis = () => { if (document.hidden) warn("tab"); }, onBlur = () => { if (!busy) setTimeout(() => { if (!document.hasFocus() && !document.hidden) warn("blur"); }, 400); };
    const onFs = () => { if (document.fullscreenElement) { inFs = true; fsT = Date.now(); return; } if (inFs && Date.now() - fsT > 1500 && !busy) warn("fs"); };
    const block = e => { e.preventDefault(); if (e.type === "selectstart") return; warn(e.type === "paste" ? "paste" : e.type === "contextmenu" ? "menu" : "copy"); };
    const onShot = e => { if ((e.key || "") === "PrintScreen" || (e.key || "").toLowerCase() === "s" && e.shiftKey && e.metaKey) { try { navigator.clipboard.writeText(""); } catch {} warn("shot"); } };
    const onKey = e => { const k = (e.key || "").toLowerCase(); if ((e.ctrlKey || e.metaKey) && ["c", "v", "x", "p", "s", "u", "a"].includes(k)) e.preventDefault(); };
    document.addEventListener("visibilitychange", onVis); window.addEventListener("blur", onBlur); document.addEventListener("fullscreenchange", onFs);
    ["copy", "cut", "paste", "contextmenu", "selectstart"].forEach(t => document.addEventListener(t, block, true)); document.addEventListener("keydown", onKey, true); document.addEventListener("keyup", onShot, true);
    document.body.classList.add("wk-noscroll");
    box.innerHTML = `<section class="card wk-do" style="user-select:none;-webkit-user-select:none"><div style="position:sticky;top:0;z-index:5;background:var(--card,#fff);padding:8px 0;border-bottom:2px solid var(--line,#cdd5e3);display:flex;justify-content:space-between;align-items:center;gap:10px"><b>${esc(w.title)}</b><span id="tProg" style="font-weight:700"></span><span id="tClock" style="font-weight:900;font-size:20px;font-variant-numeric:tabular-nums"></span></div>
      <form id="wkForm" style="margin-top:10px">${order.map((qi, pos) => { const q = qs[qi]; return `<div class="wk-item"><p><b>${pos + 1}.</b> ${esc(q.q).replace(/\n/g, "<br>")}</p>${q.type === "mc"
        ? `<div class="wk-mc">${optOrd[qi].map(o => `<label><input type="radio" name="q${qi}" value="${esc(o)}" ${st.ans[qi] === o ? "checked" : ""}> ${esc(o)}</label>`).join("")}</div>`
        : `<input name="q${qi}" autocomplete="off" maxlength="300" placeholder="Your answer" value="${esc(st.ans[qi] || "")}" style="user-select:text;-webkit-user-select:text">`}</div>`; }).join("")}
      <p class="wk-note" id="wkNote"></p><div class="sbtns">${T.one ? `<button class="primary" type="button" id="tNext">Next question</button>` : ""}<button class="primary" type="submit" id="wkSend">Hand in</button></div></form></section>`;
    if (T.one) {   // one question per screen, no going back
      const items = [...box.querySelectorAll(".wk-item")], last = items.length - 1; st.pos = Math.min(last, st.pos || 0);
      const showQ = () => { items.forEach((el, i) => { el.style.display = i === st.pos ? "" : "none"; }); $("tNext").style.display = st.pos < last ? "" : "none"; $("wkSend").style.display = st.pos < last ? "none" : ""; const pr = $("tProg"); if (pr) pr.textContent = `Question ${st.pos + 1} of ${items.length}`; save(); };
      $("tNext").onclick = () => { if (!String(st.ans[order[st.pos]] ?? "").trim()) { toast("Answer this question first."); return; } st.pos++; showQ(); }; showQ();
    }
    const clock = $("tClock"), paint = () => { const r = Math.max(0, left()), m = Math.floor(r / 60000), sec = Math.floor(r / 1000) % 60; clock.textContent = `${m}:${String(sec).padStart(2, "0")}`; clock.style.color = r < 120000 ? "#b3261e" : ""; };
    const tm = setInterval(() => { paint(); if (left() <= 0) finish("time"); }, 1000); paint();
    $("wkForm").addEventListener("input", e => { const el = e.target; if (el && el.name) { st.ans[+el.name.slice(1)] = el.value; save(); } });
    $("wkForm").addEventListener("change", e => { const el = e.target; if (el && el.name) { st.ans[+el.name.slice(1)] = el.value; save(); } });
    $("wkForm").onsubmit = async e => {
      e.preventDefault(); busy = true;
      const empty = answersOf().filter(a => !a).length;
      if (empty) { busy = false; toast(`Answer all the questions first. ${empty} still empty.`); return; }
      const ok = confirm("Hand in now? You cannot change your answers after this.");
      busy = false; lastW = Date.now(); if (ok) finish("hand"); else goFs();
    };
    if (resume) { warn("reload"); }
  }
}
function drawSheet(box, w) {
  if (w.test && w.test.on) { if (activeTest === w.id && $("wkForm")) return; if (testOff) testOff(); return drawTest(box, w); }
  box.innerHTML = `<section class="card wk-do"><h3>${esc(w.title)}</h3>
    <form id="wkForm">${(w.questions || []).map((q, i) => `<div class="wk-item"><p><b>${i + 1}.</b> ${esc(q.q).replace(/\n/g, "<br>")}</p>${q.type === "mc"
      ? `<div class="wk-mc">${q.opts.map(o => `<label><input type="radio" name="q${i}" value="${esc(o)}"> ${esc(o)}</label>`).join("")}</div>`
      : `<input name="q${i}" autocomplete="off" maxlength="300" placeholder="Your answer">`}</div>`).join("")}
    <p class="wk-note" id="wkNote"></p>
    <div class="sbtns"><button class="primary" type="submit" id="wkSend">Hand in</button><button class="ghost" type="button" data-wkact="back">Back</button></div></form></section>`;
  watchMe(w, $("wkForm"));
  $("wkForm").onsubmit = async e => {
    e.preventDefault();
    const f = e.target, answers = (w.questions || []).map((q, i) => { const el = f.elements["q" + i]; return String((el && (el.value ?? "")) || "").trim(); });
    const empty = answers.filter(a => !a).length;
    if (empty && !confirm(`${empty} question${empty === 1 ? " is" : "s are"} still empty. Hand in anyway?`)) return;
    if (!empty && !confirm("Hand in now? You cannot change your answers after this.")) return;
    $("wkSend").disabled = true;
    const sub = { wid: w.id, sid: P.sid, name: me.name, cls: me.cls, answers, at: Date.now() };
    try { await setDoc(doc(fs, ...base, "subs", w.id + "_" + P.sid), sub); mine.set(w.id, sub); logEv("Handed in: " + String(w.title || "worksheet").slice(0, 50)); openId = ""; toast("Handed in. Well done!"); draw(); }
    catch (er) { $("wkSend").disabled = false; $("wkNote").textContent = er && er.code === "permission-denied" ? "This worksheet is closed or was already handed in." : "Could not hand in. Check your internet and try again."; }
  };
}
/* Watch & help: while a worksheet is open, the teacher can follow the answers and draw on the questions. */
let scrT = 0;
function watchMe(w, form) {
  clearTimeout(scrT);
  const items = [...form.querySelectorAll(".wk-item")], L = items.map((el, i) => layer(el, i));
  const id = SCR + "_" + P.sid, ansNow = () => (w.questions || []).map((q, i) => { const el = form.elements["q" + i]; return String((el && (el.value ?? "")) || "").slice(0, 300); });
  let focus = -1, sent = "", pushT = 0, on = false, ch = null, chTok = "", rtAt = 0, rtStrokes = [], fastT = 0;
  const fast = () => { if (!ch) return; clearTimeout(fastT); fastT = setTimeout(() => ch && ch.send("s", { a: ansNow(), f: focus }), 120); };
  const onRt = (ev, p) => { rtAt = Date.now(); if (ev === "d") { rtStrokes = p.strokes || []; L.forEach(l => l.paint(rtStrokes)); } else if (ev === "m") L.forEach(l => l.paint(rtStrokes, p.s)); else if (ev === "hi") fast(); };
  const push = () => { const a = ansNow(), k = JSON.stringify([a, focus]); if (k === sent) return; sent = k;
    setDoc(doc(fs, ...base, "liveplayers", id), { sess: SCR, sid: P.sid, name: String((me && me.name) || "").slice(0, 80), joined: Date.now(), ans: { wid: w.id, a, f: focus } }).catch(() => {}); };
  const later = () => { clearTimeout(pushT); pushT = setTimeout(push, 700); };
  form.addEventListener("input", () => { later(); fast(); }); form.addEventListener("change", () => { later(); fast(); });
  form.addEventListener("focusin", e => { const i = items.indexOf(e.target.closest(".wk-item")); if (i !== focus) { focus = i; later(); fast(); } });
  push();
  const banner = document.createElement("div"); banner.className = "scr-banner"; banner.hidden = true; banner.innerHTML = "<i></i><span>Your teacher is looking at your worksheet now.</span>";
  form.before(banner);
  let beat = 0;
  const poll = async () => {
    if (!document.body.contains(form)) { if (ch) ch.close(); return; }
    try {
      const sn = await getDoc(doc(fs, ...base, "live", id)), d = sn.exists() ? sn.data() : null;
      on = !!(d && d.on && d.wid === w.id && Date.now() - (d.at || 0) < 90e3);   // the teacher's page refreshes this every 30 s while it is open
      const st = on ? (d.strokes || []) : [];
      banner.hidden = !on; banner.querySelector("span").textContent = st.length ? "Your teacher is showing you something on your worksheet." : "Your teacher is looking at your worksheet now.";
      if (on && d.rt && d.rt !== chTok) { if (ch) ch.close(); chTok = d.rt; rtStrokes = st; ch = rt(d.rt, onRt); setTimeout(fast, 800); }
      if (!on && ch) { ch.close(); ch = null; chTok = ""; }
      if (Date.now() - rtAt > 5000) { rtStrokes = st; L.forEach(l => l.paint(st)); }
      if (++beat % 20 === 0) { sent = ""; push(); }   // still here: refresh once a minute so the teacher sees him as active
    } catch {}
    scrT = setTimeout(poll, on ? 1500 : 3000);
  };
  poll();
}
function openAG(file = "ag34.html", ttl = "Lesson 3.4", wid) {
  const ov = document.createElement("div"); ov.className = "wk-play"; ov.id = "wkPlay"; ov.style.position = ov.style.position || "fixed";
  ov.innerHTML = `<button class="wk-x" type="button" data-wkact="closegame" aria-label="Close the lesson">✕ Close</button><iframe src="${file}" title="${ttl}"></iframe>`;
  document.body.appendChild(ov); document.body.classList.add("wk-noscroll");
  if (wid) watchFrame(ov, ov.querySelector("iframe"), wid, ttl, true);
}
/* Watch & help on a live worksheet page: the page sends a picture of itself while the teacher watches, and shows the teacher's pen. */
function watchFrame(ov, fr, wid, title, sameOrigin) {
  const id = SCR + "_" + P.sid; let on = false, ch = null, chTok = "", rtAt = 0, rtStrokes = [], snapLast = null, dbT = 0, beat = 0, wasOn = false;
  const base0 = () => ({ sess: SCR, sid: P.sid, name: String((me && me.name) || "").slice(0, 80), joined: Date.now() });
  const light = () => setDoc(doc(fs, ...base, "liveplayers", id), { ...base0(), ans: { g: "lw", wid, t: String(title || "").slice(0, 80) } }).catch(() => {});
  const full = () => { if (!snapLast) return; setDoc(doc(fs, ...base, "liveplayers", id), { ...base0(), ans: { g: "lw", wid, t: String(title || "").slice(0, 80), ...snapLast } }).catch(() => {}); };
  const post = m => { try { fr.contentWindow && fr.contentWindow.postMessage(m, "*"); } catch {} };
  if (sameOrigin) fr.addEventListener("load", () => { try { const d = fr.contentDocument, sc = d.createElement("script"); sc.textContent = WATCH_JS; d.body.appendChild(sc); if (on) post({ mi: "watch", on: true }); } catch {} });
  const banner = document.createElement("div"); banner.className = "scr-banner"; banner.hidden = true; banner.style.cssText = "position:absolute;top:8px;left:50%;transform:translateX(-50%);z-index:5;margin:0"; banner.innerHTML = "<i></i><span>Your teacher is looking at your worksheet now.</span>"; ov.appendChild(banner);
  const onMsg = e => { if (e.source !== fr.contentWindow || !e.data || e.data.mi !== "snap") return; const { h, w, vh, y, dh } = e.data; snapLast = { h: String(h || ""), w, vh, y, dh };
    if (ch) ch.send("s", snapLast); if (!dbT) dbT = setTimeout(() => { dbT = 0; full(); }, 2000); };
  addEventListener("message", onMsg);
  const onRt = (ev, p) => { rtAt = Date.now(); if (ev === "d") { rtStrokes = p.strokes || []; post({ mi: "strokes", list: rtStrokes }); } else if (ev === "m") post({ mi: "strokes", list: rtStrokes, extra: p.s }); else if (ev === "hi") post({ mi: "snapnow" }); };
  light();
  const poll = async () => {
    if (!document.body.contains(ov)) { removeEventListener("message", onMsg); if (ch) ch.close(); return; }
    try {
      const sn = await getDoc(doc(fs, ...base, "live", id)), d = sn.exists() ? sn.data() : null;
      on = !!(d && d.on && d.wid === wid && Date.now() - (d.at || 0) < 90e3);
      const st = on ? (d.strokes || []) : [];
      banner.hidden = !on; banner.querySelector("span").textContent = st.length ? "Your teacher is showing you something." : "Your teacher is looking at your worksheet now.";
      if (on !== wasOn) { post({ mi: "watch", on }); wasOn = on; }
      if (on && d.rt && d.rt !== chTok) { if (ch) ch.close(); chTok = d.rt; rtStrokes = st; ch = rt(d.rt, onRt); }
      if (!on && ch) { ch.close(); ch = null; chTok = ""; }
      if (Date.now() - rtAt > 5000) { rtStrokes = st; post({ mi: "strokes", list: st }); }
      if (++beat % 20 === 0) { if (on) full(); else light(); }
    } catch {}
    setTimeout(poll, on ? 1500 : 3000);
  };
  poll();
}


/* An uploaded HTML worksheet runs in a sealed box (no access to the site or the login). It hands its result over with MI.done(). */
function openUp(w) {
  const html = htmlOf.get(w.id) || ""; if (!html) { toast("This worksheet could not be opened. Ask your teacher."); return; }
  const self = !reportsItself(html);
  const ov = document.createElement("div"); ov.className = "wk-play"; ov.id = "wkPlay";
  ov.innerHTML = `<div style="display:flex;justify-content:flex-end;gap:6px">${self ? `<button class="wk-x" type="button" id="upDone" style="background:#1f9d55;color:#fff">✓ I finished</button>` : ""}<button class="wk-x" type="button" data-wkact="closegame" aria-label="Close the worksheet">✕ Close</button></div><iframe sandbox="allow-scripts allow-forms allow-modals allow-popups" title="${esc(w.title)}"></iframe>`;
  const fr = ov.querySelector("iframe"); fr.srcdoc = withBridge(html);
  document.body.appendChild(ov); document.body.classList.add("wk-noscroll");
  watchFrame(ov, fr, "lw:" + w.id, w.title, false);
  let saved = false;
  const save = async (r, wr, m) => {
    if (saved) return; saved = true; const t = Date.now();
    try { await setDoc(doc(fs, ...base, "plays", `${P.sid}_${w.id}-ws_${t}`), { s: "ag", g: w.id + "-ws", l: 1, r, w: wr, t, u: t, m: (m || []).slice(-20), sid: P.sid, name: (me && me.name) || "" }); agPlays.add(w.id + "-ws"); logEv("Finished: " + String(w.title).slice(0, 50)); toast("Saved. Well done!"); }
    catch { saved = false; toast("Could not save. Check your internet and try again."); }
  };
  const T = w.test && w.test.on ? w.test : null;
  if (T) {   // an HTML test: full screen, timer, warnings, copy blocked; the mark stays hidden until the teacher releases it
    { const o = mine.get(w.id); if (o && (o.tn || 1) >= (T.att || 1)) { toast("You have used all your attempts."); ov.remove(); document.body.classList.remove("wk-noscroll"); return; } }
    const mins = Math.max(1, +T.min || 30), maxW = Math.max(0, +T.warn >= 0 ? +T.warn : 3), t0 = Date.now(), log = []; let fin = false, lastW = 0, got = null, inFs2 = false, fsT2 = 0;
    if (!confirm(`This is a TEST. ${mins} minutes. Stay in full screen. If you leave the page, change tab, copy or take a screenshot you get a warning that your teacher can see. Your mark is shown later by your teacher. Start now?`)) { ov.remove(); document.body.classList.remove("wk-noscroll"); return; }
    try { if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); } catch {}
    const bar = document.createElement("div"); bar.style.cssText = "position:absolute;top:8px;left:12px;z-index:6;background:rgba(15,23,42,.9);color:#fff;border-radius:999px;padding:8px 16px;font:800 18px system-ui;font-variant-numeric:tabular-nums"; ov.appendChild(bar);
    const left = () => t0 + mins * 60000 - Date.now(), paint = () => { const r = Math.max(0, left()); bar.textContent = `⏱ ${Math.floor(r / 60000)}:${String(Math.floor(r / 1000) % 60).padStart(2, "0")}`; bar.style.background = r < 120000 ? "#b3261e" : "rgba(15,23,42,.9)"; };
    const off = () => { clearInterval(tm); document.removeEventListener("visibilitychange", onVis); document.removeEventListener("fullscreenchange", onFs); window.removeEventListener("blur", onBlur); ["copy", "cut", "paste", "contextmenu"].forEach(t => document.removeEventListener(t, bl, true)); document.removeEventListener("keyup", onShot, true); try { if (document.fullscreenElement) document.exitFullscreen(); } catch {} };
    const finish = async reason => {
      if (fin) return; fin = true; let saveErr = null; const r = got ? got.r : 0, wr = got ? got.w : 0, m = got ? got.m : [];
      const tn = ((mine.get(w.id) || {}).tn || (mine.has(w.id) ? 1 : 0)) + 1, sub = { wid: w.id, sid: P.sid, name: (me && me.name) || "", cls: (me && me.cls) || "", answers: ["@@test " + JSON.stringify({ w: log.length, l: log.slice(0, 25), s: Math.min(Math.round((Date.now() - t0) / 1000), mins * 60), r: reason })], hr: { r, w: wr }, at: Date.now(), tn };
      try { await setDoc(doc(fs, ...base, "subs", w.id + "_" + P.sid + (tn > 1 ? "_" + tn : "")), sub); mine.set(w.id, sub); } catch (e) { saveErr = e; console.error("test save failed", e); }
      await save(r, wr, m); off(); removeEventListener("message", onT); closeGame(); toast(saveErr ? "Your test could not be saved. Tell your teacher now." : reason === "hand" ? "Handed in. Well done!" : "Your test was handed in.");
    };
    const warn = k => { if (fin || Date.now() - lastW < 1200) return; lastW = Date.now(); log.push({ t: Math.round((Date.now() - t0) / 1000), k }); tellTeacher(w, k, log.length, 0); toast(`Warning ${log.length}. Your teacher can see this.`); try { if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); } catch {} };
    const onVis = () => { if (document.hidden) warn("tab"); }, onFs = () => { if (document.fullscreenElement) { inFs2 = true; fsT2 = Date.now(); return; } if (inFs2 && Date.now() - fsT2 > 1500) warn("fs"); }, onBlur = () => setTimeout(() => { if (!document.hasFocus() && !document.hidden) warn("blur"); }, 400);
    const bl = e => { e.preventDefault(); warn(e.type === "paste" ? "paste" : e.type === "contextmenu" ? "menu" : "copy"); }, onShot = e => { if ((e.key || "") === "PrintScreen") { try { navigator.clipboard.writeText(""); } catch {} warn("shot"); } };
    document.addEventListener("visibilitychange", onVis); document.addEventListener("fullscreenchange", onFs); window.addEventListener("blur", onBlur); ["copy", "cut", "paste", "contextmenu"].forEach(t => document.addEventListener(t, bl, true)); document.addEventListener("keyup", onShot, true);
    const tm = setInterval(() => { paint(); if (left() <= 0) finish("time"); }, 1000); paint();
    const ub = ov.querySelector("#upDone"); if (ub) ub.style.display = "none";
    const xb = ov.querySelector('[data-wkact="closegame"]'); if (xb) xb.style.display = "none";
    const onT = e => { if (e.source !== fr.contentWindow || !e.data || e.data.mi !== "done") return; got = { r: +e.data.r || 0, w: +e.data.w || 0, m: e.data.m }; finish("hand"); };
    addEventListener("message", onT);
    return;
  }
  const onMsg = e => { if (e.source !== fr.contentWindow || !e.data || typeof e.data !== "object") return; if (e.data.mi === "done") save(+e.data.r || 0, +e.data.w || 0, e.data.m); if (e.data.mi === "close") { removeEventListener("message", onMsg); closeGame(); } };
  addEventListener("message", onMsg);
  const d = ov.querySelector("#upDone"); if (d) d.onclick = async () => { if (!confirm("Did you finish the whole worksheet?")) return; await save(0, 0, []); removeEventListener("message", onMsg); closeGame(); };
}
function openGame(id) {
  const gm = lessons.flatMap(l => l.games).find(g => g.id === id); logEv("Opened game: " + (gm ? gm.title : id));
  const ov = document.createElement("div"); ov.className = "wk-play"; ov.id = "wkPlay";
  ov.innerHTML = `<button class="wk-x" type="button" data-wkact="closegame" aria-label="Close the game">✕ Close</button><iframe src="island9s.html#g=${encodeURIComponent(id)}" title="Game" allow="autoplay"></iframe>`;
  document.body.appendChild(ov); document.body.classList.add("wk-noscroll");
}
async function closeGame() {
  const ov = $("wkPlay"); if (ov) ov.remove(); document.body.classList.remove("wk-noscroll");
  await load(); draw();
}
window.addEventListener("message", e => { if (e.origin === location.origin && e.data === "mi-close") closeGame(); });
document.addEventListener("click", e => {
  const b = e.target.closest("[data-wkact]"); if (!b) return;
  const a = b.dataset.wkact;
  if (a === "ttc") { import("./ttc.js?v=1208n").then(m => m.openTTC()).catch(() => toast("Could not open it. Try again.")); return; }
  if (a === "retry") { retry.add(b.dataset.id); openId = b.dataset.id; draw(); window.scrollTo({ top: 0, behavior: "smooth" }); }
  if (a === "open") { openId = b.dataset.id; draw(); window.scrollTo({ top: 0, behavior: "smooth" }); }
  if (a === "back") { openId = ""; draw(); }
  if (a === "more") { showAll = !showAll; draw(); }
  if (a === "jump") { const c = $("cwBox"); if (c) c.scrollIntoView({ behavior: "smooth", block: "center" }); }
  if (a === "game") openGame(b.dataset.id);
  if (a === "live") { const w = LIVE_WS.find(x => x.id === b.dataset.id); if (w && w.up && liveList().includes(w)) { if (w.test && w.test.on && agPlays.has(w.id + "-ws")) { toast("You already handed in this test."); return; } if (winOf(w)) { toast(winOf(w) === 1 ? "This test is not open yet." : "This test is closed."); return; } openUp(w); return; } if (w && liveList().includes(w)) { const pg = w.pages && w.pages[+b.dataset.p || 0]; openAG(pg ? pg[0] : w.file, w.title, "lw:" + w.id); } }
  if (a === "closegame") closeGame();
});

{ const st = document.createElement("style"); st.textContent = ".mt-un{margin:14px 0 6px;font-size:16px}.mt-list{margin:8px 0;border-top:1px solid var(--line);padding-top:8px}.mt-list summary{cursor:pointer;display:flex;gap:10px;align-items:baseline;flex-wrap:wrap;font-size:16px}.mt-list summary small{opacity:.7}.mt-ls{display:flex;gap:12px;align-items:flex-start;padding:10px 12px;border-radius:12px;margin:6px 0;background:color-mix(in srgb,var(--accent) 7%,var(--card));color:var(--muted)}.mt-ls.ok{background:color-mix(in srgb,var(--good) 18%,var(--card));color:var(--ink)}.mt-n{font-weight:800;min-width:2.3em}.mt-ls small{display:block;opacity:.8}.mt-lk{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}.mt-a{display:inline-block;padding:6px 12px;border-radius:99px;background:var(--sea-700);color:#fff;font-weight:700;text-decoration:none}"; document.head.appendChild(st); }
{ const st = document.createElement("style"); st.textContent = ".cw-scroll{max-height:340px;overflow-y:auto;padding-right:6px;scroll-snap-type:y proximity;overscroll-behavior:contain}.cw-scroll>*{scroll-snap-align:start}.cw-hint{display:block;margin-top:6px;opacity:.75}.cw-badge{display:inline-block;margin-left:8px;padding:2px 10px;border-radius:99px;background:#d8392b;color:#fff;font-size:13px;font-weight:800;vertical-align:middle}.cw-badge.ok{background:var(--good,#1f7a4a)}.cw-nudge{grid-column:1/-1;display:flex;align-items:center;gap:10px;width:100%;margin:0 0 4px;padding:10px 14px;border:0;border-radius:14px;background:#d8392b;color:#fff;font:inherit;font-weight:700;cursor:pointer;text-align:left}.cw-dot{display:inline-grid;place-items:center;min-width:26px;height:26px;border-radius:99px;background:#fff;color:#d8392b;font-weight:800}@media(min-width:860px){#work{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;align-items:start}#work>section:only-child{grid-column:1/-1}#work>section{margin:0}}#work{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr))!important;gap:20px!important;align-items:stretch!important}#work>.cw-nudge,#work>.mt-box{grid-column:1/-1!important}#work .cw-box{display:flex!important;flex-direction:column;gap:12px}#work .cw-scroll{max-height:none!important;overflow:visible!important;display:grid;gap:16px;padding-right:0}#work .cw-hint{display:none}#work .cw-scroll>.wk-lesson,#work .cw-scroll>.wk-list{padding-bottom:16px;border-bottom:1px solid var(--edge,#d6e2f6)}#work .cw-scroll>:last-child{border-bottom:0;padding-bottom:0}#work .cw-box h3{display:flex;align-items:center;gap:10px;flex-wrap:wrap}#work .cw-box h3 .cw-badge{margin-left:0}"; document.head.appendChild(st); }
{ const st = document.createElement("style"); st.textContent = "#work .wk-box{padding:14px 16px!important}#work .wk-box h3{margin:0 0 6px!important;font-size:18px!important;line-height:1.2}#work .mt-un{font-size:14px;margin:10px 0 4px}#work .mt-ls{padding:7px 10px;margin:4px 0;font-size:14px;gap:8px}#work .mt-n{min-width:2em}#work .mt-list{margin:6px 0;padding-top:6px}#work .mt-list summary{font-size:15px}#work .mt-a{padding:4px 10px;font-size:13px}#work .wk-lh b{font-size:15px}#work .wk-game{padding:10px 12px}#work .wk-game b{font-size:15px}#work .wk-game small{font-size:12.5px}@media(min-width:860px){#work .mt-box{max-height:560px;overflow:auto}}"; document.head.appendChild(st); }

// A worksheet the teacher just started appears without reloading. Every 45 s we read only the two small switch documents (2 reads);
// the full work list (many reads) is loaded again only when one of them changed.
let lastSwitch = "";
setInterval(async () => {
  if (!me || document.hidden || $("wkPlay") || openId || !LIVE_WS.length) return;
  let sig = "";
  try { const a = await getDoc(doc(fs, ...base, "work", "liveopen")), b = await getDoc(doc(fs, ...base, "work", "remind")); sig = JSON.stringify([a.exists() ? a.data().open : null, b.exists() ? b.data().at : null]); } catch { return; }
  if (!lastSwitch) { lastSwitch = sig; return; }
  if (sig === lastSwitch) return;
  lastSwitch = sig;
  const before = JSON.stringify(liveList().map(w => w.id));
  try { await load(); } catch { return; }
  if (JSON.stringify(liveList().map(w => w.id)) !== before) draw();
}, 45000);
// Home <-> My work: redraw so Home shows only today's new things
try { new MutationObserver(() => { try { if ($("work") && $("work").children.length !== undefined) draw(); } catch {} }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-sn"] }); } catch {}
