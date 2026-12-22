// تقييم آخر لقاء حضره العضو
import { serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { COUNTS } from "../core/constants.js";
import { toast } from "../core/dialogs.js";
import { db, doc, getDoc, setDoc } from "../core/firebase.js";
import { ICONS } from "../core/icons.js";
import { S } from "../core/state.js";
import { $, esc, fmtDay, nowHM, today } from "../core/utils.js";
import { meetingNear } from "../shared/events.js";

export async function renderRateCard() {
  const box = $("#rt-card");
  if (!box) return;
  const num = S.profile.memberNumber;
  try {
    const mt = await meetingNear(-1);
    if (!mt || mt.noRating) return;
    if (mt.date === today() && (!mt.end || nowHM() < mt.end)) return; // لم ينتهِ بعد
    if ((Date.now() - new Date(mt.date + "T12:00")) / 864e5 > 14) return; // مضى عليه أكثر من أسبوعين
    const [rec, rt] = await Promise.all([getDoc(doc(db, "attendance", mt.id, "records", num)), getDoc(doc(db, "attendance", mt.id, "ratings", num))]);
    if (!rec.exists() || !COUNTS.has(rec.data().status) || rt.exists()) return;
    let stars = 0;
    box.innerHTML = `<div class="card" style="text-align:center"><h3>كيف كان لقاء ${esc(fmtDay(mt.date))}؟</h3>
      <div class="stars" id="rt-s" role="radiogroup" aria-label="التقييم من 5">${[1, 2, 3, 4, 5].map(i => `<button data-s="${i}" role="radio" aria-checked="false" aria-label="${i} من 5">${ICONS.star}</button>`).join("")}</div>
      <textarea id="rt-c" maxlength="280" placeholder="ما الذي أعجبك؟ وما الذي يمكن تحسينه؟ (اختياري)" style="min-height:70px;margin-top:8px"></textarea>
      <button class="btn block" id="rt-send">إرسال التقييم</button><p class="muted" style="margin:8px 0 0">يصل تقييمك وملاحظتك إلى القيادة باسمك.</p></div>`;
    box.querySelectorAll("[data-s]").forEach(
      b =>
        (b.onclick = () => {
          stars = +b.dataset.s;
          box.querySelectorAll("[data-s]").forEach(x => {
            const on = +x.dataset.s <= stars;
            x.classList.toggle("on", on);
            x.setAttribute("aria-checked", String(+x.dataset.s === stars));
          });
        }),
    );
    $("#rt-send").onclick = async () => {
      if (!stars) return toast("اختر عدد النجوم");
      try {
        await setDoc(doc(db, "attendance", mt.id, "ratings", num), { stars, comment: $("#rt-c").value.trim(), at: serverTimestamp() });
        box.innerHTML = '<div class="card" style="text-align:center"><h3 style="margin:0">شكراً على تقييمك</h3></div>';
      } catch (e) {
        toast("تعذّر الإرسال: " + e.message);
      }
    };
  } catch (e) {}
}
