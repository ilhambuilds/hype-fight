# HYPE FIGHT — Workflow

This document records how Hype Fight was actually made. It is updated as work happens; planned steps are labelled as planned and are not claimed as done.

## Roles and tools

| Step | Who / tool | Status |
| --- | --- | --- |
| Concept: retro arcade fighting game, FOXY plus four fighters, blue-cyan-pink booth identity | Ilham, directed in conversation with Muse | Done |
| Roster artwork (FOXY, BOLT, MIMI, BRUNO, NOCT) | Muse image generation, from Ilham's direction | Done |
| Playable prototype: character select, arena, VS CPU, local 2 players, best of three, 60-second timer, HP bars, KO, rematch, pause, touch buttons | The AI bot inside Bash.tv, in a dedicated Bash Space | Done, prototype |
| Sprite sheets: one 5 x 4 sheet per fighter, 20 frames each | Muse image generation, revised after visual checks | Done |
| FOXY announcer voice lines: 24 MP3 files | Muse text-to-speech, normalized mono 44.1 kHz | Done |
| Final game source integration | The AI bot inside Bash.tv; integrated into this repo and published | Done, public repo |
| Code inspection in JetBrains WebStorm 2026.3.1 (trial mode, no licence claim) | WebStorm | Done 2026-12-18: project opened/trusted, select-screen.js (3 problems) and app.js (19 problems) inspected, screenshot docs/shots/webstorm-hype-fight.png |
| Junie | Not used (quota exhausted) | — |
| Claude | Not used | — |

## Links

- Static preview: https://hype-fight-preview.pages.dev/
- Public repository: https://github.com/ilhambuilds/hype-fight
- GitHub Pages: https://ilhambuilds.github.io/hype-fight/
- Bash.tv Space: https://bash.tv/chat/03hfl0xpgis1ctush8d092fu1

## Verification notes

- The prototype was opened and checked: title screen, character select with all five fighters, a VS CPU match with HP bars, round pips and a running timer, CPU approaching and attacking, winner screen, and rematch.
- Sprite sheets were visually checked frame by frame. Known frame errors in the first BOLT, MIMI, and BRUNO sheets were revised before the sheets were placed in this repository.
- The 24 announcer files were checked for count, naming, mono channels, and 44.1 kHz sample rate.

## Remaining before submission

1. Physical booth playtest: two real phones, real QR camera scan, hotspot/firewall, Infinix thumb feel/lag, gamepad and booth audio, with numbers recorded honestly.
2. Trailer/workflow proof and physical playtest numbers (booth rules, diagnostics export and long-session soak are done and tested; see 2026-12-21 entry).
3. WebStorm licence reactivation with Ilham's offline file (no licence code recorded), then real WebStorm workflow screenshots for the submission.
4. Trailer/workflow video and Devpost text using only verified facts; Devpost is not submitted yet.

## 2026-12-18 local integration and polish

- Runtime integrated into this repo root (index/operator/card, src/, compressed WebP assets), plus tests/, server for phone-vs-phone, and tools/build-sw.mjs.
- UI polish: CPU select placeholder (? / ??? / LOCK IN TO REVEAL), phone-landscape select hint no longer cut off, winner score dark plate over arena banners, neon-booth crowd silhouette more readable, QR online link keeps subpath outside Bash, service worker precaches card.html and keeps navigation caches separate.
- Tests: `npm test` 87/87 pass.
- Screenshots: docs/shots/title-pc.png, select-pc-cpu-placeholder.png, select-phone-landscape.png, webstorm-hype-fight.png.
- At that point this was local work; it was later published in the public repository. WebStorm ran in trial mode in this session; licence activation was still needed before any licence claim.

## 2026-12-18 big refactor + booth menus

- Big refactor in WebStorm 2026.3.1 (trial mode, no licence claim): `src/game/app.js` 985 -> about 500 lines. Input wiring, menu actions, operator commands, attract loop, winner/QR cards and the new initial card moved verbatim into `app-input.js`, `app-actions.js`, `operator-commands.js`, `attract-controller.js`, `winner-screen.js`, `initial-card.js`; App keeps construction, screen flow, fight start and the frame loop. Behaviour preserved, guarded by `tests/refactor-modules.test.js`.
- INITIAL CARD menu: title and booth screens, type up to 3 initials, pick a fighter, scan the QR souvenir. It is a READY card, never a fake win.
- BOOTH TOOLS menu: queue/line, leaderboard, spectator board (`?board=1`, auto-refresh for a second screen) and initial QR card. Operator, queue, leaderboard, board and QR result cards already existed; this groups them and adds the spectator board.
- Leaderboard CSV: SAVE CSV and per-entry REMOVE live only in the operator panel board tab, with a confirm step. The game leaderboard screen has no remove button.
- Hidden operator panel: no visible OPERATOR button for participants. The operator opens it with the O key or `?operator=1`; the PIN still applies when one is set, and booth tools hide while the operator screen is linked.
- Tests: `npm test` 98/98 pass. Headless title/initial-card/booth-tools/board screenshots in `docs/shots/`, 0 page errors, operator panel verified opening via the O key.
- At that point this was local work; it was later published in the public repository.

## 2026-12-18 settings: CPU difficulty, accessibility, performance

- New SETTINGS menu on the title screen and in the pause modal (returning to pause afterwards), persisted on-device in `hypefight.settings.v1` with guarded storage and corrupt-value fallback.
- CPU LEVEL easy/normal/hard: real `CPU_PROFILES` in `src/core/cpu.js` (reaction frames, block chance, aggression, jump/retreat chances differ); applies to the next VS CPU fight, attract demo always stays normal.
- REDUCE MOTION: no screen shake, no hit flash, no banner pop, no winner confetti, calmer particles; defaults from `prefers-reduced-motion`, saved choice wins.
- COLORBLIND HP: blue/orange HP bars plus shape cues (P1 diagonal stripes, P2 dots) and matching round pips, so HP never relies on colour alone.
- PERFORMANCE auto/full/low: AUTO caps touch devices at DPR 1 and desktops at 2, LOW is always DPR 1 with half particles, FULL is up to DPR 2.
- Tests: `npm test` 105/105 pass (7 new settings tests). Screenshots: docs/shots/title-settings-menu.png, settings-accessibility-performance.png, fight-colorblind-hp-hard.png, settings-phone-landscape.png, plus WebStorm proof below.
- At that point this was local work; it was later published in the public repository. WebStorm still trial mode in this VM; licence activation still needed before any licence claim.

