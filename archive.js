// Archive: the teacher moves finished classwork to "Archived". Students still see it (marked Archived) and can still do it,
// marks are saved as normal. Only the "New work" list stays short. One document: work/archive = { kind:"archive", ids:{ <item id>: archivedAtMs }, classes:[all] }.
import { getDoc, setDoc, bdoc } from "./fb.js?v=1203h";
let ids = {};
export const isArch = id => !!ids[id];
export async function loadArch() { try { const s = await getDoc(bdoc("work", "archive")); ids = (s.exists() && s.data().ids) || {}; } catch {} return ids; }
export async function setArch(id, on, classes) {
  const n = { ...ids }; if (on) n[id] = Date.now(); else delete n[id];
  await setDoc(bdoc("work", "archive"), { kind: "archive", ids: n, classes: [...new Set([...(classes || []), "8G", "8D"])], created: Date.now() }); ids = n;
}
