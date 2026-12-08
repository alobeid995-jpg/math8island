import { shopClosedNow } from "./shopstatus.js?v=1207p";
import { auth, fs, doc, getDoc, onSnapshot, updateDoc, signOut, updatePassword, whenUser, profileOf } from "./fb.js?v=1207p";
import { mySubjects } from "./sbdata.js?v=1207p";
import { initWork } from "./stuwork.js?v=1207p";
import { initMsgs } from "./stumsg.js?v=1207p";
import { initLive } from "./livequiz.js?v=1207p";
import { initChat } from "./chat.js?v=1207p";
import { initFunpark } from "./funpark.js?v=1207p";
import { startPresence, logEv } from "./presence.js?v=1207p";
import { mountStudentTT } from "./timetable.js?v=1207p";
import { achCard, initAch } from "./achieve.js?v=1207p";

const sub = (t, n) => t.split("{n}").join(n);
let shopSt = null, lastClosed = false;
let me = null, ref = null, shopCat = "frame", confirmId = "", pickerOpen = false, seeds = [], loaded = false;
const newSeeds = () => { seeds = Array.from({ length: 18 }, () => (Math.random() * 4294967295) >>> 0); };

const THEMES = [["ocean", "Ocean", ["#0c2a5e", "#1f5bbd", "#3d8bf0", "#f6b91c"]],["sunset", "Sunset", ["#7a1f0b", "#d9480f", "#f97316", "#fde047"]],["forest", "Forest", ["#0b3b26", "#15803d", "#34d399", "#facc15"]],["galaxy", "Galaxy", ["#1e1b4b", "#6d28d9", "#8b5cf6", "#f472b6"]],["candy", "Candy", ["#831843", "#db2777", "#f472b6", "#fbbf24"]],["graphite", "Graphite", ["#1f2937", "#475569", "#64748b", "#f59e0b"]]];
const lsT = { get: () => { try { return localStorage.getItem("mi_theme") || ""; } catch { return ""; } }, set: v => { try { localStorage.setItem("mi_theme", v); } catch {} } };
const validT = id => THEMES.some(t => t[0] === id);
const PTS = ["nebula", "samurai", "crimson", "horizon", "aurora", "reef"];
function applyPT(st) { const id = st && st.owned && st.eq ? String(st.eq.theme || "").replace(/^th-/, "") : ""; const ok = PTS.includes(id) && st.owned.includes("th-" + id); if (ok) document.documentElement.dataset.pt = id; else delete document.documentElement.dataset.pt; try { if (ok) localStorage.setItem("mi_pt", id); else localStorage.removeItem("mi_pt"); } catch {} }
function applyTheme(id) { if (id && id !== "ocean" && validT(id)) document.documentElement.dataset.mt = id; else delete document.documentElement.dataset.mt; }
let themeOpen = false, SUBJ = [], pickSubj = "";
const subjName = x => String(x || "").replace(/^Mathematics$/, "Maths");
function fromDoc(snap) {
  const v = snap.data() || {};
  // XP from other subjects (their teachers add it to "xx" and list it in "ext") counts in the total and the wallet
  const ext = Array.isArray(v.ext) ? v.ext : [], own = Array.isArray(v.log) ? v.log : [];
  const log = ext.length ? own.map(e => ({ ...e, subj: e.subj || v.subj || "Maths" })).concat(ext).sort((a, b) => String(a.at || "").localeCompare(String(b.at || ""))) : own;
  const bySubj = {}; ext.forEach(e => { const k = String(e.subj || "").replace(/^Mathematics$/, "Maths"); if (k) bySubj[k] = (bySubj[k] || 0) + (Number(e.xp) || 0); });
  const ownSub = String(v.subj || "Maths").replace(/^Mathematics$/, "Maths");
  bySubj[ownSub] = (bySubj[ownSub] || 0) + (Number(v.xp) || 0);
  return { id: snap.id, bySubj, name: String(v.name || "Student"), cls: String(v.cls || ""), prog: String(v.prog || ""), esuLevel: Math.max(0, Math.min(12, parseInt(v.esuLevel, 10) || 0)), enrollment: String(v.enrollment || ""), xp: (Number(v.xp) || 0) + (Number(v.xx) || 0),
    log, theme: typeof v.theme === "string" ? v.theme : "", avatar: typeof v.avatar === "number" ? v.avatar : undefined, ...readShop(v) };
}

