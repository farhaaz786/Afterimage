# AFTERIMAGE — Master development checklist

Primary release: Apple App Store. Android / Google Play expansion follows iOS.
Core concept: a dark neon arcade survival game where the player controls a glowing orb, collects energy sparks and dodges hazards while the light fades.

## Private full-visibility experiment
- [x] Random neon background every 400 points with no immediate repeats. All eight backgrounds have contrasting hazard palettes and clear outlines. The glow is drawn behind hazards. 39 mocked checks passed.
- [ ] Founder iPhone review of neon brightness, readability and contrast with the full-visibility gameplay.
- [x] Removed visibility mask, energy drain and energy deaths. Sparks give points only. Added optional alternating near-miss bonuses up to ×5 and separate prototype records. 33 mocked checks passed.
- [ ] Founder iPhone review of visibility, bonus clarity and overall enjoyment. Public gameplay and the earlier roadmap below remain unchanged pending approval.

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
- Release rule: review and merge only with founder approval; this approval applies only to free movement, variable obstacle difficulty and brighter illumination, not future features.

Checked items below indicate working prototype features or completed steps; unfinished features remain unchecked. Mocked/automated logic testing does not establish real-device quality. Every feature should be implemented, regression-tested and reviewed before release. Use separate branches, preserve all backups, and never merge into main or deploy without approval.

## 1. Core gameplay
- [x] Working playable prototype
- [x] Glowing player character
- [x] Gradually shrinking illumination
- [x] Energy depletion
- [x] Triangle obstacles
- [x] Collectible energy sparks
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
- [ ] Light Burst — full illumination for 30 seconds
- [ ] 400m Boost — bypass obstacles with dramatic animation
- [ ] Randomised rare power-up appearances
- [ ] Coin magnet
- [ ] Energy refill
- [ ] Energy Shield (one collision protection; previously planned, balance during testing)
- [ ] Power-up animations and sound effects

### Permanent power-up upgrades (previously agreed)
- [ ] Dedicated upgrade shop with persistent levels and coin deductions
- [ ] 400m Boost: starting distance 400m, +10m per upgrade (100 coins for first upgrade; pricing subject to balance)
- [ ] Light Burst: +2 seconds per upgrade
- [ ] Coin magnet: +2 seconds per upgrade (initial proposed duration 5s)
- [ ] Energy Shield: improved protection, subject to balance
- [ ] Display next cost and benefit, cap upgrades and preserve challenge
- [ ] Save purchases and upgrades reliably; prevent double-spending

## 3. Coins and shop
- [ ] Collect coins during gameplay
- [ ] Persistent coin balance
- [ ] In-game shop
- [ ] Purchasable cosmetic skins
- [ ] Fiery orange skin
- [ ] Void purple and black skin
- [ ] Electric blue Plasma skin
- [ ] Neon green Toxic skin
- [ ] Eclipse skin
- [ ] Rare unlockable skins
- [ ] Equip owned skins and save selections; cosmetics must not confer unfair advantages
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
- [ ] Distance travelled in metres (track separately from score)
- [ ] Player levels and XP
- [ ] Achievements
- [ ] Daily challenges
- [ ] Daily login rewards
- [ ] Personal statistics
- [ ] Global leaderboards
- [ ] Weekly competitions
- [ ] Limited-time challenges
- [ ] Near-miss streak records and leaderboard categories
- [ ] Balance optional rewarded boosts against fair competitive scoring

## 6. Monetisation
- [ ] Rewarded ad — second chance with restored illumination (AFTERIMAGE RESCUE; keep score and progress; initially one revival per run)
- [ ] Rewarded ad — double coin earnings
- [ ] Rewarded ad — temporary premium skin trial
- [ ] Rewarded ad — starting power-up (400m Boost or Light Burst)
- [ ] Purchasable coin packs
- [ ] Premium cosmetic purchases
- [ ] Optional ad-free purchase (£2.99–£4.99 proposed; removes forced ads, not optional rewarded ads)
- [ ] Placeholder ad callback functions independent of game logic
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
The founder confirmed the free-movement playtest works and approved the release to main. After that release, proceed in separate tested stages: advanced hazards and near-miss accuracy; power-ups; coins and permanent upgrades; polish and progression; ad-ready monetisation; iOS packaging and beta. Live ads, Apple purchases, online accounts, publication and social marketing depend on external accounts, credentials, devices, third-party review or founder approvals.
