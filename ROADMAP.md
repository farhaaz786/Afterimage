# NOVA STREAK — Master development checklist

Primary release: Apple App Store. Android / Google Play expansion follows iOS.
Core concept: a full-visibility neon arcade survival game with unrestricted horizontal movement, variable hazard waves, sparks and precision-dodging bonuses.

## Private Nova Streak campaign and rebrand candidate
- [x] Rebranded the home/loading screens, share text, campaign names, achievements, profiles and combo rewards. Existing save identifiers and GitHub Pages URL remain compatible.
- [x] Expanded to 50 levels with 25 deterministic new routes, longer waves, higher speed and tighter spacing. Existing level IDs, rewards and authored layouts are retained. All new stages preserve the finish line and unique first-clear reward.
- [x] Hyperdrive is Endless-only: no level spawn, button, activation or inventory deduction. The remaining level power-ups are unchanged.
- [x] Added Basketball (1,600 coins), Football (2,200), UFO (6,200) and four additional trails. Existing ownership, stock, prices and selection persist; Ion Stream stays free and default. Rocket remains the most expensive purchasable character.
- [x] 1,738 passing current automated assertions, including 75 completed driving/collision simulations for stages 26–50 on 320×568, 390×844 and 430×932 viewports. Older test suites using the outdated shared mock DOM already fail at initialisation on the previous main version; no new failures are attributed to the change.
- [ ] Founder iPhone review and release approval. Name choice is not formal trademark clearance.

## Approved Endless balance refinement
- [x] Gentler Endless opening only: about 80% gentle first-wave selection weight, longer reaction windows, shorter demanding streaks, and a smoother speed ramp. All patterns remain eligible with no timed unlocks; long runs still grow more difficult. The 25 levels are unchanged.
- [x] 30 paired seeded 12-second spawn simulations (collisions disabled for counting) averaged 16.6 vs 20.5 hazards and 4.6 vs 7.2 hard waves; these are simulated counts, not real-player difficulty measurements. All 92 automated checks passed.
- [x] Founder explicitly approved releasing this candidate to main and the original link on 26 December 2026.
- [ ] Further real-device difficulty and retention testing.
 
## Approved neon trails, multipliers and full-screen steering
- [x] Eight purchasable neon trails from 300 to 9,000 coins, independently equipped with any character; persistent ownership and a free no-trail option.
- [x] Double-coin and double-score inventory items, 200 coins each, 30 gameplay seconds, simultaneous activation allowed; pause freezes both. Fixed challenge/level payouts and distance are unchanged.
- [x] Full-width touch and keyboard steering, keeping the character visible within 13 CSS px of each edge. Coin flows, hazard formations, wall spacing and finish gates adapt to the expanded corridor.
- [x] 91 automated checks passed, including all 25 levels on four phone sizes, wallet migration, trail history, timed boosts, collision at both edges and regression checks.
- [x] Founder approved releasing trails, boosters and expanded steering with the latest Endless refinement on 26 December 2026.
- [ ] Further real-device balance and visual checks; automated and desktop tests are not a full iPhone QA pass.
 
## Approved full-visibility release
- [x] Random neon background every 400 points with no immediate repeats. All eight backgrounds have contrasting hazard palettes and clear outlines. The glow is drawn behind hazards. 39 mocked checks passed.
- [x] Founder explicitly approved the full-visibility release with random neon backgrounds and contrasting hazards; released to main before this candidate.
- [x] Removed visibility mask, energy drain and energy deaths. Sparks give points only. Added optional alternating near-miss bonuses up to ×5 and separate prototype records. 33 mocked checks passed.
- [ ] Founder iPhone review of visibility, bonus clarity and overall enjoyment. The full-visibility direction supersedes the earlier darkness and illumination mechanics.

## Private original-colours and Endless progression candidate
- [x] Restored original character colours, glow, hazard colours, particle effects, menus and boost animations from the levels and economy candidate. No background or hazard recolouring at score or distance milestones.
- [x] Endless progressively favours harder combinations, reduces wave intervals and allows longer demanding streaks, with a guaranteed recovery wave and unchanged 485 px/s speed cap. Authored levels, economy and cosmetics remain unchanged.
- [x] All 68 automated checks passed, including progression, spacing/recovery, 48 authored-level traversal simulations and fixed-colour checks.
- [ ] Founder iPhone review and explicit approval before merging into main.

