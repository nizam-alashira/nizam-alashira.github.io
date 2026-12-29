# Setting up Nizam Al-Ashira, step by step

> Do every step with the crew's account, **alwefaqrovers@gmail.com** (the account that owns the crew's tracking spreadsheet). It takes about 30 minutes, once.

## 1) Create the Firebase project
1. Go to [console.firebase.google.com](https://console.firebase.google.com) → **Add project** → name it `nizam-alashira` (Google Analytics is not needed).
2. **Build → Authentication → Get started → Sign-in method → Email/Password → Enable**.
3. **Build → Firestore Database → Create database** → choose a nearby location (such as `europe-west`) → **Production mode**.
4. **Firestore → Rules**: delete what is there, paste the contents of `firestore.rules` → **Publish**.
5. **Project settings (⚙️) → Your apps → Web (`</>`)** → app name `nizam` → copy the `firebaseConfig` values into `config.js`.
6. **Authentication → Settings → Authorized domains → Add domain**: add the GitHub Pages domain (such as `USERNAME.github.io`).

> The free plan (Spark) is more than enough for the size of the crew.

## 2) Publish the site on GitHub Pages
1. After filling in `config.js`, run `npm install` then `npm run build`, and upload the repository files (without `node_modules`).
2. The repository must be **Public** for GitHub Pages to be free: **Settings → General → Danger Zone → Change visibility**.
3. **Settings → Pages → Source: Deploy from a branch → main / root → Save**.
4. After a minute the site is live at `https://USERNAME.github.io/nizam-alashira/`

> The values in `config.js` are not secret; the real protection is in the Firestore rules.

## 3) Connect the sheet and import members
1. Open the spreadsheet **«نظام متابعة الجوالة - 2027»** (Rover tracking system) → **Extensions → Apps Script**.
2. Replace the existing code with the contents of `sheet-sync/Code.gs`, and change the `PROJECT_ID` line to the Firebase project ID (from Project settings).
3. In ⚙️ **Project Settings** turn on **Show "appsscript.json"**, and paste the contents of `sheet-sync/appsscript.json` into it.
4. Select the function **`importMembers`** → **Run** → accept the permissions.
   - It imports every member from the «الأعضاء» (Members) tab and converts `وع-0030` to `0030`.
   - It creates an activation key for each member who has a phone and a date of birth, and lists the names of those missing either one.
5. Select **`setupTrigger`** → **Run**: this starts the automatic sync, every 15 minutes, to the «مرآة – …» (Mirror) tabs: Members, Attendance, Fees, Payments and Fund.

> The original tabs in the file are never touched. From now on, make changes only on the site.

## 4) The first system admin
1. The crew leader activates their account on the site ("First time here? Activate your account").
2. In the Firebase Console → **Firestore → users** → open their account document → field `roles` (array) → add the value `admin`.
3. They then assign the other roles from inside the site: **Leadership → Roles**.

## 5) Before the first meeting
- **Leadership → Settings:** year, monthly fees, patrol names, type of each month, start time.
- **Leadership → Plan:** add the meetings from the crew's 2027-2028 plan.
- Send members the site link with the message: "Activate your account with your membership number, phone number and date of birth."

## Common questions
- **A member forgot their password?** Firebase Console → Authentication → user `m0030@wefaq-rovers.app` → delete the account. The member then activates again (their details and record are not affected).
- **A member's details are wrong in the records, so they can't activate?** The Secretary corrects them in the sheet and runs `importMembers` again, or deletes the member and adds them from the site.
- **Can members see the fund?** In Settings: "Members can see the fund balance".
