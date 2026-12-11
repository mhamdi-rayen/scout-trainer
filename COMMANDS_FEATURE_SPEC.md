# Generic commands feature

Status: Command GUI implemented. Game library and persistent team/season management
added; new argument execution and full game-draft persistence remain deferred.

This document records the requested command experience. Application
implementation follows the confirmed decisions below.

## Confirmed decisions

- Keep command game drafts in memory, without scoring changes, event effects, or
  statistics calculations. The later library request adds explicit team-library
  writes and new-game date/season metadata (see section 9).
- Add argument help now; defer execution of new typed argument commands.
- Preserve existing lineup/sub/serve Left PT/Right PT execution.
- Show both teams together for team, starting/current lineup, and substitution
  dialogs. Starting lineups are per set; both lineup forms allow blank positions.
- Use `teams.json` and `seasons.json` in `Documents\ScoutTrainer` and
  `game-metadata.json` beside `codes.txt`.
- Copy reusable teams into game rosters; library updates require explicit consent.
  Reusable teams now persist and are shared with Management > Teams.
- Match fields: competition, season, stage, match number, date/time, venue/city,
  referees, notes, toss winner, serve/receive choice, and initial sides.
- Player roles: setter, opposite, outside hitter, middle blocker, libero; a
  separate captain flag. Staff roles: head coach, assistant coach, doctor,
  physiotherapist, other.
- Delays target a team. Injuries target players only.
- Statistics views are empty-state shells with relevant selectors, not fake data.
- All command dialogs use compact desktop styling: 32px controls, 13px body text,
  reduced spacing and headers, and dialog widths suited to their contents.
  Touch pointers retain 44px controls.
- `/stats` replaces the six separate statistics commands (no legacy aliases).
  It contains Players, Rotations, Actions, Momentum, and Trajectories tabs.
  Trajectories retains player/rotation grouping.
- Command dialogs can be dragged by their headers, without a separate Move button.
  Focus the header for keyboard movement (arrows: 10px; Shift + arrows: 1px). Movement is constrained to
  the window and reclamped after resizing; newly opened dialogs start centered.
- The court overlay can be dragged directly without a separate Move handle, shrunk
  and enlarged with minus/plus controls, and restored with Reset. It stays inside
  the video area as the player is resized or enters/exits fullscreen. Layout
  adjustments do not change game data and are not written to disk.

### GUI interaction conventions

- Command names are case-insensitive; periods are not part of command names.
- Clicking an autocomplete command opens its dialog directly. Up/Down browses
  suggestions; Enter or Tab opens the selected command without typing its full
  name. Enter also opens a unique partial match or a complete bare command.
- Unknown/ambiguous commands without a selection and unsupported typed execution
  show an explicit input error. A colon without arguments displays help rather
  than opening a form.
- The Enter icon is a hint, not an extra button.
- Cancel discards local form edits; Apply stores the in-memory draft. Every dialog
  close path (Apply, Cancel, Escape, close icon, read-only Close) clears the input,
  pending rally timestamp, and editing-event selection, and returns input focus.
- Drafts survive view changes and game switching during the session, are isolated
  by game, and are lost when the application closes. Dialogs clearly state this.

## 1. Scope and delivery

- Introduce a generic commands feature in the existing scouting input.
- Build the GUI for every command listed below.
- Do not implement new game rules, scoring effects, statistics calculations, or
  event persistence in this GUI phase.
- Persist reusable teams, seasons, and the new-game date/season snapshot. Full
  command-draft persistence is deferred.
- Preserve unrelated existing work and behavior.

## 2. Input, execution, and autocomplete

### Requested behavior

1. Starting input with `/` enters command mode and displays an Enter-key icon
   inside the input to hint that commands can be executed.
2. Before a colon is typed, autocomplete shows matching command names only,
   not the many possible argument forms.
3. Typing a complete command name without arguments and pressing keyboard Enter
   opens its dialog or read-only view.
4. Every command supports the general shape `/command: <args>` as the target
   typing-only alternative to dialogs.
