// تبويب العشيرة
import { $ } from "../core/utils.js";
import { renderHonor } from "../shared/honor.js";
import { renderRankings } from "../shared/rankings.js";

// تبويب «العشيرة»: ترتيب الرهوط ولوحة الشرف
export async function viewClan() {
  $("#main").innerHTML = `<div id="rk-card"></div><div class="card honor" id="honor"></div>
    <p class="empty hidden" id="cl-empty">لا يوجد ترتيب لهذه السنة بعد.</p>`;
  await Promise.all([renderRankings(), renderHonor()]);
  if (!$("#rk-card").innerHTML && !$("#honor")) $("#cl-empty").classList.remove("hidden");
}