## Private levels and economy rebalance candidate
- [x] Endless retains the existing score, neon, weave, and progression systems, with a 275 px/s initial hazard speed and 485 px/s maximum (previously 330 and 590), slower diagonal spinners, and calmer wave cadence.
- [x] Three new hazard patterns: moving gap gates, formations of two rotating mines with a safe route, and oscillating zigzag blades. All ten Endless wave types are eligible immediately with varied recovery.
- [x] Four-to-six coin trails with greater spacing and independently timed random coins. Twenty seeded 30-second spawn-count simulations (no collisions/rewards) averaged 47.3 coin opportunities vs 249.9 previously; actual collection and pricing require player feedback.
- [x] Existing cosmetic prices raised (250–2,800 coins); six new original cosmetics for 1,400–5,000 coins. Previously purchased cosmetics, selected skin, wallet and challenge claims are preserved.
- [x] Power-up inventory: 70 coins per 350 m Hyperdrive, 15 per eight-second magnet, nine maximum of each. Optional pickups remain free. Stored items are activated deliberately during runs and saved locally.
- [x] Twelve authored levels increasing from 8 to 24 waves, each with unique fixed pattern progression and repeatable hazard layouts, separate Endless best, persistent unlocks and 40–250 coins on first clear. Replays do not repeat the first-clear reward. Hyperdrive cannot bypass mandatory level waves.
- [x] 67 automated tests passed; includes all previous regression coverage adjusted for intentional pace and economy changes, plus 48 complete level traversal simulations (12 levels x four iPhone screen sizes) using actual movement and collision checks, power-up purchase/consume, save compatibility, and first-clear reward tests.
- [x] Desktop browser validated the demo character and power-up purchases, Hyperdrive activation, and locked level selection in the normal build.
- [ ] Founder iPhone review of slower pace, difficulty, collection rate, pricing, level durations and controls; automated tests are not real-player balance measurements.
- [ ] Founder approval to merge this build and deploy to the original public link. The test-only demo has isolated saves, test coins and unlocked levels.
- [ ] Permanent upgrade levels, daily challenges, real-money purchases, online validation and cloud saves remain future work.

## Approved higher-difficulty build
- [x] Faster opening: initial hazard speed 330 instead of 230 CSS px/s; smooth wave-driven ramp to 590 rather than 440.
- [x] Shorter intervals, faster diagonal spinners and rotation, more frequent walls and mixed waves, and narrower wall openings.
- [x] New two-gate switchback with alternating left/right openings. Every hazard family can appear immediately; occasional easier waves interrupt hard streaks, not a timed schedule.
- [x] 56 automated checks passed, including all previous gameplay/economy coverage updated for the intentional tuning, switchback steering at maximum speed across four common iPhone dimensions and a widescreen desktop viewport, and seeded opening-density checks.
- [x] 40-seed simulated comparison (collisions disabled for spawn counting): average 16.9 vs 10.8 spawned hazards and 7.1 vs 3.1 demanding waves in the first 12 seconds. These are simulated spawn counts, not real-player difficulty results.
- [ ] Founder and testers to verify difficulty, touch responsiveness, challenge rewards and coin accessibility on iPhone.
- [x] Founder confirmed they liked the harder playtest and explicitly approved promoting the full build to main and the original live link (25 December 2026).

## Approved progression build — coins, cosmetics and power-ups
- [x] Curving coin trails and scattered individual coins; persistent local wallet and run coin count.
- [x] Shop with six orb designs (including free Ion) and three character designs; earn, buy and equip with coins only. Cosmetic ownership and selection persist.
- [x] Random Hyperdrive pickup: exactly +350 m with cinematic hyperspace streaks, distance animation and protected landing.
- [x] Random eight-second coin magnet, collecting nearby coins automatically.
- [x] Six permanent challenges and one-time claimable coin rewards. Distance tracked separately from score.
- [x] Provider-independent, inert advertising callbacks; no real ads or purchases.
- [x] 51 automated tests passed (39 existing, 12 progression checks); desktop browser verified cosmetic purchase, saved wallet and boost challenge reward.
- [ ] Founder iPhone review of coin routes, power-up frequency, prices, animation and balance.
- [x] Founder approved releasing the complete version with progression and the higher difficulty to main.
- [x] Six permanent challenges with one-time coin rewards — approved build; automated and browser checks passed; iPhone review pending
- [ ] Daily challenges, upgrades, cloud saves, real-money purchases and online validation remain future work. Test demo uses an independent wallet.

## Status and release gates
- [x] Original browser prototype and backup branches audited.
- [x] Permanent development instructions recorded in AGENTS.md.
- [x] Free-movement candidate implemented on `feature/free-movement` and 13 automated logic tests passed.
- [x] Founder confirms the free-movement build works in an iPhone playtest (25 December 2026).
- [x] Founder explicitly approved merging the free-movement update into main and publishing it to the original GitHub Pages game (25 December 2026).
- [x] Advanced obstacle candidate implemented and 26 mocked gameplay tests passed (13 movement regressions + 13 advanced hazard checks).
- [x] Founder playtested the initial advanced hazard build and requested faster, more variable difficulty with no fixed unlock times.
- [x] Revised candidate: randomized first-wave eligibility, a faster wave-driven speed ramp, varied horizontal placement, and lighter recovery waves; 31 mocked tests passed.
- [x] Founder requested a much brighter surrounding light. Brighter cyan-white aura implemented on `feature/brighter-illumination`, preserving energy-driven sight radius and dark outer edge; 33 mocked tests passed.
- [x] Founder explicitly approved release of the variable-difficulty, brighter-illumination version to main (25 December 2026), requesting removal of the experimental 400-point background colours.
- [ ] Further real-device playtesting and fine-tuning of individual hazards and illumination; automated checks are not a substitute for a device quality review.
- Release rule: review and merge only with founder approval; the current approval applies to the progression and higher-difficulty build, not future features.