## 2026-12-18 player card tidy: exclusive label, profile frame, print/download, best score

- Card page (`card.html` + `src/card/card-page.js`) tidied: EXCLUSIVE BOOTH EDITION ribbon under the title, gold-corner profile frame around the whole fighter, one bordered result panel, READY cards show dashes instead of fake zero stats.
- DOWNLOAD (PNG), PRINT (print stylesheet, card only) and SHARE (when the phone supports file share) buttons under the card.
- Best score: initial and winner cards now carry the player's booth leaderboard best (`boardBest`: rank, total wins, best streak) into the QR payload; the card shows a BEST SCORE strip and the no-network text QR includes it plus the exclusive label. Unranked players honestly read NOT RANKED YET.
- Sprite cut leftovers cleaned on FOXY and MIMI card/in-fight sprites (dark background chunks and neon floor shards removed, character pixels kept). BOLT/BRUNO/NOCT still have dark background chunks that blend into the navy card; a flood-fill attempt ate their dark bodies, so it was reverted for those three.
- Awaiting Ilham playtest at that point; later published in the public repository. WebStorm still trial mode in this VM; licence activation still needed before any licence claim.

## 2026-12-18 player card label and FOXY art update

- Card label changed from EXCLUSIVE BOOTH EDITION to BOOTH EDITION on the canvas card, the no-network text QR, and the download/print note.
- Event name CLOUD9 X JETBRAINS 2026 added between the official logos on the card and to the text QR.
- FOXY card art now uses yesterday's full-body reference (`foxy-depan-trailer.png`, copied/optimized as `assets/sprites/foxy-card.webp`); the profile frame was widened so ears, megaphone, hands and shoes stay whole inside the frame. Other fighters keep their existing card sprites.
- Verified in WebStorm 2026.3.1 (trial mode, no licence claim) with the card files open; tests and full screenshots recorded below after verification. Later published in the public repository.
- Full roster lineup added under the stats in roster-upload order (BOLT, MIMI, FOXY, BRUNO, NOCT), every character contained whole with a name label; the card's selected fighter slot is highlighted gold. Card canvas extended to 1080x1540 so the main fighter, stats, lineup, logos and date do not overlap or crop.

## 2026-12-18 player card transparent roster background + take-photo area

- Card concept corrected by Ilham: the small roster lineup strip was removed. All five characters (BOLT, MIMI, FOXY, BRUNO, NOCT) now sit as one roster artwork behind a transparent navy wash (`assets/roster/all-characters-bg.webp`, optimized from the roster reference), visible through the translucent profile, photo, name and stats panels.
- The READY / VS / BOOTH result panel was deleted from top to bottom of the right-hand frame and replaced with a TAKE PHOTO area: dashed frame with a camera mark, tap the frame or the TAKE PHOTO button, phone camera/gallery opens (`accept="image/*" capture="user"`), and the picked photo is cover-cropped into the frame with a BOOTH PHOTO strip. Download/print/share keep working with the photo included.
- Tests: `npm test` 106/106 pass. Headless phone screenshots `docs/shots/card-take-photo-empty-phone.png` and `docs/shots/card-take-photo-filled-phone.png`, 0 page errors; the filled shot used a sample image through the real file input. Physical phone camera capture still untested.
- Awaiting Ilham playtest at that point; later published in the public repository. WebStorm still trial mode in this VM; licence activation still needed before any licence claim.

## 2026-12-18 player card plain event text + real in-game FOXY

- Event name CLOUD9 X JETBRAINS 2026 on the card is now plain bold text drawn once, no offset shadow, like the PRINT button label.
- FOXY on the card replaced with the real in-game character: win pose (frame 18) cropped from `assets/frames/foxy.webp`, the same frame sheet the fight scene draws from, whole body inside the profile frame. The reference-art megaphone version is no longer used on the card.
- Tests: `npm test` 106/106 pass. Headless phone screenshot `docs/shots/card-event-plain-text-phone.png`, 0 page errors. WebStorm screenshot `docs/shots/webstorm-card-event-plain-text.png` (trial mode, no licence claim). Later published in the public repository.

## 2026-12-18 player card FOXY fighting pose

- FOXY on the card changed from the win pose (frame 18) to the fighting punch pose (frame 9), still cropped from the real in-game frame sheet `assets/frames/foxy.webp` that the fight scene draws from, whole body inside the profile frame.
- Tests: `npm test` 106/106 pass. Headless phone screenshot `docs/shots/card-foxy-fighting-pose-phone.png`, 0 page errors. WebStorm screenshot `docs/shots/webstorm-card-foxy-fighting-pose.png` (trial mode, no licence claim). Later published in the public repository.

## 2026-12-18 booth audio split: SOUND + MUSIC settings

- Important booth feature that was missing: audio could only be muted all-or-nothing from the corner speaker, and the choice was not saved. SETTINGS now has separate SOUND (effects + FOXY announcer) and MUSIC (background loop only) toggles, persisted in `hypefight.settings.v1`, so an operator can kill the loop and keep announcements, or silence everything.
- Corner speaker stays in sync with SOUND and now persists across reloads. Music toggle remembers the wanted menu/fight loop and resumes it when turned back on; pause ducking respects the toggle.
- Short landscape screens: settings menu becomes two columns so all six settings plus DONE fit without scrolling (844x390 verified).
- Tests: `npm test` 107/107 pass (new music-toggle test). Headless PC + phone-landscape screenshots `docs/shots/settings-sound-music-pc.png` and `docs/shots/settings-sound-music-phone-landscape.png`, 0 page errors, toggle persistence and corner-mute sync verified in-page.
- Opened/inspected in WebStorm 2026.3.1 (trial mode, no licence claim), screenshot `docs/shots/webstorm-settings-sound-music.png`. Awaiting Ilham playtest at that point; later published in the public repository.


