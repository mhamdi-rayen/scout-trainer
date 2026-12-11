# Scout Trainer

A free, open-source, offline desktop app to **learn volleyball scouting**: type codes, see the list of codes you entered, and watch the match video at slow speed.

> Created with ❤ by Rayen Mhamdi

## Why this tool exists

I'm at the very beginning of my volleyball scouting journey, and like every beginner I hit a wall quickly: the professional tools, **DataVolley** and **VolleyStation**, are expensive, and I wasn't ready to pay that much just to find out whether I could learn scouting.

I also had a second goal: I wanted to learn how to code. So instead of waiting for the "right" tool, I decided to build the one I wished I had.

When I thought about what a learner really needs, it came down to three things:

1. A place to **type codes**.
2. A **list of the codes** I already entered, so I can review them.
3. A **video that plays slowly**. Watching a rally at 0.25x is how you really see a touch, and it is surprisingly hard to do comfortably in DataVolley or VolleyStation.

That's all. Scout Trainer is the simplest thing I could build to help me, and anyone else in the same spot, learn how to scout.

I'm learning scouting with the help of **Sofiene Jerbi**, an international scouter from Tunisia, who reviews my codes and teaches me what is right and what is not. Thank you, Sofiene!

Be honest with yourself though: you still need someone experienced to tell you whether your codes are right. Scout Trainer **does not replace** DataVolley or VolleyStation. It's a training companion that helps you practice before you step into the professional tools.

## Screenshots

**Home screen** - **Games** opens the game library. With no saved games, the centered branding stays visible. With games, branding moves above a searchable, month-grouped list; use **New game** or open a saved row.

![Home screen](screenshots/main.png)

**New game** - first create a season under **Management > Seasons** and **Set as current**. Pick a video, give the game a name, and optionally set its game date. New games automatically inherit the current season. The video stays where it is; if moved or renamed, Scout Trainer asks you to locate it when opening the game.

![New game](screenshots/newgame.png)

**Open game** - resume a saved game by clicking its row in **Games**. The image below shows the earlier Open game dialog.

![Open game](screenshots/opengame.png)

Each game row also has **Delete**, which opens a confirmation before permanently
removing its game folder. Source videos outside that folder are kept.

All in-app dialogs, including Settings and confirmations, can be dragged by their
headers without separate handles. Focus a header and use arrows to move 10px, or
Shift + arrows for 1px. Dialogs stay inside the window and recenter when reopened.

**Scouting** - the video player with slow-motion and jump controls, the code input, and the rally history with the live score.

![Scouting](screenshots/scouting.png)

**Settings** - key mappings, point-team keys and the jump durations.

![Settings](screenshots/settings.png)

## Highlights

Click **Highlights** in the top menu to see the current season's reels as cards, with a **New highlight** button. Opening a card or creating a new reel opens the studio, where you turn rallies into a highlight video (Back returns to the cards). In every list screen (Games, Seasons, Teams, Highlights) **Ctrl + +** does the same as the "New ..." button.

1. **Rally library** (left) - every game with its rallies. Filter by game, code, set or the team that won the point. Double-click a rally (or tick several and click "Add selected") to add it to the reel.
2. **Preview** (center) - plays the selected clip with the code shown at the bottom of the video.
3. **Clip settings** (right) - seconds before and after the rally, what the overlay shows (code, set and score, game name, custom text), with "apply to all clips".
4. **Reel** (bottom) - drag clips to reorder them (or `Ctrl` + `←` / `→`), `Delete` removes the selected clip, "Play reel" plays everything in order.
5. **Export video** - pick where to save the MP4, the quality (720p or 1080p) and whether the code overlay is burned in. A progress bar shows the export and it can be cancelled.

Reels are saved automatically; open, create or delete them from **Reels**. Videos are created on your computer with FFmpeg, nothing is uploaded.

## Features

- Load a match video, played from disk (no upload, fully offline)
- Slow-motion playback (0.1x to 1x), jump buttons (small/large, configurable), full screen
- Code input with customizable key mappings
- Rally history (newest first) with live score, set tracking and "Set End" marks
- Click any rally to jump straight to that moment in the video
- Right-click a rally to mark/unmark end of set or remove it
- Scouting data is saved in `Documents\ScoutTrainer`: teams, seasons, settings, games, highlights and exports. Browser cache and export scratch files use Windows application cache instead.
- Reusable teams and seasons are saved as `teams.json` and `seasons.json` in that folder; new-game date/season metadata lives beside its `codes.txt`
- **Management > Teams** manages reusable players/staff; `/Team` copies these rosters and only updates the library with explicit opt-in
- Highlights studio: pick rallies from any game, preview them with the code overlay and export one MP4 video
- Opens maximized; navigation has **Games**, **Highlights**, **Report** (not yet available), **Management** (Seasons / Teams), **Settings**, and Help. A loaded game's name returns to scouting; its close icon unloads it.
- The current season is always visible in the middle of the menu bar, before any loaded game name. With no current season selected, it shows **Season: Not selected**. Click it to pick from the 5 latest seasons (by start date, then most recently created); choosing one sets it as current, same as Management > Seasons.
- **Games** shows only the current season's games. Change it with **Management > Seasons > Set as current**; switching closes an open game from another season and returns to Games. A failed save keeps the current season/game unchanged.
- **Teams** belong to a season too: Management > Teams and the `/Team` saved-team picker list only the current season's teams, and new teams join it automatically (a current season is required). Teams saved earlier are attached to the current season the first time it is set.
- Existing games without a season are attached to the current season once when the library loads, preserving their other data. Already assigned games are never reassigned. **Highlights** continues to show games from every season.

