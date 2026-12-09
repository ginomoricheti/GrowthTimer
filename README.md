# **GrowthTimer**

*A goal-oriented Pomodoro application to track and achieve your professional learning objectives.*

[![GitHub release](https://img.shields.io/github/v/release/ginomoricheti/GrowthTimer?color=blue&style=flat-square)](https://github.com/ginomoricheti/GrowthTimer/releases/latest)
[![Download for Windows](https://img.shields.io/badge/Download-Windows-blue)](https://github.com/ginomoricheti/GrowthTimer/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)
[![Issues](https://img.shields.io/github/issues/ginomoricheti/GrowthTimer?style=flat-square&color=red)](https://github.com/ginomoricheti/GrowthTimer/issues)
[![Backend with Rust](https://img.shields.io/badge/Made%20with-Rust-orange?style=flat-square)](https://www.rust-lang.org/)
[![Frontend with React](https://img.shields.io/badge/Made%20with-React-61DAFB?style=flat-square)](https://react.dev/)

## **Overview**

GrowthTimer helps you structure your focus time, set measurable goals, and visualize progress — perfect for developers, students, and professionals working toward certifications or skill mastery.

It is a Windows desktop app. Everything stays on your computer: there is no account and no network access is needed.

---

## **Features**

* **Pomodoro Timer** – Customizable work/break lengths, which are remembered between launches. Start/pause with `Space`, reset with `R`.
* **Custom Goals** – Define optional targets (e.g., *"1000 hours of Java practice"*) and attach a session to one when you finish it.
* **Projects and categories** – Organize sessions by project, each with a category and a color.
* **Visual Progress** – Charts by project, category and task, plus a yearly activity heatmap.
* **Detailed Tracking** – Every finished session is recorded with its project, task and goal.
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

## **Your data**

Sessions, projects and goals live in a SQLite database at:

```
%APPDATA%\com.ginomoricheti.growthtimer\database.db
```

Before upgrading the database format the app writes a copy next to it
(`database.pre-migration-v<N>.bak`).

The **Data** section of the sidebar lets you take it with you or put it back:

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
* Tailwind CSS 4 and Headless UI
* Chart.js (charts) and react-select (selectors)
* FontAwesome (icons), React Toastify (notifications)

### **Backend**

* Tauri 2 (desktop app framework)
* Rust with SQLite (`rusqlite`)

### **Quality**

* Vitest + Testing Library (frontend), Rust unit tests on an in-memory database
* ESLint, `cargo fmt` and `clippy`; GitHub Actions runs them on every push

---

## **Contributing**

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) for the setup,
conventions and checks, and see [CHANGELOG.md](CHANGELOG.md) for what changed.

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
