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

**Home screen** - open the **Games** menu to start a new game or open a saved one, or go to **Highlights**.

![Home screen](screenshots/main.png)

**New game** - pick a video and give the game a name. The video stays where it is; the game only remembers its location. If you later move or rename the video, Scout Trainer asks you to locate it when you open the game.

![New game](screenshots/newgame.png)

**Open game** - resume any previously saved game.

![Open game](screenshots/opengame.png)

**Scouting** - the video player with slow-motion and jump controls, the code input, and the rally history with the live score.

![Scouting](screenshots/scouting.png)

**Settings** - key mappings, point-team keys and the jump durations.

![Settings](screenshots/settings.png)

## Highlights

Click **Highlights** in the top menu to open the studio and turn rallies into a highlight video:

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
- Games and settings are saved in `Documents\ScoutTrainer`
- Highlights studio: pick rallies from any game, preview them with the code overlay and export one MP4 video
- Opens maximized; the top menu has **Games** (New / Open / Close Game) and **Highlights**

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
├── games\<timestamp>_<id>_<name>\
│   └── codes.txt        (line 1: video path, then one JSON line per rally / set end)
└── highlights\<id>.json (saved highlight reels)
```

Exported highlight videos are saved wherever you choose.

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
