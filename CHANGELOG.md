# Changelog

All notable changes to Scout Trainer are listed here. Each release on GitHub uses the matching section as its description.

## [2.1.0] - 2026-12-10

### Lineup overlay (new)
- Court overlay at the bottom right of the video showing the players on court (left team blue, right team red, liberos outside the lateral line, a small **S** next to the setter), 60% opaque and fully visible on hover
- Action codes start with `/` and ignore all key mappings while typed: `/lineup: 15S 8 6 10 4 1 7L 9L 5-1` sets a team's lineup (6 players in international order P1 to P6, `S` setter, `L` libero, optional 5-1 / 4-2 / 6-2, mandatory with two setters); the team is the Left PT or Right PT pressed
- `/serve` sets who serves (the Left PT or Right PT pressed); a small ball next to the end line shows the serving team
- `/sub: 5 8`, `/sub: 5 8, 3 4` and `/sub: 5 8 (15s)` (new setter in parentheses) substitute players; liberos can't be substituted
- Typing `/` in the code input shows an autocomplete list of every command form with a short explanation, narrowing as you type (catalog documented in `COMMANDS.md`)
- Teams rotate automatically (clockwise) on every side-out; the overlay always follows the video time
- Lineup, serve and sub codes are saved in the game, listed in the Codes History and can be edited or removed with a right click
- Eye button on the overlay and a configurable shortcut (default `Ctrl+L`) to show or hide it
- See `LINEUP_SPEC.md` for the full rules

## [2.0.0] - 2026-12-09

### Highlights (new)
- New **Highlights** studio to build a highlight video from rallies of any of your games
- Rally library with every game and its rallies, filtered by game, code, set or the team that won the point
- Preview each clip with the code shown at the bottom of the video, play it alone or play the whole reel
- Adjust each clip: time before and after the rally, which details the overlay shows (code, set and score, game name) and an optional custom text, with "apply to all clips"
- Reorder clips by dragging them (or with `Ctrl` + `←` / `→`) and remove them with `Delete`
- Export the reel as one MP4 video in 720p or 1080p, with or without the code overlay, with a progress bar and a cancel button
- Reels are saved automatically and can be reopened, renamed or deleted from "Reels"
- FFmpeg (LGPL build) is shipped next to the app to create the videos

### Games
- New games no longer copy the video: the game remembers where the video is (first line of `codes.txt`), so there are no duplicate copies and creating a game is instant
- If a game's video was moved, renamed or deleted, opening the game asks you to locate it again and remembers the new location
- Games created with older versions keep working with their copied video

### Interface
- The top menu now has two entries: **Games** (New Game, Open Game and, when a game is open, Close Game) and **Highlights**
- Scout Trainer opens maximized
- The full screen button has the same size as the other video buttons and is highlighted in blue while full screen is on

## [1.4.1] - 2026-12-09

### Distribution
- The release pipeline is split into separate jobs: Prepare, Build, Sign, Portable ZIP, Store MSIX, VirusTotal scan, GitHub release and Microsoft Store
- Added a privacy policy (`PRIVACY.txt`)

## [1.4.0] - 2026-12-09

### Fixes
- The version number is shown again next to the title on the home screen and in the window title bar

### Distribution
- Scout Trainer is now released as a portable ZIP (unzip and run, no installation) and on the Microsoft Store
- `scout-trainer.exe` is code-signed with SignPath; the Store package is signed by Microsoft
- The Inno Setup installer and the Sigstore attestation were removed
- Checksums for all release files are in `SHA256SUMS.txt`

## [1.3.0] - 2026-12-09

### Distribution
- The installer is now code-signed with SignPath

## [1.2.0] - 2026-12-09

### Distribution
- The installer is now signed with Sigstore by the GitHub Actions build, and can be verified with `gh attestation verify`
- The Sigstore bundle (`.sigstore.json`) is attached to every release
- Every release is scanned by VirusTotal, with a link to the report in the release notes

## [1.1.0] - 2026-12-09

### Games
- New Game shows a progress bar while the video is copied, with the percentage and size copied so far

### Fixes
- Creating or opening a game while another one is loaded no longer keeps the previous game's rally history, scores or half-typed code

## [1.0.0] - 2026-12-09

### Video
- Play video from your disk, fully offline
- Slow-motion playback: 0.1x, 0.25x, 0.5x, 0.75x and 1x
- Small and large jump buttons (`<`, `>`, `<<`, `>>`), with durations you choose in Settings
- Full screen mode that keeps the scouting panel visible
- Click on the video to play or pause
- Time display without milliseconds

### Scouting
- Code input with customizable key mappings
- Point keys to assign the rally to the left or right team
- Typing anywhere focuses the code input
- Mapped keys no longer type the original character
- Long codes wrap at 30 characters

### Rally history
- Newest rally on top
- Live score, coloured by who scored (blue for the left team, red for the right team)
- Click a rally to jump to it in the video
- Right-click a rally to mark or unmark it as the end of a set (shown with a "Set End" tag)
- Right-click a rally to remove it, with scores and sets recalculated

### Games
- New Game: pick a video and name your game
- Open Game with a search bar by title, and a scrollable list for more than four games
- Close Game button to return to the start screen
- Games and settings saved in `Documents\ScoutTrainer`
- Settings from the old `%APPDATA%` location are migrated automatically (old games are not)

### Shortcuts
- `Ctrl` + `Space`: play / pause (plain `Space` now types in the code input)
- `Ctrl` + `1`..`5`: playback speeds
- `Shift` + `←` / `→`: small jump
- `Ctrl` + `←` / `→`: large jump
- `F11`: full screen
- Shortcuts are shown under each button

### App
- New app icon
- Start screen with the logo, name and version
- Version shown in the window title
- Help button (?) that opens the PDF guide
- Styled scrollbars
- "Created with ♥ by Rayen Mhamdi" in the app and the installer

### Distribution
- Windows installer built with Inno Setup
- Automated GitHub release with a SHA-256 checksum

### Fixes
- Video panel and buttons fit correctly
- Video playback works in the release build
- Rally IDs no longer cause an invalid-argument error

## [0.1.0]

- First release
