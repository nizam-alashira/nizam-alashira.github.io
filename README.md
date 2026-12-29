<p align="center">
  <img src="logo.svg" width="110" alt="Nizam Al-Ashira logo">
</p>

<h1 align="center">Nizam Al-Ashira</h1>
<p align="center">Tracking and information site for the Rover Crew · Al-Wefaq Scout Group</p>
<p align="center"><a href="https://nizam-alashira.github.io"><b>nizam-alashira.github.io</b></a></p>

---

## About

One mobile-first site: **leaders record, members view, and management follows up**. It keeps the rules of the crew's original tracking spreadsheet (commitment, rating, warnings, fees) and mirrors all data back to the sheet automatically. The interface is in Arabic and English.

### For members
- **My card:** name, patrol, 4-digit membership number (#0030), and a QR code for attendance.
- **Commitment and rating:** overall commitment, meeting attendance, activity participation, and a rating (Excellent, Committed, Needs follow-up, Warning, Final warning).
- **What's missing:** warnings (repeated absence, lateness or early leaving, missing the conference) and outstanding fees.
- **Monthly record** and payments, **next meeting and its assignment**, **announcements**, **leadership notes**, and the **honor board**.

### For leaders
Roles are flexible: one person can hold several roles, and one role can be held by several people.

| Role | Permissions |
|---|---|
| System admin | Everything, including assigning roles, settings and the audit log |
| Attendance leader | Attendance by QR scan (present or late is set automatically from the start time) or by hand |
| Finance leader | Member fees and the crew fund (income, expenses and balance) |
| Secretary | Membership applications, issuing membership numbers, member details and status |
| Media leader | Announcements to the crew or one patrol, with optional images (up to 3 each) |
| Training leader | Plan, meetings and assignments |
| Senior Leader | Oversees all patrols and patrol leaders |
| Patrol leader | Follows up the members of their patrol and adds notes (the patrol is set when the role is granted) |

### Joining
- **Already in the records:** "First time here? Activate your account" with membership number, phone and date of birth, then choose a password.
- **New applicant:** "Apply to join" → the Secretary approves → the next number is issued → the applicant sees it under "My application" and activates the account.

### Technology
- JavaScript with no framework, on **GitHub Pages**. Can be added to the home screen as an app.
- **Firebase:** sign-in and the Firestore database, with security rules in `firestore.rules`.
- **Google Sheet:** a script in `sheet-sync/` imports members from the sheet once, then updates the mirror tabs every 15 minutes.

### Privacy
Members see only their own data. Internal notes are never shown to members. Every change is logged with the name of the person who made it.

## Setup
Follow the steps in [SETUP.md](SETUP.md).

## For developers
How the code is built, where each part lives, and how to change and deploy it: [ARCHITECTURE.md](ARCHITECTURE.md).

## Files
| File | Purpose |
|---|---|
| `js/` | Source code, split by section |
| `css/` | Styles |
| `app/` | Bundled output that the site loads. Do not edit by hand |
| `index.html` | Page structure and sign-in screens |
| `tools/build.mjs` | Bundles `js/` and `css/` into `app/` and stamps the build number |
| `config.js` | Firebase connection settings (filled in once, then `npm run build`) |
| `firestore.rules` | Security rules and permissions |
| `sw.js`, `manifest.webmanifest`, `logo.svg`, `icon-*.png` | Offline support and installing as an app |