Checked items below indicate working prototype features or completed steps; unfinished features remain unchecked. Mocked/automated logic testing does not establish real-device quality. Every feature should be implemented, regression-tested and reviewed before release. Use separate branches, preserve all backups, and never merge into main or deploy without approval.

## 1. Core gameplay
- [x] Working playable prototype
- [x] Glowing player character
- Retired: gradually shrinking illumination (founder chose full visibility)
- Retired: energy depletion (founder chose full visibility)
- [x] Triangle obstacles
- [x] Collectible score sparks
- [x] Increasing difficulty
- [x] Score and high score
- [x] Diagonal rotating spinners (approved version has no timed unlocks)
- [x] Backup working version on GitHub
- [x] Remove the three fixed lanes — implemented, automated logic tests passed and founder-confirmed iPhone playtest
- [x] Smooth unrestricted horizontal finger movement within the existing playable corridor — implemented and founder-confirmed on iPhone
- [ ] Multiple simultaneous diagonal spinners — implemented and automated checks passed on `feature/advanced-obstacles`; founder approved release; further iPhone review pending
- [ ] Spinners travelling in opposite directions — implemented and automated checks passed on `feature/advanced-obstacles`; founder approved release; further iPhone review pending
- [ ] Shard walls with narrow gaps — implemented and automated checks passed on `feature/advanced-obstacles`; founder approved release; further iPhone review pending
- [ ] Rotating geometric obstacles — implemented and automated checks passed on `feature/advanced-obstacles`; founder approved release; further iPhone review pending
- [ ] Mixed obstacle patterns eligible from the beginning, more common as difficulty progresses — implemented and automated checks passed on `feature/advanced-obstacles`; founder approved release; further iPhone review pending
- [ ] Variable wave rhythm with easier recovery stretches, harder combinations, faster overall progression, and varied horizontal/vertical spacing; no fixed unlock times — implemented and automated checks passed; founder approved release; further iPhone review pending
- [ ] Near-miss scoring and bonus points — basic CLOSE CALL +25 exists; improve detection, closer-dodge tiers, streaks, combos and feedback
- [ ] Fair and accurate collision detection for different hazard shapes — implemented and automated checks passed on `feature/advanced-obstacles`; founder approved release; further iPhone review pending
- [ ] Balance difficulty and ensure every obstacle pattern has a viable route — paired spinner centre route, wall gaps and wave spacing tested at common iPhone widths; player feedback and full difficulty balancing pending

## 2. Power-ups
- Retired: Light Burst (full visibility)
- [x] 350m Hyperdrive boost — implemented and automated/browser-tested in approved build; iPhone review pending
- [x] Randomised rare power-up appearances — automated tests passed; iPhone review pending
- [x] Coin magnet — eight seconds, automated tests passed; iPhone review pending
- Retired: energy refill (no energy depletion)
- [ ] Energy Shield (one collision protection; previously planned, balance during testing)
- [ ] Power-up animations and sound effects

### Permanent power-up upgrades (previously agreed)
- [ ] Dedicated upgrade shop with persistent levels and coin deductions
- [ ] Hyperdrive: starting distance 350m, +10m per upgrade (100 coins for first upgrade; pricing subject to balance)
- Retired: Light Burst upgrades
- [ ] Coin magnet: +2 seconds per upgrade (candidate base duration 8s)
- [ ] Energy Shield: improved protection, subject to balance
- [ ] Display next cost and benefit, cap upgrades and preserve challenge
- [ ] Save purchases and upgrades reliably; prevent double-spending

## 3. Coins and shop
- [x] Collect coins during gameplay — approved build implemented and tested; iPhone review pending
- [x] Persistent coin balance — approved build implemented and tested; iPhone review pending
- [x] In-game shop — approved build implemented and tested; iPhone review pending
- [x] Purchasable cosmetic skins — approved build implemented and tested; iPhone review pending
- [x] Fiery orange skin — approved build implemented and tested; iPhone review pending
- [x] Void purple and black skin — approved build implemented and tested; iPhone review pending
- [x] Electric blue Plasma skin — approved build implemented and tested; iPhone review pending
- [x] Neon green Toxic skin — approved build implemented and tested; iPhone review pending
- [x] Eclipse skin — approved build implemented and tested; iPhone review pending
- [x] Three unlockable original character designs: Nova Fox, Pixel Bot, Luna Cat — approved build; iPhone review pending
- [ ] Additional rare achievement-only skins
- [x] Equip owned skins and save selections; cosmetics must not confer unfair advantages — approved build implemented and tested; iPhone review pending
- [ ] Coin rewards for performance and achievements, with balanced earning rates

