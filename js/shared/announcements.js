// الإعلانات: الظهور والقراءة
import { collection, db, getDocs, limit, orderBy, query } from "../core/firebase.js";
import { S, isStaff } from "../core/state.js";
import { addDaysISO, today } from "../core/utils.js";

export const annFrom = a => a.from || a.date || "";
export const annUntil = a => a.until || addDaysISO(a.date, 7);
export const annState = a => {
  const t = today();
  return annFrom(a) > t ? "soon" : annUntil(a) < t ? "over" : "on";
};
export async function myAnnouncements(n = 60) {
  const s = await getDocs(query(collection(db, "announcements"), orderBy("createdAt", "desc"), limit(n)));
  const raht = S.member?.raht;
  return s.docs
    .map(d => ({ id: d.id, ...d.data() }))
    .filter(a => (a.target === "all" || a.target === raht || isStaff()) && annState(a) === "on")
    .sort((a, b) => annFrom(b).localeCompare(annFrom(a)) || (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
}
// ما قرأه العضو يُحفظ على جهازه، وما لم يقرأه يظهر له أول ما يفتح الموقع
const seenKey = () => "nz_seen_" + S.user.uid;
export function getSeen() {
  try {
    return JSON.parse(localStorage.getItem(seenKey()) || "[]");
  } catch (e) {
    return [];
  }
}
export function markSeen(ids) {
  try {
    localStorage.setItem(seenKey(), JSON.stringify([...new Set([...getSeen(), ...ids])].slice(-300)));
  } catch (e) {}
}
export const annImgs = a => (a.images || []).filter(u => /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(String(u)));
