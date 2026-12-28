/* Founder-only test build. Never distribute this harness. */
(function () {
  'use strict';
  const demoUnit = 'ca-app-pub-3940256099942544/1712485313';
  const interstitialUnit = 'ca-app-pub-3940256099942544/4411468910';
  function createInterstitialPolicy(now = () => performance.now()) {
    let enabled = false, eligibleRuns = 0, lastAttempt = -Infinity;
    return {
      get enabled() { return enabled; },
      enable(value) { enabled = value === true; eligibleRuns = 0; },
      record(seconds, rewarded) { if (enabled && seconds >= 15 && !rewarded) { eligibleRuns++; return true; } return false; },
      undo() { eligibleRuns = Math.max(0, eligibleRuns-1); },
      take(seconds, rewarded, removed) {
        if (!enabled || removed || rewarded || seconds < 15 || eligibleRuns < 3 || now() - lastAttempt < 120000) return false;
        eligibleRuns = 0; lastAttempt = now(); return true;
      }
    };
  }
  const productPrefix = 'com.farhaaz.novastreak.localtest.';
  const coinProducts = Object.freeze({[productPrefix+'coins500']: 500, [productPrefix+'coins2500']: 2500});
  const permanentProducts = new Set([productPrefix+'noads', productPrefix+'premium']);
  function creditTestPurchase(wallet, transaction, commit) {
    const id = transaction?.id, amount = coinProducts[transaction?.productId];
    if (typeof id !== 'string' || !/^[0-9]{1,20}$/.test(id) || !Number.isSafeInteger(amount) || amount <= 0) return 'invalid';
    const ids = wallet.testPurchaseIDs || [];
    if (ids.includes(id)) return 'already';
    if (!Number.isSafeInteger(wallet.coins + amount)) return 'invalid';
    return commit(() => { wallet.coins += amount; wallet.testPurchaseIDs = [...ids, id]; }) === true ? 'credited' : 'save-failed';
  }
  function createTrialQueue() {
    let queued = null;
    return {
      queue(value) { if (queued) return false; queued = value; return true; },
      get pending() { return queued; },
      consume(endless) { if (!endless) return null; const value = queued; queued = null; return value; },
      clear() { queued = null; }
    };
  }
  function createTestAds(plugin) {
    let busy = false;
    let initialized = false;
    return {
      get busy() { return busy; },
      async run(kind = 'rewarded') {
        if (busy) return 'busy';
        busy = true;
        const listeners = [];
        let timer;
        try {
          let consent = await plugin.requestConsentInfo();
          if (consent?.status === 'REQUIRED' && consent.isConsentFormAvailable) consent = await plugin.showConsentForm();
          if (kind !== 'privacy' && consent?.canRequestAds !== true) return 'consent-blocked';
          if (kind === 'privacy') { await plugin.showPrivacyOptionsForm(); return 'privacy-updated'; }
          if (!initialized) {
            await plugin.initialize({ initializeForTesting: true, maxAdContentRating: 'General' });
            initialized = true;
          }
          if (kind === 'interstitial') {
            await plugin.prepareInterstitial({ adId: interstitialUnit, isTesting: true, npa: true });
            let resolve;
            const result = new Promise(r => { resolve = r; });
            listeners.push(await plugin.addListener('interstitialAdDismissed', () => resolve('dismissed')));
            listeners.push(await plugin.addListener('interstitialAdFailedToShow', () => resolve('unavailable')));
            await plugin.showInterstitial({ adId: interstitialUnit });
            // No automatic restart. If callbacks are missing, unblock the results only.
            timer = setTimeout(() => resolve('unavailable'), 120000);
            return await result;
          }
          await plugin.prepareRewardVideoAd({ adId: demoUnit, isTesting: true, npa: true });
          const reward = await plugin.showRewardVideoAd();
          return typeof reward?.amount === 'number' && reward.amount > 0 ? 'earned' : 'invalid-reward';
        } catch (err) {
          return err?.code === 'REWARDED_AD_CANCELLED' ? 'cancelled' : 'unavailable';
        } finally {
          clearTimeout(timer);
          for (const listener of listeners) { try { await listener.remove(); } catch {} }
          busy = false;
        }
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
    module.exports = { createTestAds, createRunLedger, createInterstitialPolicy, createTrialQueue, creditTestPurchase, productPrefix, demoUnit, interstitialUnit };
    return;
  }
  if (window.Capacitor?.getPlatform?.() !== 'ios') return;
  const overlay = document.getElementById('overlay');
  const plugin = window.Capacitor?.Plugins?.AdMob;
  if (!overlay || !plugin) return;
  const controller = createTestAds(plugin);
  const ledger = createRunLedger(controller);
  const trial = createTrialQueue(), policy = createInterstitialPolicy();
  let countedRun = false;
  let activeTrial = null, removedAds = false, premiumOwned = false, premiumEquipped = false;
  let storeBusy = false;
  const premiumSkin = catalog.findIndex(item => item[0] === 'Black Diamond');
  const premiumTrail = trailCatalog.findIndex(item => item[0] === 'Cosmic Glitter');
  const rewardedThisRun = () => ['granted','earned'].includes(ledger.current.revive) || ['granted','earned'].includes(ledger.current.double) || !!activeTrial;
  const originalDrawPlayer = drawPlayer, originalDrawTrail = drawNeonTrail, originalTickTrail = tickTrail;
  const chosenSkin = () => activeTrial?.kind === 'skin' ? activeTrial.index : premiumOwned && premiumEquipped && premiumSkin >= 0 ? premiumSkin : null;
  const chosenTrail = () => activeTrial?.kind === 'trail' ? activeTrial.index : premiumOwned && premiumEquipped && premiumTrail >= 0 ? premiumTrail : null;
  drawPlayer = function () {
    const index = chosenSkin();
    if (index === null) return originalDrawPlayer();
    drawAvatar(ctx, playerX(), player.y, index);
  };
  tickTrail = function (dt) {
    if (chosenTrail() === null) return originalTickTrail(dt);
    for (const p of trailHistory) p.age += dt;
    while (trailHistory.length && trailHistory[0].age > TRAIL_LIFE) trailHistory.shift();
    trailSample += dt;
    if (trailSample >= TRAIL_SAMPLE || !trailHistory.length) {
      trailSample %= TRAIL_SAMPLE; trailHistory.push({ x: player.xRatio, age: 0 });
      if (trailHistory.length > 29) trailHistory.shift();
    }
  };
  drawNeonTrail = function () {
    const index = chosenTrail();
    if (index === null) return originalDrawTrail();
    const item = trailCatalog[index], length = Math.min(H * .23, 150);
    const points = [{ x: playerX(), y: player.y, age: 0 }, ...trailHistory.slice().reverse().map(p => ({ x: p.x * W, y: player.y + p.age / TRAIL_LIFE * length, age: p.age }))];
    strokeTrail(ctx, points, item[2], 1, item[3]);
  };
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
    const interstitial = addButton(section, policy.enabled ? 'TURN OFF TEST INTERSTITIALS' : 'ENABLE TEST INTERSTITIALS');
    interstitial.addEventListener('click', async () => {
      if (controller.busy || storeBusy) return;
      if (policy.enabled) policy.enable(false);
      else {
        // The local scheme must be active to confirm no permanent ad-removal purchase.
        if (!store) { status.textContent = 'Local test store unavailable; interstitials remain off.'; return; }
        let checked = false;
        await runStore(async () => { await refreshStore(); checked = true; });
        if (!checked) { status.textContent = 'Could not verify ad removal; interstitials remain off.'; return; }
        policy.enable(!removedAds);
      }
      interstitial.textContent = policy.enabled ? 'TURN OFF TEST INTERSTITIALS' : 'ENABLE TEST INTERSTITIALS';
      status.textContent = removedAds ? 'Forced adverts removed by test purchase.' : 'Test interstitials ' + (policy.enabled ? 'on: 3 eligible runs, 15 seconds minimum, 2-minute cooldown.' : 'off.');
    });
    const privacy = addButton(section, 'ADVERTISING PRIVACY OPTIONS');
    privacy.addEventListener('click', async () => {
      if (controller.busy) return;
      privacy.disabled = true;
      const result = await controller.run('privacy');
      status.textContent = result === 'privacy-updated' ? 'Advertising privacy options updated.' : 'Privacy form unavailable. No change made.';
      privacy.disabled = false;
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
      state = 'playing'; finaliseRun(true);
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
    if (controller.busy || storeBusy) return false;
    const ok = originalReset.apply(this, args);
    if (ok) {
      ledger.reset(); countedRun = false;
      activeTrial = trial.consume(!levelRun);
      if (activeTrial?.kind === 'shield') {
        shield = Math.max(shield, activeTrial.seconds); updateRunTools();
      }
    }
    return ok;
  };
  const originalGameOver = gameOver;
  function finaliseRun(collision) {
    const wasPlaying = state === 'playing', endless = !levelRun;
    const result = originalGameOver(collision);
    if (wasPlaying && endless && state === 'over') countedRun = policy.record(elapsed, rewardedThisRun());
    return result;
  }
  gameOver = function (collision = false) {
    const run = ledger.current;
    if (!collision || levelRun || state !== 'playing' || runFinalised || run.revive !== 'ready' || !ensureProfileReady()) {
      return finaliseRun(collision);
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
        if (countedRun) { policy.undo(); countedRun = false; }
        queueReward(amount); presentReward();
      } else {
        status.textContent = messages[result] || 'No reward received.';
        if (result === 'save-failed') btn.textContent = 'RETRY SAVE · NO AD';
        if (result === 'already') btn.disabled = true;
      }
    });
  }
  function mountTrial() {
    if (state !== 'menu') return;
    const panel = overlay.querySelector('.panel');
    if (!panel || panel.querySelector('#nova-trial')) return;
    const home = !page, skinPage = page === 'shop', trailPage = page === 'trails';
    if (!home && !skinPage && !trailPage && page !== 'powers') return;
    const section = document.createElement('section'); section.id = 'nova-trial'; section.className = 'guideItem';
    const pending = trial.pending;
    if (pending) {
      addText(section, 'p', 'Ready for your next Endless run: ' + pending.label + '. Campaign runs do not consume it.');
      addButton(section, 'CANCEL TRIAL').addEventListener('click', () => { trial.clear(); section.remove(); mountTrial(); });
    } else {
      const index = skinPage ? selection : trailSelection;
      const item = skinPage ? catalog[index] : trailPage ? trailCatalog[index] : null;
      const owned = skinPage ? profile.owned.includes(index) : trailPage ? profile.ownedTrails.includes(index) : false;
      if ((skinPage || trailPage) && (!item || item[1] === null || owned)) return;
      const offer = skinPage || trailPage ? {kind: skinPage ? 'skin' : 'trail', index, label: item[0] + ' (one run)'} : {kind: 'shield', seconds: 5, label: '5-second starting shield'};
      addText(section, 'p', 'Optional test reward · ' + offer.label + ' for your next Endless run. No permanent unlock.');
      const btn = addButton(section, 'WATCH TEST AD');
      const status = addText(section, 'p', ''); status.setAttribute('role', 'status');
      btn.addEventListener('click', async () => {
        if (controller.busy || storeBusy || trial.pending || state !== 'menu') return;
        btn.disabled = true;
        const result = await controller.run();
        if (result === 'earned' && state === 'menu' && section.isConnected) {
          trial.queue(offer); section.remove(); mountTrial();
        } else { status.textContent = messages[result] || 'No reward received.'; btn.disabled = false; }
      });
    }
    if (home) document.getElementById('startButton')?.parentElement?.after(section);
    else (panel.querySelector('.shopAction') || panel.querySelector('h2'))?.after(section);
  }
  overlay.addEventListener('click', async event => {
    if (controller.busy || storeBusy) { event.preventDefault(); event.stopImmediatePropagation(); return; }
    if (!event.target.closest('#restartButton') || state !== 'over' || levelRun) return;
    if (!policy.take(elapsed, rewardedThisRun(), removedAds)) return;
    event.preventDefault(); event.stopImmediatePropagation();
    const btn = event.target.closest('#restartButton');
    btn.disabled = true;
    await controller.run('interstitial');
    if (btn.isConnected) { btn.disabled = false; btn.textContent = 'TRY AGAIN'; }
    // Never restart behind the full-screen advert.
  }, true);
  const store = window.Capacitor?.Plugins?.NovaLocalStore;
  let storeSnapshot = null;
  let storeNotice = '';
  async function deliver(transaction, entitlements) {
    if (coinProducts[transaction?.productId]) {
      if (!ensureProfileReady()) return false;
      const outcome = creditTestPurchase(profile, transaction, commitProfileTransaction);
      if (outcome !== 'already' && outcome !== 'credited') return false;
    } else if (!permanentProducts.has(transaction?.productId) || !entitlements.includes(transaction.productId)) return false;
    // Finish only after credit is committed (or existing delivery verified).
    await store.finish({id: transaction.id});
    return true;
  }
  async function refreshStore(restore = false) {
    const data = await (restore ? store.restore() : store.refresh());
    if (!Array.isArray(data?.products) || !Array.isArray(data?.entitlements) || !Array.isArray(data?.unfinished)) throw Error('Invalid test catalog');
    removedAds = data.entitlements.includes(productPrefix+'noads');
    premiumOwned = data.entitlements.includes(productPrefix+'premium');
    if (!premiumOwned) premiumEquipped = false;
    if (removedAds) policy.enable(false);
    storeSnapshot = data;
    let incomplete = false;
    for (const transaction of data.unfinished) {
      try { if (!await deliver(transaction, data.entitlements)) incomplete = true; }
      catch { incomplete = true; }
    }
    return incomplete;
  }
  function renderTestStore(section) {
    const old = section.querySelector('.nova-store-content');
    if (old) old.remove();
    const content = document.createElement('div'); content.className = 'nova-store-content';
    section.append(content);
    addText(content, 'p', 'Test wallet: '+profile.coins+' coins');
    if (storeSnapshot) {
      for (const item of storeSnapshot.products) {
        if (!coinProducts[item.id] && !permanentProducts.has(item.id)) continue;
        const purchased = storeSnapshot.entitlements.includes(item.id);
        const btn = addButton(content, purchased ? item.name+' · OWNED' : item.name+' · '+item.price);
        btn.disabled = purchased || storeBusy;
        btn.addEventListener('click', () => runStore(async () => {
          const response = await store.buy({productId:item.id});
          if (response?.status === 'pending') { storeNotice = 'Test purchase pending; refresh later.'; return; }
          if (response?.status === 'cancelled') { storeNotice = 'Test purchase cancelled. Nothing awarded.'; return; }
          if (response?.status !== 'verified') throw Error('Unverified test purchase');
          // Native refresh includes verified unfinished transactions, including the just-completed one.
          const incomplete = await refreshStore();
          storeNotice = incomplete ? 'Some delivery remains pending. Refresh to retry without another purchase.' : 'Verified local test purchase processed.';
        }));
      }
      if (!storeSnapshot.products.length) addText(content, 'p', 'No local products loaded. Verify the Nova-Local-Test scheme in Xcode.');
      if (premiumOwned) addButton(content, premiumEquipped ? 'UNEQUIP PREMIUM SET' : 'EQUIP PREMIUM SET').addEventListener('click', () => {
        premiumEquipped = !premiumEquipped; renderTestStore(section);
      });
      if (removedAds) addText(content, 'p', 'Forced adverts removed. Optional rewarded adverts remain.');
    }
    addButton(content, 'REFRESH LOCAL TEST STORE').addEventListener('click', () => runStore(async () => {
      const pending = await refreshStore(); storeNotice = pending ? 'Pending delivery; retry refresh.' : 'Local test store refreshed.';
    }));
    addButton(content, 'RESTORE TEST PURCHASES').addEventListener('click', () => runStore(async () => {
      const pending = await refreshStore(true);
      storeNotice = pending ? 'Some delivery still pending.' : storeSnapshot.entitlements.length ? 'Eligible permanent test purchases restored.' : 'No permanent test purchases to restore.';
    }));
    addText(content, 'p', storeNotice).setAttribute('role','status');
  }
  async function runStore(operation) {
    if (!store || storeBusy || controller.busy || state !== 'menu') return;
    storeBusy = true;
    const controls = [...overlay.querySelectorAll('button')].map(b => [b,b.disabled]);
    for (const [b] of controls) b.disabled = true;
    try { await operation(); }
    catch { policy.enable(false); storeNotice = 'Local test store unavailable or transaction interrupted. Check Xcode configuration and refresh.'; }
    finally {
      storeBusy = false;
      for (const [b, disabled] of controls) if (b.isConnected) b.disabled = disabled;
      const panel = overlay.querySelector('#nova-store'); if (panel) renderTestStore(panel);
      const wallet = overlay.querySelector('#walletAmount'); if (wallet) wallet.textContent = numberLabel(profile.coins);
    }
  }
  function mountStore() {
    if (!store || state !== 'menu' || page !== 'settings' || overlay.querySelector('#nova-store')) return;
    const section = document.createElement('section'); section.id = 'nova-store'; section.className = 'guideItem';
    addText(section, 'strong', 'Local StoreKit test shop');
    addText(section, 'p', 'Xcode local test only. No real charges; do not use production product IDs. Prices are provisional test values.');
    overlay.querySelector('.panel')?.append(section);
    renderTestStore(section);
  }
  // Refresh entitlements on return to the app only in the local test scheme.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && storeSnapshot && state === 'menu' && !storeBusy && !controller.busy) void runStore(async () => { await refreshStore(); });
  });

  function mountAll() { mount(); mountDouble(); mountTrial(); mountStore(); }
  new MutationObserver(mountAll).observe(overlay, { childList: true, subtree: true });
  mountAll();
})();
