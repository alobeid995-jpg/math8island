/* "My lessons": interactive lessons that open full screen inside the site, with a slim class panel
   (student names, quick XP, a random picker) so the teacher never has to leave the lesson.
   Classic script: it shares the page's students / cls / giveEntry with teacher.html. */
(function () {
  "use strict";
  // To add a lesson: put its .html file next to this one and add a line here.
  const MINE = () => (window.__owner ? LESSONS : []).filter(l => !hidden.includes(l.id));   // the built-in lessons belong to the owner only; other teachers see only their own
  const LESSONS = [
    { id: "l42d1", title: "Lesson 4.2: Solving simultaneous equations graphically", sub: "Day 1", file: "lesson42d1.html" },
  ];
  window.__view = () => view;
  window.__setView = v => { view = v; try { localStorage.setItem("xp_view", v); } catch {} render(); };
  const $$ = id => document.getElementById(id);
  const E = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let ov = null, panel = null, sel = "", openSid = "", note = "", pickBusy = false, current = null, timer = 0, lastAuto = "", rc = "", wcView = false, wcSel = new Set(), wcB = "p0", wcAmt = "", wcWhy = "", fw = null, fwOpen = false, fwStage = null, outView = false, outTimer = 0, dockSide = "", dockT = 0, outR = (() => { try { return localStorage.getItem("ml_outr") || "bathroom"; } catch { return "bathroom"; } })();

  function css() {
    if ($$("mlCss")) return;
    const s = document.createElement("style"); s.id = "mlCss";
    s.textContent = `
.ml-ov{position:fixed;inset:0;z-index:99000;background:#000}
.ml-ov iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:#fff}
.ml-fab{position:absolute;z-index:6;width:46px;height:46px;border-radius:50%;border:2px solid #fff;background:rgba(19,33,63,.82);color:#fff;font:800 20px/1 system-ui;cursor:pointer;display:grid;place-items:center;opacity:.72}
.ml-fab:hover,.ml-fab:focus-visible{opacity:1}
.ml-fab.x{top:10px;right:10px;width:40px;height:40px;font-size:18px;opacity:.65;background:rgba(15,23,42,.62);border:1px solid rgba(255,255,255,.3);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.ml-bar{position:absolute;z-index:2;top:10px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:20px;max-width:calc(100% - 150px);padding:10px 32px;border-radius:999px;background:rgba(15,23,42,.86);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.22);color:#fff;font:700 clamp(18px,2.4vw,30px)/1.2 system-ui,sans-serif;pointer-events:none;white-space:nowrap}
.ml-bar .t{font-weight:800;font-size:.88em;overflow:hidden;min-width:0}.ml-bar .d{flex:none;font-size:.62em;color:#ffd84d}.ml-bar .sp{width:2px;height:1.3em;background:rgba(255,255,255,.3);flex:none}
.ml-bar .short{display:none}@media (max-width:1000px){.ml-bar .full{display:none}.ml-bar .short{display:inline}}
.ml-pill{flex:none;padding:3px 10px;border-radius:999px;background:rgba(255,255,255,.14);color:#fff;font:800 .75em system-ui}
.ml-pill[hidden],.ml-bar .sp[hidden]{display:none}
.ml-hd{position:absolute;z-index:4;display:grid;place-items:center;padding:0;border:1px solid rgba(255,255,255,.4);background:rgba(15,23,42,.35);color:#fff;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);cursor:pointer;opacity:.5;transition:opacity .2s}
.ml-hd:hover,.ml-hd:focus-visible,.ml-hd:active{opacity:.95}.ml-hd[hidden]{display:none}.ml-hd svg{width:18px;height:18px}
.ml-hd.r{right:0;top:50%;transform:translateY(-50%);width:26px;height:68px;border-radius:14px 0 0 14px;border-right:0}
.ml-hd.l{left:0;top:50%;transform:translateY(-50%);width:26px;height:68px;border-radius:0 14px 14px 0;border-left:0}.ml-hd.l svg{transform:rotate(180deg)}
.ml-hd.b{bottom:0;left:50%;transform:translateX(-50%);width:68px;height:22px;border-radius:14px 14px 0 0;border-bottom:0}.ml-hd.b svg{transform:rotate(90deg);width:16px;height:16px}
.ml-dock{position:absolute;z-index:7;display:flex;gap:8px;align-items:center;padding:10px;border-radius:22px;background:rgba(15,23,42,.72);-webkit-backdrop-filter:blur(14px) saturate(1.4);backdrop-filter:blur(14px) saturate(1.4);border:1px solid rgba(255,255,255,.18);box-shadow:0 10px 30px rgba(0,0,0,.35)}
.ml-dock[hidden]{display:none}.ml-dock.r,.ml-dock.l{flex-direction:column;top:50%;transform:translateY(-50%)}.ml-dock.r{right:12px}.ml-dock.l{left:12px}.ml-dock.b{flex-direction:row;left:50%;bottom:12px;transform:translateX(-50%)}
.penon .ml-dock.b{bottom:86px}.penon .ml-hd.b{bottom:74px}
.ml-dk{width:50px;height:50px;border-radius:50%;border:0;background:rgba(255,255,255,.12);color:#fff;font:700 22px/1 system-ui;cursor:pointer;display:grid;place-items:center;padding:0;text-decoration:none}
.ml-dk svg{width:28px;height:28px}.ml-dk:hover{background:rgba(255,255,255,.24)}.ml-dk.on{background:#FFC83D;color:#0f172a}
.ml-ov #ftWrap.mlhide:not(.ring){display:none!important}
.ml-dkp{display:block;flex:none;border-radius:3px;background:#FFC83D;animation:mlDkp 10s linear forwards}
.ml-dock.r .ml-dkp,.ml-dock.l .ml-dkp{width:100%;height:4px;transform-origin:left}.ml-dock.b .ml-dkp{width:4px;height:34px;transform-origin:bottom;animation-name:mlDkpY}
@keyframes mlDkp{to{transform:scaleX(0)}}@keyframes mlDkpY{to{transform:scaleY(0)}}
@media (prefers-reduced-motion:no-preference){.ml-dock:not([hidden]){animation:mlDkIn .18s ease-out}}@keyframes mlDkIn{from{opacity:0}}
.ml-out{position:absolute;z-index:3;left:12px;top:62px;display:grid;gap:6px;pointer-events:auto;min-width:230px}.ml-out[hidden]{display:none}
.ml-o{display:flex;align-items:center;gap:8px;padding:6px 8px 6px 12px;border-radius:16px;background:#fff7e0;color:#4a3000;border:2px solid #f59e0b;font:700 14px system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.35)}
.ml-o b{white-space:nowrap}.ml-o span{opacity:.8;font-weight:600}.ml-o time{font:800 18px ui-rounded,system-ui;font-variant-numeric:tabular-nums;margin-left:auto}
.ml-o button{font:inherit;font-weight:800;border-radius:999px;border:2px solid #15803d;background:#15803d;color:#fff;padding:6px 14px;cursor:pointer;min-height:38px}
.ml-o button.c{border-color:#9ca3af;background:#fff;color:#374151;padding:6px 10px}
.ml-om{justify-self:start;display:inline-flex;align-items:center;gap:8px;padding:4px 12px;min-height:34px;border-radius:999px;border:2px solid #f59e0b;background:#fff7e0;color:#4a3000;font:800 13px system-ui,sans-serif;cursor:pointer;box-shadow:0 3px 10px rgba(0,0,0,.3)}.ml-om time{font-variant-numeric:tabular-nums}
.ml-pill.warn{background:#b91c1c;animation:mlp 1s infinite}
.ml-pill[hidden]{display:none}
@keyframes mlp{50%{transform:scale(1.06)}}
.ml-p{position:absolute;z-index:3;top:66px;right:0;bottom:0;width:min(370px,100%);background:var(--card,#fff);color:var(--ink,#17233b);border-left:3px solid var(--ink,#17233b);display:flex;flex-direction:column;font:15px system-ui,sans-serif}
.ml-p[hidden]{display:none}
.ml-h{display:flex;gap:6px;align-items:center;padding:8px 10px;border-bottom:2px solid var(--line,#d7deea);flex-wrap:wrap}
.ml-h b{font-size:16px;margin-right:auto}
.ml-chips{display:flex;gap:6px;flex-wrap:wrap;padding:8px 10px;border-bottom:1px solid var(--line,#d7deea)}
.ml-c,.ml-t,.ml-b{font:inherit;font-weight:800;border:2px solid var(--ink,#17233b);background:var(--card,#fff);color:var(--ink,#17233b);border-radius:999px;padding:6px 12px;cursor:pointer}
.ml-c[aria-pressed="true"],.ml-t[aria-pressed="true"]{background:var(--ink,#17233b);color:var(--card,#fff)}
.ml-b.g{background:#15803d;border-color:#15803d;color:#fff}.ml-b.r{background:#b91c1c;border-color:#b91c1c;color:#fff}.ml-b.s{padding:4px 9px;font-size:13px}
.ml-body{flex:1;overflow:auto;padding:6px 10px 12px;-webkit-overflow-scrolling:touch}
.ml-r{border-bottom:1px solid var(--line,#d7deea);padding:8px 0}
.ml-rh{display:flex;align-items:center;gap:8px;width:100%;background:none;border:0;font:inherit;color:inherit;text-align:left;cursor:pointer;padding:4px 0;min-height:38px}
.ml-rh b{flex:1;font-weight:700}.ml-rh span{font-weight:800;opacity:.75}
.ml-ex{display:grid;gap:8px;padding:6px 0 4px}
.ml-g{display:flex;flex-wrap:wrap;gap:6px}
.ml-cx{display:flex;gap:6px;align-items:center}.ml-cx input{width:90px;padding:7px;border:2px solid var(--line,#d7deea);border-radius:8px;font:inherit;background:var(--card,#fff);color:inherit}
.ml-note{min-height:1.3em;padding:4px 10px;font-weight:700;font-size:13px}
.ml-big{font:800 34px/1.15 system-ui;text-align:center;margin:18px 0 8px;word-break:break-word}
.ml-q{font-size:60px;text-align:center;opacity:.35;margin:14px 0 0}
.ml-fw{position:absolute;z-index:5;width:min(310px,calc(100% - 20px));background:var(--card,#fff);color:var(--ink,#17233b);border:3px solid var(--ink,#17233b);border-radius:18px;box-shadow:0 10px 34px rgba(0,0,0,.5);font:15px system-ui,sans-serif;display:flex;flex-direction:column;max-height:calc(100% - 20px);overflow:hidden}
.ml-fw[hidden]{display:none}
.ml-fwh{display:flex;align-items:center;gap:6px;padding:7px 8px 7px 12px;background:var(--accent-soft,#e6ebff);cursor:grab;touch-action:none;user-select:none;border-bottom:2px solid var(--line,#d7deea)}
.ml-fwh b{flex:1;font-size:15px}
.ml-fwh select{font:inherit;font-weight:700;border:2px solid var(--ink,#17233b);border-radius:999px;padding:3px 6px;background:var(--card,#fff);color:inherit}
.ml-fwb{padding:8px 12px 12px;display:grid;gap:8px;justify-items:center;text-align:center;overflow:auto}
.ml-fw .pk-stage{min-height:0;padding:4px 0 0;gap:6px;overflow:visible}
.ml-fw .pk-stage .av.xxl{width:120px;height:120px}
.ml-fw .pk-stage .pk-name{font-size:24px}
.ml-fw .pk-stage .pk-q{width:96px;font-size:48px}
.ml-fw .pk-quick{display:flex;gap:6px;justify-content:center;flex-wrap:wrap}
.ml-fw .pk-quick button{font-size:13px;padding:6px 10px}
.ml-wcb{margin:8px 10px 0;width:calc(100% - 20px)}
.ml-chips2{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}
.ml-chip{font:inherit;font-weight:700;border:2px solid var(--line,#d7deea);background:var(--card,#fff);color:inherit;border-radius:999px;padding:6px 12px;cursor:pointer}
.ml-chip[aria-pressed="true"]{background:#15803d;border-color:#15803d;color:#fff}
.ml-sel{width:100%;font:inherit;padding:8px;border:2px solid var(--ink,#17233b);border-radius:10px;background:var(--card,#fff);color:inherit}
.ml-in{font:inherit;padding:7px;border:2px solid var(--line,#d7deea);border-radius:8px;background:var(--card,#fff);color:inherit;width:100%}
@media (prefers-reduced-motion:reduce){.ml-pill.warn{animation:none}}`;
    document.head.appendChild(s);
  }

  /* ---------- the list of lessons ---------- */
  /* Turn a Google Drive / Slides / Docs share link into one that can open inside the site. Other web links are used as they are. */
  function embedUrl(u) {
    u = String(u || "").trim(); if (!/^https?:\/\//i.test(u)) u = "https://" + u;
    let x; try { x = new URL(u); } catch { return ""; }
    if (!/^https?:$/.test(x.protocol)) return "";
    const m = x.pathname.match(/\/(presentation|document|spreadsheets)\/d\/([\w-]+)/), f = x.pathname.match(/\/file\/d\/([\w-]+)/), q = x.searchParams.get("id");
    if (/docs\.google\.com$/.test(x.hostname) && m) return `https://docs.google.com/${m[1]}/d/${m[2]}/preview`;
    if (/drive\.google\.com$/.test(x.hostname) && f) return `https://drive.google.com/file/d/${f[1]}/preview`;
    if (/drive\.google\.com$/.test(x.hostname) && q) return `https://drive.google.com/file/d/${q}/preview`;
    return x.href;
  }
  let custom = [], hidden = [], cmsg = "";
  const store = () => window.__mlStore;
  async function loadCustom() { try { const d = store() ? await store().load() : null; custom = d ? (Array.isArray(d) ? d : d.items) : []; hidden = d && d.hidden ? d.hidden : []; } catch { custom = []; cmsg = "Could not load your saved lessons."; } }
  async function saveCustom(ok) { cmsg = "Saving…"; renderList(); try { await store().save(custom, hidden); cmsg = ok || "Saved."; } catch { cmsg = "Could not save. Check your connection."; } renderList(); }
  function renderList() {
    const el = $$("mlList"); if (!el) return;
    const row = (l, mine, i) => `<div style="display:flex;gap:6px;align-items:stretch;margin:8px 0"><button type="button" class="ghost" data-ml-open="${E(l.id)}" style="flex:1;text-align:left;padding:12px 14px"><b>${E(l.title)}</b><br><small>${E(l.sub || "")}</small></button>${mine ? `<button type="button" class="ghost small" data-ml-up="${i}" aria-label="Move up">▲</button><button type="button" class="ghost small" data-ml-down="${i}" aria-label="Move down">▼</button><button type="button" class="ghost small" data-ml-del="${i}" aria-label="Delete ${E(l.title)}">Delete</button>` : `<button type="button" class="ghost small" data-ml-hide="${E(l.id)}" aria-label="Delete ${E(l.title)}">Delete</button>`}</div>`;
    el.innerHTML = `<h3>My lessons</h3><p style="margin:4px 0 10px">Tap a lesson to open it full screen. Inside it you get a small class panel (students, XP) and a random picker, so you never have to leave.</p>`
      + (MINE().length || custom.length ? MINE().map(l => row(l, false)).join("") + custom.map((l, i) => row(l, true, i)).join("") : `<p class="none">No lessons yet. Add one below.</p>`)
      + `<h4 style="margin:16px 0 4px">Upload an HTML lesson</h4><p style="margin:0 0 6px"><small>Pick the lesson's .html file. It is saved in your account, only you see it, and it opens full screen with the pen, timer and class panel.</small></p>
      <div style="display:grid;gap:6px"><input id="mlUpTitle" maxlength="80" placeholder="Lesson name (empty = the name inside the file)" autocomplete="off"><div class="sbtns" style="justify-content:flex-start"><button class="primary" type="button" data-ml="upload">Upload HTML lesson</button><input type="file" id="mlUpFile" accept=".html,.htm,text/html" hidden></div></div>
      <h4 style="margin:16px 0 4px">Add a lesson from a link</h4><p style="margin:0 0 6px"><small>Put your slides on Google Drive or Google Slides and share them as "Anyone with the link can view". Then paste the link here.</small></p>
      <div style="display:grid;gap:6px"><input id="mlNewTitle" maxlength="80" placeholder="Lesson name, for example 4.3 Day 1" autocomplete="off"><input id="mlNewUrl" inputmode="url" placeholder="Paste the Drive or Slides link" autocomplete="off"><div class="sbtns" style="justify-content:flex-start"><button class="primary" type="button" data-ml="add">Add lesson</button></div></div>`
      + (window.__owner && hidden.length ? `<p style="margin:12px 0 0"><button type="button" class="ghost small" data-ml="unhide">Bring back ${hidden.length} deleted built-in lesson${hidden.length === 1 ? "" : "s"}</button></p>` : "")
      + `<p role="status" style="min-height:1.3em;font-weight:700">${E(cmsg)}</p><div class="sbtns"><button class="ghost" type="button" data-ml="close">Close</button></div>`;
  }
  window.__mlItems = async () => { await loadCustom(); return MINE().concat(custom); };
  window.openMyLessons = async function () {
    css();
    let m = $$("mlModal");
    if (!m) {
      m = document.createElement("div"); m.className = "modal"; m.id = "mlModal"; m.hidden = true;
      m.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-label="My lessons" style="width:min(640px,100%);max-height:94vh;overflow:auto"><div id="mlList"></div></div>';
      document.body.appendChild(m);
      m.addEventListener("click", async e => {
        if (e.target === m || e.target.closest("[data-ml=close]")) { m.hidden = true; return; }
        const b = e.target.closest("[data-ml-open]"); if (b) { const l = MINE().concat(custom).find(x => x.id === b.dataset.mlOpen); if (l && l.doc) { cmsg = "Opening…"; renderList(); let html = ""; try { html = await store().getHtml(l.doc); } catch {} if (!html) { cmsg = "Could not open it. Check your connection."; return renderList(); } cmsg = ""; m.hidden = true; openLesson(Object.assign({}, l, { html })); return; } m.hidden = true; openLesson(l); return; }
        if (e.target.closest("[data-ml=upload]")) { $$("mlUpFile").click(); return; }
        if (e.target.closest("[data-ml=unhide]")) { hidden = []; await saveCustom("They are back in the list."); return; }
        const hd = e.target.closest("[data-ml-hide]");
        if (hd) { const l = LESSONS.find(x => x.id === hd.dataset.mlHide); if (!l || !confirm('Delete "' + l.title + '" from your lessons?')) return; hidden.push(l.id); await saveCustom("Deleted."); return; }
        if (e.target.closest("[data-ml=add]")) {
          const title = ($$("mlNewTitle").value || "").trim(), url = embedUrl($$("mlNewUrl").value);
          if (!title) { cmsg = "Type the lesson name."; return renderList(); }
          if (!url) { cmsg = "That does not look like a web link."; return renderList(); }
          custom.push({ id: "c" + Date.now().toString(36), title, sub: "From a link", url, orig: ($$("mlNewUrl").value || "").trim(), added: Date.now() }); await saveCustom("Added. Tap it to open."); return;
        }
        const up = e.target.closest("[data-ml-up]"), dn = e.target.closest("[data-ml-down]"), del = e.target.closest("[data-ml-del]");
        if (up || dn) { const i = +(up || dn).dataset[up ? "mlUp" : "mlDown"], k = up ? i - 1 : i + 1; if (k < 0 || k >= custom.length) return; [custom[i], custom[k]] = [custom[k], custom[i]]; await saveCustom("Moved."); return; }
        if (del) { const i = +del.dataset.mlDel, l = custom[i]; if (!confirm('Delete "' + l.title + '"?' + (l.doc ? " The uploaded file is deleted too." : " The file on Drive stays where it is."))) return;
          custom.splice(i, 1); await saveCustom("Deleted."); if (l.doc) { try { await store().delHtml(l.doc); } catch {} } }
      });
      m.addEventListener("change", async e => {
        if (e.target.id !== "mlUpFile") return;
        const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return;
        if (!/\.html?$/i.test(f.name)) { cmsg = "Pick an .html file."; return renderList(); }
        if (f.size > 3e6) { cmsg = "That file is too big (over 3 MB). Make the pictures smaller, or ask Claude to shrink it."; return renderList(); }
        const typed = (($$("mlUpTitle") && $$("mlUpTitle").value) || "").trim();   // read it before the list is redrawn (the redraw empties the box)
        cmsg = "Uploading…"; renderList();
        try {
          const html = await f.text(), inside = (() => { const t = ((html.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || "").trim(), d = document.createElement("textarea"); d.innerHTML = t; return d.value.trim().split(/\s*[·|•]\s*/).filter((x, i) => i === 0 || !/^(Q\d|Questions?\s*\d|Interactive|Worksheet|Slides?)/i.test(x)).join(" · "); })();
          const title = typed || inside || f.name.replace(/\.html?$/i, ""), id = "u" + Date.now().toString(36);
          await store().putHtml(id, title.slice(0, 80), html);
          custom.push({ id, title: title.slice(0, 80), sub: "Uploaded HTML", doc: id, added: Date.now() }); await saveCustom('Uploaded "' + title.slice(0, 80) + '". Tap it to open.');
        } catch { cmsg = "Could not upload. Check your connection and try again."; renderList(); }
      });
    }
    cmsg = ""; renderList(); m.hidden = false; await loadCustom(); renderList();
  };

  /* ---------- helpers on the page's own data ---------- */
  const allStudents = () => (typeof students !== "undefined" ? students : []);
  const classes = () => { const set = new Set(typeof CLASSES !== "undefined" ? CLASSES : []); allStudents().forEach(s => s.cls && set.add(s.cls)); return [...set]; };
  const inClass = c => allStudents().filter(s => s.cls === c).sort((a, b) => String(a.name).localeCompare(String(b.name)));
  const auto = () => { try { const r = window.__liveLesson && window.__liveLesson(); return r && r.cls; } catch { return null; } };
  const pickedKey = c => "xp_picked_" + c;
  const getPicked = c => { try { return new Set(JSON.parse(localStorage.getItem(pickedKey(c)) || "[]")); } catch { return new Set(); } };
  const setPicked = (c, set) => { try { localStorage.setItem(pickedKey(c), JSON.stringify([...set])); } catch {} };
  const POS = () => (typeof POSITIVE !== "undefined" ? POSITIVE : []), NEG = () => (typeof NEGATIVE !== "undefined" ? NEGATIVE : []);
  const short = t => t.replace(" During Class", "").replace(" / Book", "").replace("Mathematical ", "Math ");

  function award(st, title, xp) {
    if (typeof readOnly !== "undefined" && readOnly) { note = "View only."; return paint(); }
    try { giveEntry(st, { title, xp }); note = `${st.name}: ${xp > 0 ? "+" : ""}${xp} XP`; } catch (e) { note = "Could not save."; }
    paint();
  }
  function undoLast(st) { try { undo(st.id); note = "Last change removed."; } catch { note = "Could not undo."; } paint(); }

  /* ---------- students going out of the room (bathroom, water, nurse, Mr Mustafa) ----------
     Tap a name when he leaves, tap Back when he returns. The time away is saved on the student (st.outs) and shows in his report.
     Who is out right now lives in localStorage, so closing the lesson or reloading the page does not lose the running clocks. */
  const REASONS = [["bathroom", "Bathroom", "🚻"], ["water", "Water", "💧"], ["nurse", "Nurse", "🩺"], ["mustafa", "Mr Mustafa", "👨‍🏫"]];
  const outMin = new Set();   // students whose yellow card is folded into a small chip (the clock keeps running)
  const OUTK = "ml_out_v1", reasonName = k => (REASONS.find(r => r[0] === k) || [0, k || "Out"])[1];
  const outList = () => { try { const a = JSON.parse(localStorage.getItem(OUTK) || "[]"); return Array.isArray(a) ? a.filter(o => o && o.sid && Number(o.at) > 0) : []; } catch { return []; } };
  const outSet = a => { try { localStorage.setItem(OUTK, JSON.stringify(a)); } catch {} };
  const isOut = id => outList().some(o => o.sid === id);
  const clock = ms => { const n = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(n / 3600), m = Math.floor(n % 3600 / 60), s = n % 60, p = v => String(v).padStart(2, "0"); return (h ? h + ":" + p(m) : p(m)) + ":" + p(s); };
  const durText = sec => sec < 60 ? sec + " s" : Math.floor(sec / 60) + " min" + (sec % 60 ? " " + sec % 60 + " s" : "");
  function paintOut() {
    const box = $$("mlOut"); if (!box) return; const L = outList();
    box.hidden = !L.length;
    box.innerHTML = L.map(o => outMin.has(o.sid) ? `<button type="button" class="ml-om" data-o="open" data-id="${E(o.sid)}" title="${E(o.name)}: tap to open and press Back">${E(String(o.name).split(" ")[0])} <time data-at="${o.at}">${clock(Date.now() - o.at)}</time></button>` : `<div class="ml-o"><b>${E(o.name)}</b><span>${E(reasonName(o.r))}</span><time data-at="${o.at}">${clock(Date.now() - o.at)}</time><button type="button" data-o="back" data-id="${E(o.sid)}">Back</button><button type="button" class="c" data-o="min" data-id="${E(o.sid)}" aria-label="Make it small" title="Make it small. The clock keeps running.">–</button><button type="button" class="c" data-o="cancel" data-id="${E(o.sid)}" aria-label="Cancel, ${E(o.name)} did not go out" title="Tapped by mistake? Remove without saving">✕</button></div>`).join("");
  }
  function tickOut() { if (!ov) return; ov.querySelectorAll("#mlOut time[data-at]").forEach(t => { t.textContent = clock(Date.now() - Number(t.dataset.at)); }); }
  function goOut(st) {
    if (typeof readOnly !== "undefined" && readOnly) { note = "View only."; return paint(); }
    const L = outList(); if (L.some(o => o.sid === st.id)) return;
    L.push({ sid: st.id, name: st.name, cls: st.cls, r: outR, at: Date.now() }); outSet(L);
    note = `${st.name} went out.`; outView = false; if (panel) panel.hidden = true; placeDock(); paintOut(); paint();
  }
  async function comeBack(id, record) {
    const L = outList(), o = L.find(x => x.sid === id); if (!o) return;
    outMin.delete(id);
    if (record === false) { outSet(L.filter(x => x !== o)); paintOut(); note = "Removed. Nothing was saved."; return paint(); }
    const st = allStudents().find(s => s.id === id);
    if (!st) { note = "Could not find " + o.name + " on this page. Tap Back again in a moment."; return paint(); }
    outSet(L.filter(x => x !== o)); paintOut();
    const sec = Math.max(0, Math.round((Date.now() - o.at) / 1000));
    st.outs = (st.outs || []).concat({ r: o.r, at: o.at, sec }).slice(-300);
    note = `${st.name} is back after ${durText(sec)}.`; if (panel && !panel.hidden) paint();
    try { await save(st); } catch {}
  }

  /* ---------- the tools dock: hidden until you tap an arrow on the right, left or bottom edge; folds away again after 10 seconds ---------- */
  let kcBound = false;
  const dockKeep = () => !!((panel && !panel.hidden) || fwOpen || (ov && ov.classList.contains("penon")));
  function placeDock() {
    const d = $$("mlDock"); if (!d || !ov) return;
    const pw = panel && !panel.hidden ? panel.getBoundingClientRect().width : 0;   // the students panel sits on the right edge: keep the dock and the arrow beside it
    const kc = window.KOCalcPanel; if (kc && kc.isOpen()) kc.place(kc.side() === "r" ? pw : 0);   // the calculator is docked on its edge, beside the students panel
    const ce = kc ? kc.extent(dockSide) : 0;   // and the dock sits beside the calculator when both are on the same edge
    d.className = "ml-dock" + (dockSide ? " " + dockSide : ""); d.hidden = !dockSide; d.style.right = dockSide === "r" ? (12 + pw + ce) + "px" : ""; d.style.left = dockSide === "l" && ce ? (12 + ce) + "px" : ""; d.style.bottom = dockSide === "b" && ce ? (12 + ce) + "px" : "";
    ov.querySelectorAll(".ml-hd").forEach(h => { h.hidden = h.dataset.side === dockSide; h.style.right = h.dataset.side === "r" ? pw + "px" : ""; });
  }
  function armDock() {
    clearTimeout(dockT); if (!dockSide) return;
    const bar = $$("mlDock") && $$("mlDock").querySelector(".ml-dkp"); if (bar) { bar.style.animation = "none"; void bar.offsetWidth; bar.style.animation = ""; }
    dockT = setTimeout(() => { if (dockKeep()) return armDock(); hideDock(); }, 10000);
  }
  function showDock(side) { dockSide = side; placeDock(); armDock(); }
  function hideDock() { clearTimeout(dockT); dockSide = ""; placeDock(); }

  /* ---------- the overlay ---------- */
  function openLesson(l) {
    if (!l) return; css();
    close(true);
    ov = document.createElement("div"); ov.className = "ml-ov"; ov.id = "mlOv";
    ov.innerHTML = `<iframe ${l.html ? "" : `src="${E(l.url || l.file)}"`} title="${E(l.title)}" allow="fullscreen; autoplay" allowfullscreen></iframe>
      <button class="ml-fab x" type="button" data-mlx="close" aria-label="Close the lesson" title="Close the lesson">✕</button>
      <div class="ml-bar" id="mlBar"><span class="d" id="mlDate"></span><span class="sp"></span><b class="t" id="mlTtl">${E(l.title)}</b><span class="sp" id="mlSp2" hidden></span><span class="ml-pill" id="mlPill" hidden></span></div>
      <div class="ml-out" id="mlOut" hidden aria-label="Students out of the class"></div>
      ${["r", "l", "b"].map(sd => `<button class="ml-hd ${sd}" type="button" data-mlx="dock" data-side="${sd}" aria-label="Show the tools" title="Show the tools">${CHEV}</button>`).join("")}
      <div class="ml-dock" id="mlDock" hidden aria-label="Lesson tools">
        <button class="ml-dk" type="button" data-mlx="panel" aria-label="Students" title="Students">${STU}</button>
        <button class="ml-dk" type="button" data-mlx="out" aria-label="A student is going out" title="A student is going out">🚪</button>
        <button class="ml-dk" type="button" data-mlx="picker" aria-label="Random picker" title="Random picker">${WHEEL}</button>
        <button class="ml-dk" type="button" data-mlx="pen" aria-label="Pen and eraser" title="Pen and eraser">✎</button>
        <button class="ml-dk" type="button" data-mlx="timer" aria-label="Timer" title="Timer">⏱</button>
        <button class="ml-dk" type="button" data-mlx="calc" aria-label="Calculator" title="Calculator"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="2.5" width="14" height="19" rx="2.5"/><rect x="7.7" y="5.2" width="8.6" height="3.6" rx=".8" fill="currentColor" fill-opacity=".25"/><circle cx="8.6" cy="12.3" r=".6" fill="currentColor"/><circle cx="12" cy="12.3" r=".6" fill="currentColor"/><circle cx="15.4" cy="12.3" r=".6" fill="currentColor"/><circle cx="8.6" cy="15.3" r=".6" fill="currentColor"/><circle cx="12" cy="15.3" r=".6" fill="currentColor"/><circle cx="15.4" cy="15.3" r=".6" fill="currentColor"/><circle cx="8.6" cy="18.3" r=".6" fill="currentColor"/><circle cx="12" cy="18.3" r=".6" fill="currentColor"/><circle cx="15.4" cy="18.3" r=".6" fill="currentColor"/></svg></button>
        <button class="ml-dk" type="button" data-mlx="full" aria-label="Full screen" title="Full screen">⛶</button>
        ${l.url ? `<a class="ml-dk" href="${E(/^https?:/i.test(l.orig || "") ? l.orig : l.url)}" target="_blank" rel="noopener" aria-label="Open in a new tab" title="Open in a new tab">↗</a>` : ""}
        <i class="ml-dkp"></i></div>
      <aside class="ml-p" id="mlPanel" hidden aria-label="Class panel"></aside>`;
    if (l.html) { const base = '<base href="' + location.href.replace(/[^/]*$/, "") + '">'; ov.querySelector("iframe").srcdoc = /<head[^>]*>/i.test(l.html) ? l.html.replace(/<head[^>]*>/i, m0 => m0 + base) : base + l.html; }
    document.body.appendChild(ov); document.body.classList.add("wk-noscroll");
    { const tt = ov.querySelector("#mlTtl");   // a long title gets a smaller font so it always fits in the bar (no "…")
      const fit = () => { if (!tt || !document.body.contains(ov)) return; tt.style.fontSize = ""; let f = parseFloat(getComputedStyle(tt).fontSize) || 24; for (let i = 0; i < 40 && tt.scrollWidth > tt.clientWidth + 1 && f > 11; i++) { f *= .94; tt.style.fontSize = f + "px"; } };
      fit(); const ft = setInterval(() => { if (!document.body.contains(ov)) clearInterval(ft); else fit(); }, 600); addEventListener("resize", fit); }
    panel = ov.querySelector("#mlPanel"); sel = auto() || (typeof cls !== "undefined" ? cls : classes()[0]) || ""; lastAuto = auto() || ""; openSid = ""; note = ""; current = null; rc = sel; wcView = false; wcSel = new Set(inClass(sel).map(x => x.id)); fNote = ""; fwOpen = false; outView = false; dockSide = ""; clearTimeout(dockT);
    setupFloat(); setupPen(); setupTimer(); $$("mlDock").addEventListener("pointerdown", armDock); placeDock(); ov.addEventListener("click", onClick); ov.addEventListener("input", e => { if (e.target.id === "mlWcAmt") wcAmt = e.target.value; if (e.target.id === "mlWcWhy") wcWhy = e.target.value; });
    ov.addEventListener("change", e => { if (e.target.id === "mlWcB") { wcB = e.target.value; paint(); } });
    try { (ov.requestFullscreen || ov.webkitRequestFullscreen || (() => Promise.reject())).call(ov).catch(() => {}); } catch {}
    clearInterval(timer); timer = setInterval(tick, 5000); tick();
    clearInterval(outTimer); outTimer = setInterval(tickOut, 1000); paintOut();
  }
  function close(silent) {
    clearInterval(timer); clearInterval(outTimer); clearTimeout(dockT); if (window.KOCalcPanel) window.KOCalcPanel.minimize();
    if (document.fullscreenElement) { try { document.exitFullscreen(); } catch {} }
    if (window.ftAttach) { const tw = $$("ftWrap"); if (tw) tw.classList.remove("mlhide"); window.ftAttach(document.body); }
    if (ov) { ov.remove(); ov = null; panel = null; }
    document.body.classList.remove("wk-noscroll");
  }
  function tick() {
    if (!ov) return;
    const dt = $$("mlDate"); if (dt) { const f = o => new Date().toLocaleDateString("en-GB", Object.assign({ timeZone: "Asia/Bahrain" }, o)); dt.innerHTML = `<span class="full">${f({ weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span><span class="short">${f({ weekday: "short", day: "numeric", month: "short" })}</span>`; }
    const pill = $$("mlPill"), r = (() => { try { return window.__liveLesson && window.__liveLesson(); } catch { return null; } })();
    if (pill) {
      if (r && r.now) { pill.hidden = false; pill.textContent = `${r.cls} · ${r.left} min left`; pill.classList.toggle("warn", r.left <= 5); }
      else if (r) { pill.hidden = false; pill.textContent = `${r.cls} starts in ${r.startsIn} min`; pill.classList.remove("warn"); }
      else pill.hidden = true;
      const sp2 = $$("mlSp2"); if (sp2) sp2.hidden = pill.hidden;
    }
    const a = r && r.cls || "";
    if (a && a !== lastAuto) { lastAuto = a; sel = a; rc = a; current = null; paint(); paintFloat(); }   // the next lesson started: switch to its class
  }
  function onClick(e) {
    const x = e.target.closest("[data-mlx]");
    if (x) {
      const k = x.dataset.mlx;
      if (k === "close") { close(); return; }
      if (k === "full") { if (document.fullscreenElement) document.exitFullscreen(); else { try { (ov.requestFullscreen || ov.webkitRequestFullscreen).call(ov); } catch {} } return; }
      if (k === "panel") { panel.hidden = !panel.hidden; if (!panel.hidden) paint(); placeDock(); return; }
      if (k === "hide") { panel.hidden = true; placeDock(); return; }
      if (k === "out") { panel.hidden = false; outView = true; wcView = false; note = ""; paint(); placeDock(); return; }
      if (k === "calc") { import("./kocalcdock.js?v=1208a").then(m => { if (!kcBound) { kcBound = true; document.addEventListener("kcstate", () => placeDock()); } m.default.toggle(dockSide || "r", dockSide === "r" ? (panel && !panel.hidden ? panel.getBoundingClientRect().width : 0) : 0); placeDock(); }); return; }
      if (k === "dock") { showDock(x.dataset.side); return; }
      if (k === "picker") { fwOpen = !fwOpen; fw.hidden = !fwOpen; if (fwOpen) { placeFloat(); paintFloat(); } return; }
    }
    const oc = e.target.closest("[data-o]"); if (oc) { const k = oc.dataset.o; if (k === "min") { outMin.add(oc.dataset.id); paintOut(); } else if (k === "open") { outMin.delete(oc.dataset.id); paintOut(); } else comeBack(oc.dataset.id, k === "back"); return; }
    const b = e.target.closest("[data-a]"); if (!b || !panel || !panel.contains(b)) return;
    const a = b.dataset.a;
    if (a === "cls") { sel = b.dataset.c; current = null; openSid = ""; note = ""; wcSel = new Set(inClass(sel).filter(x => !absent(x)).map(x => x.id)); paint(); }
    else if (a === "out") { outView = true; wcView = false; note = ""; paint(); }
    else if (a === "outback") { outView = false; note = ""; paint(); }
    else if (a === "outr") { outR = b.dataset.r; try { localStorage.setItem("ml_outr", outR); } catch {} paint(); }
    else if (a === "outgo") { const st = allStudents().find(s => s.id === b.dataset.id); if (st) goOut(st); }
    else if (a === "wc") { wcView = true; wcSel = new Set(inClass(sel).filter(x => !absent(x)).map(x => x.id)); note = ""; paint(); }
    else if (a === "wcback") { wcView = false; note = ""; paint(); }
    else if (a === "wct") { wcSel.has(b.dataset.id) ? wcSel.delete(b.dataset.id) : wcSel.add(b.dataset.id); paint(); }
    else if (a === "wcall") { inClass(sel).filter(x => !absent(x)).forEach(x => wcSel.add(x.id)); paint(); }
    else if (a === "wcnone") { wcSel.clear(); paint(); }
    else if (a === "wcgo") wholeClass();
    else if (a === "row") { openSid = openSid === b.dataset.id ? "" : b.dataset.id; note = ""; paint(); }
    else if (a === "give") { const st = allStudents().find(s => s.id === b.dataset.id); if (st) award(st, b.dataset.title, +b.dataset.xp); }
    else if (a === "custom") {
      const st = allStudents().find(s => s.id === b.dataset.id), inp = panel.querySelector("#mlCx"), n = Math.round(Number(inp && inp.value));
      if (!st) return; if (!inp.value.trim() || !Number.isFinite(n) || n === 0) { note = "Type an amount like 5 or -5."; return paint(); }
      if (Math.abs(n) > 500) { note = "Up to 500 XP here. Use the main page for more."; return paint(); }
      award(st, n > 0 ? "Bonus XP" : "XP adjustment", n);
    }
    else if (a === "undo") { const st = allStudents().find(s => s.id === b.dataset.id); if (st) undoLast(st); }
  }
  /* give the same XP to the selected students of one class (same effect as the Whole class button on the main page) */
  async function wholeClass() {
    if (typeof readOnly !== "undefined" && readOnly) { note = "View only."; return paint(); }
    const list = inClass(sel).filter(x => !absent(x)), targets = list.filter(x => wcSel.has(x.id));
    let b;
    if (wcB === "c") { const n = Math.round(Number(wcAmt)); if (!wcAmt.trim() || !Number.isFinite(n) || n === 0) { note = "Type an amount like 5 or -5."; return paint(); } if (Math.abs(n) > 500) { note = "Up to 500 XP here."; return paint(); } b = { title: (wcWhy || "").trim().slice(0, 60) || (n > 0 ? "Bonus XP" : "XP adjustment"), xp: n }; }
    else b = (wcB[0] === "p" ? POS() : NEG())[+wcB.slice(1)];
    if (!b) return;
    if (!targets.length) { note = "Choose at least one student."; return paint(); }
    const batch = "b" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), all = targets.length === list.length, at = new Date().toISOString(), unlocks = [];
    try { seenBatches.add(batch); } catch {}
    targets.forEach(st => {
      st.xp += b.xp; st.log = st.log.concat({ title: b.title, xp: b.xp, kind: b.xp > 0 ? "pos" : "neg", at, batch, batchN: targets.length, batchAll: all });
      try { if (b.xp > 0 && isPositiveTitle(b.title)) { st.counts = { ...(st.counts || {}) }; st.counts[b.title] = (st.counts[b.title] || 0) + 1; const u = unlockFor(b.title, st.counts[b.title]); if (u) unlocks.push([st, u]); } } catch {}
      try { localRecent.set(st.id, st.log.length); } catch {}
    });
    try { unlocks.forEach(([st, u]) => queueUnlock(st.name, st, u)); } catch {}
    try { render(); announceGroup(sel, b, targets.length, all); } catch {}
    note = `${all ? "Whole class" : targets.length + " students"}: ${b.xp > 0 ? "+" : ""}${b.xp} XP`; wcView = false; paint();
    for (const st of targets) { try { await save(st); } catch {} }
  }
  function awardsHTML(st) {
    return `<div class="ml-g">${POS().map(p => `<button class="ml-b g s" type="button" data-a="give" data-id="${E(st.id)}" data-title="${E(p.title)}" data-xp="${p.xp}">${E(short(p.title))} +${p.xp}</button>`).join("")}</div>
      <div class="ml-g">${NEG().map(p => `<button class="ml-b r s" type="button" data-a="give" data-id="${E(st.id)}" data-title="${E(p.title)}" data-xp="${p.xp}">${E(short(p.title))} ${p.xp}</button>`).join("")}</div>
      <div class="ml-cx"><input id="mlCx" type="number" inputmode="numeric" placeholder="XP, e.g. 5 or -5" aria-label="Custom XP"><button class="ml-b s" type="button" data-a="custom" data-id="${E(st.id)}">Add</button><button class="ml-b s" type="button" data-a="undo" data-id="${E(st.id)}">Undo last</button></div>`;
  }
  /* Display names: first name + father's first letter; if two collide, first name + family name (shared helper in teacher.html). */
  const labelsOf = list => { try { return window.__nameLabels(list); } catch { return new Map(); } };
  const absent = st => { try { return !!window.__isAbsent(st); } catch { return false; } };
  function paint() {
    if (!panel || panel.hidden) return;
    const all = inClass(sel), LB = labelsOf(all), list = all.filter(x => !absent(x)), keep = panel.querySelector(".ml-body"), top = keep ? keep.scrollTop : 0;
    let body;
    if (wcView) {
      const opts = POS().map((p, i) => `<option value="p${i}"${wcB === "p" + i ? " selected" : ""}>+${p.xp}  ${E(p.title)}</option>`).join("") + NEG().map((p, i) => `<option value="n${i}"${wcB === "n" + i ? " selected" : ""}>${p.xp}  ${E(p.title)}</option>`).join("") + `<option value="c"${wcB === "c" ? " selected" : ""}>Custom amount…</option>`;
      body = `<div class="ml-ex"><button class="ml-b s" type="button" data-a="wcback" style="justify-self:start">← Students</button>
        <label>Give to the selected students:<select class="ml-sel" id="mlWcB" aria-label="Behaviour">${opts}</select></label>
        ${wcB === "c" ? `<div class="ml-cx"><input class="ml-in" id="mlWcAmt" type="number" inputmode="numeric" placeholder="XP, e.g. 5 or -5" value="${E(wcAmt)}" aria-label="XP amount"><input class="ml-in" id="mlWcWhy" maxlength="60" placeholder="Reason (optional)" value="${E(wcWhy)}" aria-label="Reason"></div>` : ""}
        <div class="ml-g"><button class="ml-b s" type="button" data-a="wcall">Select all</button><button class="ml-b s" type="button" data-a="wcnone">Clear</button><b style="align-self:center">${list.filter(x => wcSel.has(x.id)).length} of ${list.length} selected</b></div>
        <div class="ml-chips2">${list.map(x => `<button class="ml-chip" type="button" data-a="wct" data-id="${E(x.id)}" aria-pressed="${wcSel.has(x.id)}">${E(LB.get(x.id) || x.name.split(" ")[0])}</button>`).join("")}</div>
        <p style="margin:0;font-size:13px">Tap a name to leave that student out.${all.length > list.length ? ` ${all.length - list.length} absent student(s) are not shown.` : ""}</p>
        <button class="ml-b g" type="button" data-a="wcgo">Give XP</button></div>`;
    } else if (outView) {
      const busy = new Set(outList().map(o => o.sid)), here = list.filter(x => !busy.has(x.id));
      body = `<div class="ml-ex"><button class="ml-b s" type="button" data-a="outback" style="justify-self:start">← Students</button>
        <b>Where is the student going?</b>
        <div class="ml-chips2">${REASONS.map(([k, l, ic]) => `<button class="ml-chip" type="button" data-a="outr" data-r="${k}" aria-pressed="${outR === k}">${ic} ${l}</button>`).join("")}</div>
        <b>Tap the student's name</b>
        <div class="ml-chips2">${here.length ? here.map(x => `<button class="ml-chip" type="button" data-a="outgo" data-id="${E(x.id)}">${E(LB.get(x.id) || x.name.split(" ")[0])}</button>`).join("") : `<span>${list.length ? "Everyone in this class is already out." : "No present students in " + E(sel) + "."}</span>`}</div>
        <p style="margin:0;font-size:13px">The clock starts when you tap the name. Press Back on the yellow card when he returns. The time is saved in his report.</p></div>`;
    } else body = `<button class="ml-b g ml-wcb" type="button" data-a="wc">Whole class XP…</button><button class="ml-b ml-wcb" type="button" data-a="out">🚪 Student going out…</button>` + (all.length ? all.map(st => `<div class="ml-r"${absent(st) ? ' style="opacity:.45;filter:grayscale(1)"' : ""}><button class="ml-rh" type="button" data-a="row" data-id="${E(st.id)}" aria-expanded="${openSid === st.id}" title="${E(st.name)}"><b>${E(LB.get(st.id) || st.name)}${absent(st) ? " · absent" : ""}${isOut(st.id) ? " · out" : ""}</b><span>${st.xp} XP</span></button>${openSid === st.id ? `<div class="ml-ex">${awardsHTML(st)}</div>` : ""}</div>`).join("")               : `<p>No students in ${E(sel)}.</p>`);
    panel.innerHTML = `<div class="ml-h"><b>${E(sel)}${auto() === sel ? " · now" : ""}</b><button class="ml-t" type="button" data-mlx="hide" aria-label="Hide the panel">Hide ✕</button></div>
      <div class="ml-chips">${classes().map(c => `<button class="ml-c" type="button" data-a="cls" data-c="${E(c)}" aria-pressed="${c === sel}">${E(c)}</button>`).join("")}</div>
      <div class="ml-note" role="status">${E(note)}</div><div class="ml-body">${body}</div>`;
    const nb = panel.querySelector(".ml-body"); if (nb) nb.scrollTop = top;
  }
  /* ---------- the random picker: a floating window above the lesson, a spin-the-wheel button when minimised ---------- */
  const WHEEL = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" fill="#fff"/><g>' + ["#ef4444", "#f59e0b", "#22c55e", "#3b82f6", "#a855f7", "#ec4899"].map((c, k) => { const a0 = k * Math.PI / 3 - Math.PI / 2, a1 = (k + 1) * Math.PI / 3 - Math.PI / 2; return `<path d="M32 32L${(32 + 27 * Math.cos(a0)).toFixed(1)} ${(32 + 27 * Math.sin(a0)).toFixed(1)}A27 27 0 0 1 ${(32 + 27 * Math.cos(a1)).toFixed(1)} ${(32 + 27 * Math.sin(a1)).toFixed(1)}Z" fill="${c}"/>`; }).join("") + '</g><circle cx="32" cy="32" r="6" fill="#fff" stroke="#13213f" stroke-width="3"/><path d="M32 2l-5 9h10z" fill="#13213f" stroke="#fff" stroke-width="1.5"/></svg>';
  const STU = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="14" cy="13" r="6" fill="#fff"/><path d="M3 33c0-6.6 4.9-11 11-11s11 4.4 11 11z" fill="#fff"/><circle cx="28" cy="15" r="5" fill="#fde68a"/><path d="M19 33c.6-5.5 4.4-9 9-9s9 3.5 9 9z" fill="#fde68a"/></svg>';
  const CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const fn = n => (typeof firstName === "function" ? firstName(n) : String(n).split(" ")[0]);
  const stageHTML = (st, spinning) => {
    if (!st) return `<div class="pk-stage"><div class="pk-q">?</div><div class="pk-name muted">Tap the button to pick a student</div></div>`;
    let av = "", nm = E(st.name);
    try { av = avatarHTML(st, "xxl"); nm = nameHTML(st); } catch {}
    return `<div class="pk-stage${spinning ? " spinning" : " landed"}">${av}<div class="pk-name">${nm}</div></div>`;
  };
  /* Pen, pencil, marker, highlighter and eraser drawn over the lesson (works on any lesson, even a Google Slides link, because it is a transparent layer on top).
     Fast: finished strokes live on a hidden layer, and each frame only the stroke being drawn is added on top, so long lessons never slow down. */
  function setupPen() {
    if (!document.getElementById("mlPenCss")) { const st = document.createElement("style"); st.id = "mlPenCss";
      st.textContent = ".ml-fab.o{right:178px}.ml-cv{position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none;touch-action:none}.ml-cv.on{pointer-events:auto;cursor:crosshair}"
        + ".ml-pen{position:absolute;z-index:5;left:50%;bottom:10px;transform:translateX(-50%);display:flex;gap:4px 10px;align-items:flex-end;flex-wrap:wrap;justify-content:center;max-width:calc(100% - 16px);padding:6px 14px 8px;border-radius:22px;background:linear-gradient(#1b2d57,#13213f);border:2px solid #fff;box-shadow:0 8px 28px rgba(0,0,0,.55);user-select:none;-webkit-user-select:none}.ml-pen[hidden]{display:none}"
        + ".ml-tools{display:flex;gap:2px;align-items:flex-end;height:74px;overflow:hidden;padding:0 4px;border-radius:14px 14px 0 0}.ml-tl{position:relative;width:34px;height:74px;border:0;background:none;padding:0;cursor:pointer;transform:translateY(22px);transition:transform .14s ease-out}.ml-tl svg{width:34px;height:74px;display:block;filter:drop-shadow(0 2px 2px rgba(0,0,0,.45))}.ml-tl:hover{transform:translateY(14px)}.ml-tl.sel{transform:translateY(0)}"
        + ".ml-sp{width:2px;align-self:stretch;margin:6px 0;background:rgba(255,255,255,.22);border-radius:2px}.ml-cols{display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:center;padding:8px 0}.ml-pen .sw{width:30px;height:30px;border-radius:50%;border:3px solid #fff;padding:0;cursor:pointer;box-shadow:0 1px 3px rgba(0,0,0,.5)}.ml-pen .sw.sel{outline:3px solid #f59e0b;outline-offset:2px;transform:scale(1.12)}"
        + ".ml-sizes{display:flex;gap:4px;align-items:center;padding:8px 0}.ml-sz{width:36px;height:36px;border-radius:50%;border:2px solid #fff;background:#243a66;display:grid;place-items:center;cursor:pointer;padding:0}.ml-sz i{display:block;border-radius:50%;background:#fff}.ml-sz.sel{background:#f59e0b;border-color:#fff}.ml-sz.sel i{background:#13213f}"
        + ".ml-acts{display:flex;gap:6px;align-items:center;padding:8px 0}.ml-pen .ab{min-width:40px;height:40px;border-radius:12px;border:2px solid #fff;background:#243a66;color:#fff;font:800 17px/1 system-ui;cursor:pointer;padding:0 10px}.ml-pen .ab:active{transform:scale(.95)}.ml-pen .ab.dn{background:#16a34a}.ml-pen .ab:disabled{opacity:.4}"
        + ".ml-ec{position:fixed;z-index:6;pointer-events:none;border:2px solid #111;border-radius:50%;background:rgba(255,255,255,.55);box-shadow:0 0 0 1px #fff;transform:translate(-50%,-50%);display:none}"
        /* new look: a slim frosted pill that leaves the slide free; it folds into a small round button above the wheel while you write */
        + ".ml-pen{bottom:14px;flex-wrap:nowrap;align-items:center;gap:2px 8px;padding:5px 10px;border-radius:999px;background:rgba(15,23,42,.74);-webkit-backdrop-filter:blur(14px) saturate(1.4);backdrop-filter:blur(14px) saturate(1.4);border:1px solid rgba(255,255,255,.16);box-shadow:0 10px 30px rgba(0,0,0,.35);overflow-x:auto;scrollbar-width:none}"
        + ".ml-tools{height:46px;padding:0 2px;gap:0}.ml-tl{width:24px;height:46px;transform:translateY(16px)}.ml-tl svg{width:24px;height:52px}.ml-tl:hover{transform:translateY(10px)}.ml-tl.sel{transform:translateY(1px)}"
        + ".ml-sp{width:1px;margin:10px 2px;background:rgba(255,255,255,.18)}.ml-cols{gap:5px;padding:0;flex-wrap:nowrap}"
        + ".ml-pen .sw{width:22px;height:22px;border:2px solid rgba(255,255,255,.85);box-shadow:none}.ml-pen .sw.sel{outline:2px solid #FFC83D;outline-offset:2px;transform:scale(1.15)}"
        + ".ml-sizes{gap:3px;padding:0}.ml-sz{width:28px;height:28px;border:0;background:rgba(255,255,255,.1)}.ml-sz i{background:#e2e8f0}.ml-sz.sel{background:#FFC83D}.ml-sz.sel i{background:#0f172a}"
        + ".ml-acts{gap:4px;padding:0}.ml-pen .ab{min-width:34px;height:34px;border:0;border-radius:10px;background:rgba(255,255,255,.12);font:700 14px/1 system-ui;padding:0 10px}.ml-pen .ab.dn{background:#22c55e;color:#052e16}"
        + ".ml-pdot{position:absolute;z-index:5;left:13px;bottom:128px;width:52px;height:52px;border-radius:50%;padding:0;cursor:pointer;background:rgba(15,23,42,.8);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);border:3px solid #ef4444;box-shadow:0 6px 18px rgba(0,0,0,.35);display:grid;place-items:center;overflow:hidden}"
        + ".ml-pdot[hidden]{display:none}.ml-pdot svg{width:20px;height:44px;transform:rotate(35deg) translateY(4px)}.ml-pdot:focus-visible{outline:3px solid #FFC83D;outline-offset:2px}"
        + "@media (prefers-reduced-motion:no-preference){.ml-pen:not([hidden]){animation:mlPenIn .16s ease-out}.ml-pdot:not([hidden]){animation:mlDotIn .16s ease-out}}@keyframes mlPenIn{from{opacity:0;transform:translateX(-50%) translateY(8px)}}@keyframes mlDotIn{from{opacity:0;transform:scale(.7)}}";
      document.head.appendChild(st); }
    const cv = document.createElement("canvas"); cv.className = "ml-cv"; ov.insertBefore(cv, ov.querySelector(".ml-fab"));
    const bar = document.createElement("div"); bar.className = "ml-pen"; bar.hidden = true; bar.setAttribute("aria-label", "Pen tools");
    const COLS = ["#111827", "#ef4444", "#2563eb", "#16a34a", "#f59e0b", "#9333ea", "#ffffff"];
    let col = COLS[1];
    /* the tools, drawn as real pens standing in a tray. The coloured part follows the chosen colour. */
    const ICON = {
      pen: c => `<svg viewBox="0 0 34 74"><path d="M17 1 L22 20 H12 Z" fill="#e5e7eb" stroke="#475569" stroke-width="1.2" stroke-linejoin="round"/><path d="M17 1 L19.4 9 H14.6 Z" fill="${c}"/><rect x="10" y="20" width="14" height="52" rx="3" fill="#f8fafc" stroke="#475569" stroke-width="1.4"/><rect x="10" y="30" width="14" height="9" fill="${c}"/><rect x="21" y="40" width="2.2" height="20" rx="1" fill="#cbd5e1"/></svg>`,
      pencil: c => `<svg viewBox="0 0 34 74"><path d="M17 2 L24 22 H10 Z" fill="#f3d6a4" stroke="#7c5a2a" stroke-width="1.2" stroke-linejoin="round"/><path d="M17 2 L19.7 10 H14.3 Z" fill="${c}"/><rect x="10" y="22" width="14" height="40" fill="#facc15" stroke="#a16207" stroke-width="1.3"/><path d="M14 22 V62 M20 22 V62" stroke="#eab308" stroke-width="1.2"/><rect x="10" y="62" width="14" height="5" fill="#cbd5e1" stroke="#64748b" stroke-width="1"/><rect x="10" y="67" width="14" height="6" rx="2" fill="#f9a8d4" stroke="#be185d" stroke-width="1.1"/></svg>`,
      mk: c => `<svg viewBox="0 0 34 74"><path d="M12 14 L14 3 H20 L22 14 Z" fill="${c}" stroke="#334155" stroke-width="1.2" stroke-linejoin="round"/><rect x="9" y="14" width="16" height="10" rx="2" fill="#334155"/><rect x="8" y="24" width="18" height="48" rx="5" fill="#f8fafc" stroke="#334155" stroke-width="1.4"/><rect x="8" y="34" width="18" height="16" fill="${c}"/><circle cx="17" cy="42" r="3" fill="#fff" opacity=".85"/></svg>`,
      hi: c => `<svg viewBox="0 0 34 74"><path d="M9 16 L13 3 H25 L25 16 Z" fill="${c}" opacity=".9" stroke="#334155" stroke-width="1.2" stroke-linejoin="round"/><rect x="8" y="16" width="18" height="9" fill="#475569"/><rect x="6" y="25" width="22" height="47" rx="4" fill="#fef9c3" stroke="#334155" stroke-width="1.4"/><rect x="6" y="38" width="22" height="14" fill="${c}" opacity=".85"/></svg>`,
      er: () => `<svg viewBox="0 0 34 74"><rect x="4" y="34" width="26" height="38" rx="5" fill="#f9a8d4" stroke="#9d174d" stroke-width="1.5"/><rect x="4" y="52" width="26" height="20" rx="5" fill="#60a5fa" stroke="#1e3a8a" stroke-width="1.5"/><rect x="4" y="52" width="26" height="6" fill="#1d4ed8" opacity=".55"/><path d="M9 40 H25" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".75"/></svg>`
    };
    const TOOLS = [["pen", "Pen"], ["pencil", "Pencil"], ["mk", "Marker"], ["hi", "Highlighter"], ["er", "Eraser"]];
    const SZ = { pen: [2.5, 4.5, 8], pencil: [1.6, 2.8, 5], mk: [8, 14, 24], hi: [18, 28, 44], er: [20, 38, 70] };
    let tool = "pen", wi = 1;
    const toolsHTML = () => TOOLS.map(([k, n]) => `<button type="button" class="ml-tl${tool === k ? " sel" : ""}" data-t="${k}" aria-label="${n}" title="${n}">${ICON[k](col)}</button>`).join("");
    const sizesHTML = () => [0, 1, 2].map(i => `<button type="button" class="ml-sz${wi === i ? " sel" : ""}" data-w="${i}" aria-label="Size ${i + 1}"><i style="width:${[6, 12, 20][i]}px;height:${[6, 12, 20][i]}px"></i></button>`).join("");
    bar.innerHTML = `<div class="ml-tools" id="mlTools"></div><span class="ml-sp"></span><div class="ml-cols">${COLS.map((c, i) => `<button type="button" class="sw${c === col ? " sel" : ""}" data-c="${c}" style="background:${c}" aria-label="Colour ${i + 1}"></button>`).join("")}</div><span class="ml-sp"></span><div class="ml-sizes" id="mlSizes"></div><span class="ml-sp"></span>`
      + `<div class="ml-acts"><button type="button" class="ab" data-a="undo" aria-label="Undo"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/></svg></button><button type="button" class="ab" data-a="redo" aria-label="Redo"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/></svg></button><button type="button" class="ab" data-a="clear">Clear</button><button type="button" class="ab dn" data-a="done">Done</button></div>`;
    ov.appendChild(bar);
    const dot = document.createElement("button"); dot.type = "button"; dot.className = "ml-pdot"; dot.hidden = true; ov.appendChild(dot);
    const paintDot = () => { const n = (TOOLS.find(x => x[0] === tool) || [0, "Pen"])[1]; dot.innerHTML = ICON[tool](col); dot.style.borderColor = tool === "er" ? "#f9a8d4" : col === "#ffffff" ? "#e2e8f0" : col; dot.setAttribute("aria-label", n + " selected. Tap to change the pen, colour or size."); dot.title = n; };
    const fold = () => { if (bar.hidden) return; bar.hidden = true; paintDot(); dot.hidden = false; };
    dot.addEventListener("click", e => { e.stopPropagation(); dot.hidden = true; bar.hidden = false; });
    const ec = document.createElement("div"); ec.className = "ml-ec"; ov.appendChild(ec);
    const drawBar = () => { bar.querySelector("#mlTools").innerHTML = toolsHTML(); bar.querySelector("#mlSizes").innerHTML = sizesHTML(); bar.querySelectorAll(".sw").forEach(x => x.classList.toggle("sel", x.dataset.c === col)); };
    drawBar();
    const ctx = cv.getContext("2d"), base = document.createElement("canvas"), bx = base.getContext("2d");
    let strokes = [], redo = [], cur = null, on = false, dpr = 1, raf = 0;
    const widthOf = (t, i) => SZ[t][i];
    /* one stroke drawn with smooth curves (middle points), the same way live and when rebuilding */
    const paintStroke = (g, a) => {
      g.save(); g.lineCap = a.t === "hi" ? "butt" : "round"; g.lineJoin = "round"; g.lineWidth = a.w; g.strokeStyle = a.c; g.fillStyle = a.c;
      g.globalAlpha = a.t === "hi" ? .45 : a.t === "pencil" ? .88 : 1; g.globalCompositeOperation = a.t === "er" ? "destination-out" : "source-over";
      const p = a.p;
      if (p.length < 3) { g.beginPath(); g.arc(p[0].x, p[0].y, a.w / 2, 0, 6.2832); if (p.length === 2) { g.moveTo(p[1].x + a.w / 2, p[1].y); g.arc(p[1].x, p[1].y, a.w / 2, 0, 6.2832); g.fill(); g.beginPath(); g.moveTo(p[0].x, p[0].y); g.lineTo(p[1].x, p[1].y); g.stroke(); } else g.fill(); }
      else { g.beginPath(); g.moveTo(p[0].x, p[0].y); for (let i = 1; i < p.length - 1; i++) { const m = { x: (p[i].x + p[i + 1].x) / 2, y: (p[i].y + p[i + 1].y) / 2 }; g.quadraticCurveTo(p[i].x, p[i].y, m.x, m.y); } g.lineTo(p[p.length - 1].x, p[p.length - 1].y); g.stroke(); }
      g.restore();
    };
    const clearAll = g => { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, g.canvas.width, g.canvas.height); g.restore(); };
    const rebuild = () => { clearAll(bx); strokes.forEach(s => paintStroke(bx, s)); show(); };
    const show = () => { clearAll(ctx); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(base, 0, 0); ctx.restore(); if (cur) paintStroke(ctx, cur); };
    const sched = () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; show(); }); };
    const fit = () => { const r = ov.getBoundingClientRect(); if (!r.width) return; dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = base.width = Math.round(r.width * dpr); cv.height = base.height = Math.round(r.height * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); bx.setTransform(dpr, 0, 0, dpr, 0, 0); rebuild(); };
    const pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const moveEc = e => { if (!on || tool !== "er") { ec.style.display = "none"; return; } const d = widthOf("er", wi); ec.style.cssText = `display:block;width:${d}px;height:${d}px;left:${e.clientX}px;top:${e.clientY}px`; };
    cv.addEventListener("pointerdown", e => { if (!on) return; e.preventDefault(); fold(); try { cv.setPointerCapture(e.pointerId); } catch {}
      const w = widthOf(tool, wi) * (tool === "pen" && e.pointerType === "pen" && e.pressure ? .6 + e.pressure * .8 : 1);
      cur = { t: tool, c: col, w, p: [pos(e)] }; redo = []; moveEc(e); sched(); });
    cv.addEventListener("pointermove", e => { moveEc(e); if (!cur) return; e.preventDefault(); const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e], last = cur.p[cur.p.length - 1];
      (evs.length ? evs : [e]).forEach(x => { const q = pos(x); if (Math.abs(q.x - last.x) + Math.abs(q.y - last.y) >= 1.2) cur.p.push(q); }); sched(); });
    const up = () => { if (!cur) return; strokes.push(cur); paintStroke(bx, cur); cur = null; show(); updBtns(); };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up); cv.addEventListener("pointerleave", () => { ec.style.display = "none"; });
    const updBtns = () => { const u = bar.querySelector('[data-a="undo"]'), r = bar.querySelector('[data-a="redo"]'); if (u) u.disabled = !strokes.length; if (r) r.disabled = !redo.length; };
    const setOn = v => { on = v; ov.classList.toggle("penon", v); cv.classList.toggle("on", v); bar.hidden = !v; dot.hidden = true; if (!v) ec.style.display = "none"; const b = ov.querySelector('[data-mlx="pen"]'); if (b) b.classList.toggle("on", v); updBtns(); };
    bar.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; e.stopPropagation();
      if (b.dataset.c) { col = b.dataset.c; if (tool === "er") tool = "pen"; drawBar(); }
      else if (b.dataset.w) { wi = +b.dataset.w; drawBar(); }
      else if (b.dataset.t) { tool = b.dataset.t; drawBar(); }
      else if (b.dataset.a === "undo") { const s = strokes.pop(); if (s) redo.push(s); rebuild(); updBtns(); }
      else if (b.dataset.a === "redo") { const s = redo.pop(); if (s) { strokes.push(s); paintStroke(bx, s); show(); } updBtns(); }
      else if (b.dataset.a === "clear") { strokes = []; redo = []; rebuild(); updBtns(); }
      else if (b.dataset.a === "done") setOn(false); });
    ov.querySelector('[data-mlx="pen"]').addEventListener("click", e => { e.stopPropagation(); setOn(!on); });
    window.addEventListener("resize", fit); document.addEventListener("fullscreenchange", () => setTimeout(fit, 200));
    new ResizeObserver(fit).observe(ov); fit(); updBtns();
  }
  /* Countdown timer like Canva's: big digits, presets, start/pause, +1 min, a bar, a sound and "Time's up" at zero. Draggable; shrinks to a small pill. */
  function setupTimer() {
    if (window.ftAttach) {   // the same floating stopwatch as the rest of the site: hidden until you pick the timer in the dock, then it floats (drag it anywhere); pick it again to put it away
      window.ftAttach(ov); const fw0 = $$("ftWrap"), fb = ov.querySelector('[data-mlx="timer"]'); if (fw0) fw0.classList.add("mlhide");
      if (fb) fb.addEventListener("click", e => { e.stopPropagation(); const w = $$("ftWrap"); if (!w) return; const hide = !w.classList.contains("mlhide"); w.classList.toggle("mlhide", hide); fb.classList.toggle("on", !hide); if (!hide) { try { window.ftOpen && window.ftOpen(true); } catch {} } });
      return;
    }
    if (!document.getElementById("mlTimerCss")) { const st = document.createElement("style"); st.id = "mlTimerCss";
      st.textContent = ".ml-fab.t{top:10px;right:178px}.ml-fab.t.on{background:#7c3aed;opacity:1}.ml-fab.o{right:234px}"
        + ".ml-tm{position:absolute;z-index:5;left:50%;top:70px;transform:translateX(-50%);width:min(340px,calc(100% - 20px));background:#fff;color:#1f1147;border-radius:22px;box-shadow:0 12px 40px rgba(0,0,0,.5);overflow:hidden;font-family:system-ui,sans-serif;touch-action:none}.ml-tm[hidden]{display:none}"
        + ".ml-tm .h{display:flex;align-items:center;justify-content:space-between;padding:10px 12px 0 16px;cursor:grab;font:800 14px system-ui;color:#6d28d9}.ml-tm .h button{width:34px;height:34px;border-radius:50%;border:0;background:#f1ecfd;color:#6d28d9;font:800 16px/1 system-ui;cursor:pointer}"
        + ".ml-tm .d{font:800 84px/1.05 ui-rounded,system-ui,sans-serif;font-variant-numeric:tabular-nums;text-align:center;padding:6px 8px 2px;letter-spacing:-2px}.ml-tm.low .d{color:#dc2626}.ml-tm.end .d{color:#dc2626;animation:mltm 1s infinite}"
        + ".ml-tm .bar{height:8px;margin:6px 18px 12px;border-radius:99px;background:#ece7fb;overflow:hidden}.ml-tm .bar i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#7c3aed,#06b6d4);border-radius:99px;transition:width .3s linear}"
        + ".ml-tm .r{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;padding:0 14px 12px}.ml-tm .r button{border:0;border-radius:999px;padding:11px 18px;font:800 16px system-ui;cursor:pointer;background:#f1ecfd;color:#5b21b6;min-height:44px}"
        + ".ml-tm .r .go{background:linear-gradient(135deg,#7c3aed,#4f46e5);color:#fff;min-width:110px}.ml-tm .r button.sel{outline:3px solid #7c3aed}.ml-tm .c{display:flex;gap:6px;justify-content:center;padding:0 14px 14px;align-items:center}.ml-tm .c input{width:70px;padding:9px;border-radius:12px;border:2px solid #d9cffa;font:700 16px system-ui;text-align:center}"
        + ".ml-tpill{position:absolute;z-index:5;left:50%;top:58px;transform:translateX(-50%);padding:8px 18px;border-radius:999px;background:#7c3aed;color:#fff;font:800 22px ui-rounded,system-ui;font-variant-numeric:tabular-nums;border:2px solid #fff;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.45)}.ml-tpill[hidden]{display:none}.ml-tpill.end{background:#dc2626;animation:mltm 1s infinite}@keyframes mltm{50%{opacity:.45}}@media (prefers-reduced-motion:reduce){.ml-tm.end .d,.ml-tpill.end{animation:none}}";
      document.head.appendChild(st); }
    const card = document.createElement("section"); card.className = "ml-tm"; card.hidden = true; card.setAttribute("aria-label", "Timer");
    card.innerHTML = `<div class="h" data-drag><span>⏱ Timer</span><button type="button" data-k="min" aria-label="Shrink the timer">–</button></div><div class="d" data-k="d">05:00</div><div class="bar"><i data-k="bar"></i></div>
      <div class="r"><button type="button" class="go" data-k="go">Start</button><button type="button" data-k="add">+1 min</button><button type="button" data-k="reset">Reset</button></div>
      <div class="r">${[1, 3, 5, 10, 15].map(m => `<button type="button" data-m="${m}"${m === 5 ? ' class="sel"' : ""}>${m} min</button>`).join("")}</div>
      <div class="c"><input type="number" min="1" max="180" inputmode="numeric" placeholder="min" data-k="cu" aria-label="Minutes"><button type="button" class="ml-tmset" data-k="set" style="border:0;border-radius:999px;padding:10px 16px;background:#f1ecfd;color:#5b21b6;font:800 15px system-ui;cursor:pointer">Set</button></div>`;
    const pill = document.createElement("button"); pill.type = "button"; pill.className = "ml-tpill"; pill.hidden = true; pill.setAttribute("aria-label", "Open the timer");
    ov.appendChild(card); ov.appendChild(pill);
    const $k = k => card.querySelector(`[data-k="${k}"]`), btn = ov.querySelector('[data-mlx="timer"]');
    let total = 300, left = 300, endAt = 0, run = false, tk = 0, done = false, shown = false;
    const fmt = n => { n = Math.max(0, Math.ceil(n)); return String(Math.floor(n / 60)).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0"); };
    const beep = () => { try { const A = new (window.AudioContext || window.webkitAudioContext)(); [0, .35, .7].forEach(t => { const o = A.createOscillator(), g = A.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(.0001, A.currentTime + t); g.gain.exponentialRampToValueAtTime(.4, A.currentTime + t + .03); g.gain.exponentialRampToValueAtTime(.0001, A.currentTime + t + .3); o.connect(g); g.connect(A.destination); o.start(A.currentTime + t); o.stop(A.currentTime + t + .32); }); } catch {} };
    const paint = () => { const t = fmt(left); $k("d").textContent = done ? "Time's up" : t; $k("d").style.fontSize = done ? "44px" : ""; $k("bar").style.width = (total ? 100 * left / total : 0) + "%"; card.classList.toggle("low", run && left <= 10 && !done); card.classList.toggle("end", done);
      $k("go").textContent = run ? "Pause" : done ? "Again" : "Start"; pill.textContent = done ? "Time's up" : t; pill.classList.toggle("end", done); pill.hidden = !(shown === false && (run || done)); btn.classList.toggle("on", run || done); };
    const stop = () => { run = false; clearInterval(tk); tk = 0; };
    const tick = () => { if (!ov.isConnected) return stop(); left = Math.max(0, (endAt - Date.now()) / 1000); if (left <= 0) { stop(); done = true; left = 0; beep(); if (shown === false) { shown = true; card.hidden = false; } } paint(); };
    const start = () => { if (done || left <= 0) { left = total; done = false; } run = true; endAt = Date.now() + left * 1000; clearInterval(tk); tk = setInterval(tick, 250); paint(); };
    const setMin = m => { m = Math.max(1, Math.min(180, Math.round(+m || 0))); if (!m) return; stop(); done = false; total = left = m * 60; card.querySelectorAll("[data-m]").forEach(x => x.classList.toggle("sel", +x.dataset.m === m)); paint(); };
    const open = v => { shown = v; card.hidden = !v; paint(); };
    btn.addEventListener("click", e => { e.stopPropagation(); open(card.hidden); });
    pill.addEventListener("click", e => { e.stopPropagation(); open(true); });
    card.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; e.stopPropagation(); const k = b.dataset.k;
      if (b.dataset.m) return setMin(b.dataset.m);
      if (k === "min") return open(false);
      if (k === "go") { if (run) { stop(); paint(); } else start(); }
      if (k === "add") { total += 60; left += 60; if (run) endAt += 60000; done = false; paint(); }
      if (k === "reset") { stop(); done = false; left = total; paint(); }
      if (k === "set") { const v = $k("cu").value; if (v) { setMin(v); $k("cu").value = ""; } } });
    let dr = null; card.querySelector("[data-drag]").addEventListener("pointerdown", e => { if (e.target.closest("button")) return; const r = card.getBoundingClientRect(), o = ov.getBoundingClientRect(); dr = { dx: e.clientX - r.left, dy: e.clientY - r.top, ox: o.left, oy: o.top }; card.style.transform = "none"; card.style.left = (r.left - o.left) + "px"; card.style.top = (r.top - o.top) + "px"; try { e.target.setPointerCapture(e.pointerId); } catch {} });
    card.addEventListener("pointermove", e => { if (!dr) return; card.style.left = Math.max(0, e.clientX - dr.ox - dr.dx) + "px"; card.style.top = Math.max(0, e.clientY - dr.oy - dr.dy) + "px"; });
    card.addEventListener("pointerup", () => { dr = null; }); paint();
  }
  function setupFloat() {
    fw = document.createElement("section"); fw.className = "ml-fw"; fw.hidden = true; fw.setAttribute("aria-label", "Random picker");
    ov.appendChild(fw);
    fw.addEventListener("click", e => {
      const b = e.target.closest("[data-f]"); if (!b) return; const a = b.dataset.f;
      if (a === "min") { fwOpen = false; fw.hidden = true; return; }
      if (a === "spin") spinF();
      if (a === "absent") { if (current) { const set = getPicked(rc); set.add(current.id); setPicked(rc, set); } spinF(); }
      if (a === "reset") { setPicked(rc, new Set()); fNote = "Everyone is back in the hat."; paintFloat(); }
      if (a === "award") { const st = allStudents().find(x => x.id === b.dataset.id); if (st) { try { giveEntry(st, { title: b.dataset.title, xp: +b.dataset.xp }); fNote = `${st.name}: +${b.dataset.xp} XP`; } catch { fNote = "Could not save."; } paintFloat(); } }
    });
    fw.addEventListener("change", e => { if (e.target.id === "mlRc") { rc = e.target.value; current = null; fNote = ""; paintFloat(); } });
    // drag the window by its title bar
    let d = null;
    fw.addEventListener("pointerdown", e => { const h = e.target.closest(".ml-fwh"); if (!h || e.target.closest("button,select")) return; const r = fw.getBoundingClientRect(), o = ov.getBoundingClientRect(); d = { dx: e.clientX - r.left, dy: e.clientY - r.top, ox: o.left, oy: o.top }; h.setPointerCapture(e.pointerId); h.style.cursor = "grabbing"; });
    fw.addEventListener("pointermove", e => { if (!d) return; const o = ov.getBoundingClientRect(), x = Math.min(Math.max(0, e.clientX - o.left - d.dx), o.width - 80), y = Math.min(Math.max(0, e.clientY - o.top - d.dy), o.height - 50); fw.style.left = x + "px"; fw.style.top = y + "px"; fw.style.right = "auto"; });
    const end = () => { if (!d) return; d = null; fw.querySelector(".ml-fwh").style.cursor = ""; try { localStorage.setItem("ml_fw_pos", JSON.stringify({ l: fw.style.left, t: fw.style.top })); } catch {} };
    fw.addEventListener("pointerup", end); fw.addEventListener("pointercancel", end);
  }
  let fNote = "";
  function placeFloat() {
    let pos = null; try { pos = JSON.parse(localStorage.getItem("ml_fw_pos") || "null"); } catch {}
    if (pos && pos.l && pos.t) { fw.style.left = pos.l; fw.style.top = pos.t; fw.style.right = "auto"; } else { fw.style.left = "96px"; fw.style.right = "auto"; fw.style.top = "70px"; }
  }
  function paintFloat(spinning) {
    if (!fw || fw.hidden) return;
    const list = inClass(rc).filter(x => !absent(x)), set = getPicked(rc);
    fw.innerHTML = `<div class="ml-fwh"><b>Pick a student</b><select id="mlRc" aria-label="Class">${classes().map(c => `<option${c === rc ? " selected" : ""}>${E(c)}</option>`).join("")}</select><button class="ml-t" type="button" data-f="min" aria-label="Minimise" title="Minimise">–</button></div>
      <div class="ml-fwb">${stageHTML(current, spinning)}
        ${current && !spinning && !(typeof readOnly !== "undefined" && readOnly) ? `<div class="pk-quick">${[0, 5].filter(i => POS()[i]).map(i => `<button class="plus" type="button" data-f="award" data-id="${E(current.id)}" data-title="${E(POS()[i].title)}" data-xp="${POS()[i].xp}">+${POS()[i].xp} ${E(POS()[i].title)}</button>`).join("")}</div>` : ""}
        <div class="ml-g" style="justify-content:center"><button class="primary" type="button" data-f="spin"${pickBusy ? " disabled" : ""}>${current ? "Pick again" : "Pick a student"}</button>${current && !pickBusy ? `<button class="ghost" type="button" data-f="absent">Absent, pick another</button>` : ""}</div>
        <small>${list.filter(s => set.has(s.id)).length} of ${list.length} have had a turn · <button class="ml-b s" type="button" data-f="reset">Reset turns</button></small><small role="status">${E(fNote)}</small></div>`;
  }
  async function spinF() {
    if (pickBusy) return; const list = inClass(rc).filter(x => !absent(x)); if (!list.length) { fNote = "No present students in " + rc + "."; return paintFloat(); }
    const set = getPicked(rc); let pool = list.filter(s => !set.has(s.id) && (!current || list.length < 2 || s.id !== current.id));
    if (!pool.length) { set.clear(); setPicked(rc, set); pool = list.filter(s => !current || list.length < 2 || s.id !== current.id); fNote = "Everyone had a turn. Starting again."; } else fNote = "";
    const win = pool[Math.floor(Math.random() * pool.length)];
    pickBusy = true; try { if (typeof audio === "function") audio(); } catch {}
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches, steps = reduce ? 3 : 20; let prev = null;
    for (let i = 0; i < steps; i++) {
      const last = i === steps - 1; let s2 = last ? win : list[Math.floor(Math.random() * list.length)];
      if (!last && list.length > 1) while (s2 === prev) s2 = list[Math.floor(Math.random() * list.length)];
      prev = s2; current = s2; paintFloat(!last);
      try { if (!last && typeof sndMode !== "undefined" && sndMode !== "off") tone(660 + (i % 2) * 140, 0, 0.045, "square", 0.04); } catch {}
      if (!last) await sleep(reduce ? 220 : 40 + Math.pow(i / steps, 2.6) * 380);
    }
    set.add(win.id); setPicked(rc, set); pickBusy = false;
    try { if (typeof sndMode !== "undefined" && sndMode !== "off") { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, k) => tone(f, k * 0.07, 0.4, "triangle", 0.22)); if (sndMode === "voice" && typeof speak === "function") setTimeout(() => speak(fn(win.name) + "!"), 450); } } catch {}
    paintFloat(false);
  }
  document.addEventListener("fullscreenchange", () => { /* the overlay stays; the fullscreen button comes back */ });
})();
