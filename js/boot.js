// شاشة التحميل: بوصلة تبحث إبرتها عن الشمال حتى يجهز التطبيق
// يعمل قبل كل الملفات: أداة البناء تضعه داخل index.html، فلا يستورد شيئاً
// الحالات: أول زيارة (تُرسم البوصلة)، زيارة لاحقة، حساب مفتوح، بعد التفعيل
(() => {
  const el = document.getElementById("boot");
  if (!el) return;
  const get = k => {
      try {
        return localStorage.getItem(k);
      } catch (e) {
        return "1";
      }
    },
    set = (k, v) => {
      try {
        localStorage.setItem(k, v);
      } catch (e) {}
    };
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches,
    en = document.documentElement.lang === "en",
    html = document.documentElement,
    $ = (q, r = el) => r.querySelector(q),
    all = (q, r = el) => [...r.querySelectorAll(q)];

  // ---------- الرسم ----------
  const pt = (a, r) => `${(256 + r * Math.sin(a)).toFixed(1)},${(256 - r * Math.cos(a)).toFixed(1)}`,
    R = Math.PI / 180;
  // رأس من رؤوس النجمة: نصفان بلونين
  const arm = (deg, len, side, w, c1, c2) =>
    [
      [-side, c1],
      [side, c2],
    ]
      .map(([s, c]) => `<polygon points="${pt(deg * R, len)} ${pt((deg + s) * R, w)} 256,256" fill="${c}"/>`)
      .join("");
  let ticks = "";
  for (let d = 0; d < 360; d += 15)
    if (d % 90) ticks += `<path class="tk" d="M${pt(d * R, 200)}L${pt(d * R, d % 45 ? 190 : 182)}" stroke-width="${d % 45 ? 3 : 4}"/>`;
  const mark = `<svg class="cmp" viewBox="0 0 512 512" aria-hidden="true"><circle class="disc" cx="256" cy="256" r="246" fill="#fff"/><circle class="ring" cx="256" cy="256" r="226" fill="none" stroke="#EC1D25" stroke-width="16" pathLength="100"/><g class="face"><circle class="rin" cx="256" cy="256" r="200" fill="none" stroke="#58595B" stroke-opacity=".25" stroke-width="3"/><g stroke="#58595B" stroke-opacity=".6" stroke-linecap="round">${ticks}</g><g class="diag">${[45, 135, 225, 315].map(d => arm(d, 118, 45, 30, "#C9CACC", "#A7A8AA")).join("")}</g><g class="ew">${[90, 270].map(d => arm(d, 168, 45, 40, "#6D6E70", "#58595B")).join("")}</g><g class="ndl">${arm(0, 196, 45, 40, "#EC1D25", "#B8141B")}${arm(180, 168, 45, 40, "#6D6E70", "#58595B")}</g><g class="hub"><circle cx="256" cy="256" r="26" fill="#fff" stroke="#EC1D25" stroke-width="8"/><circle cx="256" cy="256" r="9" fill="#58595B"/></g></g><path class="chk" d="M158 264l66 66 132-142" fill="none" stroke="#1f9254" stroke-width="34" stroke-linecap="round" stroke-linejoin="round" pathLength="100"/></svg>`;
  // نفس خطوط رأس صفحة الدخول (topo في icons.js)
  let lines = "";
  for (let k = 1; k <= 12; k++) {
    const a = [];
    for (let d = 0; d <= 360; d += 6) {
      const t = d * R,
        q = k * 27 * (1 + 0.16 * Math.sin(3 * t + k * 0.35) + 0.08 * Math.cos(5 * t - k * 0.2));
      a.push((195 + q * Math.cos(t)).toFixed(0) + "," + (100 + q * Math.sin(t) * 0.78).toFixed(0));
    }
    lines += `<polyline points="${a.join(" ")}"/>`;
  }
  // الخلفية طبقة وحدها: صفحة الدخول تأتي فوقها، والبوصلة فوق الاثنتين
  const back = document.createElement("div");
  back.className = "bbk";
  back.setAttribute("aria-hidden", "true");
  back.innerHTML = `<div class="bbg"><svg viewBox="0 0 350 232" preserveAspectRatio="xMidYMid slice" fill="none" stroke="#fff" stroke-opacity=".15" stroke-width="1.1" aria-hidden="true">${lines}</svg></div>`;
  el.before(back);
  el.innerHTML = `<div class="bmk">${mark}</div><b class="bt">${en ? "Nizam Al-Ashira" : "نظام العشيرة"}</b><span class="bs">${en ? "Rover Crew · Al-Wefaq Scout Group" : "عشيرة الجوالة · مجموعة الوفاق الكشفية"}</span>`;
  const bg = back.firstChild,
    mk = $(".bmk"),
    ndl = $(".ndl"),
    t1 = $(".bt"),
    t2 = $(".bs");

  // ---------- أدوات الحركة ----------
  const OUT = "cubic-bezier(.2,.8,.2,1)",
    MOVE = "cubic-bezier(.65,0,.15,1)";
  let live = [],
    skip = false,
    wake = null,
    spin = null,
    ended = false;
  const an = (e, k, d, o = {}) => {
    const a = e.animate(k, { duration: d, fill: "both", easing: OUT, ...o });
    live.push(a);
    return a;
  };
  const wait = ms =>
    skip
      ? Promise.resolve()
      : new Promise(r => {
          wake = r;
          setTimeout(r, ms);
        });
  const rot = d => ({ transform: `rotate(${d}deg)` });
  const at = o => `translate(${o.x}px,${o.y}px) scale(${o.w / 200})`;
  const box = e => {
    const r = e.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  };
  const place = () => {
    const W = el.clientWidth,
      H = el.clientHeight,
      w = Math.min(150, H * 0.19, W * 0.39);
    return { W, H, w, x: (W - w) / 2, y: H * 0.44 - w / 2 - 26 };
  };
  const lay = () => {
    const o = place();
    // خطوط الخلفية بحجم رأس صفحة الدخول، ممدودة على طول الشاشة
    bg.style.height = "316px";
    bg.style.transform = `scaleY(${o.H / 316})`;
    mk.style.transform = at(o);
    t1.style.transform = `translateY(${o.y + o.w + 24}px)`;
    t2.style.transform = `translateY(${o.y + o.w + 66}px)`;
    return o;
  };
  // الإبرة تدور ما دام التحميل مستمراً، ثم تهدأ على الشمال
  const spinOn = () => {
    if (calm || spin) return;
    spin = ndl.animate([rot(0), rot(45)], { duration: 300, easing: "ease-in", fill: "both" });
    spin.onfinish = () => {
      if (spin) spin = ndl.animate([rot(45), rot(405)], { duration: 1100, iterations: Infinity });
    };
  };
  const spinOff = async () => {
    if (!spin) return;
    const m = new DOMMatrix(getComputedStyle(ndl).transform),
      a = (Math.atan2(m.b, m.a) / R + 360) % 360,
      to = a > 230 ? 720 : 360;
    ndl.getAnimations().forEach(x => x.cancel());
    spin = null;
    an(ndl, [{ ...rot(a), easing: "cubic-bezier(.2,.6,.4,1)" }, { ...rot(to + 16), offset: 0.62, easing: "ease-in-out" }, { ...rot(to - 6), offset: 0.84, easing: "ease-in-out" }, rot(to)], 720, { easing: "linear" });
    await wait(700);
  };

  // ---------- البداية ----------
  const draw = async () => {
    an($(".disc"), [{ transform: "scale(.3)", opacity: 0 }, { transform: "scale(1.05)", opacity: 1, offset: 0.7 }, { transform: "none", opacity: 1 }], 520);
    an($(".ring"), [{ strokeDasharray: "0 100" }, { strokeDasharray: "100 0" }], 1000, { delay: 220, easing: "cubic-bezier(.6,0,.3,1)" });
    an($(".rin"), [{ opacity: 0 }, { opacity: 1 }], 400, { delay: 700 });
    all(".tk").forEach((t, i) => an(t, [{ opacity: 0 }, { opacity: 1 }], 160, { delay: 380 + i * 34 }));
    an($(".hub"), [{ transform: "scale(0)" }, { transform: "scale(1.25)", offset: 0.7 }, { transform: "none" }], 360, { delay: 620 });
    ["ew", "diag"].forEach((q, i) =>
      an($("." + q), [{ transform: "scale(0) rotate(-40deg)", opacity: 0 }, { transform: "scale(1.08) rotate(3deg)", opacity: 1, offset: 0.7 }, { transform: "none", opacity: 1 }], 460, { delay: 2280 + i * 90 }),
    );
    an(ndl, [{ opacity: 0 }, { opacity: 1 }], 220, { delay: 700 });
    const E = (d, offset, easing = "ease-in-out") => ({ ...rot(d), offset, easing });
    an(ndl, [E(-160, 0, "cubic-bezier(.5,0,.6,1)"), E(300, 0.34, "cubic-bezier(.3,0,.4,1)"), E(418, 0.52), E(334, 0.67), E(374, 0.8), E(354, 0.91), E(360, 1)], 1850, { delay: 700, easing: "linear" });
    [t1, t2].forEach((t, i) => an(t, [{ opacity: 0, translate: "0 14px" }, { opacity: 1, translate: "0 0" }], 480, { delay: 2360 + i * 140 }));
    await wait(3150);
  };
  const nudge = async () => {
    an(ndl, [rot(-34), { ...rot(18), offset: 0.4 }, { ...rot(-8), offset: 0.7 }, rot(0)], 760, { easing: "ease-in-out" });
    await wait(260);
  };
  const first = !get("nz_intro"),
    inside = get("nz_in") === "1";
  lay();
  addEventListener("resize", () => !ended && lay());
  const intro = (async () => {
    if (calm) return;
    if (first) await draw();
    else if (!inside) await nudge();
    else spinOn();
    set("nz_intro", "1");
    // لم يجهز التطبيق بعد: الإبرة تدور حتى يجهز
    if (!spin && !ended) {
      await wait(first ? 0 : 520);
      if (!ended) spinOn();
    }
  })();
  // لمسة على الشاشة تتخطى الحركة
  el.addEventListener("click", () => {
    skip = true;
    wake?.();
    live.forEach(a => a.finish());
  });

  // ---------- النهاية ----------
  const clean = () => {
    el.hidden = back.hidden = true;
    live.forEach(a => a.cancel());
    live = [];
    skip = false;
    html.classList.remove("b-hide", "b-meet", "b-open", "b-red");
  };
  // صفحة الدخول: الأحمر ينزل من فوق، والأبيض يصعد من تحت، والبوصلة إلى مكانها. حركة واحدة تنتهي معاً
  // back: العكس، بعد كلمة السر الصحيحة
  const sheet = document.createElement("div");
  sheet.className = "bsh";
  const meet = async (d, rev) => {
    const auth = document.getElementById("auth"),
      head = document.getElementById("ah"),
      [logo, h, tag] = ["img.logo", "h1", ".tag"].map(q => head.querySelector(q));
    scrollTo(0, 0);
    const o = lay(),
      l = box(logo),
      top = box(head).h - 40;
    if (!l.w) return false;
    const text = (e, to, y) => {
      const b = box(to),
        s = parseFloat(getComputedStyle(to).fontSize) / parseFloat(getComputedStyle(e).fontSize);
      return [{ transform: `translateY(${y}px)` }, { transform: `translateY(${b.y + b.h / 2 - (e.offsetHeight / 2) * s}px) scale(${s})` }];
    };
    const up = [{ transform: `translateY(${o.H - top}px)` }, { transform: "none" }];
    const moves = [
      [mk, [{ transform: at(o) }, { transform: at(l) }]],
      [t1, text(t1, h, o.y + o.w + 24)],
      [t2, text(t2, tag, o.y + o.w + 66)],
      [head, [{ transform: "translateY(-100%)" }, { transform: "none" }]],
    ];
    sheet.style.top = top + "px";
    auth.append(sheet);
    [...auth.children].forEach(e => e !== head && moves.push([e, up]));
    html.classList.add("b-meet");
    html.classList.remove("b-hide");
    moves.forEach(([e, k]) => an(e, rev ? [...k].reverse() : k, d, { easing: "cubic-bezier(.55,0,.15,1)" }));
    await wait(d + 20);
    sheet.remove();
    return true;
  };
  const END = {
    async login() {
      if (!(await meet(720))) await END.none();
    },
    // صفحة العضو تنفتح من مركز البوصلة
    async app() {
      const o = place(),
        c = `${o.x + o.w / 2}px ${o.y + o.w / 2}px`;
      html.classList.add("b-open");
      an(document.getElementById("app"), [{ clipPath: `circle(0px at ${c})` }, { clipPath: `circle(${Math.hypot(o.W, o.H)}px at ${c})` }], 620, { easing: "cubic-bezier(.6,0,.2,1)" });
      await wait(610);
    },
    // البوصلة تنتقل إلى مكانها في شاشة الترحيب
    async welcome(to) {
      an(bg, [{ opacity: 1 }, { opacity: 0 }], 420, { easing: "linear" });
      [t1, t2].forEach(t => an(t, [{ opacity: 1 }, { opacity: 0 }], 160));
      an(mk, [{ transform: at(place()) }, { transform: at(to) }], 480, { easing: MOVE });
      await wait(480);
    },
    async none() {
      [el, back].forEach(e => an(e, [{ opacity: 1 }, { opacity: 0 }], 250));
      await wait(250);
    },
  };
  window.__boot = {
    mark,
    calm,
    // نهاية التحميل: login أو app أو welcome أو none
    async end(kind, to) {
      if (ended) return;
      ended = true;
      if (kind === "login") html.classList.add("b-hide");
      if (!calm) {
        await intro;
        await spinOff();
        await END[kind](to);
      }
      clean();
    },
    // بعد كلمة السر الصحيحة: تعود البوصلة إلى الوسط، وتدور إبرتها حتى تجهز الصفحة
    async start() {
      if (!el.hidden) return;
      ended = false;
      el.hidden = back.hidden = false;
      html.classList.add("b-red");
      if (!calm) {
        await meet(520, true);
        html.classList.add("b-hide");
        html.classList.remove("b-meet");
        spinOn();
      }
    },
  };
})();
