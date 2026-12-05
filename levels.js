// Level picker used when uploading or creating ESU work.
// Levels the teacher picks when he uploads or creates something in ESU: "2,5" or "all". Empty = hidden for now.
const LV = Array.from({ length: 12 }, (_, i) => i + 1);
export function askLevels(what) {
  const t = prompt(`Which levels should see this ${what}? Type the levels, for example: 2,5   (type all for every level; leave empty to keep it hidden for now. You can change it later in ESU > Levels)`, "");
  if (t === null) return null;
  if (/^\s*all\s*$/i.test(t)) return LV.slice();
  return [...new Set(String(t).split(/[^0-9]+/).map(Number).filter(n => n >= 1 && n <= 12))].sort((a, b) => a - b);
}