## 2026-12-18 training combo trials

- Differentiator for booth warm-up: TRAINING button on the title screen opens character select in training mode; P1 picks a fighter and a different dummy is revealed. The dummy never attacks, HP refills, the timer shows infinity, and there are no rounds or winner screen.
- Five trials in `src/game/training.js`: WARM-UP (punch, punch), HYPE STARTER (punch, kick), SKY HYPE (jump in + punch, kick), BOOTH STRING (punch, punch, kick), CHAMPION STRING (kick, punch, kick). Only clean hits advance the glowing sequence; wrong moves and a 3-second gap reset the string, completing all five loops to the next level. Pause menu gains RESET TRIAL and CHANGE FIGHTER only in training.
- Tests: `npm test` 114/114 pass (7 new training tests). Headless playtest clicked TRAINING, locked FOXY, walked in and landed punch/punch with real keys (progress 1, then trial clear to HYPE STARTER), pause reset worked, phone-landscape title/training fit, 0 page errors. SKY HYPE was also completed headless with jump, step in, punch, kick.
- Screenshots: docs/shots/title-training-combo.png, select-training-combo.png, training-combo-progress.png, training-combo-clear.png, training-combo-sky-hype.png, training-combo-phone-landscape.png, plus WebStorm proof below.
- Awaiting Ilham playtest at that point; later published in the public repository. WebStorm still trial mode in this VM; licence activation still needed before any licence claim.

## 2026-12-18 per-fighter skill effects + HYPE meter

- Every character now has a different skill effect, defined per fighter in `src/core/roster.js` and drawn as its own projectile shape in `src/render/effects.js`: FOXY HYPE WAVE (pink flame wave), BOLT VOLT SHOT (cyan lightning bolt), MIMI PAW RUSH (fast spinning paw, lightest), BRUNO BEAR QUAKE (slow heavy ground shockwave spikes, hardest), NOCT MOON BLADE (violet crescent). Speed, radius, height and damage differ per fighter; cast aura and skill-name popup use the fighter skill colour.
- HYPE meter 0-100 under each HP bar (segmented, READY label with the skill name): clean hits and blocks build meter for both fighters, one cast costs half a bar, meter persists across rounds, training keeps it full. Skill projectiles are deterministic in `src/core/match.js`, can be blocked for chip damage, and opposing skills clash and cancel with a CLASH popup. CPU casts at mid range when ready (chance by difficulty). Stats track skills/skillHits.
- Controls: P1 H, P2 semicolon, touch SKILL button (1P and 2P layouts), gamepad Y/Triangle (B stays kick), phone-vs-phone lockstep carries the skill bit. Help panel, character select skill names and README updated.
- Tests: `npm test` 122/122 pass (8 new skill tests in `tests/skill.test.js`), also run in the WebStorm 2026.3.1 terminal (trial mode, no licence claim), screenshot `docs/shots/webstorm-skill-effects.png`.
- Headless screenshots, 0 page errors: `docs/shots/skill-foxy.png`, `skill-bolt.png`, `skill-mimi.png`, `skill-bruno.png`, `skill-noct.png`, contact sheet `skill-all-characters.png`, phone landscape touch layout `skill-phone-landscape.png`. Physical phone/gamepad skill feel still untested.
- Awaiting Ilham playtest at that point; later published in the public repository. WebStorm still trial mode in this VM; licence activation still needed before any licence claim.

## 2026-12-18 stadium arena polish

- Ilham asked for the arena background to feel like a packed stadium. Implemented by Muse in the shared arena layer, gameplay/skill/training/sound untouched: tiered tribune stands with seat speckle, stair aisles with step lights and front railings (`paintTribune`), floodlight banks, pennant bunting, LED ribbon boards and deterministic confetti on big moments (`src/render/arena/common.js`), drawn behind the fighters, HUD, training panel and touch controls, with back tiers dimmed so the fighters stay the brightest thing on screen.
- Crowd rework (`src/render/arena/crowd.js`): the stands are four blocks and everyone in a block moves on one shared beat. A mexican wave rolls block to block as hype rises, the two halves alternate near a KO, and a big cheer (hit, skill cast, round end through the existing `arena.cheer` mechanism) lifts the whole crowd together with confetti. No per-person random phase anymore. More props: lightsticks, fan flags, heart/star/letter signs, foam fingers and phones whose camera flashes ripple block by block.
- Per theme: NEON BOOTH gets five silhouette tiers (brighter bodies, thicker neon rim), floodlights, big fan flags flanking the sign, bunting beside the sign and HYPE!/FIGHT! LED ribbons on the riser. CLOUD NINE SKY gets three cloud-bank tiers with trim, a second bunting string, pole floodlights and LED chase dots on the platform edge. CYBER GYM gets four bleacher tiers, extra floodlight banks with beams, hanging star/bolt fan banners and a CYBER GYM LED ribbon. NEON RING keeps six tiers with seat speckle, floodlights, bunting and a NEON RING LED ribbon on the front rail. The arena screen (jumbotron) and sponsor banners are unchanged in every theme.
- Settings now reach the stands (`Arena.setSettings`, wired from the app and the fight scene): REDUCE MOTION freezes the crowd, bunting, beams, LED chase, sign flicker and confetti; PERFORMANCE LOW paints half the crowd and half the confetti. Verified visually in `docs/shots/stadium-low-reduce-motion-pc.png` (thinned still crowd, no confetti on a forced cheer).
- Tests: `npm test` 127/127 pass (5 new stadium tests in `tests/stadium.test.js`: packed tiers/props per theme, block sections, synchronized cheer vs one-block wave, LOW halving crowd and confetti, reduce-motion confetti off).
- Headless screenshots, 0 page errors: `docs/shots/stadium-neon-booth-pc.png`, `stadium-cloud-sky-pc.png`, `stadium-cyber-gym-pc.png`, `stadium-neon-ring-pc.png` (1280x720 fight, cheer moment), `stadium-phone-landscape.png` (844x390 with touch controls), `stadium-training-pc.png` (training panel clear of the crowd), `stadium-low-reduce-motion-pc.png`.
- Opened/inspected in WebStorm 2026.3.1 (trial mode, no licence claim) with `crowd.js`, `theme-neon-booth.js` and `tests/stadium.test.js` open and `npm test` run in the WebStorm terminal (127 pass), screenshot `docs/shots/webstorm-stadium-crowd.png`.
- Awaiting Ilham playtest at that point; later published in the public repository. How the denser crowd feels on the physical Infinix (frame rate, readability at phone size) is still untested.

