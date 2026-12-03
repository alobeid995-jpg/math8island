// KO Calc Pro as a docked panel: it sticks to the right, left or bottom edge with rounded outer corners.
// The panel and its iframe are made once and only hidden when minimized, so the numbers stay.
let box = null, side = "r", off = 0;
const BW = 340, bh = () => Math.min(Math.round(innerHeight * .52), 430);
function apply() {
  if (!box) return;
  const r = "18px", s = box.style;
  s.top = s.bottom = s.left = s.right = s.width = s.height = s.transform = s.borderRadius = "";
  if (side === "b") { s.bottom = off + "px"; s.left = "50%"; s.transform = "translateX(-50%)"; s.width = "min(560px,96vw)"; s.height = bh() + "px"; s.borderRadius = r + " " + r + " 0 0"; }
  else { s.top = "50%"; s.transform = "translateY(-50%)"; s.width = "min(" + BW + "px,94vw)"; s.height = "min(620px,92dvh)"; s[side === "l" ? "left" : "right"] = off + "px"; s.borderRadius = side === "l" ? "0 " + r + " " + r + " 0" : r + " 0 0 " + r; }
}
const fsEl = () => { const f = document.fullscreenElement || document.webkitFullscreenElement; return f && f.tagName !== "IFRAME" ? f : document.body; };
function host() { if (box && box.parentNode !== fsEl()) fsEl().appendChild(box); }
function make() {
  box = document.createElement("div"); box.id = "kcPanel"; box.hidden = true; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Calculator");
  box.style.cssText = "position:fixed;z-index:2147483000;display:flex;flex-direction:column;overflow:hidden;background:#0d1117;box-shadow:0 10px 36px rgba(0,0,0,.5)";
  box.innerHTML = '<div style="display:flex;align-items:center;justify-content:space-between;padding:6px 8px 6px 14px;background:#1a2029;color:#fff;font:700 14px system-ui"><span>Calculator</span><button type="button" aria-label="Minimize the calculator" style="width:34px;height:30px;border:0;border-radius:8px;background:#3a4352;color:#fff;font:700 18px/1 system-ui;cursor:pointer">–</button></div><iframe src="kocalc.html" title="Calculator" style="flex:1;width:100%;border:0"></iframe>';
  box.querySelector("button").onclick = () => api.minimize();
  host();
}
const ping = v => document.dispatchEvent(new CustomEvent("kcstate", { detail: v }));
const api = {
  open(sd, of) { if (!box) make(); side = sd || "r"; off = of || 0; host(); apply(); box.hidden = false; ping(true); },
  minimize() { if (box) box.hidden = true; ping(false); },
  toggle(sd, of) { if (!box || box.hidden) api.open(sd, of); else api.minimize(); },
  place(of) { off = of || 0; apply(); },
  isOpen: () => !!box && !box.hidden,
  side: () => side,
  extent: sd => (!box || box.hidden || sd !== side) ? 0 : (sd === "b" ? bh() : Math.min(BW, innerWidth * .94))
};
// In full screen only the full-screen element and what is inside it is drawn, so the panel moves in there and back out again.
document.addEventListener("fullscreenchange", host); document.addEventListener("webkitfullscreenchange", host);
addEventListener("resize", apply);
window.KOCalcPanel = api;
export default api;
