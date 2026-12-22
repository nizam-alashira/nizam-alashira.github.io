// الترجمة إلى الإنجليزية: قاموس للنصوص الثابتة + أنماط للنصوص التي فيها أرقام.
// تُترجم الصفحة تلقائياً عند كل تغيير، وتبقى بيانات الأعضاء (الأسماء والإعلانات والملاحظات) كما كُتبت.
export let LANG = (() => { try { return localStorage.getItem("nz_lang") || "ar"; } catch (e) { return "ar"; } })();
// نحفظ النص العربي الأصلي لكل عنصر نترجمه، لنعيده فوراً عند الرجوع للعربية بدون إعادة تحميل
const ORIG = new WeakMap();

const MONTHS = { "يناير": "January", "فبراير": "February", "مارس": "March", "أبريل": "April", "مايو": "May", "يونيو": "June",
  "يوليو": "July", "أغسطس": "August", "سبتمبر": "September", "أكتوبر": "October", "نوفمبر": "November", "ديسمبر": "December" };

const EN = {
  ...MONTHS,
  // عام
  "نظام العشيرة": "Nizam Al-Ashira", "عشيرة الجوالة · مجموعة الوفاق الكشفية": "Rover Crew · Al-Wefaq Scout Group",
  "عشيرة الجوالة": "Rover Crew", "مجموعة الوفاق الكشفية": "Al-Wefaq Scout Group",
  "تصميم وتطوير عارف اللبدي": "Designed & built by Aref Al-Labadi", "© 2026 نظام العشيرة": "© 2026 Nizam Al-Ashira", "ع": "A",
  "جارٍ التحميل…": "Loading…", "رجوع": "Back", "إلغاء": "Cancel", "تأكيد": "Confirm", "حذف": "Delete", "رفض": "Reject",
  "تم الحفظ": "Saved", "تم التحديث": "Updated", "تم النشر": "Posted", "حسابك": "Your account", "اللغة": "Language",
  "إظهار كلمة السر": "Show password", "إخفاء كلمة السر": "Hide password", "(اختياري)": "(optional)",
  // الدخول والتفعيل والانتساب
  "تسجيل الدخول": "Sign in", "رقم العضوية": "Membership no.", "كلمة السر": "Password", "دخول": "Sign in",
  "أول مرة تدخل؟": "First time here?", "فعّل حسابك": "Activate your account", "لست عضواً بعد؟": "Not a member yet?",
  "طلب انتساب": "Apply to join", "متابعة طلبي": "My application", "→ الرجوع لتسجيل الدخول": "← Back to sign in",
  "تفعيل حسابي": "Activate my account",
  "طلبك وصل وهو": "Your application arrived and is", "عند أمين السر. سيظهر هنا فور اعتماده.": "with the secretary. The result will appear here once approved.", "حساب": "Account", "مفعّل مسبقاً. سجّل الدخول، وإذا نسيت كلمة السر راجع أمين السر.": "is already active. Sign in, or ask the secretary if you forgot the password.", "حسابك رقم": "Your account", "غير مفعّل بعد. فعّله أول مرة ببياناتك، ثم ادخل بكلمة السر التي اخترتها.": "isn't active yet. Activate it once with your details, then sign in with the password you choose.", "طلبك مقبول مسبقاً ورقم عضويتك": "Your application is already approved. Your membership no. is", "تم قبول انتسابك وحسابك": "You're in, and your account is", ". ادخل برقم عضويتك وكلمة السر.": ". Sign in with your membership no. and password.", "رقم عضويتك:": "Membership no.:", "تم قبول انتسابك، وحسابك": "You're in, and your account", "مُعاد تعيينه. فعّله من جديد بكلمة سر جديدة.": "was reset. Activate it again with a new password.", "تم قبول انتسابك. رقم عضويتك:": "You're in. Membership no.:", ". فعّله الآن ببياناتك واختر كلمة سر.": ". Activate it now with your details and choose a password.",
  "هل تريد الخروج؟ سيُحذف ما كتبته.": "Leave? What you typed will be deleted.", "خروج": "Leave",
  "التقرير الشهري": "Monthly report",
  "ملخّص الشهر بصورة جاهزة للمشاركة": "The month in one shareable image",
  "نسبة الحضور": "Attendance rate",
  "مثل الشهر السابق": "Same as last month",
  "تأخروا": "Late",
  "غابوا": "Absent",
  "لا لقاء في هذا الشهر.": "No meeting this month.",
  "لم يُسجَّل حضور هذا الشهر بعد.": "No attendance recorded this month yet.",
  "مشاركة التقرير صورة": "Share report as image",
  "الحضور حسب الرهط": "Attendance by patrol",
  "الرسوم": "Fees",
  "الصندوق": "Fund",
  "المحصّل خلال الشهر": "Collected this month",
  "دفعوا رسوم الشهر": "Paid this month's fee",
  "المتأخر حتى نهاية الشهر": "Overdue at month end",
  "لا يوجد": "None",
  "رصيد أول الشهر": "Opening balance",
  "رصيد آخر الشهر": "Closing balance",
  "الأعضاء المستمرون": "Active members",
  "انضموا هذا الشهر": "Joined this month",
  "تقييم اللقاء": "Meeting rating",
  "إتمام التكاليف": "Tasks completed",
  "التقرير أرقام فقط، بدون أسماء.": "Numbers only, no names.",
  "مشاركة أو حفظ": "Share or save",
  "أضف للتقويم": "Add to calendar",
  "إن تغيّر موعد اللقاء فأضفه من جديد.": "If the meeting time changes, add it again.",
  "تقويم الآيفون": "iPhone Calendar",
  "تقويم Google": "Google Calendar",
  "ثبّت التطبيق على هاتفك": "Install the app on your phone",
  "يفتح من أيقونته مباشرة، وبدون شريط المتصفح.": "Opens straight from its icon, with no browser bar.",
  "يفتح من أيقونته مباشرة": "Opens straight from its icon",
  "اضغط زر المشاركة في المتصفح": "Tap the browser's Share button",
  "اختر «إضافة إلى الشاشة الرئيسية»": "Choose “Add to Home Screen”",
  "اضغط «إضافة»": "Tap “Add”",
  "افتح قائمة المتصفح (النقاط الثلاث)": "Open the browser menu (three dots)",
  "اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»": "Choose “Install app” or “Add to Home screen”",
  "أكّد الإضافة": "Confirm",
  "قد يطلب منك تسجيل الدخول مرة واحدة بعد التثبيت.": "You may need to sign in once after installing.",
  "تثبيت الآن": "Install now",
  "لاحقاً": "Later",
  "فهمت": "Got it",
  "أضف إلى تقويم الآيفون": "Add to iPhone calendar", "أضف إلى تقويم الأندرويد": "Add to Android calendar", "أضف إلى التقويم": "Add to calendar", "إن تغيّر موعد اللقاء فأضفه من جديد": "If the meeting time changes, add it again",
  "أهلاً بك في نظام العشيرة": "Welcome to Nizam Al-Ashira", "جولة سريعة تعرّفك على أهم الأماكن.": "A quick tour of the main places.", "رمز حضورك": "Your attendance code", "اعرضه على قائد الحضور يوم اللقاء. اضغط عليه ليكبر.": "Show it to the attendance leader on meeting day. Tap to enlarge.", "حضورك ورسومك وتكاليفك، شهراً بشهر.": "Your attendance, fees and tasks, month by month.", "الأنشطة والرحلات والتسجيل فيها، وترتيب الرهوط.": "Activities, trips and sign-up, plus patrol rankings.", "كل جديد هنا، والرقم الأحمر يعني إعلاناً لم تقرأه.": "All the news. A red number means unread.", "صفحات دورك وصلاحياتك.": "Pages for your role.", "اللغة والوضع الداكن وتغيير كلمة السر، وإعادة هذه الجولة.": "Language, dark mode, password, and replaying this tour.", "تخطّي الجولة": "Skip tour", "ابدأ الجولة": "Start tour", "جولة في التطبيق": "App tour", "شرح سريع لأهم الأماكن": "A quick guide to the main places",
  "أهلاً بك": "Welcome", "أول مرة تدخل؟ فعّل حسابك": "First time here? Activate your account", "الرجوع لتسجيل الدخول": "Back to sign in",
  "بياناتك": "Your details", "أدخلها كما هي في سجل العشيرة.": "Enter them exactly as in the crew records.", "التالي": "Next", "السابق": "Back", "اختر كلمة تتذكرها ولا يعرفها غيرك.": "Pick one you'll remember and no one else knows.", "تفعيل الحساب": "Activate account",
  "من أنت؟": "Who are you?", "بياناتك الشخصية.": "Your personal details.", "دراستك وسكنك": "Study and home", "لنتعرّف عليك أكثر.": "So we can get to know you.", "مهاراتك": "Your skills", "ما الذي تتقنه؟": "What are you good at?",
  "\u200f10 أرقام": "10 digits", "اكتب مكان السكن": "Enter where you live", "اختر المهارة الأساسية": "Choose your main skill",
  "وصل طلبك": "Application received", "ستراجعه القيادة، ويمكنك متابعته من هنا برقمك الوطني وتاريخ ميلادك.": "Leadership will review it. Track it here with your national ID and date of birth.", "تم استلام الطلب": "Received", "مراجعة القيادة": "Leadership review", "النتيجة": "Result",
  "أين وصل طلبك؟": "Where is your application?", "أدخل البيانات التي كتبتها في الطلب.": "Enter the details you used in the application.", "كيف تسترجع حسابك؟": "Recover your account",
  "للأعضاء المسجلين في سجل العشيرة. أدخل بياناتك كما هي في السجل.": "For members already in the crew register. Enter your details exactly as registered.",
  "رقم الهاتف": "Phone number", "تاريخ الميلاد": "Date of birth", "الرقم الوطني": "National ID", "كلمة سر جديدة": "New password",
  "تأكيد كلمة السر": "Confirm password", "تفعيل": "Activate", "10 أرقام": "10 digits", "مثال: 0030": "e.g. 0030",
  "8 أحرف أو أكثر": "8+ characters", "حرف كبير A-Z": "Uppercase A-Z", "حرف صغير a-z": "Lowercase a-z", "رمز خاص !@#$": "Symbol !@#$",
  "طلب انتساب للعشيرة": "Apply to join the crew", "الحقول المعلّمة بـ": "Fields marked", "إجبارية.": "are required.",
  "الاسم الرباعي": "Full name", "الجامعة": "University", "التخصص": "Major", "السنة الدراسية": "Study year", "مكان السكن": "City",
  "المهارة الأساسية": "Main skill", "مهارة إضافية": "Extra skill", "إرسال الطلب": "Submit application",
  "الأولى": "1st year", "الثانية": "2nd year", "الثالثة": "3rd year", "الرابعة": "4th year", "الخامسة": "5th year", "خريج": "Graduate",
  "متابعة طلب الانتساب": "Application status", "عرض حالة الطلب": "Check status",
  "أدخل رقم العضوية وكلمة السر": "Enter your membership no. and password",
  "رقم العضوية أو كلمة السر غير صحيحة. إذا كانت أول مرة، فعّل حسابك أولاً.": "Wrong membership no. or password. If this is your first time, activate your account first.",
  "أكمل كل الحقول": "Fill in all fields", "يتوفر تحديث جديد للموقع": "A new version is available", "تحديث": "Update", "أكمل كل الحقول الإجبارية": "Complete all required fields", "أكمل الحقول الإجبارية: الجامعة، التخصص، السنة الدراسية، مكان السكن، المهارة الأساسية": "Complete the required fields: university, major, study year, city, main skill",
  "يجب الموافقة على التعهد بصحة المعلومات": "Please confirm the declaration", "أتعهد بصحة المعلومات الواردة في الطلب.": "I confirm the information in this application is accurate.",
  "— اختر —": "— Choose —", "— اختر المهارة —": "— Choose a skill —", "— لا يوجد —": "— None —", "اكتب المهارة": "Type the skill", "أخرى": "Other",
  "تصميم": "Design", "تصوير": "Photography", "مونتاج": "Video editing", "تقديم وإلقاء": "Presenting & public speaking", "كتابة": "Writing", "برمجة": "Programming",
  "إسعاف": "First aid", "طهي خلوي": "Outdoor cooking", "ريادة وحبال": "Pioneering & ropes", "تنظيم فعاليات": "Event organizing", "لغات": "Languages", "رياضة": "Sports", "إنشاد": "Nasheed singing", "تأكد من الرقم الوطني": "Check the national ID",
  "كلمة السر لا تحقق الشروط المطلوبة": "The password doesn't meet the requirements", "كلمتا السر غير متطابقتين": "Passwords don't match",
  "البيانات لا تطابق سجل العشيرة. تأكد من رقم العضوية ورقم الهاتف وتاريخ الميلاد والرقم الوطني، أو راجع أمين السر.": "These details don't match the crew register. Check your membership no., phone, date of birth and national ID, or contact the secretary.",
  "هذا الحساب مفعّل مسبقاً. سجّل الدخول، أو اطلب من أمين السر إعادة تعيين كلمة السر.": "This account is already active. Sign in, or ask the secretary to reset the password.",
  "أكمل الحقول الإجبارية: الاسم (ثلاثي على الأقل)، الرقم الوطني، الهاتف، تاريخ الميلاد": "Complete the required fields: full name (at least three parts), national ID, phone, date of birth",
  "تم إرسال طلبك ✅ تابع حالته من «متابعة طلبي» برقمك الوطني وتاريخ ميلادك.": "Application sent ✅ Track it from “Track my application” with your national ID and date of birth.",
  "أدخل الرقم الوطني وتاريخ الميلاد": "Enter your national ID and date of birth",
  "طلبك قيد المراجعة، أو البيانات غير مطابقة لطلب مُرسل.": "Your application is under review, or the details don't match a submitted application.",
  "تم قبول انتسابك 🎉 رقم عضويتك:": "You're accepted 🎉 Your membership no.:",
  "فعّل حسابك الآن من «أول مرة؟ فعّل حسابك».": "Now activate your account from “Activate your account”.",
  "نعتذر، لم يُقبل الطلب حالياً. للتفاصيل تواصل مع أمين السر.": "Sorry, the application wasn't accepted for now. Contact the secretary for details.",
  // التبويبات والعناوين
  "بطاقتي": "My card", "سجلي": "My record", "الإعلانات": "Announcements", "القيادة": "Leadership", "حسابي": "My account",
  "نشر إعلان": "New announcement", "خطة العشيرة": "Crew plan", "تعديل عضو": "Edit member", "إضافة عضو": "Add member",
  // بطاقتي
  "اعرض هذا الرمز على قائد الحضور": "Show this code to the attendance leader",
  "متميز": "Excellent", "ملتزم": "Committed", "يحتاج متابعة": "Needs follow-up", "تنبيه": "Warning", "إنذار": "Final warning",
  "التزام اللقاءات": "Meeting attendance", "المشاركة في الأنشطة": "Activity participation", "غياب": "Absences", "تأخير": "Late arrivals",
  "نواقصي": "My shortfalls", "لا تنبيهات عليك. استمر": "No warnings. Keep it up", "الرسوم المتبقية": "Fees due",
  "اللقاء القادم": "Next meeting", "التكليف:": "Assignment:", "ملاحظات القيادة لك": "Notes from the leadership", "🏅 لوحة الشرف": "🏅 Honor board",
  "غياب متكرر": "Repeated absence", "غيابات متتالية": "Absences in a row", "غيابات متقطعة في السنة": "Scattered absences a year", "اعتذارات متتالية": "Excuses in a row", "يظهر التنبيه عند بلوغ العدد:": "A warning shows at:",
  "الرهوط وألوانها": "Patrols and colors", "اللون يظهر على خط الفولار وبطاقة العضوية وترتيب الرهوط.": "The color shows on the scarf trim, membership card and patrol ranking.", "كحلي": "Navy", "تركواز غامق": "Dark turquoise", "كهرماني": "Amber", "رملي": "Sand", "أصفر": "Yellow", "برتقالي ناري": "Burnt orange", "زيتي": "Olive", "رمادي فولاذي": "Steel grey", "نحاسي": "Copper", "أزرق ملكي": "Royal blue", "بترولي": "Petrol", "بني قهوة": "Coffee brown", "أخضر تفاحي": "Apple green", "سماوي": "Sky blue", "أخضر": "Green", "لقاء اليوم": "Meeting today", "نشاط اليوم": "Activity today", "مؤتمر اليوم": "Conference today", "الموعد الساعة": "Starts at", "يبدأ الساعة": "Starts at", "اللقاء الآن": "Happening now", "تم تسجيل حضورك": "You're checked in", "وصلت الساعة": "You arrived at", "حضورك اليوم": "Your attendance today", "برنامج اليوم": "Today's program", "المطلوب منك": "What you need to do", "ساعة": "hour", "ساعتان": "hours", "ساعات": "hours", "دقيقة": "min",
  "قائد في مجلس الجوالة": "Rover council leader", "قائد مجموعة": "Group leader", "تابع لـ": "Belongs to", "— بدون رهط —": "— No patrol —", "حدّد القائد: مجلس قيادة الجوالة أم قادة المجموعة": "Choose: rover leadership council or group leaders",
  "زمردي": "Emerald", "خردلي": "Mustard", "نيلي": "Indigo", "أزرق جينز": "Denim blue", "أخضر غابة": "Forest green", "فحمي": "Charcoal", "طيني": "Clay", "جملي": "Camel", "ليموني": "Lime", "أزرق ثلجي": "Ice blue", "لون الرهط": "Patrol color", "كل رهط له لون مختلف. غيّر اللون المكرر": "Each patrol needs its own color. Change the repeated one",
  "أزرق كهربائي": "Electric blue", "لازوردي": "Azure", "أزرق ضبابي": "Mist blue", "مرجان أزرق": "Reef blue", "فيروزي فاتح": "Light turquoise", "أخضر عشبي": "Grass green", "أخضر نعناعي": "Mint", "صنوبري": "Pine", "يشمي": "Jade", "مريمي": "Sage", "زيتوني فاتح": "Light olive", "فستقي": "Pistachio", "عسلي": "Honey", "أصفر فاقع": "Bright yellow", "برتقالي فاتح": "Light orange", "مشمشي": "Apricot", "صخري": "Stone", "قمحي": "Wheat", "عاجي": "Ivory", "عسكري": "Army", "كاكي": "Khaki", "ترابي": "Earth", "أردوازي": "Slate", "رصاصي": "Lead grey", "باذنجاني": "Aubergine", "بنفسجي ملكي": "Royal purple", "أرجواني غامق": "Deep purple", "بنفسجي دخاني": "Smoky purple", "أزرق غامق": "Dark blue", "أزرق فاتح": "Light blue", "تركوازي": "Turquoise", "أخضر مزرقّ": "Blue-green", "أخضر مصفرّ": "Yellow-green", "برتقالي": "Orange", "بنّي": "Brown", "رملي وصحراوي": "Sand and desert", "كاكي وعسكري": "Khaki and army", "رمادي": "Grey", "بنفسجي غامق": "Dark purple", "نفس العائلة": "Same family", "قريب من": "Close to",
  "لا يوجد لون مناسب متبقٍّ. غيّر لون أحد الرهوط أولاً": "No suitable color left. Change another patrol's color first", "يجب أن يبقى رهط واحد على الأقل": "At least one patrol must remain", "اضغط «حفظ الإعدادات» لتثبيت الحذف": "Press Save settings to confirm", "اكتب اسم كل رهط، أو احذف الفارغ": "Name every patrol, or delete the empty one", "يوجد رهطان بالاسم نفسه": "Two patrols share the same name",
  "إضافة لقاء": "Add a meeting", "أساسي": "Main", "إضافي": "Extra", "إضافي · لا يُحتسب": "Extra · not counted", "لا يُحتسب": "Not counted", "اسم اللقاء": "Meeting name", "إضافة اللقاء": "Add meeting", "لقاءات مضافة": "Meetings added", "لا توجد لقاءات مضافة لهذه السنة بعد.": "No meetings added this year yet.", "لقاء سريع أو موسمي: له حضور ومسح، ولا يُحتسب في الالتزام.": "A quick or seasonal meeting: has attendance and scanning, but is not counted.", "لقاء واحد لكل شهر، ويُحتسب في الالتزام والترتيب.": "One per month, counted in commitment and ranking.", "قادم": "Upcoming", "ما أعلنه الأعضاء": "What members announced", "الوصول": "Arrival", "المغادرة": "Departure", "المسح يُفتح يوم اللقاء.": "Scanning opens on the meeting day.", "المسح يُفتح يوم اللقاء": "Scanning opens on the meeting day", "انتهى يوم اللقاء، والتسجيل يدوي من القائمة.": "The meeting day is over. Record manually from the list.", "متأخر وغادر مبكراً": "Late and left early", "متأخر + غادر": "Late + left early", "وصل": "Arrived", "غادر": "Left", "وقت الوصول": "Arrival time", "وقت المغادرة": "Departure time", "اختر الحالة": "Choose a status", "اكتب وقت المغادرة": "Enter the departure time", "وقت المغادرة يجب أن يكون بعد الوصول": "Departure must be after arrival", "مسح تسجيل هذا العضو؟": "Clear this member's record?", "تم مسح التسجيل": "Record cleared", "حذف اللقاء": "Delete meeting", "تم حذف اللقاء": "Meeting deleted", "اكتب اسم اللقاء": "Enter the meeting name", "تمت الإضافة، وصار اللقاء ظاهراً للأعضاء": "Added, and now visible to members", "كل الأشهر لها لقاء أساسي": "Every month already has a main meeting", "غادر بعد النهاية": "Left after the end", "كل الأعضاء مسجّلون": "All members are recorded", "تُضاف اللقاءات وتُعدَّل مواعيدها من صفحة": "Meetings are added and edited in", "لقاء إضافي": "Extra meeting",
  "باقي اللقاءات": "Other meetings",
  "النشاط القادم": "Next activity", "المؤتمر القادم": "Next conference", "أنت مسجّل": "You are registered", "انسحاب": "Withdraw", "مواعيد قادمة أخرى": "Other upcoming events", "المواعيد القادمة": "Upcoming events", "موعد جديد": "New event", "موعد واحد لكل شهر، ويُحتسب في الالتزام والترتيب.": "One per month, counted in commitment and ranking.", "ينعكس على «المشاركة الإضافية» فقط، ولا يُحتسب في الالتزام.": "Counts toward Extra participation only, not commitment.", "اسم الموعد": "Event name", "اسم الموعد (اختياري)": "Event name (optional)", "يحتاج تسجيل": "Needs registration", "يسجّل العضو اسمه، وتُحسب المقاعد والاحتياط.": "Members sign up; seats and waitlist are tracked.", "(0 = بلا حد)": "(0 = unlimited)", "المقاعد (0 = بلا حد)": "Seats (0 = unlimited)", "المقاعد": "Seats", "إضافة موعد": "Add event", "إضافة الموعد": "Add event", "القادمة": "Upcoming", "السابقة": "Past", "تعديل الموعد": "Edit event", "المشاركون": "Participants", "الاحتياط": "Waitlist", "انسحبوا": "Withdrew", "لم يسجّلوا": "Not registered", "مالية الموعد": "Event finances", "+ وارد آخر": "+ Other income", "إغلاق المالية": "Close finances", "إغلاق المالية وتحويل الفائض للصندوق": "Close and move surplus to the fund", "إغلاق المالية وتغطية العجز من الصندوق": "Close and cover deficit from the fund", "سجل الردود": "Reply log", "كل رد وتغيير بوقته، ولا يمكن تعديله.": "Every reply and change with its time. It cannot be edited.", "انسحب": "Withdrew", "سجّل في الاحتياط": "Join the waitlist", "سجّل": "Register", "سجّل من جديد": "Register again", "انتقل من الاحتياط إلى المشاركين": "Moved from waitlist to participants", "انتقل إلى الاحتياط": "Moved to waitlist", "(من القيادة)": "(by leadership)", "المقاعد: بلا حد": "Seats: unlimited", "المشاركة الإضافية": "Extra participation", "منفصلة عن الالتزام، ولا تؤثر على التقييم أو الترتيب.": "Separate from commitment; does not affect rating or ranking.", "لا توجد مواعيد إضافية مسجّلة بعد.": "No extra events recorded yet.", "بانتظار التأكيد": "Awaiting confirmation", "اللقاءات والأنشطة": "Meetings & activities", "المسح والتسجيل والتأكيد": "Scan, record and confirm", "المواعيد والتسجيل والردود": "Events, registration and replies", "لا يوجد ترتيب لهذه السنة بعد.": "No ranking for this year yet.", "صار لك مقعد، وانتقلت من الاحتياط إلى المشاركين.": "You got a seat and moved from the waitlist.", "رسومك مدفوعة": "Fee paid", "إذا انسحب مشارك تدخل مكانه حسب دورك.": "If someone withdraws you take the seat by turn.", "انسحبت": "You withdrew", "انتهى التسجيل.": "Registration closed.", "للانسحاب بعد الدفع راجع منظّم الموعد.": "To withdraw after paying, contact the organizer.", "بدأ الموعد، والتأكيد الآن عند قائد الحضور.": "The event has started; attendance is confirmed by the leader.", "تغيّر الموعد. أضفه من جديد إلى تقويمك.": "The event changed. Add it to your calendar again.", "الانسحاب": "Withdraw", "تأكيد الانسحاب": "Confirm withdrawal", "يأخذ أول الاحتياط مكانك.": "The first on the waitlist takes your seat.", "اكتب السبب ليُسجَّل غيابك بعذر.": "Write the reason so your absence is excused.", "اكتب السبب": "Write the reason", "تم انسحابك": "You have withdrawn", "تم تسجيلك": "You are registered", "أساسي · يُحتسب": "Main · counted", "بلا حد للمقاعد": "Unlimited seats", "تسجيل عضو": "Register member", "لا ردود بعد.": "No replies yet.", "دخل من الاحتياط": "From waitlist", "غيّر رده مرة": "Changed once", "غيّر رده مرتين": "Changed twice", "التقييمات": "Ratings", "التسجيل": "Registration", "احتياط": "Waitlist", "لم يسجّل": "Not registered", "موعد اليوم": "Today", "باقي المواعيد": "Other events", "تُضاف المواعيد وتُعدَّل من صفحة": "Events are added and edited in", "المسح يُفتح يوم الموعد.": "Scanning opens on the event day.", "المسح يُفتح يوم الموعد": "Scanning opens on the event day", "انتهى يوم الموعد، والتسجيل يدوي من القائمة.": "The event day is over. Record manually from the list.", "تأكيد الموعد: تسجيل من لم يحضر": "Confirm event: record who did not attend", "تم تأكيد الموعد": "Event confirmed", "تمت الإضافة، وصار الموعد ظاهراً للأعضاء": "Added and visible to members", "النشاط الآن": "Activity now", "كل الأشهر لها موعد أساسي": "Every month already has a main event", "اكتب اسم الموعد": "Enter the event name", "آخر موعد للتسجيل يجب أن يكون قبل الموعد": "The registration deadline must be before the event", "نسبة المشاركة": "Participation rate", "إلغاء التسجيل": "Cancel registration", "مشاركة": "Share", "مصروف على الموعد": "Event expense", "وارد آخر للموعد": "Other event income", "لا": "No", "نعم": "Yes", "ترتيب الرهوط ولوحة الشرف.": "Patrol ranking and honor board.",
  "تُغلق المالية بعد الموعد.": "Finances close after the event.",
  "عضو واحد بحاجة إلى متابعة": "1 member needs follow-up", "عضوان بحاجة إلى متابعة": "2 members need follow-up", "لم يُسجَّل له حضور بعد": "No attendance recorded yet", "انقطاع": "Dropped off", "متقطع": "Scattered", "اعتذارات": "Excuses", "عرض الكل": "Show all", "مراسلة عبر واتساب": "Message on WhatsApp", "اشتقنا إليك. ننتظرك في اللقاء القادم": "We miss you. See you at the next meeting",
  "تأخير متكرر": "Repeated lateness", "مغادرة متكررة": "Repeated early leave",
  "غياب عن المؤتمر بدون عذر": "Missed the conference without excuse",
  // سجلي
  "سجلي الشهري": "Monthly record", "الشهر": "Month", "النوع": "Type", "الحضور": "Attendance",
  "لقاء": "Meeting", "نشاط": "Activity", "مؤتمر": "Conference", "توقف": "Break", "تطوع": "Volunteering", "دورة تأهيلية": "Training course",
  "حاضر": "Present", "متأخر": "Late", "مغادرة مبكرة": "Left early", "غائب بعذر": "Excused", "غائب": "Absent", "لم يُمسح": "Not scanned",
  "دفعاتي": "My payments", "التاريخ": "Date", "المبلغ": "Amount", "ملاحظة": "Note", "لا دفعات مسجلة.": "No payments recorded.",
  // الإعلانات
  "لا إعلانات بعد.": "No announcements yet.", "للعشيرة": "Whole crew",
  // القيادة والأدوار
  "مدير النظام": "System admin", "قائد الحضور والغياب": "Attendance leader", "قائد المالية": "Finance leader", "أمين السر": "Secretary",
  "قائد الإعلام": "Media leader", "قائد التطوير والتدريب": "Training leader", "الرائد الأكبر": "Senior rover leader", "رائد رهط": "Patrol leader",
  "كل الصلاحيات": "Full access", "تسجيل الحضور": "Records attendance", "الرسوم والصندوق": "Fees and fund", "الانتساب والأعضاء": "Applications and members",
  "الخطة واللقاءات": "Plan and meetings", "متابعة كل الرهوط ورواد الرهوط": "Oversees all patrols and patrol leaders", "متابعة أفراد رهطه": "Follows his patrol",
  "الحضور والغياب": "Attendance", "مسح البطاقات وتسجيل الحالات": "Scan cards and record status", "رسوم الأعضاء": "Member fees",
  "تسجيل الدفعات والمتبقي": "Payments and balances", "صندوق العشيرة": "Crew fund", "الوارد والصادر والرصيد": "Income, expenses and balance",
  "طلبات الانتساب": "Applications", "مراجعة واعتماد": "Review and approve", "الأعضاء": "Members", "البيانات وحالة العضوية": "Details and status",
  "نشر إعلان جديد": "Post an announcement", "الخطة": "Plan", "اللقاءات والتكاليف": "Meetings and assignments", "المتابعة": "Follow-up",
  "التزام الأعضاء والتنبيهات": "Commitment and warnings", "الملاحظات": "Notes", "ملاحظة على عضو": "Note on a member", "الأدوار": "Roles",
  "توزيع الصلاحيات": "Assign permissions", "الإعدادات": "Settings", "السنة والرسوم والرهوط": "Year, fees and patrols", "سجل العمليات": "Activity log",
  "من عدّل ماذا": "Who changed what",
  // الحضور
  "تاريخ اللقاء": "Meeting date", "وقت البداية": "Start time", "حفظ التاريخ والوقت": "Save date and time", "📷 مسح بطاقة QR": "📷 Scan QR card",
  "إيقاف المسح": "Stop scanning", "قائمة الأعضاء": "Members", "شهر توقف: لا يُسجّل فيه حضور": "Break month: no attendance is recorded",
  "التاريخ ليس في هذا الشهر": "The date isn't in this month",
  "جلسة اللقاء": "Meeting session", "وقت النهاية": "End time", "مهلة التأخير (دقائق)": "Late grace (minutes)", "البداية": "Start",
  "متأخر بعد": "Late after", "النهاية": "End", "نوع المسح": "Scan type", "مسح الحضور": "Check-in", "مسح المغادرة": "Check-out",
  "بدء المسح": "Start scanning", "وقت الحضور": "Arrival time", "مسجّل مسبقاً": "already recorded", "غادر في الموعد": "Left on time",
  "لم يُسجَّل حضوره بعد": "hasn't checked in yet", "حدّد تاريخ اللقاء ووقت البداية والنهاية أولاً": "Set the meeting date, start and end time first",
  "وقت النهاية يجب أن يكون بعد البداية": "End time must be after the start", "وقت البداية الافتراضي": "Default start time",
  "وقت النهاية الافتراضي": "Default end time", "الوقت": "Time",
  // الرسوم والصندوق
  "المحصّل": "Collected", "تسجيل دفعة": "Record a payment", "العضو": "Member", "المبلغ (دينار)": "Amount (JOD)",
  "مثال: رسوم سنوية كاملة": "e.g. full annual fee", "حفظ الدفعة": "Save payment", "حالة الأعضاء": "Members' status", "المدفوع": "Paid",
  "المتبقي": "Due", "الحالة": "Status", "مدفوع": "Paid", "جزئي": "Partial", "غير مدفوع": "Unpaid", "غير مُلزَم": "Exempt",
  "أدخل مبلغاً صحيحاً": "Enter a valid amount", "تم تسجيل الدفعة": "Payment recorded", "الرصيد الحالي": "Current balance",
  "حركة جديدة": "New entry", "وارد": "Income", "صادر": "Expense", "البند": "Item", "مثال: رسوم شهر 1، مستلزمات نشاط": "e.g. January fees, activity supplies", "مثال: رسوم شهر يناير، مستلزمات نشاط": "e.g. January fees, activity supplies",
  "رقم الإيصال أو ملاحظة": "Receipt no. or note", "حفظ الحركة": "Save entry", "الحركات": "Entries", "لا حركات بعد.": "No entries yet.",
  "أدخل المبلغ والبند": "Enter the amount and item",
  // الانتساب والأعضاء
  "الرهط": "Patrol", "اعتماد وتوليد رقم": "Approve & assign number", "لا طلبات جديدة.": "No new applications.",
  "رفض طلب الانتساب؟": "Reject this application?", "اعتماد": "Approve", "إضافة صور": "Add photos", "ملاحظة جديدة": "New note", "لا عمليات مسجلة بعد.": "No activity yet.", "و:": "ID:", "بحث بالاسم أو الرقم": "Search by name or number", "+ إضافة عضو يدوياً": "+ Add a member",
  "مستمر": "Active", "مستجد": "New", "مجمّد مؤقتاً": "On hold", "منقطع": "Inactive", "منسحب": "Withdrawn", "مفصول": "Dismissed", "منتقل للقيادة": "Moved to leadership",
  "الاسم": "Name", "الرقم التالي تلقائياً": "Next number automatically", "— قيادة / بدون رهط —": "— Leadership / no patrol —",
  "حالة العضوية": "Membership status", "حفظ التعديلات": "Save changes", "حفظ وتوليد رقم عضوية": "Save & assign number",
  "الاسم والرقم الوطني والهاتف وتاريخ الميلاد مطلوبة": "Name, national ID, phone and date of birth are required", "تمت الإضافة ✅": "Added ✅",
  "يفعّل العضو حسابه برقم العضوية وهاتفه وتاريخ ميلاده ورقمه الوطني.": "The member activates with their membership no., phone, date of birth and national ID.",
  "الرقم مستخدم": "Number already used",
  // الإعلانات (القيادة)
  "العنوان": "Title", "النص": "Text", "صور (اختياري، حتى 3 صور)": "Photos (optional, up to 3)", "موجّه إلى": "Audience", "العشيرة كلها": "Whole crew",
  "نشر الإعلان": "Post", "الإعلانات المنشورة": "Posted announcements", "لا شيء بعد.": "Nothing yet.", "أكمل العنوان والنص": "Add a title and text",
  "حذف الإعلان؟": "Delete this announcement?", "الحد 3 صور؛ أخذنا أول 3": "Up to 3 photos; the first 3 were kept",
  // الخطة
  "المحاور": "Topics", "التكليف": "Assignment", "إضافة للخطة": "Add to plan", "الخطة فارغة.": "The plan is empty.",
  "حذف من الخطة؟": "Remove from the plan?", "أدخل التاريخ والعنوان": "Enter the date and title",
  // المتابعة
  "الأعضاء الفعّالون": "Active members", "الالتزام العام": "Overall commitment", "عليهم تنبيه": "With warnings", "السنة": "Year",
  "🏅 تحديث لوحة الشرف للأعضاء": "🏅 Update the honor board", "الالتزام": "Commitment", "التقييم": "Rating", "تنبيهات": "Warnings",
  "تم تحديث لوحة الشرف": "Honor board updated",
  // الملاحظات
  "الملاحظة": "Note", "من يراها؟": "Visible to", "القيادة فقط (داخلية)": "Leadership only (internal)", "العضو والقيادة": "Member and leadership",
  "حفظ الملاحظة": "Save note", "ظاهرة للعضو": "Visible to member", "داخلية": "Internal", "لا ملاحظات.": "No notes.", "اكتب الملاحظة": "Write the note",
  // الأدوار والإعدادات
  "تظهر هنا الحسابات المفعّلة فقط. الشخص يمكن أن يحمل أكثر من دور.": "Only activated accounts appear here. A person can hold more than one role.",
  "رهطه (لرائد الرهط)": "His patrol (for patrol leader)", "اختيار العضو": "Choose a member", "بحث بالاسم أو رقم العضوية": "Search by name or membership no.",
  "مثال: عارف أو 0001": "e.g. Aref or 0001", "أو اختر من القائمة": "Or pick from the list", "— اختر عضواً —": "— Choose a member —",
  "تظهر الحسابات المفعّلة فقط. الشخص يمكن أن يحمل أكثر من دور.": "Only activated accounts appear. A person can hold more than one role.",
  "أصحاب الأدوار": "Role holders", "أهلاً": "Hi", "طلبات جديدة": "New applications", "المحتوى": "Content", "الإدارة": "Administration", "المالية": "Finance", "لا أحد يحمل دوراً بعد.": "No one holds a role yet.", "لا نتائج.": "No results.", "اختر رهطه من القائمة": "Choose his patrol from the list", "— اختر الرهط —": "— Choose patrol —",
  "لا يمكنك إزالة دور المدير عن نفسك": "You can't remove your own admin role",
  "الرسوم الشهرية": "Monthly fee", "وقت البداية الافتراضي (بعده يُحسب تأخير)": "Default start time (after it counts as late)",
  "الأعضاء يرون رصيد صندوق العشيرة": "Members can see the fund balance", "الرهوط": "Patrols", "+ رهط": "+ Patrol", "نوع كل شهر": "Month types",
  "حدود التقييم والتنبيهات": "Rating and warning thresholds", "متميز ≥": "Excellent ≥", "ملتزم ≥": "Committed ≥", "يحتاج متابعة ≥": "Needs follow-up ≥",
  "تنبيه ≥": "Warning ≥", "غيابات": "Absences", "تأخيرات": "Late arrivals", "مغادرات": "Early leaves", "حفظ الإعدادات": "Save settings", "رهط جديد": "New patrol",
  "الوقت": "Time", "من": "By", "العملية": "Action",
  // حسابي
  "بياناتي": "My details", "المهارات": "Skills", "تاريخ الانتساب": "Joined", "لتصحيح أي معلومة تواصل مع أمين السر.": "To correct any detail, contact the secretary.",
  "المظهر": "Appearance", "تلقائي": "Auto", "فاتح": "Light", "داكن": "Dark", "«تلقائي» يتبع إعداد جهازك.": "“Auto” follows your device setting.",
  "تغيير كلمة السر": "Change password", "كلمة السر الحالية": "Current password", "كلمة السر الجديدة": "New password",
  "تأكيد كلمة السر الجديدة": "Confirm new password", "تسجيل الخروج": "Sign out", "تسجيل الخروج من هذا الجهاز؟": "Sign out of this device?",
  "اكتب كلمة السر الحالية": "Enter your current password", "كلمة السر الجديدة لا تحقق الشروط": "The new password doesn't meet the requirements",
  "تم تغيير كلمة السر ✅": "Password changed ✅", "كلمة السر الحالية غير صحيحة": "Current password is incorrect",
  // ---- الإضافات: الإحصاء والتقييم والمطالبة والبطاقة ونسيت كلمة السر ----
  "نسيت كلمة السر؟": "Forgot password?", "لحماية حسابك، استرجاعه يتم عن طريق أمين السر:": "To keep your account safe, recovery goes through the secretary:",
  "تواصل مع": "Contact the", "أمين السر": "Secretary", "واطلب إعادة تعيين حسابك.": "and ask them to reset your account.",
  "بعد إبلاغك بذلك، افتح «تفعيل حسابي» وأدخل رقم عضويتك وهاتفك وتاريخ ميلادك ورقمك الوطني.": "Once they confirm, open “Activate my account” and enter your membership no., phone, date of birth and national ID.",
  "اختر كلمة سر جديدة وادخل فيها.": "Choose a new password and sign in with it.", "تفعيل حسابي من جديد": "Re-activate my account",
  "كلمة السر غير صحيحة. إذا نسيتها اضغط «نسيت كلمة السر؟».": "Wrong password. If you forgot it, tap “Forgot password?”.",
  "رقم العضوية غير موجود أو كلمة السر غير صحيحة. إذا كانت أول مرة، فعّل حسابك أولاً.": "Membership no. not found or wrong password. If this is your first time, activate your account first.",
  "محاولات خاطئة كثيرة. انتظر قليلاً وحاول مرة أخرى.": "Too many wrong attempts. Wait a little and try again.", "لا يوجد اتصال بالإنترنت.": "No internet connection.",
  "تمت إعادة تعيين حسابك من أمين السر. فعّله من جديد واختر كلمة سر جديدة.": "The secretary reset your account. Activate it again and choose a new password.",
  "رقم العضوية غير موجود في سجل العشيرة، أو البيانات غير مطابقة. تأكد من الرقم، أو راجع أمين السر.": "Membership no. not found in the register, or the details don't match. Check the number or contact the secretary.",
  "البيانات لا تطابق سجل العشيرة لهذا الرقم. تأكد من رقم الهاتف وتاريخ الميلاد والرقم الوطني كما هي في السجل، أو راجع أمين السر.": "These details don't match the register for this number. Check your phone, date of birth and national ID, or contact the secretary.",
  "تسجيل الدخول": "Sign in", "تقديم طلب انتساب": "Apply to join",
  "لديك طلب انتساب مُرسل وهو قيد المراجعة. تابعه من «متابعة طلبي».": "You already have an application under review. Track it from “My application”.",
  "لا يوجد طلب انتساب بهذه البيانات. تأكد أن الرقم الوطني وتاريخ الميلاد مطابقان لما كتبته في الطلب.": "No application found with these details. Make sure the national ID and date of birth match what you submitted.",
  "تعذّر الاتصال. تأكد من الإنترنت وحاول مرة أخرى.": "Couldn't connect. Check your internet and try again.",
  "هل ستحضر؟": "Will you attend?", "سأحضر": "I'll attend", "سأتأخر": "I'll be late", "معتذر": "Can't make it", "السبب": "Reason", "إرسال": "Send", "تغيير": "Change",
  "مثال: لديّ امتحان حتى الساعة 5": "e.g. I have an exam until 5", "اكتب السبب ليعرفه قائد الحضور": "Write the reason for the attendance leader",
  "وصل ردّك لقائد الحضور ✅": "Your reply reached the attendance leader ✅", "بدأ اللقاء، والتأكيد الآن عند قائد الحضور.": "The meeting has started; the attendance leader confirms now.",
  "لم يُحدَّد موعد اللقاء بعد.": "The meeting time isn't set yet.", "إرسال التقييم": "Send rating", "يصل تقييمك وملاحظتك إلى القيادة باسمك.": "Your rating and comment reach the leadership with your name.", "بدون ملاحظة": "No comment", "عضو": "Member",
  "ما الذي أعجبك؟ وما الذي يمكن تحسينه؟ (اختياري)": "What did you like? What could be better? (optional)", "اختر عدد النجوم": "Pick a star rating", "شكراً على تقييمك 🌿": "Thanks for your rating 🌿",
  "بطاقة العضوية": "Membership card", "حفظ الصورة": "Save image", "طباعة": "Print", "إغلاق": "Close",
  "إعلان جديد": "New announcement", "كل الإعلانات": "All announcements", "تم": "OK",
  "الإحصاء المسبق": "Pre-meeting count", "ما أعلنه الأعضاء قبل اللقاء. يتم التأكيد الفعلي بالمسح أو بالأزرار.": "What members announced before the meeting. Actual confirmation is by scanning or the buttons.",
  "سيحضر": "Attending", "سيتأخر": "Late", "لم يرد": "No reply", "حفظ موعد اللقاء": "Save meeting time",
  "بعد الحفظ يظهر الموعد للأعضاء ليعلنوا حضورهم أو تأخرهم أو اعتذارهم.": "Once saved, members see it and can say if they'll attend, be late or can't make it.",
  "تأكيد اللقاء: تسجيل من لم يحضر": "Confirm meeting: record who didn't come", "تم تأكيد اللقاء": "Meeting confirmed", "كل الأعضاء مسجلون": "All members are recorded",
  "يُؤكَّد اللقاء يوم انعقاده أو بعده": "Confirm the meeting on its day or after", "تم حفظ الموعد، وصار ظاهراً للأعضاء": "Time saved and visible to members",
  "اللقاءات": "Meetings", "المواعيد والإحصاء والتقييمات": "Times, counts and ratings", "الإحصاء المسبق والمسح والتأكيد": "Pre-count, scanning and confirmation",
  "تحديد موعد لقاء": "Set a meeting time", "حفظ الموعد": "Save time", "لقاءات محددة الموعد": "Scheduled meetings", "بدون موعد": "Not scheduled",
  "لا تعليقات مكتوبة.": "No written comments.", "البداية": "Start", "النهاية": "End", "الشهر": "Month", "التاريخ": "Date",
  "مطالبة": "Request", "أرسل بصفتي": "Send as", "بلا رقم": "No phone", "لا يوجد متأخرون 👏": "Nobody owes fees 👏",
  "رسالة واتساب جاهزة فيها الاسم والشهر والمبلغ، وتوقيعها وصيغتها حسب صفتك.": "A ready WhatsApp message with the name, month and amount, worded and signed for your role.",
  "نسبة التحصيل حسب الرهط": "Collection rate by patrol", "المتبقي ومطالبة الأعضاء": "Balances and fee requests", "الدفعات والمتبقي ومطالبة الأعضاء": "Payments, balances and fee requests",
  "الرائد الأكبر": "Senior Leader", "نسبة الالتزام شهرياً": "Monthly commitment", "اضغط على شهر لعرض نسبته": "Tap a month to see its rate",
  "الالتزام حسب الرهط": "Commitment by patrol", "توزيع حالات الحضور": "Attendance breakdown", "الرسوم البيانية": "Charts", "تظهر الرسوم بعد تسجيل أول لقاء.": "Charts appear after the first recorded meeting.",
  "حساب الدخول": "Sign-in account", "الحالة": "Status", "مفعّل ✅": "Active ✅", "غير مفعّل بعد": "Not activated yet", "بانتظار إعادة التفعيل": "Awaiting re-activation", "غير معروف": "Unknown",
  "إذا نسي العضو كلمة السر: أعد تعيين حسابه، ثم يفعّله من جديد ببياناته ويختار كلمة سر جديدة.": "If a member forgot their password: reset the account, then they re-activate it with their details and a new password.",
  "إعادة تعيين كلمة السر": "Reset password", "إعادة التعيين": "Reset", "تمت إعادة التعيين. بلّغ العضو يفعّل حسابه من جديد": "Reset done. Tell the member to re-activate their account",
  "هذا حساب قيادي؛ إعادة تعيينه من مدير النظام": "This is a leadership account; the system admin resets it",
  "شهر بشهر": "Month by month", "حالة كل عضو": "Each member", "دفع": "Paid", "لم يدفع": "Not paid", "دفع ✓": "Paid ✓", "إلغاء": "Cancel",
  "دفعة سابقة": "Earlier payment", "متأخر حتى الآن": "Overdue so far", "ملتزم ✓": "Up to date ✓", "متأخر شهر": "1 month overdue", "متأخر شهرين": "2 months overdue", "مدفوع": "Paid", "متأخر": "Late", "لم يحن بعد": "Not due yet",
  "أرسل المطالبة بصفتي": "Send the request as", "أشهر مدفوعة": "Months paid", "لا دفعات مسجلة.": "No payments recorded.", "تاريخ الدفع": "Paid on",
  "اضغط على العضو لتسجيل أكثر من شهر مرة واحدة.": "Tap a member to record several months at once.", "أُلغيت الدفعة": "Payment cancelled", "تم الحفظ": "Saved",
  "إلغاء الدفعة": "Cancel payment", "السنة كاملة": "Whole year", "ترتيب الرهوط": "Patrol ranking", "يبدأ ظهور ترتيب الرهوط بعد أول لقاء يُسجَّل فيه الحضور. تتنافس الرهوط على:": "The patrol ranking starts after the first meeting with recorded attendance. Patrols compete on:", "النسب ظاهرة لمجلس القيادة فقط.": "Percentages are visible to the leadership council only.",
  "تسجيل دفعات سابقة (محسوبة بالصندوق)": "Record earlier payments (already in the fund)", "دفعات سابقة": "Earlier payments", "سابقة": "Earlier", "للمبالغ المسجّلة في الصندوق مسبقاً فقط: تُحتسب مدفوعة للعضو ولا تُضاف إلى الصندوق. سجّل الدفعات العادية، حتى المتأخرة، من صفحة العضو.": "Only for amounts already recorded in the fund: marked paid for the member without adding to the fund. Record normal payments, even late ones, from the member page.",
  "كل الأعضاء مسدّدون لهذا الشهر.": "All members are marked paid for this month.", "حدّد من دفعوا": "Tick those who paid", "العشيرة": "Clan", "لا توجد أنشطة ولا ترتيب لهذه السنة بعد.": "No activities or rankings this year yet.", "متأخرة عن موعدها": "Overdue", "موعد الإرجاع": "Return by", "حدّد موعد الإرجاع": "Set a return date", "يجب أن يكون موعد الإرجاع بعد التسليم": "Return date must be after handover",
  "ماذا تريد أن تفعل؟": "What do you want to do?", "تسجيل الإرجاع": "Record return", "تمديد موعد الإرجاع": "Extend return date", "موعد الإرجاع الجديد (للتمديد)": "New return date (to extend)", "اختر موعداً جديداً من اليوم أو بعده": "Choose a date from today on", "انمدّد الموعد": "Date extended", "مشاركة على واتساب": "Share on WhatsApp", "دليل المهارات": "Skills directory", "من يملك كل مهارة": "Who has which skill", "العهدة": "Custody", "أدوات العشيرة ومن استلمها": "Clan equipment and who has it", "أمين العهدة": "Custody officer",
  "الأنشطة والرحلات": "Activities and trips", "التسجيل ومالية كل نشاط على حدة": "Registration and per-activity finances", "الأكثر التزاماً بالحضور": "Best attendance", "الأكثر إتماماً للتكاليف": "Most assignments completed", "الأكثر تحصيلاً للرسوم": "Best fee collection",
  "لا توجد بيانات كافية بعد.": "Not enough data yet.", "(رهطك)": "(your patrol)", "تظهر النسب لمجلس القيادة فقط. يرى الأعضاء الترتيب دون أرقام.": "Percentages are shown to the leadership council only. Members see the order without numbers.",
  "المهارة": "Skill", "كل المهارات": "All skills", "بحث بالاسم": "Search by name", "اسم العضو أو المهارة": "Member name or skill", "لا يوجد أحد بهذه المهارة.": "No one with this skill.",
  "الأدوات": "Items", "عهدة عند الأعضاء": "Out with members", "تسليم عهدة": "Hand over item", "الأداة": "Item", "العدد": "Quantity", "تاريخ التسليم": "Handover date", "ملاحظة (اختياري)": "Note (optional)", "تسليم": "Hand over",
  "عند الأعضاء الآن": "Currently with members", "لا توجد عهدة عند أحد.": "Nothing is out.", "إرجاع": "Return", "متأخرة": "Overdue", "لا توجد أدوات بعد.": "No items yet.", "+ إضافة أداة": "+ Add item", "آخر المرجوعات": "Recent returns",
  "أداة جديدة": "New item", "اسم الأداة": "Item name", "العدد الكلي": "Total quantity", "مكان التخزين (اختياري)": "Storage place (optional)", "سليمة": "Good", "تحتاج صيانة": "Needs repair", "تالفة": "Damaged", "مفقودة": "Lost",
  "تمت إضافة الأداة": "Item added", "تم حذف الأداة": "Item deleted", "لا يمكن حذفها وبعضها عند الأعضاء.": "Can't delete while some are out.", "تاريخ الإرجاع": "Return date", "حالتها عند الإرجاع": "Condition on return", "تم الإرجاع": "Returned", "حذف التسليم (إن سُجّل خطأً)": "Delete handover (if recorded by mistake)", "تم حذف التسليم": "Handover deleted",
  "عهدتي": "My custody", "رجّعها": "Return it", "للإرجاع سلّمها لأمين العهدة.": "To return, hand it to the custody officer.", "اكتب الاسم والعدد": "Enter name and quantity",
  "نشاط جديد": "New activity", "الاسم": "Name", "المكان": "Place", "الرسوم (د.أ)": "Fee (JOD)", "عدد المقاعد": "Seats", "آخر موعد للتسجيل": "Registration deadline", "التفاصيل (اختياري)": "Details (optional)", "إضافة النشاط": "Add activity",
  "مفتوحة": "Open", "مغلقة": "Closed", "لا توجد أنشطة مفتوحة.": "No open activities.", "مجاني": "Free", "اكتب اسم النشاط وتاريخه": "Enter activity name and date", "يجب أن يكون آخر موعد للتسجيل قبل النشاط": "Deadline must be before the activity", "تمت إضافة النشاط وسيظهر للأعضاء": "Activity added and visible to members",
  "رجوع للأنشطة": "Back to activities", "مغلق": "Closed", "مفتوح": "Open", "تعديل النشاط": "Edit activity", "مالية النشاط": "Activity finances", "الوارد": "Income", "المصاريف": "Expenses", "عجز": "Deficit", "الرصيد": "Balance",
  "+ مصروف": "+ Expense", "+ وارد ثاني": "+ Other income", "الإغلاق والتحويل إلى الصندوق من مهام قائد المالية.": "Closing and transfer to the fund is done by the finance leader.", "+ تسجيل عضو": "+ Register member", "لم يسجّل أحد بعد.": "No one registered yet.",
  "مصروف على النشاط": "Activity expense", "وارد ثاني للنشاط": "Other activity income", "البند": "Item", "تمت الإضافة": "Added", "تم الحذف": "Deleted", "نُقل إلى المسجّلين": "Moved to registered", "أُلغي التسجيل": "Registration cancelled", "تسجيل عضو في النشاط": "Register member", "اختر عضو": "Choose a member", "تم التسجيل": "Registered",
  "أُغلق النشاط": "Activity closed", "إغلاق": "Close", "لم يدفع": "Not paid", "انتظار": "Waitlist", "دفع": "Paid", "حضر": "Attended", "لم يحضر": "Absent", "تثبيت": "Confirm", "إلغاء": "Cancel",
  "قائمة الانتظار": "Waitlist", "مسجّل": "Registered", "دافع": "Paid", "سجّلني": "Register me", "انتهى التسجيل": "Registration closed", "أُضفت إلى قائمة الانتظار": "Added to waitlist", "تم تسجيلك في النشاط": "You're registered", "إلغاء تسجيلك في النشاط؟": "Cancel your registration?", "أُلغي تسجيلك": "Registration cancelled", "اكتملت المقاعد": "Full", "الوضع الدراسي": "Education status", "طالب جامعي": "University student", "خريج": "Graduate", "غير جامعي": "Non-university", "الجامعة أو الكلية": "University or college", "ما عملك؟": "What do you do for work?", "الوظيفة أو المهنة": "Job or profession",
  "اختر الوضع الدراسي": "Choose education status", "اكتب الجامعة والتخصص": "Enter university and major", "اختر السنة الدراسية": "Choose study year", "اكتب عملك": "Enter your work", "العمل": "Work", "السادسة": "Sixth",
  "أكمل الحقول الإجبارية: مكان السكن، المهارة الأساسية": "Complete required fields: residence, main skill", "الحالة": "Status", "بدون رسوم انتساب (عضو مستمر).": "No joining fee (continuing member).", "مجلس قيادة الجوالة": "Rover Leadership Council", "قادة المجموعة": "Group leaders", "بدون رهط": "No patrol", "المجموعة": "Group", "الكل": "All", "رسوم الرهوط والمجموعات": "Fees by patrol and group", "المطلوب": "Due", "المحصّل": "Collected", "المتبقي": "Remaining", "النسبة": "Rate", "المجموع": "Total", "العدد": "Count", "تاريخ الانضمام للمجموعة": "Date joined the group", "للمستجد تاريخ اليوم. للمستمر اكتب تاريخ انضمامه الحقيقي للمجموعة.": "For new members it is today. For continuing members, enter the real date they joined the group.", "نسخ رقم العضوية": "Copy member number", "تم نسخ رقم العضوية": "Member number copied", "تم النسخ": "Copied", "إرسال بيانات التفعيل واتساب": "Send activation details on WhatsApp", "رجوع للأعضاء": "Back to members", "التزام رهطك والتنبيهات": "Your patrol's commitment and alerts", "صفته:": "Role type:", "عدد المحاور": "Number of topics", "محور واحد": "One topic", "محورين": "Two topics", "اسم المحور الأول": "First topic name", "اسم المحور الثاني": "Second topic name", "اسم المحور ": "Topic name", "اسم المحور": "Topic name",
  "اكتب اسم المحورين": "Write both topic names", "اكتب اسم المحور": "Write the topic name", "المحور الأول": "First topic", "المحور الثاني (اتركه فارغاً إن كان محوراً واحداً)": "Second topic (leave empty for one topic)", "اكتب اسم المحور الأول": "Write the first topic name",
  "المحاور:": "Topics:", "المحور:": "Topic:", "المحاور مأخوذة من الخطة. لكل محور تكليف أو أكثر.": "Topics come from the plan. Each topic has one or more assignments.", "لا توجد محاور لهذا اللقاء في الخطة. أضفها من «الخطة» أو اكتب المحور هنا.": "This meeting has no topics in the plan. Add them in the plan or type one here.", "خطة اللقاءات والأنشطة": "Meetings and activities plan", "الخطة والتكاليف": "Plan and assignments", "التكاليف": "Assignments", "محاور كل لقاء وتكاليفه ومن أتمّها": "Each meeting's topics, assignments and who completed them", "تكاليفي": "My assignments", "أتممته": "Completed", "لم أُتمّها": "not completed", "لم أُتمّه": "Not completed", "بانتظار التقييم": "Awaiting review",
  "راجع قائد التدريب والتطوير": "See the training & development leader", "تكليف جديد": "New assignment", "اللقاء": "Meeting", "المحور": "Topic", "التكليف": "Assignment", "تفاصيل (اختياري)": "Details (optional)", "تفاصيل": "Details",
  "إضافة التكليف لكل الأعضاء": "Add assignment for all members", "اللقاء الواحد فيه محور أو محورين، وكل محور فيه تكليف أو أكثر. اكتب نفس اسم المحور لتكليف ثاني بنفس المحور.": "A meeting has one or two topics, each with one or more assignments. Use the same topic name to add another assignment to it.",
  "لا توجد تكاليف لهذه السنة بعد.": "No assignments this year yet.", "اكتب التكليف": "Write the assignment", "تمت إضافة التكليف لكل الأعضاء": "Assignment added for all members", "من أتمّ التكليف": "Who completed it", "رجوع للتكاليف": "Back to assignments",
  "تعديل التكليف": "Edit assignment", "أتمّ": "Completed", "لم يتم": "Not completed", "ما تحدّد": "Not set", "تم حذف التكليف": "Assignment deleted",
  "يظهر من": "Shown from", "حتى": "Until", "المدة الافتراضية أسبوع. بعد آخر يوم يختفي عند الأعضاء ويُحذف.": "Default is one week. After the last day it disappears for members and is deleted.", "يجب أن يكون تاريخ النهاية بعد البداية": "End date must be after start",
  "ظاهر": "Live", "لم يبدأ بعد": "Scheduled", "انتهى": "Ended", "لا إعلانات حالياً.": "No announcements right now.", "كلها مقروءة": "All read", "ملغى": "Cancelled", "نوع كل شهر": "Type of each month", "إذا أُلغيت فعالية شهر أو تحوّل لقاء إلى نشاط، غيّره من هنا. الشهر الملغى لا يُحتسب في الالتزام.": "If a month's event is cancelled or a meeting becomes an activity, change it here. A cancelled month doesn't count toward commitment.",
  "حضور اللقاءات": "Meetings attended", "المؤتمر:": "Conference:", "المؤتمر": "Conference", "يُتابَع منفصلاً ولا يدخل في نسب الالتزام، والغياب عنه بدون عذر يُظهر تنبيهاً.": "Tracked separately, not counted in commitment rates; an unexcused absence raises an alert.", "حضروا": "Attended", "غابوا بدون عذر": "Unexcused absences", "غير مسجّلين": "Not recorded",
  "تظهر نسب الالتزام بعد تسجيل أول لقاء أو نشاط (غير المؤتمر).": "Commitment rates appear after the first meeting or activity is recorded (other than the conference).", "(لا يدخل في النسبة)": "(not counted)", "فرد رهط": "Patrol member", "رائد رهط": "Patrol leader", "رائد أكبر": "Senior leader", "قائد": "Leader", "بدون صفة": "No role set", "الصفة": "Role", "الصفة *": "Role *",
  "حدّد صفة العضو: فرد رهط، رائد رهط، رائد أكبر أو قائد": "Choose the member's role: patrol member, patrol leader, senior leader or leader",
  "لقاء سابق لتشغيل النظام: سجّل فقط من حضر ومن غاب.": "A past meeting from before the system: just record who attended and who was absent.", "الأعضاء المضافون": "Members added", "الحسابات المفعّلة": "Activated accounts", "صفحة كل عضو: بياناته وحضوره ورسومه": "Each member's page: details, attendance, fees", "اتصال": "Call", "واتساب": "WhatsApp", "حضور": "Present", "تأخير": "Late", "غياب": "Absent",
  "متأخر أو غادر": "Late or left early", "بعذر": "Excused", "فتح رسومه": "Open his fees", "البيانات": "Details", "الهاتف": "Phone", "السكن": "Residence", "المهارات": "Skills", "تاريخ الانضمام": "Joined",
  "تعديل البيانات وحالة العضوية": "Edit details and membership status", "ملاحظات القيادة": "Leadership notes", "ملاحظة جديدة": "New note", "القيادة فقط": "Leadership only", "لا ملاحظات.": "No notes.",
  "لا توجد لقاءات مسجّلة لهذه السنة بعد.": "No meetings recorded this year yet.", "مطالبة المتأخرين دفعة واحدة": "Remind all overdue members", "تُفتح رسالة واتساب لكل عضو بالترتيب، وتضغط إرسال لكل واحد.": "A WhatsApp message opens for each member in turn; you tap send for each.",
  "ابدأ": "Start", "إيقاف": "Stop", "تخطّي": "Skip", "انتهى": "Done", "لا يوجد من تصله رسالة": "Nobody to message",
  "لا توجد لقاءات مسجّلة لهذه السنة بعد. تظهر النسبة بعد أول لقاء يُسجَّل فيه حضورك.": "No meetings recorded this year yet. Your rate appears after your first recorded meeting.", "لا يوجد موعد لقاء محدد لهذا الشهر. احفظ الموعد ليبدأ الإحصاء.": "No meeting is scheduled for this month. Save the time to start the count.", "النسخ الاحتياطي": "Backup", "تُحفظ نسخة تلقائياً أول كل شهر. إذا حُذف شيء بالخطأ يمكنك استرجاعه من هنا.": "A copy is saved automatically at the start of each month. If something is deleted by mistake, you can restore it here.", "فتح النسخ الاحتياطي": "Open backup", "تُحفظ نسخة تلقائياً أول كل شهر، وتبقى هنا آخر 3 نسخ. الاسترجاع يعيد المحذوف فقط، ولا يغيّر ولا يحذف أي شيء موجود.": "A copy is saved automatically at the start of each month; the last 3 are kept here. Restoring only brings back deleted items and never changes or deletes existing data.", "حفظ نسخة الآن": "Save a copy now", "جارٍ الحفظ…": "Saving…", "تم حفظ النسخة": "Copy saved", "النسخ المحفوظة": "Saved copies", "لا توجد نسخ محفوظة بعد.": "No saved copies yet.", "ماذا تريد أن تسترجع؟": "What do you want to restore?", "عرض المحذوف": "Show deleted items", "اللقاءات والحضور": "Meetings and attendance", "جارٍ المقارنة…": "Comparing…", "لا يوجد شيء محذوف. كل ما في النسخة موجود الآن.": "Nothing is missing. Everything in this copy still exists.", "راجع القائمة": "Review the list", "أزل العلامة عمّا حُذف عمداً.": "Untick anything deleted on purpose.", "اختر قسماً واحداً على الأقل": "Choose at least one section", "استرجاع": "Restore", "جارٍ الاسترجاع…": "Restoring…", "تم الاسترجاع": "Restored", "المبلغ المدفوع (د.أ)": "Amount paid (JOD)", "مثال: 5": "e.g. 5", "تسجيل الدفعة": "Record payment", "اتركه دون علامة إن كانت محسوبة في الصندوق من قبل.": "Leave unticked if it is already counted in the fund.", "لن يتغيّر الصندوق": "The fund won't change", "منها سابقة": "Includes earlier", "أُلغيت الدفعة، والصندوق محدّث": "Payment cancelled, fund updated", "صباح الخير": "Good morning", "مساء الخير": "Good evening", "البطاقة": "Card", "تكبير رمز الحضور": "Enlarge attendance code", "رمز الحضور": "Attendance code", "اليوم": "Today", "غداً": "Tomorrow", "بعد يومين": "In 2 days", "قيد المتابعة": "pending", "أتممت تكاليفك": "Assignments done", "رسومك مسدّدة": "Fees paid up", "رسومي": "My fees", "تظهر نسبتك بعد أول لقاء يُسجَّل فيه حضورك.": "Your rate appears after the first meeting with recorded attendance.", "أشهر السنة": "Months", "متأخر أو غادر مبكراً": "Late or left early", "التفاصيل": "Details", "خيارات أخرى": "More options", "تاريخ الدفع عند الضغط على الشهر": "Payment date when tapping a month", "الصادر": "Expenses", "لم يتغيّر هذا الشهر": "No change this month", "د.أ": "JOD", "لا يوجد متأخرون": "Nobody is overdue", "تذكير غير المفعّلين": "Remind inactive accounts", "لا يوجد رقم هاتف لغير المفعّلين": "No phone numbers for inactive accounts", "كل الأعضاء مسجّلين": "All members recorded", "شكراً على تقييمك": "Thanks for your rating", "حُذفت صور هذا الإعلان تلقائياً لقِدمه.": "This announcement's images were removed automatically because it's old.", "لوحة الشرف": "Honor board", "تحديث لوحة الشرف للأعضاء": "Update the members' honor board", "بحث بالاسم أو رقم العضوية": "Search by name or membership no.", "لم يُسجَّلوا بعد": "Not recorded yet", "الحاضرون والمتأخرون": "Present & late", "الغائبون": "Absent", "أعلنوا اعتذاراً": "Said they can't come", "— الحالة —": "— Status —", "كل الأعضاء مسجّلين ✓": "All members recorded ✓", "لا أحد.": "Nobody.", "المحصّل هذا الشهر": "Collected this month", "المتأخر الكلي": "Total overdue", "عدد المتأخرين": "Members overdue", "بحث": "Search", "الاسم أو رقم العضوية": "Name or membership no.", "عرض": "Show", "المتأخرون": "Overdue", "كل الأعضاء": "All members", "الملتزمون": "Up to date", "كل الرهوط": "All patrols", "ملتزم": "Up to date", "دفع الانتساب": "Joining fee paid", "الانتساب غير مدفوع": "Joining fee unpaid", "لا نتائج.": "No results.", "لا يوجد متأخرون 👏": "Nobody is overdue 👏", "الأشهر": "Months", "اضغط على الشهر لتسجيل دفعه أو إلغائه.": "Tap a month to record or cancel its payment.", "تاريخ الدفع": "Payment date", "مدفوعة": "Paid", "تسجيل دفع الانتساب": "Record joining fee", "إلغاء دفعة الانتساب": "Cancel joining fee", "مطالبة واتساب": "WhatsApp request", "عن": "For", "فتح رسالة المطالبة": "Open request message", "الدفعات المسجلة": "Recorded payments", "لم يحن": "Not due", "انتساب": "Joining", "تسجيل": "Record", "مفعّل": "Active", "غير مفعّل": "Not active", "قيد المراجعة": "Under review", "مقبول ومفعّل": "Accepted & active", "مقبول، غير مفعّل": "Accepted, not active", "تمت الإضافة": "Added", "تم تغيير كلمة السر": "Password changed", "وصل ردّك لقائد الحضور": "Your reply reached the attendance leader", "حذف الموعد": "Delete meeting", "تم تعديل الموعد": "Meeting updated", "تم حذف الموعد": "Meeting deleted", "حذف الكل": "Delete all", "+ سنة جديدة": "+ New year", "إضافة": "Add", "رقم جديد تلقائياً (الرقم التالي)": "New number automatically (next)", "تعديل حركة": "Edit entry", "النوع": "Type", "وارد": "In", "صادر": "Out", "المبلغ": "Amount", "البند": "Item", "رقم الإيصال أو ملاحظة": "Receipt no. or note",
  "تم التعديل": "Updated", "تم الحذف": "Deleted", "حذف": "Delete", "حفظ": "Save", "مسح التسجيل": "Clear record", "حذف هذا التسجيل نهائياً؟": "Delete this record permanently?",
  "اضغط على أي حركة لتعديلها أو حذفها.": "Tap any entry to edit or delete it.", " · تلقائي": " · automatic", "فتح رسوم الأعضاء": "Open member fees",
  "أُضيفت هذه الحركة تلقائياً من رسوم الأعضاء. عدّلها أو احذفها من صفحة «رسوم الأعضاء» ليبقى السجلان متطابقين.": "This entry was added automatically from member fees. Edit or delete it on the Member fees page so both records stay in sync.",
  "تاريخ الدفع للأشهر الجديدة": "Payment date for new months", "المبلغ (د.أ)": "Amount (JOD)", "دفعة قديمة": "Older payment",
  "تم التعديل، والصندوق محدّث": "Updated, fund synced", "حُذفت الدفعة ومن الصندوق": "Payment deleted from fees and fund",
  "وقت الحضور": "Arrival time", "وقت المغادرة المبكرة": "Early leave time", "العذر أو ملاحظة": "Excuse or note", "تم حذف التسجيل": "Record cleared",
  "تعديل الإعلان": "Edit announcement", "تعديل بند الخطة": "Edit plan item", "المحاور": "Topics", "التكليف": "Assignment", "العنوان": "Title", "النص": "Text", "موجّه إلى": "Sent to", "العشيرة كلها": "Whole clan", "المالية": "Finances", "عام": "General", "الرسوم الشهرية (د.أ)": "Monthly fee (JOD)", "رسوم الانتساب للجدد (د.أ)": "Joining fee for new members (JOD)",
  "يُطلب في كل سنة 12 شهراً فقط (وأول سنة من شهر البداية)، وتُجمع المتأخرات من كل السنوات. المتابعة لكل سنة على حدة من شهر 1 إلى شهر 12، والسنة تتقدم تلقائياً.": "Each year charges 12 months only (the first year from the start month), and arrears from all years add up. Follow-up is per year, January to December, and the year advances on its own.",
  "مأخوذة من خطة العشيرة. المؤتمر يُسجَّل في شهر 12، وأشهر التوقف لا تُحتسب.": "Taken from the clan plan. The conference is recorded in month 12; break months don't count.",
  "صور الإعلانات": "Announcement images", "تُحذف الصور تلقائياً بعد (يوم)": "Delete images automatically after (days)",
  "حتى لا تمتلئ مساحة قاعدة البيانات. يبقى نص الإعلان وتُحذف الصور فقط. 0 = لا تحذف.": "So the database doesn't fill up. The text stays; only images are removed. 0 = never.",
  "🖼 حُذفت صور هذا الإعلان تلقائياً لقِدمه.": "🖼 This announcement's images were removed automatically because it's old.",
  "المطلوب مني حتى اليوم": "I owe as of today", "أشهر متأخرة": "Overdue months", "رسوم الانتساب": "Joining fee", "للأعضاء الجدد، تُدفع مرة واحدة.": "For new members, paid once.",
  "مدفوعة ✓": "Paid ✓", "غير مدفوعة": "Unpaid", "+ رسوم انتساب غير مدفوعة": "+ joining fee unpaid", "سُجّلت رسوم الانتساب، وأُضيفت للصندوق": "Joining fee recorded and added to the fund",
  "المتأخر لحد اليوم (كل السنين)": "Overdue to date (all years)", "بداية حسبة الرسوم": "Fees counted from", "السنة الحالية": "Current year", "السنة": "Year", "كل سنة متابعتها ورسومها لحال. السنة بتتقدم لحالها كل سنة جديدة، والسنوات السابقة بتضل محفوظة وبتنعرض من اختيار «السنة» بالصفحات.": "Each year has its own follow-up and fees. The year advances on its own; past years stay saved and can be viewed from the “Year” picker on each page.", "أُلغيت الدفعة وحُذفت من الصندوق": "Payment cancelled and removed from the fund", "تم الحفظ، والصندوق محدّث": "Saved, fund updated", "تُضاف رسوم الأعضاء هنا تلقائياً فور تسجيلها في صفحة «رسوم الأعضاء».": "Member fees are added here automatically when recorded on the Member fees page.", "الأشهر الباهتة مغطّاة بدفعة قديمة بمبلغ إجمالي.": "Faded months are covered by an older lump-sum payment.", "تأكيد": "Confirm"
};