## 2026-12-18 neon booth crowd brightened

- Ilham picked "brighten the neon booth crowd" over playtesting the silhouette version: the people had to read clearly. NEON BOOTH crowd switched from dark silhouette style to bright detailed people in `src/render/arena/theme-neon-booth.js` (faces, varied skin tones, hair/caps, colourful cyan/pink/white/yellow shirts), back-tier dimming cut to at most 0.16, and the tribune seat colours brightened so the stands no longer read as dark blocks. Other themes, gameplay, skill, training and sound untouched.
- Tests: `npm test` 128/128 pass (1 new stadium test: neon booth crowd is not silhouette style, at least 6 shirt colours, at least 4 skin tones, faces apart from shirts, dim at most 0.16).
- Headless screenshots, 0 page errors: `docs/shots/stadium-neon-booth-bright-pc.png` (1280x720 fight, crowd faces/shirts clearly readable, fighters still pop), `docs/shots/stadium-neon-booth-bright-phone.png` (844x390 touch layout), and `stadium-neon-booth-pc.png` refreshed to the bright version.
- Awaiting Ilham playtest at that point; later published in the public repository. Frame rate/readability on the physical Infinix still untested.
- Opened in WebStorm 2026.3.1 (trial mode, no licence claim; `libxtst6` had to be reinstalled after the VM replacement before the IDE would start) with `theme-neon-booth.js` open at the crowd config and `npm test` run in the IDE terminal (128 pass), screenshot `docs/shots/webstorm-neon-booth-bright.png`.

## 2026-12-18 spectator combo counter + bigger skill particles

- Ilham ordered continuing in WebStorm with his licence after reactivation (trial badge gone, screenshot `docs/shots/webstorm-activated-license.png`); no licence code is recorded anywhere.
- Spectator combo counter: clean hits inside a 100-frame window chain per side in `src/core/match.js` (`combos`, `comboRank` HYPE/HOT/BLAZING/LEGEND, `stats.bestCombo`); a block breaks the attacker's string, getting hit resets the defender's, expiry and round end clear it. HUD draws a big side plate (hits, rank, combo damage, shrinking window bar) readable from the booth queue, colourblind colours follow the HP setting, reduce-motion removes the pop. Winner debrief gains a BEST COMBO row.
- Skill particles polished for spectators in `src/render/effects.js`: cast burst 26 -> 44 particles with double ring, skill-name popup is now a bordered plate at size 20, projectile visual scale 1.35 -> 1.55 with aura, rotating arc and longer trails (hit radius unchanged), skill impact is a 42-particle coloured burst with double ring up to 92px plus the skill-name plate, clash rings enlarged. Reduce-motion and performance particle scaling still apply.
- Tests: `npm test` 134/134 pass (6 new in `tests/combo.test.js`), also run in the WebStorm 2026.3.1 terminal with the licence active, screenshot `docs/shots/webstorm-combo-skill-particles.png`.
- Headless screenshots, 0 page errors: `docs/shots/combo-counter-pc.png`, `combo-counter-phone-landscape.png`, `skill-particles-spectator.png` (5 HITS BLAZING plate, HYPE WAVE name plate and aura projectile in one frame).
- Awaiting Ilham playtest at that point; later published in the public repository. Physical Infinix feel and frame rate with the denser particles still untested.

## 2026-12-18 hit particles on the defender + Cloud9/JetBrains stadium flags

- Ilham asked for particle effects when a character is hit, then for Cloud9 and JetBrains logo flags at the top of the stadium. Work continued in WebStorm 2026.3.1 with Ilham's licence active (no trial badge, no licence code recorded).
- Hit particles (`src/render/effects.js` `hitSpark`): a clean hit now bursts three layers off the defender's body — directional impact streaks flying away from the attacker, tumbling diamond shards in every direction, and four-point impact stars that pop and shrink, plus a double impact ring. Punch bursts about 42 particles, heavy kick about 62, skill hit about 80 in the skill colours; longer combos burst bigger (combo count from the match hit event). Blocked hits shed only cyan shield shards with no stars, so a clean hit always reads louder than a block. PERFORMANCE LOW halves the burst and REDUCE MOTION shrinks it further and removes the glow; gameplay, damage and hitboxes untouched.
- Stadium flags (`src/render/arena.js` `drawBanners` + `flagWaveOffset`): the sponsor banners over the stands became waving stadium flags on poles with gold finials — Cloud9 on the left pole, JetBrains on the right, cloth flying inward with moving fold shading in every theme. The official logo files (`assets/logos/cloud9.svg`, `jetbrains.svg`) are still drawn unmodified, unwarped and whole on the white cloth, clear of the HP HUD. Reduce motion freezes the cloth in a gentle wave.
- Tests: `npm test` 142/142 pass (6 new in `tests/hit-particles.test.js`: punch layers, kick/skill bigger, combo scaling, blocked shield shards only, LOW/reduce-motion shrink, tumbling; 2 new in `tests/stadium.test.js`: flag order/logo fit, wave pinned at pole and frozen under reduce motion), also run in the WebStorm terminal, screenshot `docs/shots/webstorm-hit-particles-logo-flags.png`.
- Headless screenshots, 0 page errors: `docs/shots/hit-particles-pc-punch.png`, `hit-particles-pc-kick.png`, `hit-particles-phone-landscape-kick.png` (real training hits, stars/shards bursting on the dummy), `stadium-logo-flags-fight-pc.png` (VS CPU fight, both logos whole on waving flags), `stadium-logo-flags-pc.png`, `stadium-logo-flags-phone-landscape.png`.
- Awaiting Ilham playtest at that point; later published in the public repository. Particle frame rate on the physical Infinix still untested; in training the combo panel still overlaps the inner edge of the Cloud9 flag cloth (pre-existing panel-over-banner overlap, logo whole in normal fights).