async function start() {
  const u = await whenUser();
  if (!u) { location.href = "index.html"; return; }
  const p = await profileOf(u.uid);
  if (!p) { await signOut(auth); location.href = "index.html"; return; }
  if (p.role === "teacher") { location.href = "teacher.html"; return; }
  ref = p.tid ? doc(fs, "teachers", p.tid, "students", p.sid) : doc(fs, "students", p.sid);
  // First login with the class starting PIN: the student must choose his own PIN before anything else.
  const lref = p.tid ? doc(fs, "teachers", p.tid, "logins", p.sid) : doc(fs, "logins", p.sid);
  let lg = null; try { const s = await getDoc(lref); lg = s.exists() ? s.data() : null; } catch {}
  if (lg && lg.first === true) { await choosePin(u, lref, String(lg.pin || "")); }
  onSnapshot(doc(fs, "shop", "status"), s => { shopSt = s.exists() ? s.data() : null; render(); }, () => {});   // the owner can shut the shop
  setInterval(() => { const c = !!shopClosedNow(shopSt); if (c !== lastClosed) render(); }, 30000);
  onSnapshot(doc(fs, "shop", "girls"), s => { window.__girlIds = new Set(s.exists() && Array.isArray(s.data().ids) ? s.data().ids.map(String) : []); render(); }, () => {});   // who gets the girls' shop
  onSnapshot(doc(fs, "shop", "subjects"), s => { SUBJ = s.exists() && Array.isArray(s.data().list) ? s.data().list : []; render(); }, () => {});   // the subjects of the teachers who joined
  onSnapshot(doc(fs, "shop", "prices"), s => { if (s.exists()) { applyPrices(s.data().prices); render(); } }, () => {});   // prices the owner sets
  onSnapshot(ref, snap => { loaded = true; me = snap.exists() ? fromDoc(snap) : null; if (me) applyTheme(validT(me.theme) ? me.theme : lsT.get()); render(); },
    e => { loaded = true; me = null; window.__loadErr = (e && e.code) || "error"; render(); });
  mountStudentTT(() => (me && me.cls) || "");
  initAch(() => render(), () => me);
  // every teacher whose class he is in is a subject; the page shows one subject at a time (work, material, chat), picked in "My subjects"
  let ctxs = []; try { ctxs = (await mySubjects()) || []; } catch (e) { console.warn("subjects", e); }
  let want = ""; try { want = localStorage.getItem("si_ctx_" + p.sid) || ""; } catch {}
  const ctx = ctxs.find(c => c.tid === want) || ctxs.find(c => c.prim) || null;
  window.__ctxs = ctxs; window.__ctx = ctx; window.__ctxKey = p.sid; render();
  const sw = !!(ctx && !ctx.prim), pw = sw ? { ...p, tid: ctx.tid, sid: ctx.sid, cls: ctx.cls } : p, meW = () => (me && sw ? { ...me, cls: ctx.cls } : me);
  initWork(pw, meW, toast).catch(() => {});
  initMsgs(pw, meW).catch(() => {});
  initLive(p, () => me).catch(() => {});
  initFunpark(p, () => me).catch(() => {});
  initChat("student", pw, meW).catch(() => {});
  startPresence(u, p, () => me).catch(() => {});
}

function choosePin(u, lref, startPin) {
  return new Promise(done => {
    $("outBtn").hidden = true;
    $("app").innerHTML = `<section class="card pinset"><h3>Choose your own PIN</h3>
      <p>This is your first login. Pick a new 6-digit PIN that only you know. You will use it every time you log in.</p>
      <label for="np1">New PIN</label><input id="np1" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password" placeholder="6 digits">
      <label for="np2">Type it again</label><input id="np2" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password" placeholder="6 digits">
      <p class="pinmsg" id="npMsg" role="alert"></p>
      <button class="primary" id="npGo" type="button">Save my PIN</button></section>`;
    const say = t => { $("npMsg").textContent = t; };
    $("np2").onkeydown = e => { if (e.key === "Enter") $("npGo").click(); };
    $("npGo").onclick = async () => {
      const a = $("np1").value.trim(), b = $("np2").value.trim();
      if (!/^\d{6}$/.test(a)) return say("The PIN must be exactly 6 digits.");
      if (a !== b) return say("The two PINs are not the same. Try again.");
      if (a === startPin) return say("Choose a PIN that is different from the class PIN.");
      if (/^(\d)\1{5}$/.test(a) || "0123456789".includes(a) || "9876543210".includes(a)) return say("That PIN is too easy to guess. Choose another one.");
      $("npGo").disabled = true; say("Saving…");
      try {
        await updatePassword(u, a);
        try { await updateDoc(lref, { pin: a, first: false }); } catch {}
        $("outBtn").hidden = false; toast("Your new PIN is saved. Remember it!"); done();
      } catch (e) {
        $("npGo").disabled = false;
        say(e && e.code === "auth/requires-recent-login" ? "Please log out and log in again, then choose your PIN." : "Could not save. Check your internet and try again.");
      }
    };
  });
}