const money = v => `${v} JOD`;
const inRow = x => /مرتين/.test(x) ? "2 times in a row" : /واحدة/.test(x) ? "once" : `${parseInt(x)} times in a row`;
const ATT = { "كل الحالات": "All statuses", "لم يُسجَّلوا": "Not recorded", "حضروا": "Attended", "تأخروا": "Late", "غادروا مبكراً": "Left early", "غابوا": "Absent", "أعلنوا اعتذاراً": "Announced excuse" };
const durEN = x => x.replace(/^دقيقة$/, "1 min").replace("دقيقتين", "2 min").replace(/ دقائق| دقيقة/, " min").replace(" ساعة", " h");
const MK = { "لقاء": "meeting", "نشاط": "activity", "مؤتمر": "conference" };
const PAT = [
  [/^الرسوم ([\d.,]+) د\.أ غير مدفوعة$/, m => `Fee ${m[1]} JD unpaid`], [/^(\d+) من (\d+) مقعد$/, m => `${m[1]} of ${m[2]} seats`], [/^باقي (\d+) من (\d+) مقعد$/, m => `${m[1]} of ${m[2]} seats left`], [/^احتياط (\d+)$/, m => `Waitlist ${m[1]}`], [/^احتياط رقم (\d+)$/, m => `Waitlist no. ${m[1]}`], [/^(\d+) مسجّل$/, m => `${m[1]} registered`], [/^التسجيل حتى (.+)$/, m => `Register by ${m[1]}`], [/^دفع (\d+) من (\d+) مشاركين\. لا ينعكس على صندوق العشيرة إلا عند الإغلاق\.$/, m => `${m[1]} of ${m[2]} participants paid. Not reflected in the fund until closing.`], [/^لقاءات (\d+) من (\d+)$/, m => `Meetings ${m[1]} of ${m[2]}`], [/^أنشطة (\d+) من (\d+)$/, m => `Activities ${m[1]} of ${m[2]}`], [/^المقاعد: (\d+)$/, m => `Seats: ${m[1]}`], [/^غيّر رده (\d+) مرات?$/, m => `Changed ${m[1]} times`], [/^لا توجد مواعيد مضافة لسنة (\d+)\.$/, m => `No events added for ${m[1]}.`], [/^أنت في الاحتياط، ودورك (\d+)$/, m => `You are on the waitlist, no. ${m[1]}`],
  [/^(لقاء|نشاط|مؤتمر) شهر (\d+)$/, m => `${new Date(2027, m[2] - 1, 1).toLocaleString("en", { month: "long" })} ${MK[m[1]]}`],
  [/^(كل الحالات|لم يُسجَّلوا|حضروا|تأخروا|غادروا مبكراً|غابوا|أعلنوا اعتذاراً) \((\d+)\)$/, m => `${ATT[m[1]]} (${m[2]})`], [/^· تأخر (.+)$/, m => `· ${durEN(m[1])} late`], [/^· قبل النهاية بـ (.+)$/, m => `· ${durEN(m[1])} early`], [/^سُجّل (\d+) من (\d+)$/, m => `${m[1]} of ${m[2]} recorded`], [/^لا توجد لقاءات مضافة لسنة (\d+)\.$/, m => `No meetings added for ${m[1]}.`],
  [/^في «(.+)» (.+)\. انقلهم إلى رهط آخر أولاً$/, m => `“${m[1]}” still has members. Move them to another patrol first`], [/^حذف «(.+)»؟$/, m => `Delete “${m[1]}”?`], [/^تغيير الاسم ينقل أعضاء الرهط معه/, () => "Renaming moves the patrol's members with it. Continue?"],
  [/^لون «(.+)» قريب من لون «(.+)»\. اختر لوناً آخر$/, m => `“${m[1]}” is too close to “${m[2]}”. Choose another color`],
  [/^انقطاع: غاب (.+)$/, m => `Dropped off: absent ${inRow(m[1])}`], [/^غياب متقطع: (.+) هذه السنة$/, m => `Scattered absence: ${/واحد/.test(m[1]) ? 1 : /ان$/.test(m[1]) ? 2 : parseInt(m[1])} this year`], [/^اعتذارات متكررة: (.+)$/, m => `Repeated excuses: ${inRow(m[1])}`],
  [/^آخر حضور في شهر (\d+)(?: سنة (\d+))?$/, m => `Last attended: month ${m[1]}${m[2] ? " of " + m[2] : ""}`], [/^(\d+) (?:أعضاء|عضواً) بحاجة إلى متابعة$/, m => `${m[1]} members need follow-up`],
  [/^اشتقنا إليك\. آخر حضور لك كان في شهر (\d+)(?: سنة (\d+))?$/, m => `We miss you. You last attended in month ${m[1]}${m[2] ? " of " + m[2] : ""}`], [/^غبت (.+) هذه السنة$/, m => `Your absences this year: ${m[1] === "مرة" ? 1 : m[1] === "مرتين" ? 2 : parseInt(m[1])}`], [/^اعتذرت (.+)$/, m => `You sent excuses ${inRow(m[1])}`],
  [/^الشهر السابق: (\d+%)$/, m => `Last month: ${m[1]}`],
  [/^(\d+) مشترك$/, m => `${m[1]} joined`], [/^نشاط: (.+)$/, m => `Activity: ${m[1]}`], [/^([\d.]+) من (\d+)$/, m => `${m[1]} of ${m[2]}`], [/^([\d.,]+) د\.أ على (\d+)$/, m => `${m[1]} JOD from ${m[2]}`],
  [/^خطوة (\d) من (\d)$/, m => `Step ${m[1]} of ${m[2]}`],
  [/^سُجّلت (\d+) دفعة سابقة$/, m => `${m[1]} earlier payments recorded`],
  [/^ترتيب الرهوط (\d{4})$/, m => `Patrol ranking ${m[1]}`],
  [/^باقي (\d+) مقعد$/, m => `${m[1]} seats left`],
  [/^المسجّلين \((\d+)\)(?: · حضر (\d+))?$/, m => `Registered (${m[1]})${m[2]?` · attended ${m[2]}`:""}`],
  [/^قائمة الانتظار \((\d+)\)$/, m => `Waitlist (${m[1]})`],
  [/^أكثر من (\d+) يوم$/, m => `Over ${m[1]} days`],
  [/^عليه رسوم انتساب (.+)\.$/, m => `Joining fee due: ${m[1]}.`],
  [/^المطلوب حتى هذا الشهر من سنة (\d{4})، مع رسوم انتساب من انضموا فيها\. اضغط على أي مجموعة لعرض أفرادها\.$/, m => `Due up to this month of ${m[1]}, including joining fees of those who joined that year. Tap a group to see its members.`],
  [/^\. رائد الرهط والرائد الأكبر يُحدَّدان من الصفة تلقائياً، ويتغيّران من صفحة العضو\.$/, () => `. Patrol leader and senior leader come from the member's role type automatically; change it on the member's page.`],
  [/^يجب أن يكون التاريخ في (.+)$/, m => `The date must be in ${core(m[1]) || MONTHS[m[1]] || m[1]}`],
  [/^(\d+) غير مقروءة$/, m => `${m[1]} unread`],
  [/^(\d+) لم أُتمّها$/, m => `${m[1]} not completed`],
  [/^التكاليف (\d{4})$/, m => `Assignments ${m[1]}`],
  [/^أتمّ (\d+) · لم يتم (\d+) · ما تحدّد (\d+)$/, m => `Completed ${m[1]} · Not ${m[2]} · Not set ${m[3]}`],
  [/^(\d+) من (\d+)$/, m => `${m[1]} of ${m[2]}`],
  [/^حضرت? (\d+) من أصل (\d+)(?: .*)?$/, m => `Attended ${m[1]} of ${m[2]}`],
  [/^(.+) أصبح: (.+)$/, m => `${core(m[1]) || m[1]} is now: ${core(m[2]) || m[2]}`],
  [/^الالتزام (\d{4})$/, m => `Commitment ${m[1]}`],
  [/^(\d+) عضو(?:، منهم (\d+) بدون رقم هاتف \(سيتم تخطّيهم\))?$/, m => `${m[1]} members${m[2]?`, ${m[2]} without a phone (skipped)`:""}`],
  [/^(\d+) من (\d+)$/, m => `${m[1]} of ${m[2]}`],
  [/^الكل \((\d+)\)$/, m => `All (${m[1]})`],
  [/^مفعّل \((\d+)\)$/, m => `Active (${m[1]})`],
  [/^غير مفعّل \((\d+)\)$/, m => `Not active (${m[1]})`],
  [/^أُرسلت (\d+) من (\d+) رسالة(?:، وتخطّينا (\d+) بدون رقم هاتف)?\.$/, m => `${m[1]} of ${m[2]} messages sent${m[3]?`, ${m[3]} skipped (no phone number)`:""}.`],
  [/^تذكير (.+)$/, m => `Reminder: ${m[1]}`],
  [/^يجب أن يكون العدد (\d+) أو أكثر$/, m => `Quantity must be ${m[1]} or more`],
  [/^استرجاع المحدد \((\d+)\)$/, m => `Restore selected (${m[1]})`],
  [/^تم الاسترجاع \((\d+)\)$/, m => `Restored (${m[1]})`],
  [/^استرجاع (\d+) من العناصر المحذوفة؟ لن يتغيّر أي شيء موجود\.$/, m => `Restore ${m[1]} deleted items? Existing data won't change.`],
  [/^نسخة شهر (\d+) سنة (\d{4})$/, m => `Copy for ${core(`شهر ${m[1]} / ${m[2]}`) || `${m[1]}/${m[2]}`}`],
  [/^نسخة (\d[\d/]+)$/, m => `Copy ${m[1]}`],
  [/^نسخة يدوية (.+)$/, m => `Manual copy ${m[1]}`],
  [/^أضف دفعة (.+) إلى الصندوق \(دفعها الآن\)$/, m => `Add the ${core(m[1]) || m[1]} payment to the fund (paid now)`],
  [/^سيُضاف إلى الصندوق: (.+)$/, m => `Added to the fund: ${core(m[1]) || m[1]}`],
  [/^تسجيل دفع ((?:شهر|يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر).*) لـ (.+)؟$/, m => `Record payment of ${core(m[1]) || m[1]} for ${m[2]}?`],
  [/^سُجّل دفع (.+) دون إضافته للصندوق$/, m => `${core(m[1]) || m[1]} recorded without adding to the fund`],
  [/^إلغاء دفعة ((?:شهر \d+ \/ \d{4}|[ء-ي]+ \d{4})) لـ (.+)؟$/, m => `Cancel the ${core(m[1]) || m[1]} payment for ${m[2]}?`],
  [/^إلغاء دفعة (.+): (.+)؟ سيُخصم من الصندوق (.+)\.$/, m => `Cancel ${m[1]}'s payment: ${mrange(m[2])}? ${core(m[3]) || m[3]} will be deducted from the fund.`],
  [/^إلغاء دفعة (.+): (.+)؟ لن يتغيّر الصندوق\.$/, m => `Cancel ${m[1]}'s payment: ${mrange(m[2])}? The fund won't change.`],
  [/^((?:شهر \d+ \/ \d{4}|[ء-ي]+ \d{4})(?: إلى |، ).+)$/, m => mrange(m[1])],
  [/^سنة (\d{4})$/, m => m[1]],
  [/^بعد (\d+) (?:أيام|يوماً)$/, m => `In ${m[1]} days`],
  [/^(\d+) قيد المتابعة$/, m => `${m[1]} pending`],
  [/^(\d+) لم أُتمّها$/, m => `${m[1]} not done`],
  [/^عليك (.+)$/, m => `You owe ${core(m[1]) || m[1]}`],
  [/^حتى (.+)$/, m => `Until ${core(m[1]) || m[1]}`],
  [/^(زاد|نقص) (.+) هذا الشهر$/, m => `${m[1] === "زاد" ? "Up" : "Down"} ${core(m[2]) || m[2]} this month`],
  [/^منها رسوم أعضاء: (.+)، وتُضاف هنا تلقائياً\.$/, m => `Includes member fees: ${core(m[1]) || m[1]}, added automatically.`],
  [/^يغطي (.+)$/, m => `Covers ${mrange(m[1])}`],
  [/^المتبقي بعدها حتى نهاية (\d{4}): (.+)$/, m => `Remaining after this until end of ${m[1]}: ${core(m[2]) || m[2]}`],
  [/^يكتمل الاشتراك حتى نهاية (\d{4})$/, m => `Paid in full until end of ${m[1]}`],
  [/^يُوزَّع المبلغ على الأشهر غير المدفوعة، من الأقدم إلى الأحدث\. المتبقي حتى نهاية (\d{4}): (.+)$/, m => `The amount is spread over unpaid months, oldest first. Remaining until end of ${m[1]}: ${core(m[2]) || m[2]}`],
  [/^المبلغ يجب أن يكون من مضاعفات (.+)$/, m => `Amount must be a multiple of ${core(m[1]) || m[1]}`],
  [/^المبلغ أكبر من المتبقي\. أقصى مبلغ حتى نهاية (\d{4}): (.+)$/, m => `More than what remains. Maximum until end of ${m[1]}: ${core(m[2]) || m[2]}`],
  [/^كل الأشهر مدفوعة حتى نهاية (\d{4})$/, m => `All months are paid until end of ${m[1]}`],
  [/^تسجيل (.+) من (.+)؟ يغطي (.+)$/, m => `Record ${core(m[1]) || m[1]} from ${m[2]}? Covers ${mrange(m[3])}`],
  [/^سُجّل (.+ د\.أ)، وأُضيف للصندوق$/, m => `${core(m[1]) || m[1]} recorded and added to the fund`],
  [/^أُرسلت (\d+) من (\d+) مطالبة\.$/, m => `${m[1]} of ${m[2]} requests sent.`],
  [/^إرسال لـ (.+)$/, m => `Send to ${m[1]}`],
  [/^\+ رسوم الانتساب (.+) غير مدفوعة$/, m => `+ joining fee ${m[1]} unpaid`],
  [/^عليه (.+)$/, m => `Owes ${m[1]}`],
  [/^متأخر: (.+)$/, m => `Overdue: ${m[1]}`],
  [/^رسوم شهر (\S+) (\d{4})$/, m => `${MONTHS[m[1]]||m[1]} ${m[2]} fee`],
  [/^(.+) غير مدفوعة$/, m => `${m[1]} unpaid`],
  [/^(متأخر (?:شهر|شهرين|\d+ أشهر)) · (.+)$/, m => `${m[1]==="متأخر شهر"?"1 month overdue":m[1]==="متأخر شهرين"?"2 months overdue":m[1].replace(/متأخر (\d+) أشهر/,"$1 months overdue")} · ${m[2]}`],
  [/^دفع كل أشهر (\d{4}) الباقية \((\d+) = (.+)\)$/, m => `Pay the rest of ${m[1]} (${m[2]} = ${m[3]})`],
  [/^مع اللقاء سيُحذف: (.+)\. متأكد؟$/, m => `This will also delete: ${m[1]}. Sure?`],
  [/^ملاحظة على (.+)$/, m => `Note on ${m[1]}`],
  [/^موعد (\S+) (\d{4})$/, m => `${MONTHS[m[1]]||m[1]} ${m[2]} meeting`],
  [/^في (\d+) تسجيل حضور على هاد اللقاء، ورح ينحذفوا أيضاً\. متأكد؟$/, m => `This meeting has ${m[1]} attendance records; they'll be deleted too. Sure?`],
  [/^خطة العشيرة (\d{4})$/, m => `Clan plan ${m[1]}`],
  [/^خطة (\d{4}) فارغة\. أضف أول بند من الأعلى\.$/, m => `The ${m[1]} plan is empty. Add the first item above.`],
  [/^أُضيفت سنة (\d{4})$/, m => `Year ${m[1]} added`],
  [/^يجب أن يكون التاريخ في سنة (\d{4})، أو غيّر السنة من الأعلى$/, m => `The date must be in ${m[1]}, or change the year above`],
  [/^إضافة سنة (\d{4})؟ .*$/, m => `Add year ${m[1]}? It becomes available in the plan, attendance and fees; its month types are copied from the previous year.`],
  [/^رقم جديد تلقائياً: #(\d+)$/, m => `New number automatically: #${m[1]}`],
  [/^سجلي الشهري (\d{4})$/, m => `My monthly record ${m[1]}`],
  [/^الدفعات المسجلة \((\d+)\) – تعديل أو حذف$/, m => `Recorded payments (${m[1]}) – edit or delete`],
  [/^تعديل حضور (.+)$/, m => `Edit attendance: ${m[1]}`],
  [/^المحصّل من أشهر (\d{4})$/, m => `Collected for ${m[1]} months`],
  [/^كل أشهر (\d{4}) \((\d+) = (.+)\)$/, m => `All of ${m[1]} (${m[2]} = ${m[3]})`],
  [/^رسوم الانتساب \((.+)\)$/, m => `Joining fee (${m[1]})`],
  [/^رسوم الانتساب: (.+) غير مدفوعة$/, m => `Joining fee: ${m[1]} unpaid`],
  [/^عليه رسوم انتساب \((.+)، مرة واحدة\)$/, m => `Owes a joining fee (${m[1]}, once)`],
  [/^الاشتراك الشهري (.+) \((\d+) شهر بسنة (\d{4}) = (.+)\)، ورسوم الانتساب للجدد (.+)\. المتأخرات من كل السنين بتنجمع مع بعض\.$/, m => `Monthly fee ${m[1]} (${m[2]} months in ${m[3]} = ${m[4]}), joining fee for new members ${m[5]}. Arrears from all years add up.`],
  [/^الاشتراك الشهري (.+)\. حسبة (\d{4}) من (\S+) (\d{4}) لـ(\S+) (\d{4})، وكل سنة حسبتها لحال\.$/, m => `Monthly fee ${m[1]}. ${m[2]} runs from ${MONTHS[m[3]]||m[3]} ${m[4]} to ${MONTHS[m[5]]||m[5]} ${m[6]}; each year is counted on its own.`],
  [/^رسوم الأعضاء (\d{4})$/, m => `Member fees ${m[1]}`],
  [/^اللقاءات (\d{4})$/, m => `Meetings ${m[1]}`],
  [/^(\S+) (\d{4}) – دفع (\d+) من (\d+)( \(لم يحن\))?$/, m => `${MONTHS[m[1]]||m[1]} ${m[2]} – ${m[3]} of ${m[4]} paid${m[5]?" (not due)":""}`],
  [/^(\S+) (\d{4}): دفع (\d+) من (\d+) · غير مدفوع (.+)$/, m => `${MONTHS[m[1]]||m[1]} ${m[2]}: ${m[3]} of ${m[4]} paid · unpaid ${m[5]}`],
  [/^الاشتراك الشهري (.+)، والحسبة من (\S+) (\d{4})\. كل شهر يُدفع ويُطالَب فيه لحاله\.$/, m => `Monthly fee ${m[1]}, counted from ${MONTHS[m[2]]||m[2]} ${m[3]}. Each month is paid and requested on its own.`],
  [/^كل الأشهر \((\d+) = (.+)\)$/, m => `All months (${m[1]} = ${m[2]})`],
  [/^(يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر) (\d{4})$/, m => `${MONTHS[m[1]]} ${m[2]}`],
  [/^منها رسوم أعضاء: (.+)$/, m => `Of which member fees: ${m[1]}`],
  [/^رسومي الشهرية ?(\d*)$/, m => `My monthly fees ${m[1]}`.trim()],
  [/^أشهر متأخرة \((.+)\)$/, m => `Overdue months (${m[1]})`],
  [/^متأخر (\d+) (شهر|أشهر)$/, m => `${m[1]} month${m[1]==="1"?"":"s"} overdue`],
  [/^علّم الأشهر المدفوعة \((.+) لكل شهر\)$/, m => `Tick the paid months (${m[1]} each)`],
  [/^كيف كان لقاء (.+)؟$/, m => `How was the meeting on ${core(m[1]) || m[1]}?`],
  [/^مطالبة (?!الأعضاء)(.+)$/, m => `Fee request · ${m[1]}`],
  [/^أعلن: (.+)$/, m => `Said: ${EN[m[1]] || m[1]}`],
  [/^أعلنت: (.+)$/, m => `You said: ${EN[m[1]] || m[1]}`],
  [/^متبقي ([\d.,]+) د\.أ$/, m => `Owes ${money(m[1])}`],
  [/^مطالبة الأعضاء \((\d+)\)$/, m => `Fee requests (${m[1]})`],
  [/^متوسط التقييم \((\d+)\)$/, m => `Average rating (${m[1]})`],
  [/^\((\d+) تقييم\) · عرض التقييمات$/, m => `(${m[1]} ratings) · view ratings`],
  [/^(سيحضر|سيتأخر|معتذر) (\d+)$/, m => `${EN[m[1]]} ${m[2]}`],
  [/^إعلانات جديدة \((\d+)\)$/, m => `New announcements (${m[1]})`],
  [/^(.+): شهر توقف$/, m => `${MONTHS[m[1]]||m[1]}: break month`],
  [/^(.+): لم يُسجَّل حضور$/, m => `${MONTHS[m[1]]||m[1]}: no attendance recorded`],
  [/^([\d.,]+) د\.أ$/, m => money(m[1])],
  [/^المدفوع من ([\d.,]+) د\.أ$/, m => `Paid of ${money(m[1])}`],
  [/^المتبقي من ([\d.,]+) د\.أ$/, m => `Due of ${money(m[1])}`],
  [/^(.+) \((\d{1,2})\)$/, m => MONTHS[m[1]] ? `${MONTHS[m[1]]} (${m[2]})` : null],
  [/^التزامي (\d{4})$/, m => `My commitment ${m[1]}`],
  [/^سُجّل (\d+) من (\d+)$/, m => `Recorded ${m[1]} of ${m[2]}`],
  [/^تم: (\d+) من (\d+)$/, m => `Done: ${m[1]} of ${m[2]}`],
  [/^آخر تحديث: (.+)$/, m => `Last updated: ${m[1]}`],
  [/^أدوارك: (.+)$/, m => `Your roles: ${m[1].split("، ").map(x => EN[x] || x).join(", ")}`],
  [/^⚠ (.+)$/, m => `⚠ ${core(m[1]) || m[1]}`],
  [/^رهط (\d+)$/, m => `Patrol ${m[1]}`],
  [/^تم الاعتماد: #(\d+)$/, m => `Approved: #${m[1]}`],
  [/^#(\d+) \(محجوز للقيادة\)$/, m => `#${m[1]} (reserved for leadership)`],
  [/^#(\d+) غير موجود في القائمة$/, m => `#${m[1]} is not on the list`],
  [/^الأعضاء \((\d+)\)$/, m => `Members (${m[1]})`],
  [/^رسوم الأعضاء (\d{4})$/, m => `Member fees ${m[1]}`],
  [/^تعذّر (التحميل|الحفظ|الإرسال|التفعيل|التغيير|فتح الكاميرا): (.+)$/, m => `${{"التحميل":"Couldn't load","الحفظ":"Couldn't save","الإرسال":"Couldn't send","التفعيل":"Couldn't activate","التغيير":"Couldn't change","فتح الكاميرا":"Couldn't open the camera"}[m[1]]}: ${m[2]}`],
  [/^(الأحد|الاثنين|الثلاثاء|الأربعاء|الخميس|الجمعة|السبت) (\d{1,2})\/(\d{1,2})$/, m => `${{"الأحد":"Sunday","الاثنين":"Monday","الثلاثاء":"Tuesday","الأربعاء":"Wednesday","الخميس":"Thursday","الجمعة":"Friday","السبت":"Saturday"}[m[1]]} ${m[2]} ${Object.values(MONTHS)[m[3] - 1]}`],
  [/^غادر (\d\d:\d\d)$/, m => `Left ${m[1]}`],
  [/^لقاء (.+)$/, m => MONTHS[m[1]] ? `${MONTHS[m[1]]} meeting` : null],
  [/^– (.+)$/, m => `– ${core(m[1]) || m[1]}`],
  [/^· (.+)$/, m => { const r = core(m[1]); return r == null ? null : `· ${r}`; }]
];
const SEP = /( · |، |: | – )/;
const AR = /[\u0600-\u06FF]/;
const MN_AR = ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
const monthsBack = k => k.replace(/رسوم شهر (\d{1,2}) \/ (\d{4})/g, (_, a, y) => `رسوم شهر ${MN_AR[a - 1]} ${y}`)
  .replace(/شهر (\d{1,2}) \/ (\d{4})/g, (_, a, y) => `${MN_AR[a - 1]} ${y}`)
  .replace(/شهر (\d{1,2})(?!\d)/g, (_, a) => MN_AR[a - 1] || _);
const mrange = s => s.split("، ").map(x => x.split(" إلى ").map(y => core(y.startsWith("شهر") ? y : y) || y).join(" to ")).join(", ");
function core(k) {
  if (/شهر \d/.test(k)) { const r1 = core0(monthsBack(k)); if (r1 != null) return r1; }
  return core0(k);
}
function core0(k) {
  if (EN[k] != null) return EN[k];
  for (const [re, f] of PAT) { const m = k.match(re); if (m) { const r = f(m); if (r != null) return r; } }
  const parts = k.split(SEP);
  if (parts.length > 1) {
    let changed = false;
    const out = parts.map(p => {
      if (SEP.test(p) && p.length <= 3) return p === "، " ? ", " : p;
      const t = p.trim(); if (!t) return p;
      const r = EN[t] ?? PAT.reduce((acc, [re, f]) => acc ?? (t.match(re) ? f(t.match(re)) : null), null);
      if (r != null) { changed = true; return p.replace(t, r); }
      return p;
    });
    if (changed) return out.join("");
  }
  return null;
}
export function t(text) {
  if (LANG !== "en" || !text || !AR.test(text)) return text;
  const k = text.replace(/\s+/g, " ").trim(); const r = core(k);
  return r == null ? text : text.replace(text.trim(), r);
}
const ATTRS = ["placeholder", "aria-label", "title", "alt"];
function skip(n) { return n.closest?.("[data-notr],script,style"); }
function setText(n, v) { if (v !== n.nodeValue) { if (!ORIG.has(n)) ORIG.set(n, n.nodeValue); n.nodeValue = v; } }
function setAttr(el, a, v) { const cur = el.getAttribute(a); if (v !== cur) { if (!el.hasAttribute("data-ar-" + a)) el.setAttribute("data-ar-" + a, cur); el.setAttribute(a, v); } }
export function translate(root) {
  if (LANG !== "en") return;
  const el = root.nodeType === 1 ? root : root.parentElement;
  if (!el || skip(el)) return;
  if (root.nodeType === 3) { setText(root, t(root.nodeValue)); return; }
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n = root;
  while (n) {
    if (n.nodeType === 1) {
      if (n.hasAttribute("data-notr") || n.tagName === "SCRIPT" || n.tagName === "STYLE") { n = nextSkip(w, root); continue; }
      if (n.tagName === "OPTION" && !n.hasAttribute("value")) n.setAttribute("value", n.textContent);
      for (const a of ATTRS) { const v = n.getAttribute(a); if (v && AR.test(v)) setAttr(n, a, t(v)); }
    } else if (n.nodeType === 3 && AR.test(n.nodeValue)) setText(n, t(n.nodeValue));
    n = w.nextNode();
  }
}
function nextSkip(w, root) { let n = w.currentNode; while (n && n !== root) { if (n.nextSibling) { w.currentNode = n.nextSibling; return n.nextSibling; } n = n.parentNode; } return null; }
function restore(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n = w.currentNode;
  while (n) {
    if (n.nodeType === 3 && ORIG.has(n)) { n.nodeValue = ORIG.get(n); ORIG.delete(n); }
    else if (n.nodeType === 1) for (const a of ATTRS) { const k = "data-ar-" + a; if (n.hasAttribute(k)) { n.setAttribute(a, n.getAttribute(k)); n.removeAttribute(k); } }
    n = w.nextNode();
  }
}
let TITLE0 = null;
function applyDir() { const r = document.documentElement; r.lang = LANG === "en" ? "en" : "ar"; r.dir = LANG === "en" ? "ltr" : "rtl"; }
export function startI18n() {
  TITLE0 = document.title; applyDir();
  new MutationObserver(ms => { if (LANG !== "en") return; for (const m of ms) m.addedNodes.forEach(n => translate(n)); })
    .observe(document.body, { childList: true, subtree: true });
  if (LANG === "en") { document.title = t(TITLE0); translate(document.body); }
}
// تبديل فوري للغة بدون إعادة تحميل الصفحة
export function setLang(l) {
  if (l === LANG) return;
  try { localStorage.setItem("nz_lang", l); } catch (e) {}
  LANG = l; applyDir();
  if (l === "en") { document.title = t(TITLE0); translate(document.body); }
  else { document.title = TITLE0; restore(document.body); }
  document.dispatchEvent(new CustomEvent("langchange"));
}
