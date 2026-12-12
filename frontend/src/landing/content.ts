import {
  faBrain,
  faBullseye,
  faBell,
  faChartLine,
  faFileExport,
  faFolderTree,
  faRepeat,
  faShieldHalved,
  faStopwatch,
  faWindowRestore,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import type { Os } from './platform';

export const REPO_URL = 'https://github.com/ginomoricheti/GrowthTimer';
export const RELEASES_URL = `${REPO_URL}/releases/latest`;

export const NAV_LINKS = [
  { href: '#features', label: 'Features' },
  { href: '#how', label: 'How it works' },
  { href: '#data', label: 'Your data' },
  { href: '#faq', label: 'FAQ' },
];

/** The scroll journey: the hourglass drains while these appear one after another. */
export const BEATS = [
  {
    label: 'Start',
    title: 'Time, spent on purpose.',
    body: 'GrowthTimer is a Pomodoro timer that keeps your sessions, projects and goals in one place, so you can see where your hours go and steer them toward what matters to you.',
  },
  {
    label: 'Focus',
    title: 'A timer that stays out of the way.',
    body: 'Choose your work and break lengths and they are remembered. Space starts and pauses, R resets. An optional wrap-up lets you finish a thought before the break begins.',
  },
  {
    label: 'Track',
    title: 'Every session finds a home.',
    body: 'End a session and file it under a project and a task, and under a goal if you have one. Add a line about what you got done; it is kept with the session.',
  },
  {
    label: 'Aim',
    title: 'Goals with a pace, not a pressure.',
    body: 'Give a goal a target and a due date. The dashboard shows the daily pace it needs and how far the last week left you from it.',
  },
  {
    label: 'Look back',
    title: 'See your days, kindly.',
    body: 'A yearly heatmap, time per day, week, month and project, and a radar of how you split your time. It is there to help you notice your habits, not to score them.',
  },
];

export type Feature = { title: string; body: string; icon: IconDefinition; span: 2 | 3 };

export const FEATURES: Feature[] = [
  {
    title: 'A timer you set once',
    body: 'Work and break lengths are remembered between launches. Scroll over the clock or press + and - to change a phase before it starts, and use the optional wrap-up so a break never cuts you off mid-thought.',
    icon: faStopwatch,
    span: 3,
  },
  {
    title: 'Goals with a pace',
    body: 'Set a target such as "1000 hours of Java" and, if you like, a due date. See the daily pace it needs and how far the last week left you from it.',
    icon: faBullseye,
    span: 3,
  },
  {
    title: 'Projects and categories',
    body: 'Organize sessions by project, each with a category and a color that carries into every chart.',
    icon: faFolderTree,
    span: 2,
  },
  {
    title: 'A calm dashboard',
    body: 'Totals, time per day, week, month and project, charts by category and task, and a yearly activity heatmap, in light or dark.',
    icon: faChartLine,
    span: 2,
  },
  {
    title: 'Intelligences radar',
    body: "Each project splits its time over up to three of Gardner's multiple intelligences. It shows how you split your time, not how able you are.",
    icon: faBrain,
    span: 2,
  },
  {
    title: 'Compare periods',
    body: 'Look at all time, this year, this quarter, this month or any past quarter, and compare it with the one before.',
    icon: faRepeat,
    span: 2,
  },
  {
    title: 'Export and backup',
    body: 'Export sessions to CSV or JSON, back up the database and restore it whenever you need to.',
    icon: faFileExport,
    span: 2,
  },
  {
    title: "Doesn't lose your work",
    body: 'Closing the window with an unsaved session asks first. If the app ever dies unexpectedly, it offers to save those minutes the next time you open it.',
    icon: faShieldHalved,
    span: 2,
  },
  {
    title: 'A small widget while minimized',
    body: 'When the window is minimized, a tiny always-on-top widget keeps the countdown in a corner of your screen, with pause and reset a click away.',
    icon: faWindowRestore,
    span: 3,
  },
  {
    title: 'Alarms you choose',
    body: 'Pick from 11 bundled sounds, set the volume or mute it, and optionally get a soft chime shortly before a phase ends.',
    icon: faBell,
    span: 3,
  },
];

export const STATEMENT =
  'Made for anyone who wants to put their days in order: people learning a new stack, following a study plan, or working toward a certification. No account, no feed, no streaks to protect.';

export const STEPS = [
  {
    title: 'Create a project',
    body: 'Give it a name, say "Java Sr.", a category such as "Work", and a color that will be used in the charts.',
  },
  {
    title: 'Add a goal, if you want one',
    body: 'Something you can measure, like "100 hours of Java", linked to your project. Goals are always optional.',
  },
  {
    title: 'Start the timer',
    body: 'Work a session, press End session and choose the project, a task and, optionally, a goal. Your progress waits on the summary page.',
  },
];

export const DATA_POINTS = [
  'There is no account and no network access is needed.',
  'Export your sessions to CSV or JSON at any time.',
  'Back up the database and restore it if you change computers.',
  'Closing with an unsaved session asks first, and a crash can be recovered on the next launch.',
];

export const DATA_PATH = '%APPDATA%\\com.ginomoricheti.growthtimer\\database.db';

export const INSTALL: { os: Exclude<Os, 'other'>; name: string; note: string }[] = [
  {
    os: 'windows',
    name: 'Windows',
    note: 'Run the installer. It is not signed yet, so SmartScreen may say "Windows protected your PC": choose More info, then Run anyway. Every release lists the SHA-256 of each file so you can verify it.',
  },
  {
    os: 'macos',
    name: 'macOS',
    note: 'Installers for Apple silicon and Intel. The app is not signed yet, so the first time right-click it and choose Open.',
  },
  {
    os: 'linux',
    name: 'Linux',
    note: 'An AppImage that runs anywhere with a recent glibc, or a .deb for Debian and Ubuntu. It needs WebKitGTK 4.1, which the .deb installs by itself.',
  },
];

export const FAQ = [
  {
    q: 'Is it free?',
    a: 'Yes. GrowthTimer is open source under the MIT license, with no account and no ads.',
  },
  {
    q: 'Where is my data?',
    a: `On your computer only. On Windows the database lives at ${DATA_PATH}, and other systems use their equivalent app-data folder. Nothing is sent anywhere.`,
  },
  {
    q: 'Does it work offline?',
    a: 'Always. It never needs the internet, so it works on a plane just as well as at home.',
  },
  {
    q: 'Why does Windows warn me when I install it?',
    a: 'The installer is not code-signed yet. The project has applied to the SignPath Foundation, which signs open source releases for free. Until then you can verify the SHA-256 listed on each release.',
  },
  {
    q: 'What is the intelligences radar?',
    a: "Each project can split its time over up to three of Gardner's multiple intelligences, and the radar draws every project inside the total. It is a way to see how you split your time, not a measure of ability.",
  },
  {
    q: 'Can I help?',
    a: 'Please do. Bug reports, ideas and pull requests are welcome; CONTRIBUTING.md explains how to run the project and what CI checks.',
  },
];

export const FOOTER_LINKS = [
  { href: REPO_URL, label: 'Source code' },
  { href: RELEASES_URL, label: 'Releases' },
  { href: `${REPO_URL}/blob/main/CHANGELOG.md`, label: 'Changelog' },
  { href: `${REPO_URL}/blob/main/CONTRIBUTING.md`, label: 'Contributing' },
  { href: `${REPO_URL}/issues`, label: 'Issues' },
  { href: `${REPO_URL}/blob/main/SECURITY.md`, label: 'Security' },
  { href: `${REPO_URL}/blob/main/LICENSE`, label: 'MIT license' },
];
