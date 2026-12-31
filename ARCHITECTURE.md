# Code structure

JavaScript with no framework, and Firebase for sign-in and data. The source is in `js/` and `css/`, and the build tool bundles it into `app/` so it opens quickly on phones.

## Changing and deploying
1. Once: `npm install`
2. Edit in `js/` or `css/`. Don't edit `app/`; it is overwritten.
3. `npm run build`: bundles the files and stamps a new build number in `index.html`, `sw.js` and `version.json`.
4. Try it locally: `python3 -m http.server`, then open `localhost:8000`. Careful: it connects to the real data.
5. Upload everything that changed together, including `app/`.
6. If `firestore.rules` changed, publish it from the Firebase Console before uploading the site.

## How it works
- `js/main.js` is the entry point: it calls `init()` for each file that needs starting, in a fixed order.
- `S` in `core/state.js` is the session state: user, member, settings and year.
- Pages are drawn by `render()` in `core/navigation.js` according to the page address (`#home`, `#lead/fees`).
- Each leadership page registers itself in `LEAD` (`lead/registry.js`). To add a page: a new file in `lead/`, then import it in `main.js`, then a line in the menu in `lead/home.js`.
- All reads and writes go through `core/firebase.js`: it caches reads in memory and clears them after every change.
- All user text passes through `esc()` before it is placed in the page.
- Text in the code is in Arabic, with its translation in `core/i18n.js`. Any new text needs a line there.
- The real permissions are in `firestore.rules`. Hiding a button in the interface is not protection.

## Files

`js/boot.js`: the loading screen (the compass). It runs before all other files, so the build tool places it inside `index.html`. Edit the file itself, not the page.

### `js/core/`: the foundation, used by everything
| File | Purpose |
|---|---|
| `badges.js` | Notification counts on the tabs |
| `constants.js` | Fixed values: statuses, member types, roles, default settings |
| `dialogs.js` | Dialogs and notices: ask, toast, msg and editSheet |
| `firebase.js` | Database connection, read cache (cleared on every change), and the audit log |
| `icons.js` | Icons and map lines |
| `navigation.js` | Tabs and moving between pages (render and go) |
| `sidebar.js` | Side menu on laptops (1000 px and up). Phones use the bottom bar |
| `split.js` | List and details side by side on laptops (`#pane`) |
| `page.js` | Page transitions: `hold()` keeps the current page until the new one's data arrives. A page that fetches data calls it instead of a loading skeleton |
| `password.js` | Password: requirements and the show button |
| `state.js` | Session state (S): user, member, settings, year and permissions |
| `theme.js` | Appearance: automatic, light and dark |
| `updates.js` | Automatic update when a new version is released |
| `utils.js` | General helpers not tied to a section: text, dates, numbers, copy and share |
| `i18n.js` | English translation |

### `js/shared/`: calculations and parts used by more than one section
| File | Purpose |
|---|---|
| `announcements.js` | Announcements: visibility and read status |
| `backup-store.js` | Backups: read, save and restore |
| `calendar.js` | "Add to calendar" button |
| `charts.js` | Charts |
| `commitment.js` | Commitment calculation: attendance, absence and warnings |
| `custody.js` | Custody: shared calculations and items held by a member |
| `data.js` | Reading shared data: members, payments and attendance |
| `education.js` | Study and work fields |
| `events.js` | Events: replies, registration, seats, waiting list and reply log |
| `extra-participation.js` | Extra participation rate, separate from commitment |
| `fees.js` | Fee calculation: due, paid and overdue |
| `follow-up.js` | Absence follow-up and check-in messages |
| `foulard.js` | Scout scarf (foulard): colors and drawing |
| `groups.js` | Patrols, leadership council and group leaders, and grouping members |
| `honor.js` | Honor board |
| `national-id.js` | National ID: stored in a private place |
| `rankings.js` | Patrol ranking |
| `skills.js` | Skill fields |
| `tasks.js` | Plan topics and assignments |
| `whatsapp.js` | Ready-made WhatsApp messages |

### `js/auth/`: sign-in, activation and session
| File | Purpose |
|---|---|
| `screens.js` | Sign-in, activation, application and application-status screens |
| `welcome.js` | Welcome screen after account activation, shown once |
| `session.js` | Starting and ending the session, and live updates of member data |

### `js/member/`: member pages
| File | Purpose |
|---|---|
| `account.js` | Account menu and the My account page |
| `announcements.js` | Announcements tab and the pop-up announcement |
| `clan.js` | Crew tab |
| `event-cards.js` | Upcoming event cards: reply and register |
| `home.js` | My card tab |
| `install.js` | Installing the app on the home screen |
| `meeting-day.js` | Meeting-day screen |
| `membership-card.js` | Membership card as an image, and the QR code |
| `rating.js` | Rating the last meeting the member attended |
| `record.js` | My record tab |
| `tour.js` | First sign-in tour |