## 2026-12-18 physical Infinix portrait playtest fixes + batch surface audit (preview redeployed)

- Ilham's physical portrait screenshots proved five issues: the fight arena was small with a large blank gap and oversized rotate banner, the leaderboard title overlapped BACK and THIS BOOTH, both CSV downloads were public on the leaderboard, the Initial Card still carried the wrong game name, and its yellow status text sat under the QR while placeholder ABC did not match QR FOX.
- Portrait fight now anchors the full-width 960x540 stage under a compact 30px rotate hint, fills the reserved lower area with a stadium surround panel and a real control deck, and keeps the active mode honest: 1P shows only P1 controls, 2P shows P1 and P2. Gameplay, hitboxes, damage, timer and BPM were not changed.
- Portrait leaderboard header is two rows with no title overlap. Public leaderboard CSV buttons were removed; DOWNLOAD LEADERBOARD CSV and DOWNLOAD MATCHES CSV now live in the hidden operator modal, while the separate operator page keeps SAVE CSV, EXPORT CSV and per-entry REMOVE. Headless downloads of both operator CSV files were triggered and checked.
- Initial Card branding is now Hype Fight, placeholder and QR both use FOX, the status line explains FOX is only a placeholder, typed initials are reported as active, and status/QR/DONE no longer overlap in portrait or short landscape.
- Batch audit checked 27 surfaces in Infinix-like portrait (360x806) and landscape (844x390): title, settings, help, arena picker, controllers, room, booth tools, initial card, leaderboard, booth, select CPU/versus/training, training, pause training, fight CPU, pause, fight versus, winner, winner QR cards, operator modal, spectator board, operator lock, operator page line/board/history and card page. Extra proven fixes: help fits without scrolling and no longer says 2P must hold the phone sideways, short-landscape controllers/booth tools/pause/winner QR/operator modals fit, operator lock no longer clips on portrait, operator page compacts on small screens, and public booth queue remove buttons were removed so remove stays operator-only.
- Work was done in WebStorm 2026.3.1 with Ilham's licence active; edits and `npm test` were run from the IDE terminal. Tests: 145/145 pass, 0 fail. Screenshot `docs/shots/webstorm-portrait-playtest-fix.png` shows `layout.js` and the IDE terminal result, with no licence code visible.
- Headless screenshots include portrait/landscape fight, leaderboard, Initial Card, operator CSV, help, controllers, winner QR, operator lock and booth without public remove in `docs/shots/*playtest-fix.png` plus `docs/shots/booth-portrait-no-public-remove.png`. Audit found no visible wrong-game copy, no clipped game modal, and no page errors; the operator page still scrolls vertically on phones, which is reachable content rather than clipping.
- Runtime-only preview redeployed to the existing Cloudflare Pages project: https://hype-fight-preview.pages.dev/ and deployment https://28199d35.hype-fight-preview.pages.dev/ . Root HTTP 200 and deployed index md5 `f122e14a7e20442b2c8ed58e7d86692a` match the local runtime index. No GitHub commit at that point; the work was later published.
- Still needs Ilham's physical Infinix judgement: portrait 1P/2P thumb feel, arena readability, frame rate/lag, real QR camera scan, operator CSV download on the device, landscape feel, and booth/operator page use on the phone.

## 2026-12-18 clean portrait space, NEON ARCADE, booth QR KOTH and analog controls (WebStorm licence active)

- Portrait crowd panel removed at Ilham's decision: the spare height between the full-width arena and the control deck is now clean dark stadium surround only, with no extra crowd ribbon, people icons or decoration. Arena, compact rotate hint and mode-correct controls were rechecked in portrait 1P, portrait 2P, landscape, training portrait, leaderboard, Initial Card and operator surfaces.
- Fifth arena NEON ARCADE added through the existing theme registry, arena picker, saved preference and unknown-theme fallback. It is code-drawn with 12 arcade cabinets, lit marquees, animated screens, readable control decks with joysticks/buttons, coin doors, three tribune crowd tiers, synchronized block crowd, Mexican wave/cheer/confetti support, PERFORMANCE LOW crowd/decoration reduction and REDUCE MOTION freezing. Gameplay, hitboxes, damage, timer, BPM and skills were not changed. PC 1280x720 screenshots for NEON BOOTH, CLOUD NINE SKY, CYBER GYM, NEON RING and NEON ARCADE use FOXY vs BOLT in the same versus start pose, with whole Cloud9/JetBrains flags.
- Booth main flow changed to QR-room KOTH. The big screen shows champion, streak, queue, reserved QR room and 4-letter code; the two reserved players scan from their own phones, enter queue names, pick fighters and ready. Each phone shows only its own controls and the big screen only watches. No champion means the first two queued players are reserved; a lone champion or lone visitor waits for a challenger instead of starting split-control CPU as the booth main flow. The watcher records champion/streak/leaderboard/history once per room-match result key. The loser is sent out, the champion phone is invited into the next reserved room when still connected, and the next challenger scans the new QR. Direct rematch cannot bypass the queue. Lobby disconnect frees the reserved seat for reconnect by queue name; fight disconnect records no result and reopens the pair; operator force-end/cancel records no result and keeps champion/streak/leaderboard unchanged. CSV/remove remain operator-only. Standalone PHONE VS PHONE remains available, and one-screen keyboard/gamepad play remains only as a clearly labelled operator local fallback.
- Server honesty: booth QR rooms require `npm start` on the booth laptop and both phones on the same hotspot/Wi-Fi. The static Cloudflare preview shows the booth UI and operator instructions, but does not claim WebSocket rooms work from static hosting alone.
- Touch controls redesigned as a generic modern gamepad without any PlayStation logo or branding: round analog stick with base ring, textured thumb cap, limited travel, deadzone and return-to-centre; left/right walks, up jumps, down blocks, and a separate square BLOCK face button is retained. Right cluster uses round triangle PUNCH, circle KICK, square BLOCK and cross JUMP buttons with labels, plus a large yellow SKILL trigger. Pointer capture and per-control pointer tracking support analog plus action multi-touch and prevent stuck buttons on release/cancel. Portrait, landscape, 1P, training, standalone phone-vs-phone, booth QR phones and compact local 2P fallback were checked headless.
- Verification: full `npm test` 156/156 pass. Local server end-to-end headless run used one big screen plus separate phone-size contexts: queue ANA/BUDI/CICI, reserved QR room, lobby pick/ready, lockstep fight to winner, ANA champion with streak 1, one history/leaderboard record, loser sent out, champion auto-invited to the next room, CICI challenger join, challenger disconnect/rejoin, operator force-end with no result change and a fresh QR room for ANA vs CICI. Screenshots are in `docs/shots/booth-*.png`, `docs/shots/analog-*.png`, `docs/shots/arena-*-pc.png`, `docs/shots/fight-portrait-*-clean.png` and `docs/shots/training-portrait-clean.png`.
- WebStorm 2026.3.1 with Ilham's licence active was used to open/inspect the project, run the full test suite in the IDE terminal and make the first local Git commit through VCS. No licence code is recorded or shown. This is one honest first commit for the verified local state, not a reconstructed feature-by-feature history. Ilham then explicitly authorized pushing the verified first commit to a new public GitHub repository named `hype-fight` under `ilhambuilds`; Devpost submission was not authorized.
- Still unproven physically: two real phones, camera QR scan, hotspot/firewall behaviour, latency on booth Wi-Fi, Infinix analog thumb feel, portrait arena readability, frame rate/lag and booth speaker audio.
- Runtime-only static preview redeployed to the existing Cloudflare Pages project: https://hype-fight-preview.pages.dev/ and deployment https://7186621c.hype-fight-preview.pages.dev/ . Root and deployment HTTP 200; deployed index md5 `63afce24bf555e6c9b6cadd59907a7b3` matches the local index. This static preview is for UI/playtest only and cannot run booth WebSocket rooms without the local booth server.