5. After `:`, autocomplete switches to the possible arguments for that command.
6. `/Serve` and `/Timeout` open selection dialogs; they are not immediate actions.

### Future argument execution

New argument forms are syntax previews, not finalized parsers. Exact quoting,
escaping, identifiers, optional fields, and team selection must be finalized when
typing-only execution is implemented. Existing lineup/sub/serve PT behavior is
preserved, including its validation rules.

## 3. Command inventory and dialog requirements

Names below preserve the requested spelling. Periods used as punctuation in the
request are not assumed to be part of a command.

| Command | Dialog or view | Required content |
| --- | --- | --- |
| `/game` | Editable game information | Confirmed match fields, referees/officials, toss, initial sides, venue, and notes. |
| `/Team` | Team setup | Both teams together: name/color, player names/roles/numbers/captain flag, staff. Select a saved team and add game-only players; optionally save/update the persistent library on Apply. |
| `/SLineup` | Starting lineups | Starting lineup for both teams, per set. Player positions may be left unspecified. |
| `/Lineup` | Current lineups | Both teams at the current score; unspecified positions allowed. Initially prefilled from existing timeline events when no current-score draft exists. |
| `/Sub` | Substitutions | Both teams together; add/remove multiple outgoing/incoming player pairs. |
| `/Serve` | Serving team selection | Choose which team is serving. |
| `/Timeout` | Timeout team selection | Choose which team takes the timeout. |
| `/misconduct` | Misconduct selection | Choose a sanction and a person from either team, including all players and all staff. |
| `/Delays` | Delay sanction selection | Choose a team and warning or penalty. |
| `/Injury` | Injured player selection | Choose an injured player from either team; staff excluded. |
| `/Comment` | Free-text comment | Record a comment, interruption, or other note. No separate `/Interrupt` command is requested in this revision. |
| `/Infos` | Read-only game information | Display game information without editing. |
| `/stats` | Tabbed statistics view | Players, Rotations, Actions, Momentum, Trajectories. Relevant team/set/player/rotation/action filters; trajectories grouped by player or rotation. GUI only, no calculations. |

Statistics tabs support Left/Right arrow navigation and Home/End, with one active
panel and a single tab stop in the tab list. Filters persist between tabs while
the dialog is open.

### Misconduct options

- Warning: yellow card.
- Penalty: red card.
- Expulsion: red and yellow cards shown jointly.
- Disqualification: red and yellow cards shown separately.
- Eligible people: every player and staff member from either team, not just
  players currently on court.

`/misconduct` is the newly requested name; the older `/Sanction` note does not
establish an alias.

### Delay options

- Warning: yellow card on wrist.
- Penalty: red card on wrist.

## 4. Data files

### Confirmed requirements

- Maintain a separate text or JSON file listing reusable teams with their
  players and staff.
- Maintain a separate game metadata file for each game.
- Keep that metadata file alongside the game's existing actions/codes file;
  do not put the new metadata in the actions/codes file.
- Support adding players to a selected existing team's game roster.

### Current storage layout

Use JSON for structured data:

```text
Documents\ScoutTrainer\
  settings.json
  teams.json
  seasons.json
  games\<timestamp>_<id>_<name>\
    codes.txt
    game-metadata.json
  highlights\<id>.json
  exports\
```

Only scouting data and settings use this root. Settings shows the resolved folder.
Highlight exports default to, and are constrained to, `exports`. The native WebView
profile and temporary export work use `%LOCALAPPDATA%\com.scouttrainer.app\cache`,
separate from user data; temporary export work is cleaned after export.
Source videos remain external. Do not copy, migrate, or delete existing scouting
data: there is no AppData lookup/import or fallback for it. Empty team/season JSON
files are created on startup if absent, without replacing existing files.

The game folder already exists, so its sibling metadata file does not require
relocating games. When a current season is selected, loading the library attaches
existing unassigned games to it once, creating their sidecar if needed. Other
metadata, scouting codes and source videos are preserved. Games with an existing
season ID are never reassigned. Without a current season, no assignment occurs.

