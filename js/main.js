// نقطة البداية: يحمّل الملفات ثم يشغّلها بالترتيب
import { init as initTheme } from "./core/theme.js";
import { init as initState } from "./core/state.js";
import { init as initScreens } from "./auth/screens.js";
import { init as initSession } from "./auth/session.js";
import { init as initNavigation } from "./core/navigation.js";
import { init as initAccount } from "./member/account.js";
import { init as initHome } from "./lead/home.js";
import { init as initUpdates } from "./core/updates.js";
// صفحات القيادة: كل ملف يسجّل صفحته في lead/registry.js
import "./lead/skills.js";
import "./lead/custody.js";
import "./lead/report.js";
import "./lead/attendance.js";
import "./lead/fees.js";
import "./lead/events.js";
import "./lead/fund.js";
import "./lead/applications.js";
import "./lead/members.js";
import "./lead/announce.js";
import "./lead/tasks.js";
import "./lead/plan.js";
import "./lead/overview.js";
import "./lead/competitions.js";
import "./lead/notes.js";
import "./lead/roles.js";
import "./lead/settings.js";
import "./lead/backup.js";
import "./lead/audit.js";

// الترتيب مهم: المظهر واللغة أولاً، ثم الشاشات، ثم الجلسة
initTheme();
initState();
initScreens();
initSession();
initNavigation();
initAccount();
initHome();
initUpdates();