### Shortcuts

| Action | Shortcut |
| --- | --- |
| Play / pause | `Ctrl` + `Space` |
| Speed buttons | `Ctrl` + `1`..`5` |
| Small jump back / forward | `Shift` + `←` / `→` |
| Large jump back / forward | `Ctrl` + `←` / `→` |
| Full screen | `F11` |

Typing anywhere focuses the code input.

## Data location

```
Documents\ScoutTrainer\
├── settings.json
├── teams.json
├── seasons.json
├── games\<timestamp>_<id>_<name>\
│   ├── codes.txt          (video path, then JSON rally / set-end records)
│   └── game-metadata.json (game date and season snapshot)
├── highlights\<id>.json   (saved highlight reels)
└── exports\              (exported highlight videos)
```

Settings displays the resolved data folder. Export dialogs default to `exports`;
destinations outside that folder are rejected. Source videos remain wherever you
selected them and are not copied. No existing scouting data is moved, imported from
AppData, or deleted. Empty `teams.json` and `seasons.json` files are created on
startup if absent; existing files are never replaced during initialization.
Missing settings use defaults. Files already in Documents remain available.
Only runtime data (WebView browser cache and export scratch files) uses
`%LOCALAPPDATA%\com.scouttrainer.app\cache`; it is not stored with scouting data.

## Getting started (development)

### Prerequisites

- Windows 10/11 (other platforms may work with Tauri but are untested)
- [Node.js](https://nodejs.org/) 18+ (includes npm)
- [Rust](https://rustup.rs/) (stable toolchain; make sure `%USERPROFILE%\.cargo\bin` is on your `PATH`)
- Microsoft C++ Build Tools ("Desktop development with C++"), see the [Tauri prerequisites](https://tauri.app/start/prerequisites/)
- Microsoft Edge WebView2 runtime (already installed on Windows 11)

### Run

```bash
git clone https://github.com/mhamdi-rayen/scout-trainer.git
cd scout-trainer
npm install
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\fetch-ffmpeg.ps1
npm run dev
```

The first run compiles the Rust backend and takes a few minutes. Restart your terminal after installing Rust if `cargo` is not found.

`scripts\fetch-ffmpeg.ps1` downloads the LGPL FFmpeg build (about 55 MB) into `src-tauri\ffmpeg\` (ignored by git). It's only needed to export highlight videos; everything else works without it.

### Build the release exe

```bash
npm run build
```

Output: `src-tauri\target\release\scout-trainer.exe`. Keep `helper.pdf` and `ffmpeg.exe` (from `src-tauri\ffmpeg\`) next to the exe so the Help button and the highlight export work.

Releases are built by `.github/workflows/release.yml`. It publishes a portable ZIP (`scout-trainer.exe` signed with SignPath, `ffmpeg.exe`, `FFmpeg-LICENSE.txt` and `helper.pdf`) on GitHub, and builds the Microsoft Store MSIX (manifest in `msix/AppxManifest.xml`) with the same files, which the Store signs.

## Project structure

- `src/` - React + TypeScript + Tailwind UI (components, stores, hooks, utils); the studio is in `src/components/Highlights/`
- `src-tauri/` - Rust backend (file system, game/codes persistence, highlight projects and FFmpeg export)
- `scripts/` - `fetch-ffmpeg.ps1`, used for development and by the release workflow
- `msix/` - MSIX package manifest template

## Ideas / roadmap

- Generate a `.dvw` file from Scout Trainer
- Convert a typed code into split actions that any scouter can understand
- Your idea here!

## Contributing

Contributions are welcome!

1. Fork the repo and create a branch
2. Make your changes and check that `npm run build` works
3. Open a Pull Request and **mention me (@mhamdi-rayen) as a reviewer**. I will happily review and merge it.

## License

This project is open source and **will stay open source forever**. See the [LICENSE](LICENSE) file.

Highlight videos are created with [FFmpeg](https://ffmpeg.org/), licensed under the LGPL v2.1 or later. Scout Trainer ships an unmodified LGPL build from [BtbN/FFmpeg-Builds](https://github.com/BtbN/FFmpeg-Builds) as a separate `ffmpeg.exe` and runs it as its own program. Its license is in `FFmpeg-LICENSE.txt`, and its source code is available at https://ffmpeg.org/download.html.

## Thank you

A big thank you to **Sofiene Jerbi**, an international scouter from Tunisia and my mentor, for helping me start my journey with volleyball scouting. This project exists because of his guidance and patience.