Current contents:

| File | Proposed data |
| --- | --- |
| `teams.json` | `{ "teams": [...] }`; stable team IDs, name/color, players/staff with IDs, names, numbers, roles and captain flag. |
| `seasons.json` | `{ "seasons": [...], "currentSeasonId": null }`; current selection is a season ID or null. Each season has `id`, `name`, `startDate`, `endDate`. Dates are optional ISO dates. |
| `game-metadata.json` | `gameDate` (optional local ISO date/time), `seasonId`, `seasonName` (creation-time snapshot). Unknown fields are retained when deserializing. |

Future extensions include persistent match details, venue, officials, toss, sides,
and game roster snapshots. These command drafts remain in memory for now.

Approved roster behavior: selecting a reusable team copies it into the game's
roster. Game-only additions do not silently modify the reusable team. Updating
the library requires explicit opt-in on Apply.

The future ownership of starting lineups, current lineup changes, substitutions,
sanctions, timeouts, injuries, and comments must be decided before persistence
implementation. Do not duplicate timeline events in metadata by accident.

## 5. Existing implementation and compatibility

The following describes the implementation and retained compatibility behavior:

- [COMMANDS.md](COMMANDS.md) documents dialogs, argument help, and legacy execution.
- [commandCatalog.ts](src/utils/commandCatalog.ts) defines all 13 commands and
  switches from command-name suggestions to argument forms after a colon.
- [ScoutingPanel.tsx](src/components/ScoutingPanel/ScoutingPanel.tsx) routes bare
  commands through Enter and retains existing Left PT/Right PT event execution.
  Other slash commands cannot accidentally be saved as scoring rallies.
- [CommandDialog.tsx](src/components/CommandDialog/CommandDialog.tsx) implements
  all dialog/view GUIs with native modal focus handling and isolated form edits.
- [commandDraftStore.ts](src/stores/commandDraftStore.ts) holds per-game drafts and
  delegates explicitly selected library updates to
  [managementStore.ts](src/stores/managementStore.ts).
- [lineup.ts](src/utils/lineup.ts) recognizes the three existing event commands;
  lineup parsing currently requires exactly six players.
- [LINEUP_SPEC.md](LINEUP_SPEC.md) documents current rotation, substitution, and
  timeline behavior.
- [games.rs](src-tauri/src/commands/games.rs) derives creation time from the game
  folder timestamp and reads optional date/season metadata. New games write the
  sidecar; existing codes and video references retain their existing formats.

Do not treat the current six-player event parser as suitable for partial starting
lineups without a later explicit implementation decision.

This specification supersedes conflicting command UX notes in [todos.md](todos.md).

## 6. Original clarification checklist (resolved above)

1. **GUI phase boundary:** Should confirm/apply only update temporary form state,
   update an in-memory game draft, or also write the new JSON files? Should typed
   arguments be executable now or only have GUI/autocomplete previews?
2. **Existing command compatibility:** Retain existing `/lineup:`, `/sub:`, and
   `/serve` Left PT/Right PT behavior while adding Enter dialogs, or replace it
   now? How should Enter select a team for argument-only commands?
3. **Lineups and team editing:** Is `/SLineup` per set? May `/Lineup` also contain
   blank positions? Should team, lineup, and substitution dialogs display both
   teams together or use a team selector?
4. **Team library:** Approve JSON, the library location, game-specific roster
   copies, and explicit rather than automatic library updates.
5. **Metadata and eligibility:** Confirm essential match fields, the details of
   toss/sides, player/staff roles, whether delays target a team, and whether
   injuries can target staff.
6. **Statistics GUI:** Build empty-state view shells, or provide specific filters,
   tables, and charts now? No calculated or invented statistics.

## 7. GUI acceptance checklist

- [x] Typing `/` displays the Enter hint and command-name suggestions only.
- [x] Every listed command can open its dialog/view with keyboard Enter.
- [x] Autocomplete selection opens the command without completing its name;
      closing any command dialog clears the input.
