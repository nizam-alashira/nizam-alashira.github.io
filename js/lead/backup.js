// صفحة النسخ الاحتياطي
import { toast } from "../core/dialogs.js";
import { audit } from "../core/firebase.js";
import { ICONS } from "../core/icons.js";
import { has } from "../core/state.js";
import { $, esc } from "../core/utils.js";
import { BK_KEEP, bkTime, listBackups, openBackup, saveBackup } from "../shared/backup-store.js";
import { LEAD } from "./registry.js";

Object.assign(LEAD, {
  async backup() {
    if (!has("admin")) {
      location.hash = "#lead";
      return;
    }
    $("#main").innerHTML = `<h2 class="sec">النسخ الاحتياطي</h2>
  <div class="card"><p class="muted" style="margin:0 0 10px;font-size:14px">تُحفظ نسخة تلقائياً أول كل شهر، وتبقى هنا آخر ${BK_KEEP} نسخ. الاسترجاع يعيد المحذوف فقط، ولا يغيّر ولا يحذف أي شيء موجود.</p>
    <button class="btn block" id="bk-now">حفظ نسخة الآن</button></div>
  <div class="card list" id="bk-list"></div>`;
    $("#bk-now").onclick = async e => {
      const b = e.target;
      b.disabled = true;
      b.textContent = "جارٍ الحفظ…";
      try {
        await saveBackup();
        audit("نسخة احتياطية");
        toast("تم حفظ النسخة");
        LEAD.backup();
      } catch (x) {
        b.disabled = false;
        b.textContent = "حفظ نسخة الآن";
        toast("تعذّر الحفظ: " + x.message);
      }
    };
    const l = await listBackups();
    const box = $("#bk-list");
    if (!box) return;
    box.innerHTML =
      `<h3>النسخ المحفوظة</h3>` +
      (l
        .map(
          (b, i) =>
            `<button class="it rowbtn" data-bk="${i}"><div class="grow"><b>${esc(b.name)}</b><div class="muted" dir="ltr" style="text-align:right">${esc(bkTime(b.at))}</div></div>${ICONS.chev}</button>`,
        )
        .join("") || '<p class="empty">لا توجد نسخ محفوظة بعد.</p>');
    box.querySelectorAll("[data-bk]").forEach(x => (x.onclick = () => openBackup(l[+x.dataset.bk])));
  },
});
