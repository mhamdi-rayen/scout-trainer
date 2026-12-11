# Scouting commands

Type `/` in the scouting input to see command names and an Enter-key hint.
Names are case-insensitive. Click a suggested command to open its dialog directly,
without typing the remaining characters. Up/Down browses suggestions; Enter or Tab
opens the selected command. Enter also opens a unique partial match or a complete
bare command. Type `:` to see argument help instead of command names.

## Dialogs and views

| Commands | Purpose |
| --- | --- |
| `/game`, `/Team` | Match metadata; both teams' players, staff, names and colors |
| `/SLineup`, `/Lineup`, `/Sub` | Per-set starting lineups, current-score lineups, substitutions for both teams |
| `/Serve`, `/Timeout` | Serving team and timeout selection |
| `/misconduct`, `/Delays`, `/Injury` | Player/staff misconduct, team delays, injured players |
| `/Comment`, `/Infos` | Comments/interruptions and read-only game information |
| `/stats` | One statistics dialog with Players, Rotations, Actions, Momentum, and Trajectories tabs |

Command dialogs use compact desktop controls, spacing, and headers. Small forms
open in narrow dialogs; team and match forms retain room for side-by-side fields.
Touch input keeps larger targets.

Drag a command dialog by its header, without a separate Move button. Focus the
header to use arrow keys (10px per press; Shift + arrows for 1px). Dialogs stay inside the window, including
after a window resize. A newly opened dialog starts centered.

In `/stats`, Left/Right arrows switch tabs; Home/End selects the first/last tab.
Trajectories can be grouped by player or rotation. Filters are kept while
switching tabs within the dialog. Statistics remain GUI-only empty states.
The former separate statistics commands have been removed, not kept as aliases.

Game command changes remain **GUI only**: Apply updates a session-only, per-game
draft without changing scores or events. Cancel discards form edits. Closing any command
dialog clears the input, including Cancel, Escape, the close button, and Apply.
Both lineup dialogs allow blank positions. Current lineups initially read existing
timeline events if no draft exists at that score.

Reusable teams are saved in `Documents\ScoutTrainer\teams.json`. In `/Team`, opt in to save/update the
library on Apply; selecting a library team copies its roster, so game-only additions
do not silently modify the library. Management > Teams uses the same saved library.
Save failures keep the dialog open and show an error.

New `/command: <args>` forms are **argument help previews**, not executable parsers.
Enter explains this; use the bare command to open its dialog. Existing PT-based
execution below is still supported. Other slash commands cannot be saved as rallies.

`teams.json` and `seasons.json` live in `Documents\ScoutTrainer`, alongside settings,
games, highlights and exports. Scouting data is not read from or imported from
AppData. Only browser cache and export scratch files use Windows application cache.
Source videos stay in their original locations. New games also create
`game-metadata.json` beside `codes.txt` for their optional game date and automatic
current-season snapshot. Other command draft metadata remains session-only.
Full requirements and decisions: [COMMANDS_FEATURE_SPEC.md](COMMANDS_FEATURE_SPEC.md).

## Legacy typing-only execution

**Source of truth:** [`src/utils/commandCatalog.ts`](src/utils/commandCatalog.ts)
and [`src/utils/lineup.ts`](src/utils/lineup.ts).
Letters stand for player numbers (`A`, `B`, ...). Suffix `s` = setter, `l` = libero.
These existing forms still save timestamped events with Left PT/Right PT and keep
their original validation rules, independently of GUI drafts.

## `/lineup:` (press Left PT or Right PT to choose the side)
Exactly 6 numbers in international rotation order (P1..P6).

| Form | Meaning |
|---|---|
| `/lineup: As B C D E F` | One setter, implicit 5-1 |
| `/lineup: A B C D E F 5-1` | Same, 5-1 written explicitly (optional) |
| `... Gl` / `... Gl Hl` | Add 1 or 2 liberos (outside the lateral line) |
| `/lineup: As B C Ds E F 4-2` | Two setters, 4-2 required |
| `/lineup: As B C Ds E F 6-2` | Two setters, 6-2 required |
| Two-setter forms with liberos | Same, with `Gl` / `Gl Hl` before the setup |

The catalog generates every setter position (6 for one setter, 15 pairs for two) combined with the libero and setup variants.

## `/sub:` (side from the PT pressed)
| Form | Meaning |
|---|---|
| `/sub: A B` | A leaves, B enters |
| `/sub: A B, C D` | Several substitutions |
| `/sub: A B (Cs)` | If A was the setter, C becomes the new setter (optional) |

Liberos cannot be used in substitutions.

## `/serve` (the PT pressed is the serving team)
No arguments.

## How to extend
1. Add the command name and argument help in `COMMANDS` in `src/utils/commandCatalog.ts`.
2. Add the GUI in `src/components/CommandDialog/CommandDialog.tsx`.
3. Update this file and `COMMANDS_FEATURE_SPEC.md`.
4. Only when adding real event execution, extend `EVENT_CODE` and `buildEvent`
   in `src/utils/lineup.ts`, add argument variants to `buildCatalog`, and update
   `LINEUP_SPEC.md`. Dialog-only commands must not be added as event parsers.