- [x] Typing `:` switches suggestions to arguments for that command only.
- [x] The chosen phase boundary for typed arguments is respected.
- [x] Team forms include players, staff, roles, numbers, names, and color.
- [x] Existing-team selection allows additional players in the game roster.
- [x] Starting lineups support unspecified positions for both teams.
- [x] Current lineup UI is distinct from starting lineup UI.
- [x] Substitution UI supports both teams.
- [x] Serving and timeout commands require a team choice in their dialogs.
- [x] Misconduct includes all four card options and players/staff from both teams.
- [x] Delay sanctions use the two wrist-card options.
- [x] Injury and comment dialogs expose the agreed controls.
- [x] `/Infos` is read-only.
- [x] One `/stats` command opens five tabs without fake results; old statistics
      commands are removed from lookup and autocomplete.
- [x] All command dialogs use compact spacing, typography, and appropriately
      sized controls and dialog widths.
- [x] Command dialogs and the court overlay can be dragged with pointer or
      keyboard controls and remain within their respective visible bounds.
- [x] Court overlay size can be reduced/enlarged and reset without game effects.
- [x] Dialogs support labels, keyboard navigation, Escape/cancel, and returning
      focus to the scouting input.
- [x] No unintended scoring, timeline, roster-library, or disk changes occur.
- [x] Legacy event execution remains usable; no game-file format was changed.

Validation: TypeScript type-check and Vite production build; browser checks of all
command dialogs, autocomplete, draft Apply/Cancel, game isolation, library snapshot
isolation, partial lineups, sanction/person choices, focus restoration/trapping,
modal shortcut isolation, and narrow-screen layout. Legacy lineup/serve/sub writes
were exercised with mocked Tauri IPC; native desktop file I/O was not retested.

Follow-up headless Edge checks cover compact control/dialog/roster dimensions,
the five statistics tabs and retained filters, removal of old statistics aliases,
partial-name mouse/keyboard selection, all dialog close/reset paths, pointer and
keyboard dragging, overlay scaling, and containment after viewport changes.

## 8. Tracking

- [x] Record requested commands and behavior.
- [x] Inspect the existing command and game-storage implementation.
- [x] Resolve the open decisions with the user.
- [x] Update this document with confirmed decisions.
- [x] Implement the agreed GUI scope.
- [x] Validate command execution, autocomplete, dialogs, and compatibility.

## 9. Games library and management

- Navigation: Games, Highlights, Report on the left; Management (Seasons, Teams),
  direct Settings, and the existing Help icon on the right.
- Games opens the library directly. A loaded game remains available via its name
  in the navigation; leaving scouting pauses video and disables scouting/video
  shortcuts without discarding the active game, playback position or draft input.
- Report is visibly unavailable until report behavior is specified.
- No games: keep the original centered logo, title, version, and creator credit.
  New game remains available at the top right.
- Existing games: compact branding at the upper left; name search and New game
  at the upper right. Render a dark, compact table with month separators and
  Game name, Game date, Type, Created at columns.
- Group/sort newest first by game date; use creation date when absent.
  Session `/game` date drafts are reflected immediately. Creation time is stable,
  parsed from the original folder timestamp, never the listing/opening time.
- Types are chosen with large buttons in the New game dialog: Video Scout (one or
  more videos, ordered by the user and played as one continuous timeline; their
  lengths are stored in `game-metadata.json` as `videos` / `videoDurations`),
  Manual Scout (no video; codes are an ordered list and every new code goes after
  the last one, using the position as its time) and Live Scout (disabled for now).
  Game name and game date are required. Games without a stored type are Video Scout.
  Relinking a missing video on a multi-video game replaces the list with one file.
- Opening a row restores codes, rallies, events, scores and set using the existing
  parsers. Missing videos require locating a replacement before opening.
