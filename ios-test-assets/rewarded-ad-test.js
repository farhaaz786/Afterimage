/* Founder-only test build. Never distribute this harness. */
(function () {
  'use strict';
  const demoUnit = 'ca-app-pub-3940256099942544/1712485313';
  function createTestAds(plugin) {
    let busy = false;
    let initialized = false;
    return {
      get busy() { return busy; },
      async run() {
        if (busy) return 'busy';
        busy = true;
        try {
          // No ad initialization or request until UMP permits it.
          let consent = await plugin.requestConsentInfo();
          if (consent?.status === 'REQUIRED' && consent.isConsentFormAvailable) {
            consent = await plugin.showConsentForm();
          }
          if (consent?.canRequestAds !== true) return 'consent-blocked';
          if (!initialized) {
            await plugin.initialize({ initializeForTesting: true, maxAdContentRating: 'General' });
            initialized = true;
          }
          await plugin.prepareRewardVideoAd({ adId: demoUnit, isTesting: true, npa: true });
          const reward = await plugin.showRewardVideoAd();
          return typeof reward?.amount === 'number' && reward.amount > 0 ? 'earned' : 'invalid-reward';
        } catch (err) {
          return err?.code === 'REWARDED_AD_CANCELLED' ? 'cancelled' : 'unavailable';
        } finally { busy = false; }
      }
    };
  }
  // Run-scoped test entitlements; never shared with live or purchased balances.
  function createRunLedger(ad) {
    let current = { revive: 'ready', double: 'ready' };
    return {
      get current() { return current; },
      reset() { current = { revive: 'ready', double: 'ready' }; },
      async claim(run, kind, eligible, apply) {
        if (run !== current || !eligible() || !['revive', 'double'].includes(kind)) return 'stale';
        if (run[kind] === 'granted' || run[kind] === 'forfeited') return 'already';
        if (run[kind] === 'pending' || run[kind] === 'applying') return 'busy';
        if (run[kind] === 'ready') {
          run[kind] = 'pending';
          const outcome = await ad.run();
          if (run !== current || !eligible()) { run[kind] = 'forfeited'; return 'stale'; }
          if (outcome !== 'earned') { run[kind] = 'ready'; return outcome; }
          run[kind] = 'earned';
        }
        if (run[kind] !== 'earned') return 'already';
        // A failed transactional save may be retried without another ad.
        run[kind] = 'applying';
        try {
          if (apply() !== true) { run[kind] = 'earned'; return 'save-failed'; }
        } catch { run[kind] = 'forfeited'; return 'unavailable'; }
        run[kind] = 'granted';
        return 'granted';
      }
    };
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { createTestAds, createRunLedger, demoUnit };
    return;
  }
  if (window.Capacitor?.getPlatform?.() !== 'ios') return;
  const overlay = document.getElementById('overlay');
  const plugin = window.Capacitor?.Plugins?.AdMob;
  if (!overlay || !plugin) return;
  const controller = createTestAds(plugin);
  const ledger = createRunLedger(controller);
  const messages = {
    earned: 'Test reward received. No coins or gameplay rewards were added.',
    cancelled: 'Ad cancelled. No reward received.',
    'consent-blocked': 'Consent is not available or does not permit test ads. No ad requested.',
    'invalid-reward': 'No valid test reward was received.',
    unavailable: 'Test ad unavailable or consent request failed. Try again online.',
    busy: 'A test is already in progress.',
    stale: 'This run is no longer eligible.',
    already: 'Reward already used for this run.',
    'save-failed': 'Reward earned; save unavailable. Retry the save without another advert.'
  };
  function mount() {
    if (typeof state === 'undefined' || state !== 'menu' || overlay.querySelector('h2')?.textContent !== 'Settings') return;
    const panel = overlay.querySelector('.panel');
    if (!panel || panel.querySelector('#nova-ad-test')) return;
    const section = document.createElement('section');
    section.id = 'nova-ad-test';
    section.className = 'guideItem';
    const heading = document.createElement('strong');
    heading.textContent = 'Developer ad test';
    const description = document.createElement('p');
    description.textContent = 'Founder-only test. Requests Google consent and a non-personalised demo ad over the internet. Google may process device or diagnostic data. No revenue or game rewards.';
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'wide'; button.textContent = 'Watch test advert';
    button.disabled = controller.busy;
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    button.addEventListener('click', async () => {
      if (controller.busy) return;
      button.disabled = true; status.textContent = 'Checking consent and loading demo advert…';
      const result = await controller.run();
      status.textContent = messages[result];
      button.disabled = false;
      const current = overlay.querySelector('#nova-ad-test button');
      if (current) current.disabled = false;
    });
    section.append(heading, description, button, status); panel.append(section);
  }
  function addText(parent, tag, value) {
    const el = document.createElement(tag); el.textContent = value; parent.append(el); return el;
  }
  function addButton(parent, value) {
    const el = addText(parent, 'button', value); el.type = 'button'; el.className = 'wide'; return el;
  }
  function renderRevive(run) {
    overlay.replaceChildren();
    const panel = document.createElement('div'); panel.className = 'panel';
    addText(panel, 'h1', 'SECOND CHANCE');
    addText(panel, 'p', 'Test only · Continue this Endless run with a 3-second shield. One revive per run.');
    addText(panel, 'p', 'A non-personalised Google demo advert needs internet and consent.');
    const ad = addButton(panel, 'WATCH TEST AD · REVIVE');
    const end = addButton(panel, 'END RUN'); end.classList.add('secondary');
    const status = addText(panel, 'p', ''); status.setAttribute('role', 'status');
    overlay.append(panel); overlay.classList.remove('hidden'); overlay.scrollTop = 0;
    const eligible = () => state === 'ad-revive' && !levelRun && !runFinalised;
    end.addEventListener('click', () => {
      if (controller.busy || !eligible() || ledger.current !== run) return;
      state = 'playing'; originalGameOver(true);
    });
    ad.addEventListener('click', async () => {
      if (controller.busy || !eligible()) return;
      ad.disabled = end.disabled = true;
      status.textContent = 'Checking consent and loading test advert…';
      const result = await ledger.claim(run, 'revive', eligible, () => {
        if (!ensureProfileReady()) return false;
        rewindUnfinishedWaves();
        shield = Math.max(shield, 3); spawnTimer = Math.max(spawnTimer, .75);
        deathFx = null; clearMovementInput(); player.targetXRatio = player.xRatio;
        state = 'paused'; page = 'pause'; lastTime = 0; updateRunTools();
        return true;
      });
      if (result === 'granted') {
        // Resume is a separate user action; never run under or behind the ad.
        showPausePanel();
        const heading = overlay.querySelector('h1'); if (heading) heading.textContent = 'RELIT';
        return;
      }
      if (!eligible()) return;
      status.textContent = messages[result] || 'No reward received.';
      ad.textContent = result === 'save-failed' ? 'RETRY REVIVE' : 'WATCH TEST AD · REVIVE';
      ad.disabled = end.disabled = false;
    });
  }
  const originalReset = resetGame;
  resetGame = function (...args) {
    if (controller.busy) return false;
    const ok = originalReset.apply(this, args);
    if (ok) ledger.reset();
    return ok;
  };
  const originalGameOver = gameOver;
  gameOver = function (collision = false) {
    const run = ledger.current;
    if (!collision || levelRun || state !== 'playing' || runFinalised || run.revive !== 'ready' || !ensureProfileReady()) {
      return originalGameOver.call(this, collision);
    }
    updateLiveRecord(0, false); flushPersonalBest();
    state = 'ad-revive'; page = 'result'; clearMovementInput(); updateRunTools(); syncGameAudio();
    playCue('impact'); tactile('impact');
    renderRevive(run);
  };
  function mountDouble() {
    if (state !== 'over' || levelRun || !runFinalised || runCoins <= 0) return;
    const actions = overlay.querySelector('.retryAction');
    if (!actions || overlay.querySelector('#nova-double-test')) return;
    const run = ledger.current, amount = runCoins;
    const section = document.createElement('section'); section.id = 'nova-double-test'; section.className = 'guideItem';
    addText(section, 'p', 'Test only · Watch a demo advert for +' + amount + ' bonus coins.');
    const btn = addButton(section, 'WATCH TEST AD · DOUBLE COINS');
    const status = addText(section, 'p', ''); status.setAttribute('role', 'status');
    actions.after(section);
    if (run.double === 'granted') { btn.disabled = true; status.textContent = '+' + amount + ' bonus coins saved.'; }
    const eligible = () => state === 'over' && !levelRun && runFinalised && runCoins === amount && Number.isSafeInteger(amount) && amount > 0;
    btn.addEventListener('click', async () => {
      if (controller.busy || !eligible()) return;
      const controls = [...overlay.querySelectorAll('button')].map(b => [b, b.disabled]);
      for (const [b] of controls) b.disabled = true;
      status.textContent = 'Checking consent and loading test advert…';
      let result;
      try {
        result = await ledger.claim(run, 'double', eligible, () => {
          if (!Number.isSafeInteger(profile.coins + amount)) return false;
          // Bonus is wallet-only: no phantom physical coins, XP or campaign stars.
          return commitProfileTransaction(() => { profile.coins += amount; });
        });
      } finally {
        for (const [b, disabled] of controls) if (b.isConnected) b.disabled = disabled;
      }
      if (!eligible() || ledger.current !== run) return;
      if (result === 'granted') {
        btn.disabled = true; status.textContent = '+' + amount + ' bonus coins saved.';
        queueReward(amount); presentReward();
      } else {
        status.textContent = messages[result] || 'No reward received.';
        if (result === 'save-failed') btn.textContent = 'RETRY SAVE · NO AD';
        if (result === 'already') btn.disabled = true;
      }
    });
  }
  function mountAll() { mount(); mountDouble(); }
  new MutationObserver(mountAll).observe(overlay, { childList: true, subtree: true });
  mountAll();
})();
