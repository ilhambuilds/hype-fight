# HYPE FIGHT

> **Status (2026-12-21)**
> - Zero setup: static preview and ZERO-SETUP LOCAL KOTH on one PC screen work from https://hype-fight-preview.pages.dev/
> - Needs local server: QR phone rooms require `npm start` on the booth laptop plus both phones on the same hotspot/Wi-Fi
> - Physically tested: Ilham's Infinix portrait screenshots and playtest feedback drove the portrait/platform fixes
> - Not yet proven: two real phones, real QR camera scan, hotspot/firewall, gamepad, booth audio, long booth session
> - Tests: `npm test` 184/184 pass; public repo https://github.com/ilhambuilds/hype-fight ; Devpost not submitted yet

A retro arcade 2D fighting game prototype for a Cloud9 x JetBrains Category 3 event booth.

Two players pick a fighter and duel in short, spectator-friendly matches: best of three rounds, a 60-second timer, HP bars, round pips, KO announcements, a winner screen, and rematch. A CPU opponent is included for solo booth play, plus a HYPE meter skill for every fighter (half a bar per cast, each skill a different projectile effect), five arenas (NEON BOOTH, CLOUD NINE SKY, CYBER GYM, NEON RING and NEON ARCADE) with tiered crowd stands, floodlights, fan flags/signs/lightsticks, LED ribbons and confetti on big moments (the crowd moves in tidy synchronized blocks, never at random), a TRAINING COMBO mode with five combo trials against a dummy that never attacks (clean hits only, 3 seconds between hits, infinite timer, pause-menu reset/change fighter), with easy/normal/hard CPU levels, reduce-motion and colorblind-HP accessibility settings, separate SOUND (effects + FOXY announcer) and MUSIC (background loop) toggles for booth audio control, and an auto/full/low performance mode for weak phones (SETTINGS on the title screen, saved on the device).

Spectator combo counter (HYPE/HOT/BLAZING/LEGEND) with combo damage and a BEST COMBO debrief row; skill casts, projectiles and impacts use enlarged coloured particles, aura trails and skill-name plates.

## Fighters

- **FOXY** — orange fox mascot in a pink cap with cyan brim and a cyan-pink tracksuit · skill HYPE WAVE (pink flame wave)
- **BOLT** — cyan robot boxer with oversized gloves · skill VOLT SHOT (cyan lightning bolt)
- **MIMI** — fast white cat fighter · skill PAW RUSH (fast spinning paw)
- **BRUNO** — dark navy bear wrestler · skill BEAR QUAKE (slow heavy ground shockwave)
- **NOCT** — silver-white owl ninja with a katana on his back · skill MOON BLADE (violet crescent)

## Current status

Prototype, public repository: https://github.com/ilhambuilds/hype-fight

- Static preview (UI/playtest only; booth QR rooms need the local server): https://hype-fight-preview.pages.dev/
- Bash.tv Space: https://bash.tv/chat/03hfl0xpgis1ctush8d092fu1

The game source in this repository includes booth QR-room KOTH queue, hidden operator panel, offline leaderboard, QR winner card and phone-vs-phone server. Run locally with `npm start`, test with `npm test` (184 tests).

## Booth QR KOTH

The booth big screen shows the champion, streak, queue and a QR room reserved for the next pair. Each player scans with their own phone, enters their queue name, picks a fighter and readies; each phone shows only that player's controls, and the big screen only watches. The winner stays champion, the loser leaves the seat, and the next challenger is called into a new QR room. A direct rematch cannot bypass the queue. Operator force-end/cancel records no result; CSV, diagnostics JSON export and remove stay operator-only. When no room server is reachable, the booth screen shows a clearly labelled ZERO-SETUP LOCAL KOTH fallback for same-PC keyboard/gamepads, so the queue/champion loop still runs from static hosting; QR phone rooms remain the main booth flow when the server is up.

Booth Rules keep the line moving: booth/QR KOTH rounds are 35 seconds by default (operator range 20-60), the match decision is capped at 120 seconds (operator range 60-180) followed by 10-second sudden death where the next clean hit wins or wins-plus-HP-percent decides with no draw, called players get a visible 20-second READY countdown on the big screen and phone, a first miss moves to the back of the line and a second miss removes them, and the queue shows an estimated wait from recorded real match durations. Arcade/VS CPU defaults remain 60-second rounds.

