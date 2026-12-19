<div align="center">

<img src="public/logo.png" alt="CricScore App Logo" width="140" />

# CricScore (CricLofa)

**A modern, offline-first Cricket Scorecard, Stats & Team Manager for Android & Web.**

*Made by **Grid X***

[![Downloads](https://img.shields.io/github/downloads/duplexspy/criclofa/total?style=for-the-badge&logo=github&label=Downloads&color=brightgreen)](https://github.com/duplexspy/criclofa/releases)
[![Latest Release](https://img.shields.io/github/v/release/duplexspy/criclofa?style=for-the-badge&logo=android&label=Latest%20Release&color=blue)](https://github.com/duplexspy/criclofa/releases/latest)
[![Platform](https://img.shields.io/badge/Platform-Android%20%7C%20Web-orange?style=for-the-badge&logo=android)](https://github.com/duplexspy/criclofa/releases)
[![Made by Grid X](https://img.shields.io/badge/Made%20by-Grid%20X-purple?style=for-the-badge)](https://github.com/duplexspy/criclofa)

</div>

---

## 📱 About the App

**CricScore** is a full-featured cricket scorecard and analytics application built with React, TypeScript, and Tailwind CSS, packaged as a native Android APK (`com.cricket.app`). Whether you are tracking local street matches, club tournaments, or league fixtures, CricScore gives you fast match scoring, player & team analytics, head-to-head comparisons, and portable JSON backups — all working seamlessly offline on mobile.

---

## ✨ Key Features

- **📊 Live Dashboard**: Quick overview of recent matches, teams, and key stats at a glance.
- **🏏 Match Scoring & Scorecards**: Add, edit, and view detailed batting and bowling scorecards for every match.
- **🏆 Leaderboards**: Automatic batting, bowling, and overall player rankings across matches and leagues.
- **👤 Player Profiles & Comparison**: Deep-dive into individual career stats and compare players head-to-head.
- **🛡️ Team Profiles, Squads & Comparison**: Manage team rosters, squads, leagues, and compare team records.
- **💾 Offline-First + JSON Backup & Restore**: All data is stored locally with instant export/import via JSON file or clipboard (supports **Merge** and **Replace** modes).
- **🌙 Dark & Light Mode**: Defaults to a comfortable dark theme tailored for mobile use, with one-tap theme switching.

---

## 📸 Screenshots

| | | |
| :---: | :---: | :---: |
| <img src="attachments/c70910c5-0eb5-4f21-b810-754c6a5fe85b/Screenshot_2026-11-14-12-00-12-79_9e19d3f4cb0ae1eeb66b263c81fb84f3.jpg" alt="CricScore Screenshot 1" width="260" /> | <img src="attachments/c70910c5-0eb5-4f21-b810-754c6a5fe85b/Screenshot_2026-11-14-12-41-43-42_9e19d3f4cb0ae1eeb66b263c81fb84f3.jpg" alt="CricScore Screenshot 2" width="260" /> | <img src="attachments/c70910c5-0eb5-4f21-b810-754c6a5fe85b/Screenshot_2026-11-15-09-08-53-66_680d03679600f7af0b4c700c6b270fe7.jpg" alt="CricScore Screenshot 3" width="260" /> |

---

## 📥 Download & Install (Android APK)

1. Go to the [**Releases**](https://github.com/duplexspy/criclofa/releases/latest) page.
2. Download the latest **`app-debug.apk`** file.
3. Open the APK on your Android device (Android 7.0 / API 24 or higher) and allow installation from unknown sources if prompted.
4. Launch **Cricket** (`CricScore`) and start scoring!

---

## 🛠️ Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui (Radix UI), Lucide Icons, Recharts
- **State & Data**: TanStack React Query, LocalStorage offline persistence, Supabase migrations (`supabase/migrations`)
- **Android Wrapper**: Android SDK 35 (`com.cricket.app`), AppCompat & Material Components

---

## 💻 Run Locally (Web Development)

1. Install **Node.js** (or **Bun**).
2. Copy `.env.example` to `.env` if you are connecting to a backend project (optional for offline local-storage mode):
   ```bash
   cp .env.example .env
   ```
3. Install dependencies:
   ```bash
   npm install
   # or: bun install
   ```
4. Start the development server:
   ```bash
   npm run dev
   # or: bun run dev
   ```
5. Build for production:
   ```bash
   npm run build
   ```

---

## 👨‍💻 Credits

**Made by Grid X**

If you find this project useful, consider giving it a ⭐ on GitHub!