## 4. Visuals and polish
- [ ] Premium futuristic visual design
- [ ] Improved lighting and shadows — brighter energy-responsive aura implemented and automated checks passed; founder approved release; further visual review pending
- [ ] Particle effects (basic particles already present; expand/polish)
- [ ] Smooth animations
- [ ] Impact and death animations
- [ ] Haptic feedback
- [ ] Original background music
- [ ] Original sound effects
- [ ] Professional main menu
- [ ] Redesigned game-over screen
- [ ] Pause and settings menu (include independent audio/haptic toggles and interruption handling)
- [ ] Gameplay tutorial

## 5. Progression and retention
- [x] Distance travelled in metres (track separately from score) — approved build implemented and tested; iPhone review pending
- [ ] Player levels and XP
- [ ] Achievements
- [x] Six permanent challenges with one-time coin rewards — approved build; automated and browser checks passed; iPhone review pending
- [ ] Daily challenges
- [ ] Daily login rewards
- [ ] Personal statistics
- [ ] Global leaderboards
- [ ] Weekly competitions
- [ ] Limited-time challenges
- [ ] Near-miss streak records and leaderboard categories
- [ ] Balance optional rewarded boosts against fair competitive scoring

## 6. Monetisation
- [ ] Rewarded ad — second chance with safe revival (NOVA STREAK RESCUE; keep score and progress; initially one revival per run)
- [ ] Rewarded ad — double coin earnings
- [ ] Rewarded ad — temporary premium skin trial
- [ ] Rewarded ad — starting power-up (350m Hyperdrive or coin magnet)
- [ ] Purchasable coin packs
- [ ] Premium cosmetic purchases
- [ ] Optional ad-free purchase (£2.99–£4.99 proposed; removes forced ads, not optional rewarded ads)
- [x] Placeholder ad callback functions independent of game logic — approved build implemented and tested; iPhone review pending
- [ ] Integrate real advertising SDK
- [ ] Apple in-app purchase integration
- [ ] Purchase restoration
- [ ] Occasional interstitial ads between runs, initially test every 2–3 eligible deaths; never after a run ending in the first 10 seconds and never during gameplay
- [ ] Verify completed rewards, handle failures/cancellations, prevent duplicate claims, and separate test-ad simulation from production
- [ ] Monitor monetisation and retention; use appropriate privacy declarations and consent

## 7. Technical infrastructure
- [ ] Organise and separate game code gradually; avoid unnecessary rewrites
- [x] GitHub version control and backups (existing three branches verified; always create separate feature branches)
- [ ] Offline gameplay
- [ ] Reliable local save system
- [ ] Mobile performance optimisation
- [ ] Support different iPhone screen sizes
- [ ] Analytics and crash reporting
- [ ] Scalable online architecture
- [ ] Secure purchase and reward validation
- [ ] Cloud saves if needed
- [ ] Test gameplay and collision detection (31 mocked logic checks passed; original movement founder-confirmed on iPhone; revised hazard rhythm and detailed multi-device testing pending)
- [ ] Keep core gameplay functioning when online services fail
- [ ] Backup and restore online data, rate-limit, cache, monitor usage and costs, and load-test once the backend exists
- [ ] Validate competitive scores and synchronised rewards appropriately
- [ ] Test interruption, backgrounding, long sessions, and older devices

