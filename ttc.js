// TIMES TABLE CENTER: for ESU students. Pick a times table (1 to 12), then pick a game. Every table has 6 games, one of them a multiple-choice quiz.
// Everything runs on this page (no network). Stars are kept on this device only.
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const rnd = n => Math.floor(Math.random() * n);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const KEY = "ttc-stars-v1";
const stars = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; } };
const giveStars = (t, g, n) => { try { const s = stars(), k = t + "-" + g; s[k] = Math.max(s[k] || 0, n); localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };
const starsFor = (r, total) => (r >= total ? 3 : r >= total * 0.7 ? 2 : r >= total * 0.4 ? 1 : 0);
const starTxt = n => "★".repeat(n) + "☆".repeat(3 - n);

const GAMES = [
  { id: "quiz", ic: "✅", name: "Quiz", sub: "Pick the right answer" },
  { id: "rush", ic: "⚡", name: "Speed Rush", sub: "60 seconds. How many?" },
  { id: "pop", ic: "🎈", name: "Balloon Pop", sub: "Pop the right balloons" },
  { id: "match", ic: "🃏", name: "Memory Match", sub: "Find the pairs" },
  { id: "gap", ic: "❓", name: "Missing Number", sub: "Fill the gap" },
  { id: "skip", ic: "🐸", name: "Frog Jumps", sub: "Count in steps" }
];

let ov = null, tbl = 0, timers = [];
const later = (f, ms) => { const t = setTimeout(f, ms); timers.push(t); return t; };
const every = (f, ms) => { const t = setInterval(f, ms); timers.push(t); return t; };
const clearAll = () => { timers.forEach(t => { clearTimeout(t); clearInterval(t); }); timers = []; };

function css() {
  if (document.getElementById("ttcCss")) return;
  const s = document.createElement("style"); s.id = "ttcCss";
  s.textContent = `#ttc{position:fixed;inset:0;z-index:9000;background:linear-gradient(160deg,#fff6d8,#e6f3ff 55%,#f1e6ff);overflow:auto;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#17325f;-webkit-tap-highlight-color:transparent}
#ttc *{box-sizing:border-box}#ttc .tt-in{max-width:760px;margin:0 auto;padding:14px 14px 40px}
#ttc .tt-top{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}
#ttc h2{margin:0;font-size:26px;letter-spacing:.5px}#ttc h3{margin:6px 0 10px;font-size:22px}
#ttc button{font:inherit;cursor:pointer;border:0}
#ttc .tt-x{background:#fff;border:2px solid #17325f;color:#17325f;border-radius:14px;padding:10px 16px;font-weight:800;min-height:48px}
#ttc .tt-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
#ttc .tt-n{background:#fff;border:3px solid #ffb703;border-radius:20px;min-height:84px;font-size:34px;font-weight:900;color:#17325f;box-shadow:0 4px 0 #e09b00;position:relative}
#ttc .tt-n small{display:block;font-size:13px;color:#e09b00;letter-spacing:2px;font-weight:800}
#ttc .tt-n:active{transform:translateY(3px);box-shadow:0 1px 0 #e09b00}
#ttc .tt-gs{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}
#ttc .tt-g{background:#fff;border:3px solid #3a86ff;border-radius:20px;padding:16px 10px;min-height:120px;text-align:center;box-shadow:0 4px 0 #2b6ad1;color:#17325f}
#ttc .tt-g b{display:block;font-size:20px;margin:4px 0}#ttc .tt-g span{font-size:34px}#ttc .tt-g small{display:block;color:#51658a;font-size:14px}#ttc .tt-g i{display:block;color:#f4a100;font-style:normal;font-size:20px;margin-top:4px}
#ttc .tt-big{font-size:46px;font-weight:900;text-align:center;margin:10px 0 16px;color:#17325f}
#ttc .tt-opts{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}
#ttc .tt-o{background:#fff;border:3px solid #3a86ff;border-radius:18px;min-height:78px;font-size:34px;font-weight:900;color:#17325f;box-shadow:0 4px 0 #2b6ad1}
#ttc .tt-o.ok{background:#c8f7d4;border-color:#12a150;box-shadow:0 4px 0 #0c7a3b}#ttc .tt-o.no{background:#ffd9d9;border-color:#e03131;box-shadow:0 4px 0 #a82424}
#ttc .tt-bar{height:14px;border-radius:99px;background:#dfe9fb;overflow:hidden;margin:6px 0 12px}#ttc .tt-bar i{display:block;height:100%;background:#12a150;transition:width .25s}
#ttc .tt-hud{display:flex;justify-content:space-between;font-weight:800;font-size:18px;margin-bottom:4px}
#ttc .tt-fb{min-height:34px;text-align:center;font-size:22px;font-weight:800;margin-top:10px}
#ttc .tt-end{background:#fff;border-radius:24px;padding:24px 16px;text-align:center;border:3px solid #12a150}
#ttc .tt-end .st{font-size:54px;color:#f4a100;letter-spacing:6px}#ttc .tt-end p{font-size:22px;margin:8px 0}
#ttc .tt-row{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:12px}
#ttc .tt-b{background:#3a86ff;color:#fff;border-radius:16px;padding:14px 22px;font-weight:800;font-size:20px;min-height:54px;box-shadow:0 4px 0 #2b6ad1}
#ttc .tt-b.g{background:#fff;color:#17325f;border:2px solid #17325f;box-shadow:none}
#ttc .tt-sky{position:relative;height:420px;border-radius:22px;background:linear-gradient(#bfe6ff,#e9f7ff);overflow:hidden;border:3px solid #3a86ff;touch-action:manipulation}
#ttc .tt-bal{position:absolute;width:76px;height:92px;border-radius:50% 50% 46% 46%;display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:900;color:#fff;text-shadow:0 2px 0 rgba(0,0,0,.25);box-shadow:inset -8px -8px 0 rgba(0,0,0,.12)}
#ttc .tt-cards{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
#ttc .tt-c{min-height:84px;border-radius:16px;background:#3a86ff;color:#fff;font-size:26px;font-weight:900;box-shadow:0 4px 0 #2b6ad1;padding:4px}
#ttc .tt-c.up{background:#fff;color:#17325f;border:3px solid #3a86ff;box-shadow:none;font-size:22px}#ttc .tt-c.done{background:#c8f7d4;color:#0c7a3b;border:3px solid #12a150;box-shadow:none;font-size:22px}
#ttc .tt-seq{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:8px 0 18px}
#ttc .tt-pad{width:70px;height:70px;border-radius:50%;background:#fff;border:3px solid #3a86ff;display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:900}
#ttc .tt-pad.q{background:#fff3bf;border-color:#f4a100}#ttc .tt-pad.f{background:#c8f7d4;border-color:#12a150}
@media(max-width:480px){#ttc .tt-grid{grid-template-columns:repeat(3,1fr)}#ttc .tt-big{font-size:38px}#ttc .tt-pad{width:58px;height:58px;font-size:22px}}`;
  document.head.appendChild(s);
}

function shell(inner) { ov.innerHTML = `<div class="tt-in">${inner}</div>`; }
function top(title, back) { return `<div class="tt-top"><h2>${esc(title)}</h2>${back ? `<button class="tt-x" data-t="${back}">← Back</button>` : `<button class="tt-x" data-t="close">✕ Close</button>`}</div>`; }

function pickTable() {
  clearAll(); const st = stars();
  shell(top("TIMES TABLE CENTER") + `<p style="font-size:20px;margin:0 0 12px">Pick a times table.</p><div class="tt-grid">${Array.from({ length: 12 }, (_, i) => i + 1).map(n => { const got = GAMES.reduce((a, g) => a + (st[n + "-" + g.id] || 0), 0); return `<button class="tt-n" data-t="table" data-n="${n}">${n}<small>${got ? "★ " + got : "× " + n}</small></button>`; }).join("")}</div>`);
}
function pickGame() {
  clearAll(); const st = stars();
  shell(top("Table of " + tbl, "tables") + `<p style="font-size:20px;margin:0 0 12px">Pick a game.</p><div class="tt-gs">${GAMES.map(g => `<button class="tt-g" data-t="game" data-g="${g.id}"><span>${g.ic}</span><b>${g.name}</b><small>${g.sub}</small><i>${starTxt(st[tbl + "-" + g.id] || 0)}</i></button>`).join("")}</div>`);
}
function ending(g, r, total, extra) {
  clearAll(); const n = starsFor(r, total); giveStars(tbl, g, n);
  const msg = n === 3 ? "Amazing! 🎉" : n === 2 ? "Great job! 👏" : n === 1 ? "Good try! Keep going 💪" : "Let us try again 🙂";
  shell(top("Table of " + tbl) + `<div class="tt-end"><div class="st">${starTxt(n)}</div><p><b>${msg}</b></p><p>${esc(extra || r + " out of " + total)}</p><div class="tt-row"><button class="tt-b" data-t="game" data-g="${g}">Play again</button><button class="tt-b g" data-t="games">Other games</button></div></div>`);
}

/* a question about the table: "7 × 3" with the correct product */
const prod = () => { const m = 1 + rnd(12); return { a: tbl, b: m, p: tbl * m }; };
function wrongs(p, k = 3) {
  const s = new Set(); const near = [p - tbl, p + tbl, p - 1, p + 1, p + 2, p - 2, p + 10, p - 10, tbl * (1 + rnd(12)), (tbl + 1) * (1 + rnd(12))];
  for (const v of shuffle(near)) { if (v > 0 && v !== p) s.add(v); if (s.size >= k) break; }
  while (s.size < k) { const v = 1 + rnd(Math.max(30, p + 12)); if (v !== p) s.add(v); }
  return [...s];
}

/* 1. QUIZ: 10 multiple-choice questions, one at a time */
function quiz() {
  const total = 10; let i = 0, right = 0; const used = new Set();
  const next = () => {
    if (i >= total) return ending("quiz", right, total);
    let q; do { q = prod(); } while (used.has(q.b) && used.size < 12); used.add(q.b);
    const opts = shuffle([q.p, ...wrongs(q.p)]);
    shell(top("Quiz · Table of " + tbl, "games") + `<div class="tt-hud"><span>Question ${i + 1} of ${total}</span><span>⭐ ${right}</span></div><div class="tt-bar"><i style="width:${i / total * 100}%"></i></div>
      <div class="tt-big">${q.a} × ${q.b} = ?</div><div class="tt-opts">${opts.map(o => `<button class="tt-o" data-o="${o}">${o}</button>`).join("")}</div><div class="tt-fb" id="ttFb"></div>`);
    let lock = false;
    ov.querySelectorAll(".tt-o").forEach(b => b.onclick = () => {
      if (lock) return; const ok = +b.dataset.o === q.p;
      if (ok) { lock = true; right++; b.classList.add("ok"); ov.querySelector("#ttFb").textContent = "✔ Yes! " + q.a + " × " + q.b + " = " + q.p; i++; later(next, 900); }
      else { b.classList.add("no"); b.disabled = true; ov.querySelector("#ttFb").textContent = "Try again 🙂"; }   // a wrong tap never ends the question: the student tries again
    });
  };
  next();
}

/* 2. SPEED RUSH: 60 seconds, as many as possible */
function rush() {
  let left = 60, right = 0, tries = 0, q = null, lock = false;
  const draw = () => {
    q = prod(); const opts = shuffle([q.p, ...wrongs(q.p, 2)]); lock = false;
    ov.querySelector("#ttQ").textContent = q.a + " × " + q.b + " = ?";
    ov.querySelector("#ttO").innerHTML = opts.map(o => `<button class="tt-o" data-o="${o}">${o}</button>`).join("");
    ov.querySelectorAll("#ttO .tt-o").forEach(b => b.onclick = () => {
      if (lock) return; lock = true; tries++; const ok = +b.dataset.o === q.p; if (ok) right++;
      b.classList.add(ok ? "ok" : "no"); ov.querySelector("#ttFb").textContent = ok ? "✔" : "✘ " + q.a + " × " + q.b + " = " + q.p; later(draw, ok ? 250 : 800);
    });
  };
  shell(top("Speed Rush · Table of " + tbl, "games") + `<div class="tt-hud"><span id="ttT">⏱ 60</span><span id="ttS">⭐ 0</span></div><div class="tt-bar"><i id="ttB" style="width:100%"></i></div><div class="tt-big" id="ttQ"></div><div class="tt-opts" id="ttO" style="grid-template-columns:repeat(3,1fr)"></div><div class="tt-fb" id="ttFb"></div>`);
  draw();
  every(() => { left--; const t = ov.querySelector("#ttT"); if (!t) return; t.textContent = "⏱ " + left; ov.querySelector("#ttS").textContent = "⭐ " + right; ov.querySelector("#ttB").style.width = left / 60 * 100 + "%"; if (left <= 0) ending("rush", right, 12, right + " correct in 60 seconds"); }, 1000);
}

/* 3. BALLOON POP: balloons float up; pop only the ones that are in the table */
function pop() {
  const goal = 10; let hit = 0, miss = 0; const cols = ["#e63946", "#3a86ff", "#12a150", "#f4a100", "#9b5de5", "#ef476f"];
  shell(top("Balloon Pop · Table of " + tbl, "games") + `<p style="font-size:20px;margin:0 0 6px">Pop the balloons that are in the <b>${tbl} times table</b>.</p><div class="tt-hud"><span id="ttS">🎈 0 of ${goal}</span><span id="ttM"></span></div><div class="tt-sky" id="ttSky"></div>`);
  const sky = ov.querySelector("#ttSky");
  const spawn = () => {
    if (!sky.isConnected) return; const inT = rnd(10) < 5, m = 1 + rnd(12); let v = tbl * m;
    if (!inT) { v = wrongs(v, 1)[0]; if (v % tbl === 0) v += 1; }
    const b = document.createElement("button"); b.className = "tt-bal"; b.textContent = v; b.style.background = cols[rnd(cols.length)];
    const w = sky.clientWidth || 320; b.style.left = rnd(Math.max(1, w - 80)) + "px"; b.style.top = (sky.clientHeight || 420) + "px";
    sky.appendChild(b); const dur = 7000 + rnd(2500), t0 = performance.now(), H = sky.clientHeight || 420;
    const step = now => { if (!b.isConnected) return; const k = (now - t0) / dur; if (k >= 1) { b.remove(); return; } b.style.top = H - k * (H + 100) + "px"; requestAnimationFrame(step); };
    requestAnimationFrame(step);
    b.onclick = () => {
      const ok = v % tbl === 0 && v / tbl <= 12; b.remove();
      if (ok) { hit++; ov.querySelector("#ttS").textContent = "🎈 " + hit + " of " + goal; if (hit >= goal) ending("pop", Math.max(0, goal - miss), goal, "You popped " + goal + " with " + miss + " mistake(s)"); }
      else { miss++; ov.querySelector("#ttM").textContent = "Oops! " + v + " is not in the table"; later(() => { const m2 = ov.querySelector("#ttM"); if (m2) m2.textContent = ""; }, 1200); }
    };
  };
  spawn(); every(spawn, 1100);
}

/* 4. MEMORY MATCH: "3 × 4" with "12" */
function match() {
  const ms = shuffle(Array.from({ length: 12 }, (_, i) => i + 1)).slice(0, 6);
  const cards = shuffle(ms.flatMap(m => [{ k: m, t: tbl + " × " + m }, { k: m, t: String(tbl * m) }]).map((c, id) => ({ ...c, id })));
  let first = null, lock = false, found = 0, flips = 0;
  shell(top("Memory Match · Table of " + tbl, "games") + `<p style="font-size:20px;margin:0 0 8px">Match the sum with its answer.</p><div class="tt-cards">${cards.map(c => `<button class="tt-c" data-id="${c.id}">?</button>`).join("")}</div><div class="tt-fb" id="ttFb"></div>`);
  ov.querySelectorAll(".tt-c").forEach(b => b.onclick = () => {
    if (lock || b.classList.contains("done") || b === first) return; const c = cards[+b.dataset.id]; b.textContent = c.t; b.classList.add("up");
    if (!first) { first = b; return; }
    flips++; const c0 = cards[+first.dataset.id];
    if (c0.k === c.k) { first.classList.replace("up", "done"); b.classList.replace("up", "done"); first = null; found++; if (found === 6) later(() => ending("match", flips <= 8 ? 6 : flips <= 12 ? 5 : 3, 6, "Done in " + flips + " tries"), 700); }
    else { lock = true; later(() => { first.classList.remove("up"); first.textContent = "?"; b.classList.remove("up"); b.textContent = "?"; first = null; lock = false; }, 900); }
  });
}

/* 5. MISSING NUMBER: tbl × ? = answer */
function gap() {
  const total = 8; let i = 0, right = 0;
  const next = () => {
    if (i >= total) return ending("gap", right, total);
    const m = 1 + rnd(12), p = tbl * m, set = new Set([m]);
    for (const x of shuffle([m - 1, m + 1, m + 2, m - 2])) { if (x > 0 && set.size < 4) set.add(x); }
    while (set.size < 4) set.add(1 + rnd(12));
    const o2 = shuffle([...set]);
    shell(top("Missing Number · Table of " + tbl, "games") + `<div class="tt-hud"><span>${i + 1} of ${total}</span><span>⭐ ${right}</span></div><div class="tt-bar"><i style="width:${i / total * 100}%"></i></div><div class="tt-big">${tbl} × <span style="display:inline-block;min-width:60px;border-bottom:5px solid #f4a100">?</span> = ${p}</div><div class="tt-opts">${o2.map(o => `<button class="tt-o" data-o="${o}">${o}</button>`).join("")}</div><div class="tt-fb" id="ttFb"></div>`);
    let lock = false;
    ov.querySelectorAll(".tt-o").forEach(b => b.onclick = () => {
      if (lock) return; if (+b.dataset.o === m) { lock = true; right++; b.classList.add("ok"); ov.querySelector("#ttFb").textContent = "✔ " + tbl + " × " + m + " = " + p; i++; later(next, 900); }
      else { b.classList.add("no"); b.disabled = true; ov.querySelector("#ttFb").textContent = "Try again 🙂"; }
    });
  };
  next();
}

/* 6. FROG JUMPS: count in steps of the table (3, 6, 9, ...) and fill the lily pad */
function skip() {
  const total = 6; let i = 0, right = 0;
  const next = () => {
    if (i >= total) return ending("skip", right, total);
    const start = rnd(4), len = 5, hide = 1 + rnd(len - 1), seq = Array.from({ length: len }, (_, k) => tbl * (start + k + 1)), ans = seq[hide];
    const opts = shuffle([ans, ...wrongs(ans)]);
    shell(top("Frog Jumps · Table of " + tbl, "games") + `<div class="tt-hud"><span>${i + 1} of ${total}</span><span>⭐ ${right}</span></div><div class="tt-bar"><i style="width:${i / total * 100}%"></i></div><p style="font-size:20px;text-align:center;margin:6px 0">🐸 The frog jumps ${tbl} each time. What number is missing?</p><div class="tt-seq">${seq.map((v, k) => `<div class="tt-pad${k === hide ? " q" : ""}" id="${k === hide ? "ttPad" : ""}">${k === hide ? "?" : v}</div>`).join("")}</div><div class="tt-opts">${opts.map(o => `<button class="tt-o" data-o="${o}">${o}</button>`).join("")}</div><div class="tt-fb" id="ttFb"></div>`);
    let lock = false;
    ov.querySelectorAll(".tt-o").forEach(b => b.onclick = () => {
      if (lock) return; if (+b.dataset.o === ans) { lock = true; right++; b.classList.add("ok"); const p = ov.querySelector("#ttPad"); p.textContent = ans; p.classList.replace("q", "f"); ov.querySelector("#ttFb").textContent = "✔ Great jump!"; i++; later(next, 1000); }
      else { b.classList.add("no"); b.disabled = true; ov.querySelector("#ttFb").textContent = "Try again 🙂"; }
    });
  };
  next();
}

const RUN = { quiz, rush, pop, match, gap, skip };
export function openTTC() {
  css(); if (ov) ov.remove(); ov = document.createElement("div"); ov.id = "ttc"; document.body.appendChild(ov); document.body.classList.add("wk-noscroll");
  ov.addEventListener("click", e => {
    const b = e.target.closest("[data-t]"); if (!b) return; const a = b.dataset.t;
    if (a === "close") { clearAll(); ov.remove(); ov = null; document.body.classList.remove("wk-noscroll"); }
    else if (a === "tables") pickTable();
    else if (a === "table") { tbl = +b.dataset.n; pickGame(); }
    else if (a === "games") pickGame();
    else if (a === "game") { clearAll(); RUN[b.dataset.g](); }
  });
  pickTable();
}