### `js/lead/`: leadership pages
| File | Purpose |
|---|---|
| `announce.js` | Publishing an announcement |
| `applications.js` | Membership applications and creating the member |
| `attendance.js` | Attendance: scanning, recording and confirming |
| `audit.js` | Audit log |
| `backup.js` | Backup page |
| `custody.js` | Custody page |
| `events.js` | Meetings and activities: adding them, and the event page |
| `fees.js` | Member fees |
| `fund.js` | Crew fund |
| `home.js` | Leadership tab: the menu and opening pages |
| `members.js` | Members: list, profile and form |
| `notes.js` | Notes |
| `overview.js` | Follow-up |
| `plan.js` | Crew plan |
| `registry.js` | Registry of leadership pages |
| `report.js` | Monthly report |
| `roles.js` | Roles |
| `settings.js` | Settings |
| `skills.js` | Skills directory |
| `tasks.js` | Assignments |

## Competitions
- `js/shared/comp-core.js`: timing, points and ranking (calculation only). The daily script contains an identical copy, so any change here must be carried over to it.
- `js/shared/competitions.js`: reading, saving and publishing. `js/shared/comp-form.js`: the entry form.
- `js/member/competitions.js`: member screens. `js/lead/competitions.js`: management.
- Data: `settings/comps {on}`, and `comps/{id}` with `fills`, `rates`, `flags`, `joins` and `log` under it, plus `pts` and `priv` (management only), and `rank` and `mine` (published to members, readable after the `pub` time).
- Changing the criteria "from today onward" adds a version in `vers` that starts on its own day.

## Phone and laptop

One site with two experiences. All laptop-only styling is in `css/desktop.css` inside `@media (min-width: 1000px)`, and the code asks `wide()` from `core/utils.js`. The laptop leadership dashboard is in `lead/dashboard.js`, and the member dashboard is `deskHome` in `member/home.js`.

## Automated tests

`npm test` builds the project and then tests it, and must pass before every upload. After the upload GitHub runs it again by itself (`.github/workflows/tests.yml`) and sends an email if it fails.

| File | What it checks |
|---|---|
| `tests/app.test.mjs` | The app in a real browser: sign-in, activation, fees with the fund, attendance, each role's pages, and opening every page on phone and laptop |
| `tests/rules-*.test.mjs` | The `firestore.rules` rules: who is allowed and who is refused |
| `tests/comp-core.test.mjs` | Competition calculations |

The data is fake (`tests/seed.js`), and outside connections are blocked during the tests, so nothing reaches the real database. When adding a feature that touches money or permissions, add a test for it.

## Background behind the clock and battery

- **iPhone, opened from the icon** (`html.ios`): the page itself is drawn behind the clock (`apple-mobile-web-app-status-bar-style`). iOS 26 and later picks the clock color by itself. On older versions the clock is always white, so a soft shadow appears behind it in light mode (`html.clkw`). On first open the iPhone may report a height that is short by the size of the clock bar, which lifts the bottom bar and leaves a gap under it. So `html.ios` is taller than the screen by that amount from the first paint (inside index.html itself, so don't move it to a CSS file). Anything fixed to the top of the screen needs `env(safe-area-inset-top)`.
- **Android and browsers**: the system paints the area in one color. `paintTop` in `js/core/theme.js` sets it for the visible page or dialog, and `css/fullscreen.css` makes the top of the page start with the same color. The three values in `paintTop` must match `--top` and `--bg`.
- `splash/`: the iPhone launch image shown before the site loads, one per screen size.
- The version before this one is kept in the `before-fullscreen` branch.

## Opening screen

`js/boot.js`: one motion for every case. The compass fades in (0.4 s), its needle turns until the data is ready, then it settles as the page opens with it (0.6 s). A tap on the screen skips it. Everything that moves during loading is a separate layer using only `transform`/`opacity`, with no `filter` and no animating of elements inside the SVG, because the browser is busy at that point.

## Opening speed

`warmStart` and `warmEnd` in `js/core/firebase.js`: the device stores the address of everything "My card" read (no data), so on the next open it is all requested at once instead of each read waiting for the one before. Today's date is stored as `@day` and changes by itself, and the list is cleared on sign-out. Reads go through the same `DCACHE` memory, so no page changes and the number of reads does not increase.

## Interviews and PDF files

An application moves through `pending` → `interview` → `approved`, `waitlist` or `rejected`. The interview itself lives in `interviews/{id}`: the time and place, `panel` (2 or 3 members), `open` (who can still see it; emptied when the application closes), `scribe`, `ans` (10 answers), `done` (who submitted) and `dec` (the decision and who agreed to it). Each member's marks are in `interviews/{id}/evals/{number}`.

- `js/shared/interviews.js`: questions, criteria and shared calculations. `js/member/interview.js`: the panel's page. `js/lead/applications.js`: the secretary's page.
- The rules keep an evaluation hidden from the other panel members until they submit their own, even if one of them is the secretary. The decision is final only when the whole panel agrees, and the secretary can close an application only with that decision.
- Declined applicants' evaluations are kept, and appear if the same person applies again (matched by `statusKey`).
- A new member's trial period is 3 months (`TRIAL`); the applications page then asks the secretary to confirm them.
- `js/shared/pdf.js` draws every PDF on the device: one header and footer, A4, automatic page breaks. New files only describe their content (`js/shared/interview-pdf.js` is an example).
- `js/shared/reports-pdf.js`: fee statement, receipt, fund statement, member list, member file, attendance sheet and monthly report. They only read what the page already loaded and never write. A receipt number is built from the member number and month, so it stays the same each time.
