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

**Home screen** - start a new game or open a saved one.

![Home screen](screenshots/main.png)

**New game** - pick a video and give the game a name. The video is copied next to your codes.

![New game](screenshots/newgame.png)

**Open game** - resume any previously saved game.

![Open game](screenshots/opengame.png)

**Scouting** - the video player with slow-motion and jump controls, the code input, and the rally history with the live score.

![Scouting](screenshots/scouting.png)

**Settings** - key mappings, point-team keys and the jump durations.

![Settings](screenshots/settings.png)

## Features

- Load a match video, played from disk (no upload, fully offline)
- Slow-motion playback (0.1x to 1x), jump buttons (small/large, configurable), full screen
- Code input with customizable key mappings
- Rally history (newest first) with live score, set tracking and "Set End" marks
- Click any rally to jump straight to that moment in the video
- Right-click a rally to mark/unmark end of set or remove it
- Games and settings are saved in `Documents\ScoutTrainer`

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
└── games\<timestamp>_<id>_<name>\
    ├── <video copy>
    └── codes.txt
```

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
npm run dev
```

The first run compiles the Rust backend and takes a few minutes. Restart your terminal after installing Rust if `cargo` is not found.

### Build the release exe

```bash
npm run build
```

Output: `src-tauri\target\release\scout-trainer.exe`. Keep `helper.pdf` next to the exe so the Help button works.

Releases are built by `.github/workflows/release.yml`. It publishes a portable ZIP (`scout-trainer.exe` signed with SignPath + `helper.pdf`) on GitHub, and builds the Microsoft Store MSIX (manifest in `msix/AppxManifest.xml`), which the Store signs.

## Project structure

- `src/` - React + TypeScript + Tailwind UI (components, stores, hooks, utils)
- `src-tauri/` - Rust backend (file system, game/codes persistence)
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

## Thank you

A big thank you to **Sofiene Jerbi**, an international scouter from Tunisia and my mentor, for helping me start my journey with volleyball scouting. This project exists because of his guidance and patience.
