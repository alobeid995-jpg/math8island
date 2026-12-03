// KO Calc Pro as a drawer: it slides in from the edge you ask for (r = right, l = left, b = bottom) and slides back out smoothly.
// The panel and its iframe are made once and only moved out of sight when minimized, so the numbers stay.
let box = null, openNow = false, hideT = 0;
const MS = 300;
const POS = {
  r: { pos: "right:0;top:50%;width:min(290px,92vw);height:min(500px,86dvh);border-radius:18px 0 0 18px;", out: "translate(105%,-50%)", on: "translate(0,-50%)" },
  l: { pos: "left:0;top:50%;width:min(290px,92vw);height:min(500px,86dvh);border-radius:0 18px 18px 0;", out: "translate(-105%,-50%)", on: "translate(0,-50%)" },
  b: { pos: "left:50%;bottom:0;width:min(310px,96vw);height:min(460px,80dvh);border-radius:18px 18px 0 0;", out: "translate(-50%,105%)", on: "translate(-50%,0)" }
};
function make() {
  box = document.createElement("div"); box.id = "kcPanel"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Calculator");
  box.innerHTML = '<div style="display:flex;align-items:center;justify-content:space-between;padding:6px 8px 6px 14px;background:#1a2029;color:#fff;font:700 14px system-ui"><span>Calculator</span><button type="button" aria-label="Close the calculator" style="width:34px;height:30px;border:0;border-radius:8px;background:#3a4352;color:#fff;font:700 18px/1 system-ui;cursor:pointer">–</button></div><iframe src="kocalc.html" title="Calculator" style="flex:1;width:100%;border:0"></iframe>';
  box.querySelector("button").onclick = () => api.minimize();
  document.body.appendChild(box); place("r", false);
}
function place(side, shown) {
  const p = POS[side] || POS.r; box.dataset.side = side;
  box.style.cssText = "position:fixed;z-index:2147483000;display:flex;flex-direction:column;overflow:hidden;background:#0d1117;box-shadow:0 14px 44px rgba(0,0,0,.55);will-change:transform;" + p.pos
    + "transition:none;transform:" + (shown ? p.on : p.out) + ";visibility:" + (shown ? "visible" : "hidden") + ";";
}
const api = {
  open(side) {
    side = POS[side] ? side : "r"; clearTimeout(hideT);
    if (!box) make();
    if (box.dataset.side !== side) { place(side, false); void box.offsetWidth; }
    box.style.visibility = "visible"; void box.offsetWidth;
    box.style.transition = `transform ${MS}ms cubic-bezier(.22,.8,.3,1)`; box.style.transform = POS[side].on;
    openNow = true; document.dispatchEvent(new CustomEvent("kcstate", { detail: true }));
  },
  minimize() {
    if (!box) return; const p = POS[box.dataset.side] || POS.r; openNow = false;
    box.style.transition = `transform ${MS}ms cubic-bezier(.5,0,.75,.3)`; box.style.transform = p.out;
    clearTimeout(hideT); hideT = setTimeout(() => { if (!openNow) box.style.visibility = "hidden"; }, MS + 30);
    document.dispatchEvent(new CustomEvent("kcstate", { detail: false }));
  },
  toggle(side) { if (openNow && box && box.dataset.side === (POS[side] ? side : "r")) api.minimize(); else api.open(side); },
  isOpen: () => openNow
};
window.KOCalcPanel = api;
export default api;
