// KO Calc Pro in a floating panel. The panel and its iframe are made once and only hidden when minimized, so the numbers stay.
let box = null;
function make(side) {
  box = document.createElement("div"); box.id = "kcPanel"; box.hidden = true; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Calculator");
  box.style.cssText = "position:fixed;z-index:2147483000;top:50%;transform:translateY(-50%);" + (side === "l" ? "left:12px;" : "right:12px;") + "width:min(340px,94vw);height:min(620px,92dvh);display:flex;flex-direction:column;border-radius:18px;overflow:hidden;background:#0d1117;box-shadow:0 14px 44px rgba(0,0,0,.55)";
  box.innerHTML = '<div style="display:flex;align-items:center;justify-content:space-between;padding:6px 8px 6px 14px;background:#1a2029;color:#fff;font:700 14px system-ui"><span>Calculator</span><button type="button" aria-label="Minimize the calculator" style="width:34px;height:30px;border:0;border-radius:8px;background:#3a4352;color:#fff;font:700 18px/1 system-ui;cursor:pointer">–</button></div><iframe src="kocalc.html" title="Calculator" style="flex:1;width:100%;border:0"></iframe>';
  box.querySelector("button").onclick = () => api.minimize();
  document.body.appendChild(box);
}
const api = {
  open(side) { if (!box) make(side); box.hidden = false; document.dispatchEvent(new CustomEvent("kcstate", { detail: true })); },
  minimize() { if (box) box.hidden = true; document.dispatchEvent(new CustomEvent("kcstate", { detail: false })); },
  toggle(side) { if (!box || box.hidden) api.open(side); else api.minimize(); },
  isOpen: () => !!box && !box.hidden
};
// In full screen only the full-screen element and what is inside it is drawn, so the panel moves in there and back out again.
document.addEventListener("fullscreenchange", () => { if (box) (document.fullscreenElement && document.fullscreenElement.tagName !== "IFRAME" ? document.fullscreenElement : document.body).appendChild(box); });
window.KOCalcPanel = api;
export default api;
