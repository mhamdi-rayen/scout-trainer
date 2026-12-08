# Scout Trainer

A free, open-source, offline desktop app to **learn volleyball scouting**: type codes, see the list of codes you entered, and watch the match video at slow speed.

> Created with â¤ by Rayen Mhamdi

## Why this tool exists

I'm learning volleyball scouting. Professional tools like **DataVolley** and **VolleyStation** are very expensive, and my goal was also to learn how to code, so I built my own.

What a learner really needs is simple:

1. An **input** where you can type scouting codes.
2. A **list of the codes** already entered.
3. A **video player that runs slowly** (0.1x, 0.25x...), which is surprisingly hard to do in DataVolley or VolleyStation.

Scout Trainer is the easiest solution I could build to help anyone learn how to scout.

**Important:** to learn properly you still need someone experienced who can tell you whether your codes are correct. Scout Trainer **does not replace** professional tools like DataVolley or VolleyStation. It is a training companion.

## Features

- Load a match video, played from disk (no upload, fully offline)
- Slow-motion playback (0.1x to 1x), jump buttons (small/large, configurable), full screen
- Code input with customizable key mappings
- Rally history (newest first) with live score, set tracking and "Set End" marks
- Right-click a rally to mark/unmark end of set or remove it
- Games and settings are saved in `Documents\ScoutTrainer`

### Shortcuts

| Action | Shortcut |
| --- | --- |
| Play / pause | `Space` |
| Speed buttons | `Ctrl` + `1`..`5` |
| Small jump back / forward | `Shift` + `â†` / `â†’` |
| Large jump back / forward | `Ctrl` + `â†` / `â†’` |
| Full screen | `F11` |

Typing anywhere focuses the code input.

## Data location

```
Documents\ScoutTrainer\
â”œâ”€â”€ settings.json
â””â”€â”€ games\<timestamp>_<id>_<name>\
    â”œâ”€â”€ <video copy>
    â””â”€â”€ codes.txt
```

## Getting started (development)

### Prerequisites

- Windows 10/11 (other platforms may work with Tauri but are untested)
- [Node.js](https://nodejs.org/) 18+ (includes npm)
- [Rust](https://rustup.rs/) (stable toolchain; make sure `%USERPROFILE%\.cargo\bin` is on your `PATH`)
- Microsoft C++ Build Tools ("Desktop development with C++") - see the [Tauri prerequisites](https://tauri.app/start/prerequisites/)
- Microsoft Edge WebView2 runtime (already installed on Windows 11)
- Optional, for the installer: [Inno Setup](https://jrsoftware.org/isinfo.php)

### Run

```bash
git clone https://github.com/mhamdi-rayen/scout-trainer.git
cd ScoutTrainer
npm install
npm run dev
```

The first run compiles the Rust backend and takes a few minutes. Restart your terminal after installing Rust if `cargo` is not found.

### Build the release exe

```bash
npm run build
```

Output: `src-tauri\target\release\scout-trainer.exe`

### Build the installer (optional)

```bash
"C:\Program Files\Inno Setup 7\ISCC.exe" installer.iss
```

Output: `installer-output\ScoutTrainer-Setup-<version>.exe`

## Project structure

- `src/` - React + TypeScript + Tailwind UI (components, stores, hooks, utils)
- `src-tauri/` - Rust backend (file system, game/codes persistence)
- `installer.iss` - Inno Setup installer script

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

This project is open source and **will stay open source forever**. Add a `LICENSE` file (MIT is a good fit) to make this official.

## Publishing the exe as a GitHub release

### Manually

1. Build: `npm run build` (and optionally compile the installer)
2. On GitHub, go to **Releases â†’ Draft a new release**
3. Create a tag such as `v0.1.0`, add notes
4. Drag `scout-trainer.exe` and/or `ScoutTrainer-Setup-0.1.0.exe` into the assets box and publish

### Automatically with GitHub Actions

Create `.github/workflows/release.yml`:

```yaml
name: Release
on:
  push:
    tags: ["v*"]
permissions:
  contents: write
jobs:
  build:
    runs-on: windows-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - uses: dtolnay/rust-toolchain@stable
      - run: npm ci
      - run: npm run build
      - name: Build installer
        run: iscc installer.iss
      - uses: softprops/action-gh-release@v2
        with:
          files: |
            src-tauri/target/release/scout-trainer.exe
            installer-output/*.exe
```

Then publish with:

```bash
git tag v0.1.0
git push origin v0.1.0
```

If `iscc` is not found on the runner, install it first with `choco install innosetup -y`.
