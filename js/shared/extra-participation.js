// نسبة المشاركة الإضافية، منفصلة عن الالتزام
import { COUNTS } from "../core/constants.js";
import { db, doc, getDoc } from "../core/firebase.js";
import { viewYear } from "../core/state.js";
import { pct, today } from "../core/utils.js";
import { meetingsOf } from "./data.js";
import { evKind } from "./events.js";

// نسبة المشاركة الإضافية: ما حضره من كل المواعيد الإضافية المسجّلة. منفصلة تماماً عن الالتزام
export async function extraStats(num, y) {
  const o = { n: 0, ok: 0, m: [0, 0], a: [0, 0] };
  try {
    const l = (await meetingsOf(y || viewYear())).filter(m => m.extra && m.date <= today());
    await Promise.all(
      l.map(async m => {
        const d = await getDoc(doc(db, "attendance", m.id, "records", num)).catch(() => null);
        if (!d?.exists()) return;
        const ok = COUNTS.has(d.data().status),
          g = evKind(m) === "نشاط" ? o.a : o.m;
        o.n++;
        g[1]++;
        if (ok) {
          o.ok++;
          g[0]++;
        }
      }),
    );
  } catch (e) {}
  return o;
}
export const extraHTML = (
  o,
  who,
) => `<div class="card exr"><div class="between"><h3 style="margin:0">المشاركة الإضافية</h3>${o.n ? `<b class="exv" dir="ltr">${pct(o.ok / o.n)}</b>` : ""}</div>
  ${o.n ? `<div class="bar" style="margin-top:10px"><i style="width:${(o.ok / o.n) * 100}%"></i></div><p style="margin:10px 0 0">${who} <b>${o.ok}</b> من <b>${o.n}</b></p><div class="chips" style="margin-top:8px">${o.m[1] ? `<span class="rvt">لقاءات ${o.m[0]} من ${o.m[1]}</span>` : ""}${o.a[1] ? `<span class="rvt">أنشطة ${o.a[0]} من ${o.a[1]}</span>` : ""}</div>` : '<p class="muted" style="margin:8px 0 0">لا توجد مواعيد إضافية مسجّلة بعد.</p>'}
  <p class="muted" style="margin:10px 0 0;font-size:13px">منفصلة عن الالتزام، ولا تؤثر على التقييم أو الترتيب.</p></div>`;
