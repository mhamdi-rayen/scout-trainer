# Lineup, rotation and substitutions (v2.1.0)

A court overlay on the video shows both teams' players on court, based on codes typed in the scouting input.

Bare `/Lineup`, `/Sub`, and `/Serve` now also open GUI dialogs with Enter.
Those dialogs edit session-only drafts and do not affect the overlay or saved
events. `/SLineup` provides separate, partial starting-lineup drafts per set.
The PT-based event execution described below remains unchanged. See
[COMMANDS_FEATURE_SPEC.md](COMMANDS_FEATURE_SPEC.md) for the new command GUI scope.

## Codes

All three codes are typed in the scouting input and committed with **Left PT** or **Right PT** (button or configured key). They are saved as timestamped events in `codes.txt` and appear in the Codes History.

### `/lineup:` – set a team's lineup

```
/lineup: 15S 8 6 8 4 1 7L 9L 5-1
```

- Exactly **6 player numbers**, in international rotation order: position 1 to 6. P1, P6, P5 are the back row; P4, P3, P2 are the front row.
- `S` after a number marks a **setter**. One `S` = 5-1 (the trailing `5-1` is optional). Two `S` = the system is mandatory: `4-2` or `6-2`.
- `L` after a number marks a **libero** (0 to 2). Liberos are extra to the 6 players and are always shown outside the lateral line.
- The side (blue = left, red = right) is the PT pressed to commit the code.
- Rejected with an error: not exactly 6 players, no setter or more than two, setter count not matching the system, more than 2 liberos, duplicate player numbers, unknown tokens.
- A new lineup for a side overrides its current (rotated) state from that moment.

### `/serve` – set who serves

```
/serve
```
```n
Type `/serve` alone: the PT pressed (Left or Right) is the serving team. Needed to know when the first side-out happens. A small ball is drawn next to the end line, in the serving zone of the serving team (also after every rally, the point winner serves next).

### `/sub:` – substitutions

```
/sub: 5 8
/sub: 5 8, 3 4
/sub: 5 8 (15s)
```

- `/sub: 5 8` replaces player 5 with player 8 in the same position. Several pairs are separated by commas. The side is the PT pressed.
- If the outgoing player is the setter, the incoming player takes the setter role, unless a new setter is given in parentheses: `(15s)` makes player 15 (already on court) the setter and the incoming player a regular player.
- Rejected with an error: outgoing player not on court, incoming player already on court, any libero involved (liberos cannot be subbed), a `( )` setter when the outgoing player is not the setter, or a new setter who is not on court / already a setter. A rejected code changes nothing (all pairs or none).

## Rotation

- The team that wins a point while **not** serving makes a **side-out**: it rotates clockwise (player in P2 goes to P1, P1 to P6, P6 to P5, P5 to P4, P4 to P3, P3 to P2) and serves next.
- Liberos never move and are not part of the rotation.
- Before any `/serve` code (and after the end of a set) the server is unknown: the first rally only sets the server (no rotation).
- Everything is **derived from the timeline** (rallies and events sorted by video time), so seeking, removing a rally or removing an event always shows the right lineup.

## Overlay

- Horizontal court initially at the bottom right of the video: 6 spots per half (left team blue, right team red) and 2 libero spots per team outside the lateral line (bottom).
- Circles show only the player number; a setter has a small **S** badge next to the circle.
- 60 % opacity, 100 % on hover.
- An eye icon on the overlay toggles it; a keyboard shortcut can be assigned in the keyboard settings.
- Drag the court directly to reposition it inside the video, without a separate
  Move handle. Focus the court to use arrows (10px) and Shift + arrows (1px).
- Minus/plus buttons shrink/enlarge the court; Reset restores its initial size and
  position. The drawing scales proportionally, including players and serve markers.
- Position and size stay within the video area when it is resized or fullscreen
  changes. Layout adjustments are UI-only and are not saved to game files.
- A team with no lineup yet shows no players.

## File format (`codes.txt`)

One JSON record per line, next to the existing `rally` and `set_end` records:

```
{"type":"lineup","id":1,"time":12.5,"side":"left","code":"/lineup: 15S 8 6 ...","players":[{"n":15,"s":true},...],"liberos":[7,9],"system":"5-1"}
{"type":"serve","id":2,"time":13,"side":"left","code":"/serve"}
{"type":"sub","id":3,"time":90,"side":"left","code":"/sub: 5 8 (15s)","pairs":[{"out":5,"in":8,"newSetter":15}]}
```