async function save(patch, okMsg) {
  try { await updateDoc(ref, patch); if (okMsg) toast(okMsg); }
  catch (e) { try { console.error("save failed", e && e.code, e && e.message); } catch {} toast(e && e.code === "permission-denied" ? "That did not work (the shop was refused). Tell your teacher." : "Could not save. Check your internet."); }
}

function themePicker() {
  if (!themeOpen) return "";
  const cur = validT(me && me.theme) ? me.theme : (validT(lsT.get()) ? lsT.get() : "ocean");
  return `<section class="picker"><b>Pick your theme</b><div class="th-grid">${THEMES.map(([id, nm, cs]) => `<button class="th-pk" type="button" data-act="setTh" data-th="${id}" aria-pressed="${cur === id}"><span class="th-sw">${cs.map(c => `<i style="background:${c}"></i>`).join("")}</span>${nm}</button>`).join("")}</div>
    <div class="pk-acts"><button class="ghost" data-act="openTh" type="button">Close</button></div></section>`;
}
function card(st, it) {
  const have = st.owned.includes(it.id), on = have && eqOf(st)[it.cat] === it.id, wallet = walletOf(st);
  let act;
  if (have) act = on ? `<button class="ghost small" data-act="eq" data-item="${it.id}" data-off="1">Equipped ✓ Remove</button>` : `<button class="primary small" data-act="eq" data-item="${it.id}">Equip</button>`;
  else if (confirmId === it.id) act = `<div class="sconf"><span>Buy for ${it.price} XP?</span><span class="sbtns"><button class="plus small" data-act="buy" data-item="${it.id}">Yes</button><button class="ghost small" data-act="noBuy">No</button></span></div>`;
  else if (wallet < it.price) act = `<button class="ghost small" disabled>Need ${it.price - wallet} more</button>`;
  else act = `<button class="plus small" data-act="ask" data-item="${it.id}">Buy</button>`;
  return `<div class="sitem${on ? " eq" : ""}"><div class="prev">${shopPreview(it, st)}</div><b>${esc(it.name)}</b><span class="pr">${it.price} XP${have ? " · owned" : ""}</span>${act}</div>`;
}

