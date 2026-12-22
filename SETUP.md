<div dir="rtl" align="right">

# إعداد نظام العشيرة خطوة بخطوة

> كل الخطوات بحساب العشيرة **alwefaqrovers@gmail.com** (نفس الحساب المالك لملف «نظام متابعة الجوالة»). المدة: حوالي 30 دقيقة، مرة واحدة فقط.

## 1) إنشاء مشروع Firebase
1. ادخل [console.firebase.google.com](https://console.firebase.google.com) ← **Add project** ← الاسم: `nizam-alashira` (Google Analytics غير ضروري).
2. **Build ← Authentication ← Get started ← Sign-in method ← Email/Password ← Enable**.
3. **Build ← Firestore Database ← Create database** ← اختر موقعاً قريباً (مثل `europe-west`) ← **Production mode**.
4. **Firestore ← Rules**: احذف الموجود والصق محتوى ملف `firestore.rules` ← **Publish**.
5. **Project settings (⚙️) ← Your apps ← Web (`</>`)** ← اسم التطبيق `nizam` ← انسخ قيم `firebaseConfig` إلى ملف `config.js`.
6. **Authentication ← Settings ← Authorized domains ← Add domain**: أضف نطاق GitHub Pages (مثل `USERNAME.github.io`).

> الخطة المجانية (Spark) تكفي تماماً لحجم العشيرة.

## 2) رفع الموقع على GitHub Pages
1. بعد تعبئة `config.js` شغّل `npm install` ثم `npm run build`، وارفع ملفات المستودع (بدون `node_modules`).
2. المستودع يجب أن يكون **Public** لتعمل GitHub Pages مجاناً: **Settings ← General ← Danger Zone ← Change visibility**.
3. **Settings ← Pages ← Source: Deploy from a branch ← main / root ← Save**.
4. بعد دقيقة يصبح الموقع على: `https://USERNAME.github.io/nizam-alashira/`

> قيم `config.js` ليست سرية؛ الحماية الفعلية في قواعد Firestore.

## 3) ربط الشيت ونقل الأعضاء
1. افتح ملف **«نظام متابعة الجوالة - 2027»** ← **Extensions ← Apps Script**.
2. الصق محتوى `sheet-sync/Code.gs` مكان الموجود، وغيّر السطر `PROJECT_ID` إلى معرّف مشروع Firebase (من Project settings).
3. من ⚙️ **Project Settings** فعّل **Show "appsscript.json"**، والصق فيه محتوى `sheet-sync/appsscript.json`.
4. اختر الدالة **`importMembers`** ← **Run** ← وافق على الصلاحيات.
   - تنقل كل الأعضاء من تبويب «الأعضاء»، وتحوّل `وع-0030` إلى `0030`.
   - تنشئ مفتاح تفعيل لكل عضو له هاتف وتاريخ ميلاد، وتعرض أسماء من ينقصه أحدهما.
5. اختر **`setupTrigger`** ← **Run**: تبدأ المزامنة التلقائية كل 15 دقيقة إلى تبويبات «مرآة – الأعضاء / الحضور / الرسوم / الدفعات / الصندوق».

> التبويبات الأصلية في الملف لا تُمسّ. التعديل بعد اليوم يكون من الموقع فقط.

## 4) أول مدير للنظام
1. قائد العشيرة يفعّل حسابه من الموقع («أول مرة؟ فعّل حسابك»).
2. في Firebase Console ← **Firestore ← users** ← افتح مستند حسابه ← الحقل `roles` (array) ← أضف القيمة `admin`.
3. بعدها يوزّع بقية الأدوار من داخل الموقع: **القيادة ← الأدوار**.

## 5) قبل أول لقاء
- **القيادة ← الإعدادات:** السنة، الرسوم الشهرية، أسماء الرهوط، نوع كل شهر، وقت البداية.
- **القيادة ← الخطة:** أضف اللقاءات من «خطة عشيرة الجوالة 2027-2028».
- أرسل للأعضاء رابط الموقع مع رسالة: «فعّل حسابك برقم عضويتك ورقم هاتفك وتاريخ ميلادك».

## أسئلة متوقعة
- **نسي عضو كلمة السر؟** Firebase Console ← Authentication ← المستخدم `m0030@wefaq-rovers.app` ← حذف الحساب؛ ثم يفعّل العضو حسابه من جديد (بياناته وسجله لا تتأثر).
- **عضو بياناته في السجل خاطئة فلا يستطيع التفعيل؟** يصحّحها أمين السر في الشيت ثم يعيد تشغيل `importMembers`، أو يحذف العضو ويضيفه من الموقع.
- **الصندوق للأعضاء؟** من الإعدادات: «الأعضاء يرون رصيد صندوق العشيرة».

</div>
