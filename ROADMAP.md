# AFTERIMAGE — Master development checklist

Primary release: Apple App Store. Android / Google Play expansion follows iOS.
Core concept: a full-visibility neon arcade survival game with unrestricted horizontal movement, variable hazard waves, sparks and precision-dodging bonuses.

## Approved full-visibility release
- [x] Historical release: random neon background every 400 points with no immediate repeats (superseded by the fixed black background in the current founder-approved release). All eight backgrounds have contrasting hazard palettes and clear outlines. The glow is drawn behind hazards. 39 mocked checks passed.
- [x] Founder explicitly approved the full-visibility release with random neon backgrounds and contrasting hazards; released to main before this candidate.
- [x] Removed visibility mask, energy drain and energy deaths. Sparks give points only. Added optional alternating near-miss bonuses up to ×5 and separate prototype records. 33 mocked checks passed.
- [ ] Founder iPhone review of visibility, bonus clarity and overall enjoyment. The full-visibility direction supersedes the earlier darkness and illumination mechanics.

## Founder-approved power-up flow and pause release
- [x] Increased Endless coin trails to 7–10 coins, with closer spacing, shorter gaps and more separately spawned coins; authored level coin cadence remains unchanged.
- [x] Added free random Shield (10 gameplay seconds of hazard immunity, destroying hazards on contact; 450 coins to store one) and Coin Rush (15 hazard-free gameplay seconds of dense coin rows across the reachable area; exclusively a free random pickup, not purchasable).
- [x] Hyperdrive retains its 350 m distance and animation, with 20 steerable collectible coins along a curved path; only contacted coins are credited. Coin Magnet may overlap the coin flows.
- [x] Added pause/resume in both modes, including automatic pause on tab/app visibility loss, frozen power-up timers and an explicit End Run option.
- [x] New inventory keys migrate without losing existing wallet or purchase data. Major effects cannot overlap; unfinished level waves rewind during Hyperdrive and Coin Rush rather than being skipped.
- [x] 85 automated checks passed, including the existing 100 simulated campaign traversals, exact power timings, coin collection, protection, pause/resume, saved stock and explicit rejection of Coin Rush purchases. Prior private test stock can still be used, but cannot be bought again.
- [x] Browser QA verified shield ring, Coin Rush field, Hyperdrive coin path and paused/resumed UI in a separate stocked demo.
- [x] Founder approved the power-up flow and pause build for the public link, with Coin Rush changed to free-pickup only. Further real-player economy feedback remains welcome.

## Founder-approved 25-level campaign and finish-gate release
- [x] Increased campaign to 25 sequentially unlocked original routes, 14–38 waves each, retaining all previous profile data and level IDs. Each route has an internal speed/spacing ramp and narrower gates toward later waves; level start speed/interval and rewards rise across the campaign.
- [x] Four additional hazard formations: three-blade banks, alternating cascades, paired spinner-to-sweep-gate gauntlets, and triple alternating gates. Endless selects denser formations from the start and increases pressure with progress, with the previous 485 px/s maximum and bounded recovery streaks.
- [x] Thirty seeded 20-second spawn simulations (collision and reward checks disabled solely for counting) averaged 35.5 vs 25.3 hazards at entry and 45.8 vs 32.1 starting at wave 50, approximately 40–43% more.
- [x] Visible checkered finish gate follows the final hazard; all waves must clear and the gate must cross the player before a first-clear reward is saved. A 1.4-second ring/particle celebration precedes the results and next-level button. Boosts cannot skip the route or consume stock after all waves are cleared.
- [x] 75 automated tests passed, including actual movement/collision traversal of all 25 levels on four simulated iPhone viewports (100 traversals), save migration, new formations, finish gating, animation state, single reward and campaign completion.
- [x] Browser QA confirmed the finish line, celebration and next-level panel using a private finish-only demo with isolated saves.
- [x] Founder explicitly approved the campaign and finish-gate release for the public link, subject to the rocket cosmetic and power-up price adjustments below. Real-player balance is still subject to feedback.
- [x] Added Starship Rocket as the 16th and most expensive cosmetic (7,500 coins), preserving the existing 11 px collision radius and earlier cosmetic IDs.
- [x] Founder-selected power-up prices: 200 coins for the eight-second magnet; 350 coins for the 350 m Hyperdrive boost. Previously purchased stock and free random pickups remain unchanged.
- [x] 77 automated tests passed, including all prior campaign tests, exact price validation, rocket purchase and persistence, and preservation of saved inventory.

## Founder-approved original-colours and Endless progression release
- [x] Restored original character colours, glow, hazard colours, particle effects, menus and boost animations from the levels and economy candidate. No background or hazard recolouring at score or distance milestones.
- [x] Endless progressively favours harder combinations, reduces wave intervals and allows longer demanding streaks, with a guaranteed recovery wave and unchanged 485 px/s speed cap. Authored levels, economy and cosmetics remain unchanged.
- [x] All 68 automated checks passed, including progression, spacing/recovery, 48 authored-level traversal simulations and fixed-colour checks.
- [x] Founder approved the corrected private playtest for promotion to main and the original public link on 26 December 2026. Further device and balance feedback remains welcome.

## Founder-approved levels and economy rebalance
- [x] Endless retains the existing score, neon, weave, and progression systems, with a 275 px/s initial hazard speed and 485 px/s maximum (previously 330 and 590), slower diagonal spinners, and calmer wave cadence.
- [x] Three new hazard patterns: moving gap gates, formations of two rotating mines with a safe route, and oscillating zigzag blades. All ten Endless wave types are eligible immediately with varied recovery.
- [x] Four-to-six coin trails with greater spacing and independently timed random coins. Twenty seeded 30-second spawn-count simulations (no collisions/rewards) averaged 47.3 coin opportunities vs 249.9 previously; actual collection and pricing require player feedback.
- [x] Existing cosmetic prices raised (250–2,800 coins); six new original cosmetics for 1,400–5,000 coins. Previously purchased cosmetics, selected skin, wallet and challenge claims are preserved.
- [x] Power-up inventory: historically 70 coins per 350 m Hyperdrive, 15 per eight-second magnet (superseded by the founder-approved new prices), nine maximum of each. Optional pickups remain free. Stored items are activated deliberately during runs and saved locally.
- [x] Twelve authored levels increasing from 8 to 24 waves, each with unique fixed pattern progression and repeatable hazard layouts, separate Endless best, persistent unlocks and 40–250 coins on first clear. Replays do not repeat the first-clear reward. Hyperdrive cannot bypass mandatory level waves.
- [x] 67 automated tests passed; includes all previous regression coverage adjusted for intentional pace and economy changes, plus 48 complete level traversal simulations (12 levels x four iPhone screen sizes) using actual movement and collision checks, power-up purchase/consume, save compatibility, and first-clear reward tests.
- [x] Desktop browser validated the demo character and power-up purchases, Hyperdrive activation, and locked level selection in the normal build.
- [ ] Founder iPhone review of slower pace, difficulty, collection rate, pricing, level durations and controls; automated tests are not real-player balance measurements.
- [x] Founder approval to merge this build and deploy to the original public link as part of the corrected original-colours release. The test-only demo has isolated saves, test coins and unlocked levels.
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
- [ ] Rewarded ad — second chance with safe revival (AFTERIMAGE RESCUE; keep score and progress; initially one revival per run)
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