## 2026-12-18 analog fix and public verification

- The first pushed commit `523edc4` contained a stray `WORKFLOW.md` line at the top of `src/input/analog.js`. Independent verification caught it: `npm test` failed with 146 pass and 2 fail (`ReferenceError: WORKFLOW is not defined`).
- WebStorm 2026.3.1 was reactivated with Ilham's offline licence file after the VM profile reset to trial; no licence code is recorded or shown. The stray line was deleted in the WebStorm editor and the full suite was rerun in the IDE terminal: 156/156 pass, 0 fail. Screenshot `docs/shots/webstorm-analog-fix-tests.png` shows the clean `analog.js` and terminal result, with no licence code visible.
- Fresh headless verification after the fix captured all five arenas, analog portrait/landscape with simultaneous analog + punch pointer input and clean release/cancel (no stuck held actions), hidden operator panel opened only with the O key, and a local-server booth QR KOTH flow: queue ANA/BUDI/CICI, reserved QR room, two phone-size contexts joining with their queue names, fighter pick/ready, big screen watching the fight, and each phone showing only its own controls. Screenshots were refreshed in `docs/shots/arena-*-pc.png`, `docs/shots/analog-*.png`, `docs/shots/booth-*.png`, `docs/shots/fight-portrait-1p-clean.png` and `docs/shots/operator-hidden-o-key.png`.
- Static preview redeployed from the fixed runtime files: https://hype-fight-preview.pages.dev/ and deployment https://c5e63bdb.hype-fight-preview.pages.dev/ . Root and deployment HTTP 200; deployed index md5 `63afce24bf555e6c9b6cadd59907a7b3` matches local, and deployed `src/input/analog.js` md5 `87fe7a5d6694e73c2055daeae7f48a97` matches the fixed local file. This static preview is UI/playtest only and cannot run booth WebSocket rooms without the local booth server.
- Public repository: https://github.com/ilhambuilds/hype-fight . Devpost submission was not authorized and was not made.
- Still unproven physically: two real phones, camera QR scan, hotspot/firewall behaviour, latency on booth Wi-Fi, Infinix analog thumb feel, portrait arena readability, frame rate/lag and booth speaker audio.

## 2026-12-18 round landscape buttons + portrait camera (WebStorm licence active)

- Ilham's automated-test findings were fixed: landscape face buttons were 52x31px ovals with 7px labels, and the portrait arena sat small at the top with a large blank middle.
- Landscape generic gamepad: PUNCH/KICK/BLOCK/JUMP are now truly round 46x46px buttons (aspect-ratio 1/1, measured bounding boxes) with 8px labels in a diamond cluster that rises above the compact 104px strip instead of flattening; local 2P buttons are 44x44px with 7.5px labels. SKILL stays the tall yellow trigger (56x142px, 52x136px in 2P), analog is 100px (88px in 2P), and analog + action multi-touch with clean release/cancel was rechecked headless.
- Portrait touch fights now use a dynamic camera: zoom follows fighter separation (1.7x at round start on 360x806, zooming out to 1x instead of cropping separated fighters), the floor rests just above a 330px control deck, and HP/timer/skill/combo moved to a full-width screen-space HUD plate so they never crop with the world. Portrait controls are one set for P1/booth own-phone play (140px analog, 58x58px round buttons with 9px labels, 182x44px SKILL); local 2P keeps two sets with 44x44px round buttons and no skill/punch overlap. No crowd panel was added below the arena and the rotate hint stays 30px.
- Verification: `npm test` 161/161 pass (new layout camera and touch-control regression tests), headless portrait/landscape audit of title, select, fight, training, versus, five portrait arenas, settings and hidden operator surfaces with measured button bounding boxes, overlap/overflow checks and multi-touch release/cancel; screenshots in `docs/shots/analog-*-round.png`, `docs/shots/fight-portrait-camera-*.png` and `docs/shots/webstorm-round-buttons-portrait-camera.png`. Work was inspected, tested and committed in WebStorm 2026.3.1 with Ilham's licence active; no licence code is recorded or shown. Junie and Claude were not used for this change.
- Still unproven physically: Infinix thumb feel for the raised landscape diamond, portrait camera readability during real play, frame rate/lag, two real phones, camera QR scan, hotspot/firewall behaviour and booth speaker audio. Devpost submission was not authorized and was not made.
- Runtime-only static preview redeployed to the existing Cloudflare Pages project: https://hype-fight-preview.pages.dev/ and deployment https://a4ca6198.hype-fight-preview.pages.dev/ . Root and deployment HTTP 200; deployed index md5 `63afce24bf555e6c9b6cadd59907a7b3`, `src/ui/pixel.css` md5 `a19912cb3d59528d791f1b0e20926de0` and `src/game/layout.js` md5 `579dc61e749e07f21bfdc3c2679e4749` match local. This static preview is UI/playtest only and cannot run booth WebSocket rooms without the local booth server.