- Each game row has a separate Delete action that does not open the game. A
  confirmation names the game and explains permanent folder deletion; Cancel
  makes no changes. The backend only deletes a valid game directly inside the
  games directory, never that directory itself or an external folder. External
  source videos are kept. After success, remove the list entry and its session
  draft; unload/reset scouting only if the deleted game was active. Failures
  remain visible in the confirmation and preserve the list and active game.
- Delete actions in game/team/season lists and Settings mappings use only a trash
  icon, with no border or background; tooltips, accessible names and keyboard
  focus indicators remain. Confirmation actions retain explicit text.
- Teams: create/edit/delete using existing roster fields, no extra team features.
  The shared roster editor also powers `/Team`; copied game rosters remain isolated.
- Seasons: create/edit/delete with name and optional start/end dates; explicitly
  Set as current. Dates must be valid and end on/after start.
- A new game requires a current season and automatically receives its ID and
  name snapshot in its sidecar. Existing unassigned games receive the current
  season once when the library loads; assignment errors remain visible.
- Games lists only the current season's games, retaining name search and month
  groups. With no selection, it prompts for Management > Seasons > Set as current.
  A successful change closes an open game from another season, resets scouting
  and returns to Games. Failed saves and same-season edits keep the game open.
  Refreshes requested during an existing load run afterwards rather than being
  dropped. Highlights remains an all-seasons library.
- Deletions require confirmation. Deleting a current season clears its current
  selection; select another before creating games. Existing game snapshots remain.
- JSON writes replace a temporary sibling file only after serialization succeeds.
  Missing files mean an empty new library; malformed/unreadable files show errors,
  not empty success states. Save failures keep editors open without committing
  unsaved changes to the store.
- All in-app dialogs are draggable by their headers: commands, Settings, game
  creation/opening, missing videos, management editors/confirmations, game
  deletion, highlight reels and export. There are no separate drag handles.
  Header arrows move 10px, Shift + arrows move 1px; child controls do not drag.
  Positions are constrained to the viewport, reclamped on resize, and reset on
  reopening. Native operating-system file pickers retain their own window behavior.
- Settings uses the same compact native modal, header, form controls, sections,
  footer, focus handling and draggable behavior as command dialogs. Existing
  mappings, point keys, lineup shortcut and video jump settings keep their
  immediate-save behavior.
- The menu bar always shows the current season in its center area, before the
  optional loaded game name, on every screen. It follows Management's current
  season rather than a game's saved season snapshot. Empty selection shows
  "Season: Not selected"; loading and read failures remain explicit.
- All in-app dialogs share a lighter grey theme with solid section panels instead
  of section outlines and header/footer divider lines. Blue marks primary actions,
  active statistics tabs and information; teal marks shortcut badges and assignment
  capture. Destructive confirmations and errors use solid muted red. Input
  boundaries and keyboard focus remain visible; row delete icons stay borderless.
  Highlight reels, export, opening games and missing-video prompts use the same
  surfaces and compact buttons. Native operating-system pickers are unchanged.

Validation: TypeScript type-check, Vite production build, Rust filesystem tests
for management updates/corruption and game date/season/creation-time compatibility.
Browser checks use mocked IPC and cover empty/populated branding, month grouping
versus creation-date fallback, search, row opening, missing-video cancellation and
relinking, current-season selection/edit/reload/deletion, team creation/deletion,
shared `/Team` snapshots and opt-in saves, visible disk errors, new-game date/season
requests, and navigation/shortcut isolation. The native dev window is also running.
Dialog-theme checks cover all 13 command dialogs at desktop and narrow widths,
all five statistics tabs, Settings edits, pointer/keyboard dragging, highlight
reels, export and missing-video prompts. Shared text and hover colors meet 4.5:1
contrast; input boundaries and focus colors meet 3:1. Selected tabs remain
distinguishable in monochrome through their filled shape and heavier text.
Season-menu checks cover no game, a loaded game from a different season,
Management selection changes, closing the game, missing/loading/error states,
and long game names at the minimum desktop width without hiding the season.