## 8. App Store preparation
- [ ] Confirm unique game name
- [ ] Check trademarks and competing apps
- [ ] Create professional app icon
- [ ] Package game for iOS (evaluate Capacitor)
- [ ] Configure Xcode on MacBook (founder has access to brother's MacBook)
- [ ] Apple Developer membership (founder's account and approval/payment required)
- [ ] Privacy policy reflecting actual features and data practices
- [ ] App Store description
- [ ] Professional screenshots
- [ ] Gameplay preview trailer
- [ ] Age rating and privacy declarations
- [ ] TestFlight beta testing
- [ ] Fix beta testing issues
- [ ] Submit for Apple review (founder approval required)
- [ ] Official App Store launch (subject to Apple's approval and founder release approval)

## 9. Marketing and growth
- [ ] Create TikTok account
- [ ] Create Instagram account
- [ ] Create YouTube Shorts account
- [ ] Post development journey
- [ ] Post satisfying gameplay clips
- [ ] Let followers vote on skins and features
- [ ] Recruit 50–100 beta testers
- [ ] Contact gaming content creators
- [ ] Organic launch campaign
- [ ] Measure player retention
- [ ] Measure advertising revenue
- [ ] Optimise App Store conversion
- [ ] Test paid advertising when justified and approved by founder

## 10. Android expansion (after iOS launch)
- [ ] Android compatibility and device testing
- [ ] Package Android build and generate App Bundle
- [ ] Google Play developer account and applicable testing requirements
- [ ] Submit for Google Play review and publish with founder approval

## Business ambitions (not forecasts)
- 50–100 beta testers, first 1,000 downloads, then 10,000 downloads.
- First £1,000 monthly gross revenue; target £5,000/month; long-term ambition of 100,000 daily active players.
- Test organic engagement and retention before committing significant marketing or infrastructure expenditure.

## Next milestone
Continue real-iPhone playtesting of the approved progression and higher-difficulty build. Balance coin prices, relative rarity and power-up animation based on feedback. Make future updates on separate branches and seek approval for further public releases. Future stages: permanent upgrades, daily challenges and polish, monetisation, iOS packaging and beta. Real purchases, online accounts, publication and marketing depend on further external setup and release approvals.

## NOVA STREAK personal-best counter — private test candidate
- [x] Clarified the live BEST SCORE readout; removed the stale record-celebration number.
- [x] Preserve the existing best across repeated runs, backgrounding, pause, reload and overlapping browser tabs; campaign records remain independent.
- [x] Automated regression tests: 651 premium polish assertions, 238 progression, 491 daily/replacement challenges, 186 toolbar, 231 extended campaign traversal, plus 59 sandbox record assertions. These use mocked browser/canvas and simulated gameplay, not a physical iPhone.
- [ ] Founder iPhone retest and approval before merging to main.

## NOVA STREAK — single-score HUD (private candidate)
- [x] One prominent live points score centred; personal best top right, no competing distance counter in gameplay or run results. Distance still recorded for progression and statistics.
- [x] Verified 672 premium-polish, 238 progression, 491 daily, 186 toolbar and 231 campaign traversal assertions, plus 80 sandbox HUD/record assertions and 23 isolated 100-point demo assertions. Physical iPhone playtest pending.
- [ ] Founder approval before main-branch release.

## NOVA STREAK — Hyperdrive points (private candidate)
- [x] Boost adds its advertised value to the live score (350 base, 500 maximum), with smooth progress, same hidden distance and coin flow. 2× Score applies while active; paused or cancelled boosts cannot earn untraversed points. No boost in campaign.
- [x] Tests: 695 premium polish, 240 progression, 491 daily, 186 toolbar, 231 campaign traversal, 103 each in the sandbox and 100-point test pages. Simulated browser checks passed; iPhone retest pending.
- [ ] Founder approval before merging to main.

## NOVA STREAK release — founder approved direct main update
- [x] Single central live score, persistent best, point-awarding Hyperdrive, 50 progressive levels, rebrand, additional characters and trails.
- [x] Added Tennis Ball (1,500 coins), Baseball (1,900), Fire Trail (15,000), Snow Trail (18,000). New catalog IDs append only; no existing purchase or equipped selection changes.
- [x] Automated checks: 736 premium polish, 240 progression, 491 daily, 186 toolbar and 231 campaign traversal assertions. Founder explicitly approved release without a separate private test; new cosmetics still need physical-device observation during ordinary play.
- [x] Pre-release main backup branch retained.

## Dense Coin Rush — private candidate
- [x] Immediately fill the entire screen with closely packed coins; preserve 15 seconds, hazard-free play, rare pickup-only availability, real pickup accounting, magnet and 2× coins. Coin rows advance by pixel distance, with cached glyphs and bounded density for large screens.
- [x] Automated checks: 849 premium polish, 240 progression, 491 daily, 186 toolbar, 231 campaign traversal, nine isolated immediate-rush demo checks. Mobile rendering quality and increased coin earnings need physical iPhone review.
- [ ] Founder approval before updating main.

## Coin Rush balance — founder approved main release
- [x] Full-screen dense rush approved after founder playtest. Reduced chance among rare-power rolls from 15% to 10% in Endless and 23% to 15% in campaign.
- [x] Coin Magnet and Coin Rush are mutually exclusive (supersedes the previous combined-magnet behavior). Existing stock is not consumed on a blocked activation; 2× Coins and 2× Score remain usable.
- [x] 884 premium-polish, 240 progression, 491 daily, 186 toolbar and 231 campaign traversal assertions passed. New balance rules tested via automated simulation; no separate iPhone test requested before release.

## Corrected Coin Rush / Magnet rule — founder approved release
- [x] No free Coin Rush pickup may spawn or be collected while a magnet is active; uncollected Rush drops are cleared when a magnet begins. The bought/stored magnet is usable during an active Coin Rush and consumes exactly one stored item. Free magnet pickup stacking remains disabled. Coin Rush remains pickup-only; 10% Endless / 15% campaign of rare rolls unchanged.
- [x] 904 premium polish, 240 progression, 491 daily, 186 toolbar and 231 campaign traversal automated assertions passed. Supersedes previous mutually exclusive rule. Founder requested direct main update; physical iPhone retest pending.

## Result coins — private candidate
- [x] Show the exact collected amount followed by the actual game coin glyph and 'collected' on all result screens; no reward calculations changed. Accessibility label retains the coin meaning.
- [x] 915 polish, 240 progression, 491 daily, 186 toolbar, 231 campaign traversal and seven isolated preview assertions passed. iPhone visual review pending.
- [ ] Founder approval to update main.

## Expert campaign: 75 total levels — private candidate
- [x] Append fixed levels 51–75 (65–113 waves); higher starting speed within existing cap, gradually tighter wave intervals and gate openings, more advanced formations, increased first-clear rewards. Level 75: Stellar Apex. First 50 definitions verified exactly unchanged; save IDs preserved.
- [x] 1,036 premium-polish, 240 progression, 491 daily, 186 toolbar, 456 campaign traversal and 8 isolated expert-sandbox assertions passed. All 150 simulated completions of levels 26–75 succeeded across three phone sizes. Level 75: 150–176 seconds without pickups or failures. No physical iPhone retest yet.
- [ ] Founder approval before updating main.

## Founder-approved 75-level release
- [x] Founder approved publishing the 75-level campaign and actual coin-image result display to main after private preview delivery. Prior automated validation remains in place; physical-device feedback on the new levels remains open.
- [x] Retained the previous main version in the dedicated pre-release backup branch.


## Seven new Endless hazards — private candidate
- [x] Laser Sweep, Closing Gates, Orbital Blades, Pulse Mines, Crossfire, Splitting Shards and Phantom Trail. Moving Tunnel deliberately excluded. Existing 14 formations and all 75 campaign routes retained; existing speed curve unchanged.
- [x] Shared visual and collision geometry, reserved safe routes, warning markers, conservative inter-wave clearance based on actual rear rows and full-width movement time, pressure/recovery weighting. Boost and Coin Rush clear deferred waves.
- [x] Automated validation: 1,165 premium-polish, 240 progression, 491 daily, 186 toolbar, 456 campaign-traversal assertions. New hazards tested both orientations, multiple phases, three phone sizes and mixed old/new high-speed traversals without shielding. All 150 simulated completions of levels 26–75 succeeded. Physical iPhone visual and difficulty feedback still pending; local browser runtime unavailable.
- [ ] Founder approval before updating main.


## Label-free hazard recognition — private candidate
- [x] Crossfire now uses magenta arrowheads oriented along mirrored diagonal movement, with faint non-colliding motion streaks. Laser emitter/beam, ribbed inward closing gates, three orbital blades, concentric pulse mine, splitting diamonds, and solid phantom trail have distinct silhouettes and motion cues. In-game hazard-name text removed.
- [x] Shared hitbox geometry remains within previous bounds; safety timings, speed curve, original hazards and campaign unchanged. 1,258 polish, 240 progression, 491 daily, 186 toolbar and 456 campaign traversal assertions passed. Rendered all seven hazards and the original spinner on a real native canvas for visual inspection. Physical iPhone feedback pending.
- [ ] Founder approval before updating main.


## Founder-approved Endless hazard release
- [x] Founder approved the seven new Endless hazards and label-free artwork after iPhone playtesting, conditional on removing blue escape-route arrows. Removed the cyan guidance chevrons from every new hazard; their real safe routes, shared collision geometry and spacing protections remain intact. Laser warning outline and hazard-specific direction cues retained. Campaign routes, speed and player saves unchanged.
- [x] 1,300 premium-polish, 240 progression, 491 daily, 186 toolbar and 456 campaign traversal assertions passed. Native-canvas inspection confirmed the removal of the blue arrows. Previous main backed up at backup/pre-endless-seven-hazards-20261227.
- [x] Founder authorised updating main and the original GitHub Pages link.


## Launch-readiness candidate — private, founder review pending
- [x] Original opaque 1024×1024 Nova Streak icon, with 192 and 512 px web icon assets and install manifest. Source assets ready for future native packaging, not yet an iOS build.
- [x] Local progress backup and recovery, cross-tab stale-write protection, redundant best-score snapshot and per-physics-frame save batching. Existing save identifiers and cosmetic/level IDs preserved. Recovery is local only; browser data deletion and device loss are not covered by this backup.
- [x] Cache the core web build and bundled audio/icon assets for offline use after a successful online visit. Service-worker tests simulate offline operation; native iOS airplane-mode test remains pending. Bump SW cache version with future changed static assets.
- [x] Reuse cached coin artwork, compact dense coin arrays in place, batch wallet rendering and saves, cull offscreen hazards and avoid unused collision geometry allocations. A deterministic 15-second Rush with stored magnet and 2× coins produced the same 4,202 coins before and after; primary writes 334 → 298. This is a synthetic test, not a representative player earnings or iPhone FPS claim.
- [x] Common/Rare/Epic/Legendary cosmetic categories; one consistent 15% character deal and one trail deal per London calendar day, generated from the date; no change to base prices or power-up prices. Quotes expire at rollover; elite achievement cosmetics remain non-purchasable. Review real-player progression before adjusting base prices/rewards.
- [x] Locally rendered shareable score card (run score, personal best, equipped character/trail), native file sharing when supported and PNG download fallback. Existing friend challenge links remain available.
- [x] 1,356 polish, 240 progression, 491 daily, 186 toolbar and 456 campaign-traversal assertions plus offline-cache simulation passed; card/icon rendered with real canvas. iPhone physical offline, sharing and performance test pending. Founder opted out of a new-player tutorial.
- [ ] Founder approval before main release; iOS packaging is the next milestone.

## Security hardening — development branch, founder review pending
- [x] Repaired shared browser test fixture and updated outdated assertions to the already-released 75-level campaign, seven additional Endless hazards, current cosmetic inventory, pickup-only Coin Rush, and campaign Hyperdrive restriction. No hazard, scoring, pricing or campaign balance changes were made.
- [x] Menu reward claims, purchases and stock activation now commit the local wallet before announcing success; on failed primary writes the transaction rolls back. Gameplay with pending unsaved progress pauses, advertises the failure and allows retry; campaign completion waits for a successful save before showing results. Primary success with backup failure is reported separately.
- [x] A detected stale session pauses and blocks continuing, new runs and purchases. LocalStorage is not an atomic cross-tab database: simultaneous writes and browser/device storage loss cannot be guaranteed against. Reopen the latest session if a conflict is reported.
- [x] Consistent offline bundles, cache-first navigation and a content-derived cache version check. A new worker waits until existing controlled tabs close; every packaged asset is fetched fresh at installation. Run `node scripts/cache-version.cjs --write` after asset changes.
- [x] Local automated validation: 92 repaired legacy cases and 7 new security cases passed; 1,354 polish, 240 progression, 491 daily, 456 extended campaign assertions and offline cache suite passed. 100 original and 150 extended simulated stage completions. No real iPhone performance or offline certification.
- [x] GitHub Actions regression workflow added for development pushes and main PRs; hosted run status and any required branch-protection configuration must be verified separately.
- [ ] Enable main branch protection/required green checks after verifying the hosted workflow; founder approval before merge.
- [ ] Founder physical iPhone playtesting: normal controls, saving/reloading, airplane mode, app backgrounding, extended play, performance/battery and sharing.
- [ ] Future trusted purchase, advertised reward and leaderboard verification; device-clock daily rewards remain offline-only.

## Security follow-up — separate candidate, founder review pending
- [x] Baseline history scan: 135 commits across 68 listed branches, 218 unique text blobs and 135 commit messages; no common credential patterns detected. Three binary images excluded; unavailable tag enumeration and unreachable/deleted objects not certified.
- [x] Add redacted, full-reachable-history credential checks to CI; scanner fails even when a detected credential was removed from HEAD but remains in history. Pin GitHub Actions to verified v4 commit SHAs, read-only token, no persisted checkout credential. Root npm dependency check audits future locked npm dependencies; current web build has none.
- [x] Hash the inline game script in a restrictive web Content Security Policy; script hash and asset cache version checks prevent stale policies. Existing inline styles remain permitted. Meta CSP cannot enforce frame-ancestors; native wrapper and future SDK policy require separate review.
- [x] Checksummed local save snapshots detect accidental malformed or structurally altered data; valid backups restored, both unrecoverable snapshots preserved, old saves migrated. Checksum is not a cryptographic anti-cheat or protection against device loss.
- [x] Exclusive Web Locks save session when supported, with stale-session detection retained otherwise. Competing tabs cannot claim the same local reward in the tested cooperating sessions; older browsers still lack atomic cross-tab transactions.
- [x] Local Node regression and fault-injection checks; real browser smoke test wired into hosted CI. Local Chromium executable unavailable, so hosted browser result and physical iPhone tests pending.
- [ ] Enforce required passing checks on main through GitHub repository settings (connected integration lacks administration access).
- [ ] Founder approval before release. No gameplay balance changes.

## Cosmetic expansion — development candidate
- Added 60 purchasable character variants across 20 original silhouettes and 39 purchasable trails across 13 distinct effects. Totals: 80 paid characters, 52 paid trails, plus existing free and achievement items.
- Preserved existing catalogue IDs, prices, equipped selections and collision radius. Starship Rocket remains the highest-priced character; Fire and Snow remain the top-priced trails. Added shop collection/owned filters.
- Automated purchase, reload, render-path, filter and legacy economy tests added; native iPhone playtesting and founder release approval remain pending.

## Campaign overhaul and cosmetic economy — private development candidate
- Repriced paid characters (Rocket 25,000 coins) and trails (Snow 36,000, Fire 30,000); existing ownership, free cosmetics, stock prices and original save IDs preserved.
- Replaced duration-led campaign with 75 individually authored three-act routes in 15 themed worlds, distinct stage rhythms, all 21 hazard patterns including the seven Endless special hazards, escalating speed, tighter gaps and additional within-stage pressure. Shared safe-wave spacing and collision geometry retained.
- All 112 automated test cases, 1,354 polish, 491 daily, 240 progression and offline-cache checks passed; 300 complete simulation runs across four phone sizes with no power-ups or invulnerability. Physical iPhone playtesting and founder approval pending; no claim about human difficulty or frame rate. Full-history secret scan unavailable in this source-only checkout.

## Chapter bosses and star mastery — private development candidate
- Five chapters of 15 levels: precision, bounded gravity fields, gate attacks, tracking projectiles with early lock, and combined mechanics. Existing level IDs, Endless, wallet, and shop prices preserved.
- Boss phases at 15/30/45/60/75 with a telegraphed entrance, attack sequences, progress meter, destruction celebration, and existing audio cues. Five unpurchasable rewards (three characters and two trails) and final profile title. Legacy clears receive one star but must replay boss levels to earn new rewards.
- Up to three stars per stage: finish, no stored power-up, and the physical coin target. Replay retains the highest earned rating. 225 stars total.
- 118 automated tests, 300 collision-based full traversals across four screen sizes, 1,354 polish, 491 daily, 240 progression, offline cache and content policy checks passed. Physical iPhone difficulty and visual QA pending. Founder approval required before main release.

## Campaign mastery and chapter difficulty — private development candidate
- Mandatory alternating crossings from level 1, stronger (up to 82 CSS px) gravity shifts, closing/relocating lockdown gates, earlier and more frequent tracking projectiles that lock before impact, tighter safe wave transitions, varied boss silhouettes and extended three-phase signature attacks. Shield and Rush cannot be activated during boss phases; Endless unchanged.
- Each of 75 stage minima was calibrated using a full 390×844 bonus-free simulation (10 points per second), then fixed to route progress so device dimensions or delays cannot inflate it. Minimum 259–663; third-star target is minimum + 400 actual, unmultiplied skill points from orbs and unshielded close calls. Coin goals use regular physical pickups, not Rush, ×2 or weave payouts; second-star goal 72 on level 1, 218 on level 75. Stars retain best rating.
- 300 bonus-free full-route simulations (four viewports) hit exact baseline scores. 75/75 stationary runs failed; 75/75 skill-and-coin collecting simulations achieved all three stars without powers on 390×844. 118 previous regression tests and four new focused tests passed; physical iPhone balancing still pending. No claims about human difficulty or real-device FPS.

## Chapter reorder and difficulty rebalance — development candidate
- Chapter order: Awakening 1–15, Lockdown 16–30, Pursuit 31–45, Gravity Shift 46–60, Final Ascension 61–75. Level IDs, first-clear rewards, existing stars, best scores and previously earned preview boss cosmetics are retained.
- Lockdown adds two gate encounters per act and slightly tighter closing gates; Hunter boss now has 18 actual tracking projectiles in its three attack sequences (previously 7), with a clearly visible lock indicator. Gravity peak reduced to 39–48 CSS px (screen-width capped) in its dedicated chapter, with a gentler combined finale. Endless unchanged.
- Retuned regular coin goals to route length, measured bonus-free score minima at 390×844 and retained the +400 genuine orb/close-call mastery rule. Automated simulation confirmed 75/75 three-star clears without powers and 300/300 bonus-free traversals across four phone sizes. Physical iPhone testing and founder release approval pending.

## Endless projectile tracking and gravity colour — development candidate
- Added Projectile Lock as the 22nd Endless pattern, using the existing pursuer collision and reward systems. It becomes more frequent as waves progress, observes hard-wave recovery and extra transfer spacing, and locks earlier on short screens to retain reaction time. Campaign lock timing and authored routes are unchanged.
- Lime projectile silhouette, halo and dashed-to-solid lock state distinguish it from ordinary hazards in both modes. Gravity campaign stages use electric-blue backdrop accents and ordinary hazards; special hazard signatures and collectibles preserve their existing visual identities. Combined finale uses the same blue gravity field cue.
- Added projectile eligibility, tracking, fixed lock, collision, shield, near-miss, restart and colour regression coverage. 128 unit tests passed; eight seeded Endless collision-based runs across four phone sizes completed 69 tracking waves without powers or immunity. All 75 three-star simulation clears passed. Founder playtesting and approval required before release.

## Pursuit projectile surge — development candidate
- Levels 31–35 now have 28 tracking projectiles per course, 36–40 have 31, and 41–45 have 40 before the boss phase. Hunter boss on level 45 has 42 actual locking projectiles in three 14-projectile phases, separated by signature hazards; 82 across the full level. Original lock timing, collision geometry and fair wave spacing retained; previous Endless projectile and gravity visuals remain included.
- Recalibrated only levels 31–45 bonus-free minimum scores from 390×844 collision-based traversals. Adjusted final Pursuit coin goals for increased density: levels 41–44 require 182 regular coins, level 45 requires 265 and a score of 1,543 for three stars (minimum 1,143 plus 400 genuine skill points). Level 45 now has 114 total waves.
- 128 unit tests passed, all 75 three-star simulations passed without powers, and all 300 bonus-free traversals across four phone viewport sizes passed. Eight seeded Endless simulations with 69 lock waves passed. Physical-device playtesting and founder approval required.

### Campaign star visibility (development candidate, 27 December 2026)
- Larger separate gold/outlined star row on all 75 level cards; results reveal earned stars, respecting reduced motion.
- Live conditional star projection, regular-coin and skill counters, score target and separate Weave position. Existing thresholds, rewards, save fields and level routes are unchanged.
- Added focused tests for saved ratings, threshold boundaries, four HUD widths and reduced-motion result behaviour. Physical iPhone playtest and founder approval remain outstanding.
