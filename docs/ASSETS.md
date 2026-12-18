# HYPE FIGHT — Assets

Characters and gameplay artwork are original to Hype Fight. Cloud9 and JetBrains logo files are used unmodified on stadium flags for the event booth. Music files keep their licence note in `assets/music/LICENSE.txt`. NEON ARCADE cabinets, screens, marquees and crowd are code-drawn; no new external asset was added for that arena.

## Artwork

| File | Description |
| --- | --- |
| `assets/art/roster.png` | Official roster: FOXY, BOLT, MIMI, BRUNO, NOCT in the blue-cyan-pink booth theme |

## Sprite sheets

Each sheet is a 5 x 4 grid of 20 frames on a flat green background, in this order: idle x2, walk x4, jump x2, punch x3, kick x3, block, hit, KO falling, KO lying, win x2.

| File | Fighter |
| --- | --- |
| `assets/sprites/foxy_sheet.png` | FOXY |
| `assets/sprites/bolt_sheet.png` | BOLT |
| `assets/sprites/mimi_sheet.png` | MIMI |
| `assets/sprites/bruno_sheet.png` | BRUNO |
| `assets/sprites/noct_sheet.png` | NOCT |

## Announcer voice

`assets/audio/foxy-announcer/` contains 24 FOXY announcer MP3 lines, mono, 44.1 kHz, loudness-normalized, with no music or effects:

`title`, `select`, `ready`, `name_foxy`, `name_bolt`, `name_mimi`, `name_bruno`, `name_noct`, `versus`, `round_1`, `round_2`, `round_final`, `fight`, `ko`, `double_ko`, `time_up`, `perfect`, `draw`, `wins`, `you_win`, `new_challenger`, `new_champion`, `win_streak`, `next_player`.

Name lines and `versus` are separate files so the game can join them, for example "FOXY!" + "versus" + "BRUNO!".