## 2026-12-18 compact landscape SKILL below the ring (WebStorm licence active)

- Ilham asked for the landscape SKILL button to be smaller and shorter so it no longer penetrates the ring/arena. In WebStorm 2026.3.1 the landscape rule in `src/ui/pixel.css` changed SKILL from 56x142px to 50x92px for 1P/booth own-phone controls (icon 24px to 20px, label 10px to 9.5px, bottom-aligned in its grid column), and from 52x136px to 46x88px for local 2P. Portrait SKILL and all face-button sizes were not changed.
- Measured headless at 806x360: controls strip starts at y=256; 1P/booth SKILL top is y=260 (50x92px), local 2P SKILL top is y=264 (46x88px), so SKILL stays below the arena boundary. Face buttons remain truly round 46x46px in 1P and 44x44px in 2P; analog remains 100px/88px; button overlap 0 and page overflow 0. Portrait 360x806 regression check kept 58x58px face buttons, 182x44px SKILL and 140px analog with overlap/overflow 0.
- Multi-touch rechecked with real CDP touch points: analog-right plus SKILL held together, releasing SKILL kept analog held, touch-cancel cleared every held control, and analog plus PUNCH held together with clean cancel. Screenshots: `docs/shots/analog-landscape-skill-compact.png`, `docs/shots/analog-landscape-2p-skill-compact.png`, `docs/shots/booth-own-landscape-skill-compact.png`, `docs/shots/fight-portrait-skill-compact-check.png`, `docs/shots/webstorm-compact-skill.png`.
- Verification: `npm test` 162/162 pass, including a new regression test locking landscape SKILL to 50x92px/46x88px and rejecting the old tall trigger. This is a separate meaningful WebStorm commit for this one verified fix; no empty or reconstructed commits. Physical Infinix thumb feel for the shorter SKILL is still Ilham's playtest. Devpost was not touched.
- Static preview redeployed: https://hype-fight-preview.pages.dev/ and deployment https://f7c9d7c8.hype-fight-preview.pages.dev/ . Root/deployment HTTP 200; index md5 `63afce24bf555e6c9b6cadd59907a7b3`, `src/ui/pixel.css` md5 `31d7439b97a041b876a05b7e8c7fe564`, and `sw.js` md5 `e4081c5e771e13101f4862b329a9e7be` match local. Static preview remains UI/playtest only; booth QR rooms still need the local booth server.


## 2026-12-18 platform matrix: 2 PLAYERS same screen is PC only (WebStorm trial after VM replacement)

- Ilham's physical Infinix screenshot showed same-screen 2 PLAYERS squeezing two full touch sets onto one phone and clipping JUMP. The fix routes features by screen instead of removing them: PC keeps VS CPU, 2 PLAYERS same screen with keyboard/gamepads, training, leaderboard, Initial Card, arena, settings, gamepads and booth big-screen/operator/spectator tools; phones keep VS CPU and training with one large control set, PHONE VS PHONE QR and BOOTH MODE QR with each player's own controls, plus compact leaderboard/Initial Card/arena/settings; booth keeps KOTH queue/champion/streak/leaderboard/spectator board, QR room for two phones, hidden operator (O key or `?operator=1`), and operator-only queue removal/CSV.
- New `src/game/platform.js` holds the auditable matrix and detection: coarse pointer plus short side <= 600px is a phone in portrait or landscape; a large touchscreen laptop stays PC. Menu labels now read `2 PLAYERS / PC ONLY · same screen`, `PHONE VS PHONE / QR · own controls`, `BOOTH MODE / BOOTH QR`, `BOOTH TOOLS / BOOTH`, and `GAMEPADS / PC`, with a platform note under the menu. On phones, 2 PLAYERS, BOOTH TOOLS and GAMEPADS are disabled with an explanation; BOOTH MODE becomes BOOTH MODE QR and opens the QR/code join screen instead of the big-screen queue.
- Bypass guards: the menu action, `openSelect('versus')`, `startFight` in versus mode, operator local fallback, and deep links (`?mode=versus`, `2p`, `2players`, `local`) all refuse same-screen versus on a phone and return to the title with the PC-only explanation. PC versus select still opens normally.
- Headless verification: phone portrait 360x806 and landscape 806x360 show platform-phone, disabled 2 PLAYERS/BOOTH TOOLS/GAMEPADS, enabled QR modes, overflow 0; phone VS CPU and booth own-phone fights show exactly one visible control set with compact 50x92px SKILL, overlap/overflow 0; PC 1280x720 menu enables every routed feature and 2 PLAYERS opens versus select; booth big screen shows KOTH line/QR waiting state honestly on the static server. Screenshots: `docs/shots/platform-phone-menu-portrait.png`, `platform-phone-menu-landscape.png`, `platform-pc-menu.png`, `platform-pc-2players-select.png`, `platform-phone-vs-cpu.png`, `platform-booth-own-controls.png`, `platform-booth-big-screen.png`, `webstorm-platform-matrix.png`.
- Verification: `npm test` 167/167 pass, including 5 new platform tests. Separate meaningful WebStorm commit for this verified change. The VM replacement had lost the earlier licence activation, so this session honestly ran in WebStorm trial mode; no licence-active claim is made for this commit and reactivation with Ilham's offline file is still pending. Physical Infinix menu feel and two-real-phone QR play remain Ilham's playtest; Devpost was not touched.
- Static preview redeployed: https://hype-fight-preview.pages.dev/ and deployment https://894cede8.hype-fight-preview.pages.dev/ . Root/deployment HTTP 200 and deployed index/platform/app/css/sw md5 match local (verified after deploy). Static preview remains UI/playtest only; booth QR rooms still need the local booth server.