const bkAdd = (d, n) => { const t = new Date(d + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const bkShow = d => new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
function bookNotes(st) {
  const today = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
  const miss = Object.entries(st.books || {}).filter(([, v]) => v === "m").map(([d]) => d).sort().map(d => { const due = bkAdd(d, 3), over = due < today;
    return `<div class="bknote${over ? " over" : ""}" role="alert"><b>📒 Your notebook has missing work.</b><br>You handed in your notebook on ${bkShow(d)}, but some work is missing. Please complete it and show your teacher by <b>${bkShow(due)}</b>.</div>`; }).join("");
  return miss + Object.entries(st.books || {}).filter(([, v]) => v === "n").map(([d]) => d).sort().map(d => {
    const due = bkAdd(d, 3), over = due < today;
    return `<div class="bknote${over ? " over" : ""}" role="alert"><b>📒 You have not handed in your notebook.</b><br>Your teacher collected notebooks on ${bkShow(d)} and yours was not handed in. ${over ? `The deadline was <b>${bkShow(due)}</b>. Please hand it in to your teacher as soon as you can.` : `You have 3 days to hand it in: the deadline is <b>${bkShow(due)}</b>.`}</div>`;
  }).join("");
}
function render() {
  if (me) applyPT(me);
  const app = $("app");
  if (!loaded) { app.innerHTML = `<div class="empty"><h2>Loading…</h2></div>`; return; }
  document.documentElement.classList.remove("wait");
  if (!me) { app.innerHTML = `<div class="empty"><h2>Your record was not found</h2>Ask your teacher to check your login.${window.__loadErr ? `<br><small>(${esc(window.__loadErr)})</small>` : ""}</div>`; return; }
  const st = me, lv = level(st.xp), into = Math.max(0, st.xp - (lv - 1) * LEVEL_XP), pct = Math.min(100, into / LEVEL_XP * 100);
  const picker = pickerOpen ? `<section class="picker"><b>Pick a new look</b>
      <div class="pk-grid">${seeds.map(s => `<button class="pk" type="button" data-act="setAv" data-seed="${s}" aria-label="Use this avatar">${avatarHTML({ id: st.id, avatar: s, eq: { ...eqOf(st), skin: "" }, cls: st.cls }, "")}</button>`).join("")}</div>
      <div class="pk-acts"><button class="ghost" data-act="moreAv" type="button">Show more</button><button class="ghost" data-act="closeAv" type="button">Close</button></div></section>` : "";
  GIRL = (typeof isGirlSt === "function" ? isGirlSt(st) : isGirlCls(st.cls));
  const items = shopList(shopCat);
  const closed = !!shopClosedNow(shopSt); lastClosed = closed;
  { const cx0 = window.__ctx; pickSubj = cx0 && (window.__ctxs || []).length > 1 ? subjName(cx0.subject) : ""; }
  const recent = st.log.filter(e => !pickSubj || subjName(e.subj || "Maths") === pickSubj).slice(-8).reverse();
  // My subjects: one card per teacher whose class he is in; the page then shows that subject's work, material and chat
  const ctxs = window.__ctxs || [], cur = window.__ctx, curK = cur ? subjName(cur.subject) : "";
  const ICON = { Maths: "🧮", Science: "🔬", English: "📖", Arabic: "🌙", "Islamic Studies": "🕌", Social: "🌍", ICT: "💻", "Physical Education": "⚽", Art: "🎨" };
  if (cur && ctxs.length > 1) pickSubj = curK; else pickSubj = "";
  let seen = null; try { seen = JSON.parse(localStorage.getItem("si_ctx_seen_" + st.id) || "null"); } catch {}
  const fresh = ctxs.filter(c => !c.prim && !(Array.isArray(seen) ? seen : []).includes(c.tid + "|" + c.subject));
  const subjCard = ctxs.length ? `${fresh.length ? `<section class="card sj-new"><b>🎉 New on Student Island!</b>${fresh.map(c => `<div>${esc(c.teacher || "A teacher")} is here now. <b>${esc(subjName(c.subject))}</b> is on your page.</div>`).join("")}<button class="ghost small" type="button" data-act="seenSubj">Got it</button></section>` : ""}
    <section class="card sj-box"><h3>My subjects</h3><div class="sj-grid">${ctxs.map((c, i) => { const k = subjName(c.subject), on = cur && c.tid === cur.tid;
      return `<button type="button" class="sj${on ? " on" : ""}" data-act="ctx" data-tid="${esc(c.tid)}" aria-pressed="${on}"><span class="sj-ic">${ICON[k] || "📚"}</span><span class="sj-t"><b>${esc(k)}</b><small>${esc(c.teacher || "")}</small></span><span class="sj-xp">${(st.bySubj || {})[k] || 0}<small>XP</small></span></button>`; }).join("")}</div>
      ${cur ? `<p class="sj-now">Showing <b>${esc(curK)}</b>${cur.teacher ? " with " + esc(cur.teacher) : ""}. Your work, material and chat below are from this teacher.</p>` : ""}</section>` : "";
  $("app").innerHTML = bookNotes(st) + `
    <section class="card">
      <div class="who2">${avatarHTML(st, "xl")}<div>
        <div class="nm2">${nameHTML(st)}${titleTag(st)}</div>
        <div class="lvl">Class ${esc(st.cls)} · Level ${lv}</div>
        <div class="wallet"><b>${walletOf(st)}</b> XP to spend<small>earned ${st.xp}${st.carry ? " · carried " + st.carry : ""} · spent ${st.spent || 0}</small></div>
        <button class="primary small" data-act="openAv" type="button" style="margin-top:8px">Change my avatar</button> <button class="ghost small" data-act="openTh" type="button" style="margin-top:8px">Change my theme</button>
      </div></div>
      <div><div class="bar" aria-label="Progress to level ${lv + 1}"><i style="width:${pct}%"></i></div><div class="barlbl"><span>${into}/${LEVEL_XP} XP</span><span>Level ${lv + 1}</span></div></div>
      ${themePicker()}
      ${picker}
    </section>
    ${subjCard}
    ${achCard(st)}
    <section class="card${GIRL ? " girlshop" : ""}"><h3>${GIRL ? "✨ Sparkle Boutique" : "XP Shop"}</h3>${GIRL ? `<p class="gs-sub">Dress up your avatar with pretty things. You pay with your XP.</p>` : ""}
      ${closed ? `<div class="none" style="padding:22px 10px;text-align:center"><div style="font-size:42px">🔒</div><b>The shop is closed right now.</b><br>Your teacher will open it again. Keep working and keep earning XP!</div>` : `<div class="shop-tabs">${shopCats().map(c => `<button class="shop-tab" data-act="cat" data-cat="${c.key}" aria-pressed="${c.key === shopCat}">${c.label}</button>`).join("")}</div>
      ${shopCat === "skin" ? tierBar("tier") : ""}
      <div class="shop-grid">${items.map(it => card(st, it)).join("")}</div>`}
    </section>
    
    <section class="card"><h3>My latest XP${pickSubj ? " · " + esc(pickSubj) : ""}</h3>
      ${recent.length ? `<div class="log">${recent.map(e => `<div class="ent ${e.xp >= 0 ? "pos" : "neg"}"><span>${e.subj ? `<small class="subj">${esc(e.subj)}</small> ` : ""}${esc(e.title || "")}</span><span>${e.xp > 0 ? "+" : ""}${e.xp}</span></div>`).join("")}</div>` : `<div class="none">No XP yet. Earn some in class!</div>`}
    </section>`;
}

document.addEventListener("click", e => {
  const b = e.target.closest("[data-act]"); if (!b || !me) return;
  const a = b.dataset.act, id = b.dataset.item, it = id && shopItem(id);
  if (["tier", "cat", "ask", "buy", "eq"].includes(a) && shopClosedNow(shopSt)) { confirmId = ""; render(); return; }
  if (a === "ctx") { try { localStorage.setItem("si_ctx_" + window.__ctxKey, b.dataset.tid); } catch {} location.reload(); return; }
  if (a === "seenSubj") { try { localStorage.setItem("si_ctx_seen_" + me.id, JSON.stringify((window.__ctxs || []).map(c => c.tid + "|" + c.subject))); } catch {} render(); return; }
  if (a === "tier") { setTier(b.dataset.tier); confirmId = ""; render(); }
  if (a === "cat") { shopCat = b.dataset.cat; confirmId = ""; render(); }
  else if (a === "ask") { confirmId = id; render(); }
  else if (a === "noBuy") { confirmId = ""; render(); }
  else if (a === "buy" && it) {
    if (me.owned.includes(it.id) || walletOf(me) < it.price) return;
    confirmId = "";
    save({ owned: [...me.owned, it.id], eq: { ...eqOf(me), [it.cat]: it.id }, spent: (me.spent || 0) + it.price, buys: (me.buys || 0) + 1, lastBuy: it.id,
      sp: [...(me.sp || []), { t: "buy", k: it.id, price: it.price, at: Date.now() }].slice(-200) }, `You bought ${it.name}!`);
    logEv("Bought " + it.name + " (" + it.price + " XP)");
  }
  else if (a === "eq" && it && me.owned.includes(it.id)) { logEv((b.dataset.off ? "Removed " : "Wearing ") + it.name); save({ eq: { ...eqOf(me), [it.cat]: b.dataset.off ? "" : it.id } }); }
  else if (a === "openTh") { themeOpen = !themeOpen; render(); }
  else if (a === "setTh") { const id = b.dataset.th; if (validT(id)) { applyTheme(id); lsT.set(id); me.theme = id; render(); updateDoc(ref, { theme: id }).catch(() => {}); } }
  else if (a === "openAv") { newSeeds(); pickerOpen = true; render(); }
  else if (a === "moreAv") { newSeeds(); render(); }
  else if (a === "closeAv") { pickerOpen = false; render(); }
  else if (a === "setAv") { pickerOpen = false; render(); const eq0 = eqOf(me); save(eq0.skin ? { avatar: Number(b.dataset.seed), eq: { ...eq0, skin: "" } } : { avatar: Number(b.dataset.seed) }, eq0.skin ? "New look saved. Your shop avatar is still yours: wear it again from the shop." : "New avatar saved"); logEv("Changed his avatar"); }
});
$("outBtn").onclick = async () => { await signOut(auth); location.href = "index.html"; };
function toast(msg) { const t = $("toast"); t.textContent = msg; t.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), 2600); }
render();
start();

