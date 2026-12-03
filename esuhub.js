// ESU tab: everything made for the ESU classes lives here, apart from the normal lists.
import { openWork } from "./teacherwork.js?v=1203m";
import { openLiveWs } from "./liveteacher.js?v=1203m";
let modal = null;
function ui() {
  if (modal) return;
  modal = document.createElement("div"); modal.className = "modal"; modal.id = "esuModal"; modal.hidden = true;
  modal.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-label="ESU" style="width:min(560px,100%)"><h3>ESU</h3><p style="margin:4px 0 10px">Work for your ESU classes. It stays here and never mixes with the normal lists. To choose the students, make a class an ESU class from My classes, then pick that class when you send the work.</p>'
    + '<div style="display:grid;gap:8px">'
    + '<button class="primary" type="button" data-esu="new">＋ New worksheet or test</button>'
    + '<button class="ghost" type="button" data-esu="work">Worksheets and tests</button>'
    + '<button class="ghost" type="button" data-esu="graded">Graded worksheets</button>'
    + '<button class="ghost" type="button" data-esu="live">Interactive lessons, games and HTML worksheets</button></div>'
    + '<div class="sbtns"><button class="ghost" type="button" data-esu="close">Close</button></div></div>';
  document.body.appendChild(modal);
  modal.addEventListener("click", e => {
    if (e.target === modal) { modal.hidden = true; return; }
    const b = e.target.closest("[data-esu]"); if (!b) return; const a = b.dataset.esu; modal.hidden = true;
    if (a === "new") openWork("new", true); else if (a === "work") openWork("", true); else if (a === "graded") openWork("graded", true); else if (a === "live") openLiveWs(true);
  });
}
export function openEsu() { ui(); modal.hidden = false; }
