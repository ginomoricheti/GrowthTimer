# **GrowthTimer**

*A goal-oriented Pomodoro application to track and achieve your professional learning objectives.*

[![GitHub release](https://img.shields.io/github/v/release/ginomoricheti/GrowthTimer?color=blue&style=flat-square)](https://github.com/ginomoricheti/GrowthTimer/releases/latest)
[![Download](https://img.shields.io/badge/Download-latest%20release-blue?style=flat-square)](https://github.com/ginomoricheti/GrowthTimer/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)
[![Issues](https://img.shields.io/github/issues/ginomoricheti/GrowthTimer?style=flat-square&color=red)](https://github.com/ginomoricheti/GrowthTimer/issues)
[![Backend with Rust](https://img.shields.io/badge/Made%20with-Rust-orange?style=flat-square)](https://www.rust-lang.org/)
[![Frontend with React](https://img.shields.io/badge/Made%20with-React-61DAFB?style=flat-square)](https://react.dev/)

<p align="center">
  <img src="docs/assets/demo.gif" alt="GrowthTimer: a work session, ending it, the yearly heatmap and the dashboard" width="720">
</p>

<p align="center">
  <img src="docs/assets/screenshot-dark.png" alt="Timer and yearly heatmap, dark theme" width="49%">
  <img src="docs/assets/screenshot-light.png" alt="Timer and yearly heatmap, light theme" width="49%">
</p>

<sub>Screenshots use sample data.</sub>

## **Overview**

**Current version: <!-- version -->1.1.0<!-- /version -->** — see the [changelog](CHANGELOG.md). This line is updated automatically on every release.

GrowthTimer helps you structure your focus time, set measurable goals, and visualize progress — perfect for developers, students, and professionals working toward certifications or skill mastery.

There are installers for Windows, macOS (Apple silicon and Intel) and Linux (AppImage and `.deb`). Everything stays on your computer: there is no account and no network access is needed.

---

## **Features**

* **Pomodoro Timer** – Customizable work/break lengths, which are remembered between launches. Start/pause with `Space`, reset with `R`. Before a phase starts, scroll over the timer (hold `Shift` for 5 minutes) or press `+` / `-` to change its length. An optional wrap-up (0–120 s, off by default) gives you extra time, counted as work, when a work phase ends, so a break never cuts you off mid-thought. Pick the alarm from the 11 bundled sounds (with preview), set its volume or mute it, and optionally get a soft chime 30 s to 2 min before a phase ends.
* **Custom Goals** – Define optional targets (e.g., *"1000 hours of Java practice"*) and attach a session to one when you finish it. Give a goal a due date and the dashboard shows the daily pace it needs and how far behind the last week left you.
* **Projects and categories** – Organize sessions by project, each with a category and a color.
* **Dashboard** – KPIs, time per day/week/month and by project, charts by category and task, and a yearly activity heatmap, in light or dark theme (follows your system, or pick one).
* **Period filter and comparison** – Look at all time, this year, this quarter, this month or any past quarter, and compare it with the previous period.
* **Intelligences radar** – Each project splits its time over up to three of Gardner's multiple intelligences; the radar draws every project inside the total. It is a way to see *how you split your time*, not a measure of ability.
* **Goal results** – A goal's target is your estimate. Close it as achieved or not achieved when you are done (even before the estimate is used up: 27 h of 30 h): the dashboard then shows how many goals you achieved and how the time compares with what you estimated, and hints at it when you estimate a new one.
* **Detailed Tracking** – Every finished session is recorded with its project, task and goal. Add an optional one-line note about what you got done (it is exported too), and open a task's notes as a timeline from the day details.
* **System tray** – A tray icon with the time left in its tooltip and a menu to start, pause, resume or reset the timer, show the app or quit, without bringing the window forward.
* **Floating bubbles** – The corners of the timer hold round buttons that open on hover: projects, goals and data, the day review and the notepad on the top-left, and settings and about on the bottom-left. While the timer runs they fade, so only the timer stands out.
* **Swipe between pages** – With two fingers on a trackpad, swipe from right to left to go from the timer to the metrics, and back the other way.
* **Global shortcut** – Pick a key combination (Ctrl, Alt or Cmd plus a key) in the settings to start and pause the timer from any app, with the window in the background; it tells you if another app already uses it.
* **Daily intentions** – A short list of what you mean to do today, in the day review. Nothing is deleted silently: the next day the app asks about each one that was left open, to carry it over or let it go.
* **End-of-day review** – A bubble on the top-left corner of the timer opens, on hover, a look back at today: time per project, how the goals moved, what you wrote down, and the parked thoughts still open.
* **Focus report** – What the last 7 or 30 days were about: time and top projects, categories and tasks against the period before, the notes you wrote, and an export of it all as a Markdown file.
* **When you work** – A weekday × hour heatmap of the minutes you worked, counted in the hour each session started. It says when you work, not how well.
* **Break tips** – One short idea during each break (stretch, water, rest your eyes with 20-20-20, step away from screens); never the same twice in a row, and it can be turned off in the settings.
* **Elastic timer** (optional) – When the work time is up the timer keeps counting in quiet overtime, still as work, until you take the break; the break is proportional to what you worked (with a minimum, a maximum and an optional reminder).
* **Estimates** – Say how long you expect a block to take before you start it; the session list and the end-of-session dialog show it next to the real time, and the dashboard shows how far off your plans usually are per project and category (once there are enough sessions to say).
* **Thought parking** – Jot down an intrusive thought without leaving the timer (press `N`, type, Enter): the timer keeps running. Go through what you parked in the break or when you end the session: done, let go, or left for later.
* **Export and backup** – Export your sessions to CSV/JSON, back up the database and restore it.
* **Doesn't lose work** – Closing the window with an unsaved session asks first, and if the app ever dies unexpectedly it offers to save those minutes on the next launch.

---

## **Use Cases**

Ideal for:

* Developers mastering new technologies.
* Students with structured study plans.
* Professionals preparing for certifications.
* Anyone with measurable learning or productivity objectives.

---

## **Installation**

Download the installer from the [latest release](https://github.com/ginomoricheti/GrowthTimer/releases/latest) and run it.

**Windows:** the installer is not signed yet (see the [code signing policy](#code-signing-policy)), so SmartScreen may say "Windows protected your PC". Choose **More info → Run anyway**. Each release lists the SHA-256 of every file so you can verify your download.

**macOS:** the app is not signed yet, so the first time right-click it and choose **Open** (or run `xattr -cr "/Applications/Growth Timer.app"`).

**Linux:**

```bash
# AppImage: runs anywhere with a recent glibc, no install
chmod +x GrowthTimer_linux_amd64.AppImage
./GrowthTimer_linux_amd64.AppImage

# Debian / Ubuntu
sudo apt install ./GrowthTimer_linux_amd64.deb
```

The app needs WebKitGTK 4.1 (`libwebkit2gtk-4.1-0`), which the `.deb` pulls in by itself.

To build it yourself or contribute, see [CONTRIBUTING.md](CONTRIBUTING.md).

---

## **Usage**

1. **Create a Project**

   * Name (e.g., *"Java Sr."*)
   * Category (e.g., *"Work"*)
   * Color (used in the charts)

2. **Add a Goal** (optional)

   * Example: *"100 hours of Java"* linked to your project

3. **Fix a mistake**

   * **Projects → Edit Project** renames, recolours or moves a project, or archives it (hidden, history kept).
   * **Goals → Edit Goal** changes a title or a target.
   * Click a day in the heatmap (bottom of the timer screen) to edit or delete its sessions.

4. **Start the Timer**

   * Work a session, then press **END SESSION** and choose the project, a task and (optionally) a goal.
   * Review your progress in the summary page (the arrows on the sides of the screen).

---

## **Code signing policy**

Windows installers are not signed yet. The project has applied to the
[SignPath Foundation](https://signpath.org), which signs open source releases for
free; this section will carry the attribution it requires once the application is
approved, and the SmartScreen note under *Installation* will go.

* **Authors and reviewers:** the maintainer, [@ginomoricheti](https://github.com/ginomoricheti), writes the code, and every change from anyone else goes through a pull request that the maintainer reviews.
* **Approver:** the maintainer approves each release before it is signed.
* **Builds:** installers are built from this repository by the [release workflow](.github/workflows/release.yml) on GitHub-hosted runners; nothing is signed that was built elsewhere.
* **Privacy:** this program will not transfer any information to other networked systems unless specifically requested by the user. See [Your data](#your-data).

## **Your data**

Sessions, projects and goals live in a SQLite database at:

```
%APPDATA%\com.ginomoricheti.growthtimer\database.db                 (Windows)
~/.local/share/com.ginomoricheti.growthtimer/database.db              (Linux)
```

Before upgrading the database format the app writes a copy next to it
(`database.pre-migration-v<N>.bak`).

The **Data** bubble (top-left corner of the timer) lets you take it with you or put it back:

* **Export sessions** to CSV (opens in Excel/Sheets) or JSON.
* **Back up database** saves a full copy wherever you choose.
* **Restore backup** replaces everything with a backup you pick. The data it
  replaces is first saved next to the database (`database.pre-restore-<date>.bak`).

Timer settings and a session
in progress are kept separately, in the app's WebView storage (normally under
`%LOCALAPPDATA%\com.ginomoricheti.growthtimer`).

Versions up to 0.3.x kept the database next to the `.exe`; it is copied to the
new location automatically the first time a newer version runs.

---

## **Tech Stack**

### **Frontend**

* React 19 + TypeScript, built with Vite
* CSS Modules with design tokens (light/dark), Tailwind CSS 4 utilities and Headless UI
* Chart.js (charts) and react-select (selectors)
* FontAwesome (icons), React Toastify (notifications)

### **Backend**

* Tauri 2 (desktop app framework)
* Rust with SQLite (`rusqlite`)

### **Quality**

* Vitest + Testing Library (frontend), Rust unit tests on an in-memory database
* ESLint, `cargo fmt` and `clippy`; GitHub Actions runs them on every push, on Linux and Windows
* Releases are automatic: merging into `main` picks the version from the commits, updates the changelog and publishes the installer ([docs/RELEASING.md](docs/RELEASING.md))

---

## **Contributing**

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) for the setup,
conventions and checks, [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how the
code is organised, and [CHANGELOG.md](CHANGELOG.md) for what changed.

---

## **License**

Licensed under the MIT License — see [LICENSE](LICENSE) for details.

---

## **Bug Reports**

Please open an [issue](https://github.com/ginomoricheti/GrowthTimer/issues/new/choose); the template asks for:

* Steps to reproduce
* Expected vs actual behavior
* Screenshots if possible

---

## **Contact**

**Gino Morichetti**

* Twitter: [@ginomorichetti](https://twitter.com/ginomorichetti)
* Email: [ginomorichetti@gmail.com](mailto:ginomorichetti@gmail.com)

---

## **Acknowledgments**

* [Pomodoro Technique](https://francescocirillo.com/pages/pomodoro-technique) – Francesco Cirillo
* [Tauri](https://tauri.app/) – Lightweight desktop framework
* Inspired by [Pomofocus](https://pomofocus.io/) by [Uzu](https://www.reddit.com/user/ys0520/)

---

⭐ *If you enjoy GrowthTimer, please give it a star on GitHub!*
