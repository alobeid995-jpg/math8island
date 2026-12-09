// "My profile" for a teacher: a photo instead of the initials, and the login email that password-reset links go to.
// The photo is made small here (256 px square JPEG) and kept in the teacher's own settings, so no storage service is needed.
import { auth, getDoc, setDoc, bdoc, changeEmail, resetPassword } from "./fb.js?v=1208k";

const $ = id => document.getElementById(id);
const E = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export async function saveProfile(patch) {
  let old = {};
  try { const s = await getDoc(bdoc("settings", "profile")); if (s.exists()) old = s.data() || {}; } catch (e) { /* first time */ }
  await setDoc(bdoc("settings", "profile"), { ...old, ...patch });
}

async function squareJpeg(file) {
  let src, url = "";
  try { src = await createImageBitmap(file); }
  catch (e) { url = URL.createObjectURL(file); src = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("This file is not a picture I can read.")); i.src = url; }); }
  const w = src.width || src.naturalWidth, h = src.height || src.naturalHeight, s = Math.min(w, h), N = 256;
  const c = document.createElement("canvas"); c.width = c.height = N;
  c.getContext("2d").drawImage(src, (w - s) / 2, (h - s) / 2, s, s, 0, 0, N, N);
  if (url) URL.revokeObjectURL(url);
  let q = 0.85, out = c.toDataURL("image/jpeg", q);
  while (out.length > 60000 && q > 0.4) { q -= 0.15; out = c.toDataURL("image/jpeg", q); }
  return out;
}

function css() {
  if ($("pfCss")) return;
  const s = document.createElement("style"); s.id = "pfCss";
  s.textContent = `#pfModal .sheet{max-width:520px;width:min(520px,94vw);max-height:90vh;overflow:auto}
.pf-top{display:flex;align-items:center;gap:16px;margin:6px 0 4px}
.pf-pic{width:96px;height:96px;border-radius:50%;background:#f6b91c;color:#0c2a5e;display:grid;place-items:center;font:700 30px var(--f-display,system-ui);overflow:hidden;flex:none}
.pf-pic img{width:100%;height:100%;object-fit:cover;display:block}
.pf-acts{display:flex;flex-wrap:wrap;gap:8px}
.pf-sec{border-top:1px solid #e3ebf8;margin-top:16px;padding-top:14px}
.pf-sec h3{margin:0 0 6px;font:700 16px var(--f-body,system-ui);color:#0c2a5e}
.pf-sec p{margin:4px 0 8px;color:#4b5d7e;font-size:14px;line-height:1.45}
.pf-sec input[type=email],.pf-sec input[type=password]{width:100%;box-sizing:border-box;padding:10px 12px;border:1.5px solid #d6e2f6;border-radius:10px;margin:4px 0 8px;font:inherit}
.pf-msg{min-height:1.3em;font-weight:600;color:#0b7a55;font-size:14px}.pf-msg.bad{color:#b3261e}`;
  document.head.appendChild(s);
}

export function openProfile() {
  css();
  let m = $("pfModal");
  if (!m) {
    m = document.createElement("div"); m.className = "modal"; m.id = "pfModal"; m.hidden = true;
    m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="pfT"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><h2 id="pfT" style="margin:0">My profile</h2><button class="ghost small" type="button" data-x aria-label="Close">Close</button></div><div id="pfBody"></div></div>`;
    m.addEventListener("click", e => { if (e.target === m || e.target.closest("[data-x]")) m.hidden = true; });
    document.body.appendChild(m);
  }
  m.hidden = false; paint();
}

function initials() {
  const n = (typeof TNAME !== "undefined" && TNAME) || "Teacher";
  return n.replace(/^(mr|ms|mrs|miss)\.?\s+/i, "").split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase() || "T";
}
const refresh = () => { try { window.render(); } catch (e) { /* menu repaints on the next change */ } };

function paint(msg, bad, where) {
  const b = $("pfBody"), u = auth.currentUser, em = (u && u.email) || "", fake = /@math8island\.app$/i.test(em), photo = window.__tPhoto || "";
  b.innerHTML = `<div class="pf-top"><div class="pf-pic">${photo ? `<img alt="" src="${E(photo)}">` : E(initials())}</div>
    <div><div class="pf-acts"><button class="primary small" type="button" id="pfPick">${photo ? "Change photo" : "Upload photo"}</button>${photo ? '<button class="ghost small" type="button" id="pfDel">Remove</button>' : ""}</div>
    <p class="pf-msg${bad && where === "photo" ? " bad" : ""}" id="pfMsgP" role="status">${where === "photo" ? E(msg || "") : ""}</p></div></div>
    <input type="file" id="pfFile" accept="image/*" hidden>
    <div class="pf-sec"><h3>Login email</h3>
      <p>${fake ? "You log in with a username, so a password-reset link has nowhere to go. Add a real email below." : "You log in with <b>" + E(em) + "</b>. Password-reset links go to this address."}</p>
      ${fake ? "" : '<button class="ghost small" type="button" id="pfReset">Send me a password-reset link now</button>'}
      <p style="margin-top:12px">${fake ? "" : "To use a different email (for example if you lose access to this one), type it here. "}A confirmation link is sent to the new address. Once you open it, you log in with the new email and the old one stops working.</p>
      <label for="pfEm">New email</label><input id="pfEm" type="email" autocomplete="email" placeholder="name@example.com">
      <label for="pfPw">Your current password</label><input id="pfPw" type="password" autocomplete="current-password">
      <button class="primary small" type="button" id="pfSend">Send the confirmation link</button>
      <p class="pf-msg${bad && where === "email" ? " bad" : ""}" id="pfMsgE" role="status">${where === "email" ? E(msg || "") : ""}</p></div>`;
  $("pfPick").onclick = () => $("pfFile").click();
  $("pfFile").onchange = async e => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    $("pfMsgP").textContent = "Saving…"; $("pfMsgP").classList.remove("bad");
    try {
      if (!/^image\//.test(f.type)) throw new Error("Choose a picture file.");
      const url = await squareJpeg(f); await saveProfile({ photo: url }); window.__tPhoto = url; refresh(); paint("Photo saved.", false, "photo");
    } catch (er) { paint(String((er && er.message) || "Could not save the photo."), true, "photo"); }
  };
  const del = $("pfDel");
  if (del) del.onclick = async () => { try { await saveProfile({ photo: "" }); window.__tPhoto = ""; refresh(); paint("Photo removed.", false, "photo"); } catch (er) { paint("Could not remove it.", true, "photo"); } };
  const rs = $("pfReset");
  if (rs) rs.onclick = async () => { rs.disabled = true; try { await resetPassword(em); paint("A reset link was sent to " + em + ". Check the inbox and the spam folder.", false, "email"); } catch (er) { paint("Could not send it. Try again in a minute.", true, "email"); } };
  $("pfSend").onclick = async () => {
    const ne = $("pfEm").value.trim(), pw = $("pfPw").value;
    if (!/^\S+@\S+\.\S+$/.test(ne)) return paint("That does not look like an email address.", true, "email");
    if (!pw) return paint("Type your current password to confirm it is you.", true, "email");
    $("pfSend").disabled = true;
    try { await changeEmail(ne, pw); paint("Done. A link was sent to " + ne + ". Open it to confirm, then log in with that email.", false, "email"); }
    catch (er) { const c = (er && er.code) || ""; paint(/invalid-credential|wrong-password/.test(c) ? "The password is not right." : c === "auth/email-already-in-use" ? "That email is already used by another account." : "Could not do it (" + (c || (er && er.message) || "error") + ").", true, "email"); }
  };
}
