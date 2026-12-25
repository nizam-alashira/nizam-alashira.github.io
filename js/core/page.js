// الانتقال بين الصفحات: الصفحة الحالية تبقى ظاهرة حتى تجهز الجديدة كاملة، فلا يظهر فراغ ولا هيكل تحميل
import { $, calm } from "./utils.js";

let old = null, // الصفحة الظاهرة أثناء الانتظار
  head = null, // نسخة من الرأس القديم
  obs = null,
  slowT = 0,
  safeT = 0,
  onShow = null;

const stop = () => {
  obs?.disconnect();
  obs = null;
  clearTimeout(slowT);
  clearTimeout(safeT);
  document.querySelectorAll("#tabs .ld, #side .ld").forEach(b => b.classList.remove("ld"));
};
const filled = m => !!m.firstElementChild;

// تبدأ الانتظار: #main يصير صفحة جديدة فارغة مخفية، والقديمة تبقى للعرض فقط
// auto: تظهر الجديدة وحدها عند أول محتوى (للصفحات الداخلية التي تجلب بياناتها)
export function hold(auto = true, show = null) {
  stop();
  onShow = show || (old && onShow);
  const main = $("#main"),
    fresh = main.cloneNode(false);
  fresh.classList.remove("enter");
  fresh.classList.add("pwait");
  if (!old && filled(main) && !main.classList.contains("pwait")) {
    old = main;
    const h = $("#app > header.top"),
      r = h.getBoundingClientRect();
    head = h.cloneNode(true);
    head.querySelector(".t").style.fontSize = getComputedStyle(h.querySelector(".t")).fontSize;
    head.style.cssText = `position:fixed;top:0;left:${r.left}px;width:${r.width}px`;
    // المعرّفات للصفحة الجديدة وحدها. رسوم SVG تبقى معرّفاتها لأن ألوانها تعتمد عليها
    [main, ...main.querySelectorAll("[id]"), ...head.querySelectorAll("[id]")].forEach(e => e.closest("svg") || e.removeAttribute("id"));
    old.inert = head.inert = true;
    head.setAttribute("aria-hidden", "true");
    old.setAttribute("aria-hidden", "true");
    h.style.visibility = "hidden";
    h.after(head);
    main.after(fresh);
  } else main.replaceWith(fresh);
  // أكثر من نصف ثانية: أيقونة الزر تصير بوصلة حتى تصل الصفحة
  slowT = setTimeout(() => document.querySelectorAll("#tabs button.on, #side .si.on").forEach(b => b.classList.add("ld")), 500);
  safeT = setTimeout(() => reveal(), 12000);
  if (auto) {
    obs = new MutationObserver(() => filled(fresh) && reveal());
    obs.observe(fresh, { childList: true });
  }
  return fresh;
}

// الصفحة الجديدة تحلّ مكان القديمة. quiet: تحديث في المكان نفسه بلا حركة
export function reveal({ dx = 0, quiet = false } = {}) {
  const main = $("#main");
  if (!main.classList.contains("pwait")) return;
  stop();
  const y = scrollY,
    was = old,
    r = was?.getBoundingClientRect();
  old = null;
  onShow?.();
  onShow = null;
  head?.remove();
  head = null;
  $("#app > header.top").style.visibility = "";
  main.classList.remove("pwait");
  if (!was || quiet || calm()) {
    was?.remove();
    scrollTo(0, quiet ? y : 0);
    return;
  }
  was.style.cssText = `position:fixed;top:${r.top}px;left:${r.left}px;width:${r.width}px;max-width:none;margin:0;pointer-events:none;z-index:0`;
  scrollTo(0, 0);
  const out = was.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110, fill: "forwards" });
  out.onfinish = out.oncancel = () => was.remove();
  // زر الحفظ الثابت (sebar) يبقى مكانه، فلا تُزاح صفحته
  if (main.querySelector(".sebar")) dx = 0;
  main.animate([{ opacity: 0, transform: dx ? `translateX(${dx}px)` : "none" }, { opacity: 1, offset: 0.38 }, { opacity: 1, transform: "none" }], { duration: 300, easing: "cubic-bezier(.22,.8,.26,1)" });
}

// تنتظر اكتمال الصفحة، أو ظهور محتواها منذ cap ملّي ثانية إذا بقي جزء منها يتأخر
export const ready = (work, cap) => {
  const main = $("#main");
  let iv;
  return Promise.race([
    work,
    new Promise(r => {
      let since = 0;
      iv = setInterval(() => {
        if (![...main.children].some(c => c.offsetHeight > 70)) return; // خانات فارغة لم تصل بياناتها
        since ||= Date.now();
        if (Date.now() - since >= cap) r();
      }, 50);
    }),
  ]).finally(() => clearInterval(iv));
};