QR rooms need the local booth server: run `npm start` on the booth laptop, open the game from that server, and put the laptop and both phones on the same hotspot/Wi-Fi. The static Cloudflare preview cannot run the WebSocket room by itself, but it can run the zero-setup local KOTH fallback on one PC screen. Booth accessibility/performance toggles are session-only, so visitors do not inherit each other's settings.

## Controls

Player 1:

- `A` / `D` — move
- `W` — jump
- `S` — block
- `F` — punch
- `G` — kick
- `H` — skill (needs half a HYPE meter)

Player 2:

- Left / Right arrows — move
- Up arrow — jump
- Down arrow — block
- `K` — punch
- `L` — kick
- `;` — skill (needs half a HYPE meter)

`Esc` or tapping the timer pauses. Touch uses a generic gamepad layout: left analog stick moves (up jumps, down blocks), right truly round 1:1 face buttons are triangle PUNCH, circle KICK, square BLOCK and cross JUMP (46x46px landscape, 58x58px portrait, 44x44px in local 2P), with a compact yellow SKILL trigger (50x92px landscape, 46x88px in local 2P, kept below the ring). The stick and action buttons support multi-touch. Portrait touch fights use a dynamic camera that zooms toward both fighters above the control deck, with HP, timer, skill meters and combo in a full-width HUD plate. Gamepad: A punch, B kick, Y skill. Hits and blocks fill the HYPE meter; skills can be blocked and opposing skills clash and cancel.

## Platform matrix

| Feature | PC / desktop | Phone | Booth |
| --- | --- | --- | --- |
| VS CPU | yes | yes, one touch set | attract/demo on big screen |
| 2 PLAYERS same screen | yes, keyboard/gamepads | **PC ONLY**, disabled | operator local fallback only on booth PC |
| Training | yes | yes, one touch set | — |
| PHONE VS PHONE | create/watch room | QR join, own controls | — |
| BOOTH MODE | big-screen KOTH queue/champion/streak | QR join, own controls | QR room for two phones, spectator board |
| Leaderboard / Initial Card / Arena / Settings | yes | yes, compact | leaderboard/board on big screen |
| Booth Tools / Gamepads | yes | disabled with explanation | tools on big screen; operator hidden by O key or `?operator=1` |
| Queue removal / CSV | operator only | not public | operator only |

Phone detection is a coarse pointer with a short screen side of 600px or less, so portrait and landscape phones are both covered while a large touchscreen laptop keeps the PC matrix. Deep links such as `?mode=versus` cannot bypass the phone guard.

## How it was made

- Concept, direction, playtesting, and final decisions: Ilham
- Playable prototype: built with the AI bot inside Bash.tv
- Roster artwork, character sprite sheets, and FOXY announcer voice lines: created with Muse
- JetBrains WebStorm 2026.3.1: used 2026-12-18 to open, inspect, test and commit the integrated project. Some sessions ran with Ilham's licence active; after a VM replacement the activation was lost and later sessions honestly ran in trial mode, with reactivation still pending (no licence code recorded).
- Stadium and NEON ARCADE arena polish, booth QR-room KOTH and analog touch controls: implemented by Muse, verified headless with local server end-to-end checks and screenshots in docs/shots/, with the full test suite run in the WebStorm terminal (184/184 current). Physical two-phone, camera-scan, hotspot and Infinix thumb-feel playtests are still pending.
- Junie and Claude were not used for Hype Fight.

See [docs/WORKFLOW.md](docs/WORKFLOW.md) for the honest workflow record and [docs/ASSETS.md](docs/ASSETS.md) for the asset inventory.

## Assets

- `assets/art/roster.png` — official five-fighter roster artwork
- `assets/sprites/` — 5 x 4 sprite sheets for FOXY, BOLT, MIMI, BRUNO, and NOCT
- `assets/audio/foxy-announcer/` — 24 FOXY announcer MP3 lines

## License

MIT, see [LICENSE](LICENSE).