## 2026-12-18 text-only HYPE FIGHT title menu (WebStorm trial after VM replacement)

- Ilham asked to remove the FOXY picture from the menu/title and keep only the HYPE FIGHT text. The title-art image/spotlight block and dead title-foxy CSS were removed; the freed space now centres one wider wordmark + menu column on PC, phone portrait and phone landscape. FOXY was not removed from gameplay, roster/select, VS, winner, Initial Card, booth or announcer surfaces.
- Headless verification: title screen contains 0 images in phone portrait 360x806, phone landscape 806x360 and PC 1280x720; logo/menu/platform-note overlap 0 and page overflow 0 on all three; platform labels remain readable (PC ONLY / QR own controls / BOOTH QR). Screenshots: `docs/shots/title-text-only-phone-portrait.png`, `title-text-only-phone-landscape.png`, `title-text-only-pc.png`, `webstorm-title-text-only.png`.
- Verification: `npm test` 169/169 pass, including 2 new title tests proving no FOXY picture on the title and FOXY still present in roster/card/winner surfaces. Separate meaningful WebStorm commit. The VM replacement had lost the earlier licence activation, so this session honestly ran in WebStorm trial mode; reactivation with Ilham's offline file is still pending. Devpost was not touched.


## 2026-12-18 zero-setup static booth fallback and session settings
- Grok-style gap closed without overclaim: static hosting now exposes ZERO-SETUP LOCAL KOTH on the booth screen when no room server is reachable. Queue, champion, streak and leaderboard still advance on one PC screen with keyboard/gamepads. QR phone rooms remain the main booth flow and still honestly require `npm start` plus the same hotspot/Wi-Fi.
- Booth accessibility/performance toggles (reduce motion, colorblind HP, performance) are session-only during booth/linked play; the operator preset in storage is preserved for the next visitor.
- Verification: `npm test` 171/171 pass, including static-fallback label and booth session-settings tests. Physical two-phone QR, camera scan, hotspot/firewall, Infinix thumb feel/lag, gamepad and booth audio remain unproven. Devpost not submitted.

## 2026-12-19 documentation cleanup (Task 1)

- Stale documentation cleaned following Ilham's approved plan: current status box added to README, old preview link replaced with the static preview, remaining-before-submission list rewritten to the real open items, duplicate analog-fix section removed, wrong-game name mentions removed, and historical local-work notes updated to reflect that the work was later published in the public repository. Historical dated test counts stay as the record of their day; the current count is 171/171.
- No game code was changed in this task. Verification: stale-text grep over docs is clean (remaining whole-repo hits are only test fixtures for proxy URLs and a guard test), and `npm test` 171/171 pass was run in the WebStorm 2026.3.1 terminal, screenshot `docs/shots/webstorm-docs-cleanup.png`. This session ran in WebStorm trial mode after the VM replacement; no licence-active claim is made and reactivation is still pending; physical two-phone, QR scan, hotspot, gamepad and booth-audio proof remain open. Devpost not submitted.


## 2026-12-19 Booth Rules (Task 2)

- Booth/QR KOTH now uses a dedicated timing preset while arcade defaults stay 60-second rounds: 35-second booth rounds (operator-adjustable 20-60), 120-second match-decision cap (operator-adjustable 60-180), then 10-second sudden death. The next clean hit wins; if no clean hit lands, round wins plus current HP percent decide, with damage/taken and a deterministic final tie-break so booth mode never draws.
- Called booth players get a visible 20-second READY countdown on the big screen and on their phone lobby. A first miss moves that player to the back of the line (a champion who misses steps down); a second miss removes them. Ready players keep their place and are invited into the next reserved room when still called.
- Queue rows on the booth and operator screens show `Estimated wait: ~N min`, calculated from queue position and the average of recorded real booth match durations in history (duration is now stored and exported in the match CSV); before any duration exists the operator match cap is the fallback.
- Verification: baseline `npm test` 171/171 before the change and 181/181 after, including cap/sudden-death, lobby skip/remove, wait-estimate and room-protocol tests. A deterministic CPU-vs-CPU booth simulation (FOXY vs BRUNO) reached a decision in 52.67 seconds. Local browser check with the real room server showed `NEXT PLAYER · READY in 19s`, queue waits ~0/~2/~3 min and 0 page errors; screenshot `docs/shots/booth-rules-lobby-wait.png`. WebStorm 2026.3.1 was opened on this repo for the task; this fresh profile had no active licence claim, so the session is recorded honestly as trial/unactivated with Ilham's licence reactivation still pending. Physical two-phone READY timeout, QR camera scan, hotspot/firewall, gamepad and booth-audio proof remain open. Devpost not submitted.

## 2026-12-21 diagnostics export and long-session soak (Task 3)

- Operator modal gains DOWNLOAD DIAGNOSTICS JSON (operator-only, next to the CSV downloads): recorded matches, outcome counts, duration average/fastest/slowest from real recorded durations only, fighter pick counts, leaderboard size, queue length, champion/streak and active rules. No estimated or invented numbers.
- Long-session soak test simulates 1000 booth matches with 12 rotating players: queue stays within its cap, history stays capped at 300 entries, leaderboard holds exactly the 12 players and total recorded wins equal 1000.
- Verification: `npm test` 184/184 pass (3 new diagnostics/soak tests). Physical two-phone QR scan, hotspot/firewall, gamepad, booth audio and Infinix thumb feel remain unproven. Devpost not submitted; submission remains Ilham's separate decision.