{ const css = document.createElement("style"); css.textContent = `
.sj-box h3{margin:0 0 10px}.sj-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}
.sj{display:flex;align-items:center;gap:10px;text-align:left;padding:12px;border:2px solid #d6e2f6;border-radius:16px;background:#fff;color:#0c2a5e;font:inherit;cursor:pointer;transition:transform .12s,border-color .12s}
.sj:hover{transform:translateY(-2px)}.sj.on{border-color:#1f5bbd;background:#eaf2ff;box-shadow:0 4px 14px rgba(31,91,189,.22)}
.sj-ic{font-size:28px;width:44px;height:44px;display:grid;place-items:center;border-radius:12px;background:#f1f6ff;flex:none}.sj.on .sj-ic{background:#fff}
.sj-t{display:grid;min-width:0;flex:1}.sj-t b{font-size:16px}.sj-t small{color:#5c6b86;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sj-xp{font-weight:800;font-size:18px;text-align:right;line-height:1}.sj-xp small{display:block;font-size:10px;color:#5c6b86;font-weight:600}
.sj-now{margin:10px 0 0;color:#2a3a5c;font-size:13px}.sj-new{background:#e8f6ee;display:grid;gap:4px}`; document.head.appendChild(css); }

/* Calculator for Grade 8: a small tab on the right edge opens KO Calc Pro; minimizing hides it but keeps the numbers. */
(() => {
  if (document.getElementById("kcBtn")) return;
  const b = document.createElement("button"); b.id = "kcBtn"; b.type = "button"; b.setAttribute("aria-label", "Calculator"); b.title = "Calculator"; b.hidden = true; b.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="2.5" width="14" height="19" rx="2.5"/><rect x="7.7" y="5.2" width="8.6" height="3.6" rx=".8" fill="currentColor" fill-opacity=".25"/><circle cx="8.6" cy="12.3" r=".6" fill="currentColor"/><circle cx="12" cy="12.3" r=".6" fill="currentColor"/><circle cx="15.4" cy="12.3" r=".6" fill="currentColor"/><circle cx="8.6" cy="15.3" r=".6" fill="currentColor"/><circle cx="12" cy="15.3" r=".6" fill="currentColor"/><circle cx="15.4" cy="15.3" r=".6" fill="currentColor"/><circle cx="8.6" cy="18.3" r=".6" fill="currentColor"/><circle cx="12" cy="18.3" r=".6" fill="currentColor"/><circle cx="15.4" cy="18.3" r=".6" fill="currentColor"/></svg>';
  b.style.cssText = "position:fixed;right:0;top:42%;z-index:2147482999;width:40px;height:46px;border-radius:12px 0 0 12px;border:0;background:#2b3341;color:#fff;font-size:22px;box-shadow:-2px 3px 10px rgba(0,0,0,.35);cursor:pointer";
  b.onclick = () => { import("./kocalcdock.js?v=1207p").then(m => m.default.toggle("r", 0)); };
  document.addEventListener("kcstate", e => { b.style.opacity = e.detail ? ".55" : "1"; });
  document.body.appendChild(b);
  const hostB = () => { const f = document.fullscreenElement || document.webkitFullscreenElement, h = f && f.tagName !== "IFRAME" ? f : document.body; if (b.parentNode !== h) h.appendChild(b); };
  document.addEventListener("fullscreenchange", hostB); document.addEventListener("webkitfullscreenchange", hostB);
  setInterval(() => { const ok = !!(me && /^8/i.test(String(me.cls || "").trim())) && !window.__calcOff; b.hidden = !ok; if (!ok && window.KOCalcPanel && window.KOCalcPanel.isOpen()) window.KOCalcPanel.minimize(); }, 1000);
})();
