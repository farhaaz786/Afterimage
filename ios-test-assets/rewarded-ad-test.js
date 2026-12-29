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
  const shopCatalog = [
    {id:productPrefix+'coins500', title:'500 Coins', type:'coins', amount:500, description:'Add 500 coins to your wallet.'},
    {id:productPrefix+'coins2500', title:'2,500 Coins', type:'coins', amount:2500, description:'Add 2,500 coins to your wallet.'},
    {id:productPrefix+'premium', title:'Diamond set', type:'premium', description:'Black Diamond character + Cosmic Glitter trail.'},
    {id:productPrefix+'noads', title:'No ads between runs', type:'noads', description:'Reward ads are optional.'}
  ];
  function shopOffers(products) {
    if (!Array.isArray(products)) return [];
    return shopCatalog.flatMap(offer => {
      const product = products.find(p => p?.id === offer.id && typeof p.price === 'string' && p.price.trim());
      return product ? [{...offer, price:product.price}] : [];
    });
  }
  function levelMapPosition(offset) {
    if(!Number.isInteger(offset)||offset<0||offset>=15)return null;
    const row=Math.floor(offset/3), col=offset%3;
    return {row:row+1,col:(row%2?2-col:col)+1,link:offset===14?'none':col===2?'down':row%2?'left':'right'};
  }
  function creditTestPurchase(wallet, transaction, commit) {
    const id = transaction?.id, amount = coinProducts[transaction?.productId];
    if (typeof id !== 'string' || !/^[0-9]{1,20}$/.test(id) || !Number.isSafeInteger(amount) || amount <= 0) return 'invalid';
    const ids = wallet.testPurchaseIDs || [];
    if (ids.includes(id)) return 'already';
    if (!Number.isSafeInteger(wallet.coins + amount)) return 'invalid';
    return commit(() => { wallet.coins += amount; wallet.testPurchaseIDs = [...ids, id]; }) === true ? 'credited' : 'save-failed';
  }
  // Capacitor's injected iOS bridge may return a listener handle synchronously,
  // whereas the web/core API can return a Promise. Neither failure may stop UI mounting.
  function subscribeStoreUpdates(store, callback) {
    try {
      const handle = store?.addListener?.('localStoreChanged', callback);
      Promise.resolve(handle).catch(() => {});
    } catch {}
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
          // Fail closed if the bridge reports unresolved, unknown or missing consent,
          // even if a stale SDK canRequestAds flag is true. A resolved UMP status
          // is not a tracking authorization or a substitute for production compliance.
          if (kind !== 'privacy' && (consent?.canRequestAds !== true ||
              !['OBTAINED', 'NOT_REQUIRED'].includes(consent?.status))) return 'consent-blocked';
          if (kind === 'privacy') { await plugin.showPrivacyOptionsForm(); return 'privacy-updated'; }
          if (!initialized) {
            await plugin.initialize({ initializeForTesting: true, maxAdContentRating: 'General' });
            initialized = true;
          }
          if (kind === 'interstitial') {
            // The native plugin substitutes its own (Android) demo unit when isTesting=true.
            // Use Google's explicit iOS demo unit instead; this is still a test advert.
            const loaded = await plugin.prepareInterstitial({ adId: interstitialUnit, isTesting: false, npa: true });
            if (loaded?.adUnitId !== interstitialUnit) return 'unavailable';
            let resolve;
            const result = new Promise(r => { resolve = r; });
            listeners.push(await plugin.addListener('interstitialAdDismissed', () => resolve('dismissed')));
            listeners.push(await plugin.addListener('interstitialAdFailedToShow', () => resolve('unavailable')));
            await plugin.showInterstitial({ adId: interstitialUnit });
            // No automatic restart. If callbacks are missing, unblock the results only.
            timer = setTimeout(() => resolve('unavailable'), 120000);
            return await result;
          }
          const loaded = await plugin.prepareRewardVideoAd({ adId: demoUnit, isTesting: true, npa: true });
          if (loaded?.adUnitId !== demoUnit) return 'unavailable';
          // This SDK resolves the reward promise before the full-screen ad closes.
          // Require both the verified native reward callback and dismissal.
          let close;
          const closed = new Promise(resolve => { close = resolve; });
          listeners.push(await plugin.addListener('onRewardedVideoAdDismissed', () => close('dismissed')));
          listeners.push(await plugin.addListener('onRewardedVideoAdFailedToShow', () => close('unavailable')));
          const timeout = new Promise(resolve => { timer = setTimeout(() => resolve('unavailable'), 120000); });
          return await Promise.race([
            timeout,
            Promise.all([plugin.showRewardVideoAd({ adId: demoUnit }), closed]).then(([reward, result]) =>
              result === 'dismissed' && Number.isFinite(reward?.amount) && reward.amount > 0 ? 'earned' : 'invalid-reward')
          ]);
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
  // Scale hazard variety with the existing wave-based difficulty curve.
  // These values describe complexity relative to the number of encounters,
  // never wall-clock time. The gradual weighting avoids forced sequences.
  const endlessIntroductions = Object.freeze({
    triangle:0, spinner:2, twister:3, zigzag:4, wall:6, pair:7,
    mixed:9, switchback:10, sweepgate:11, minefield:12,
    bladebank:14, cascade:15, gauntlet:17, trigate:18,
    laserSweep:20, closingGate:21, orbitalBlades:23, pulseMine:24,
    crossfire:25, splittingShards:27, phantomTrail:28, projectileLock:30
  });
  function pacedEndlessWeights(patterns, weights, waves) {
    const progress=Number.isFinite(waves)?Math.max(0,waves):0;
    return patterns.map((pattern,i)=>{
      if(pattern==='triangle')return weights[i];
      const introduction=endlessIntroductions[pattern]??32;
      const t=Math.max(0,Math.min(1,(progress-introduction)/8));
      return weights[i]*t*t*(3-2*t);
    });
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { pacedEndlessWeights, endlessIntroductions, createTestAds, createRunLedger, createInterstitialPolicy, createTrialQueue, subscribeStoreUpdates, creditTestPurchase, shopOffers, levelMapPosition, productPrefix, demoUnit, interstitialUnit };
    return;
  }
  if (window.Capacitor?.getPlatform?.() !== 'ios') return;
  const overlay = document.getElementById('overlay');
  // Native lifecycle notifications cover system overlays that do not change
  // document.hidden. Regaining focus must never automatically resume a run.
  let nativeSceneInactive = false;
  function pauseForInterruption() {
    if (state === 'playing') pauseGame();
    else if (state === 'paused' && page === 'revive-countdown') showPausePanel();
  }
  function sceneInactive() {
    nativeSceneInactive = true;
    pauseForInterruption();
  }
  function sceneActive() {
    nativeSceneInactive = false;
  }
  window.addEventListener('novaSceneInactive', sceneInactive);
  window.addEventListener('novaSceneActive', sceneActive);
  window.addEventListener('blur', pauseForInterruption);
  const originalResume = resumeGame;
  resumeGame = function (...args) {
    if (nativeSceneInactive || document.hidden) return false;
    return originalResume.apply(this, args);
  };
  const plugin = window.Capacitor?.Plugins?.AdMob;
  if (!overlay || !plugin) return;
  const originalPatternWeights=patternWeights;
  patternWeights=function(){
    const weights=originalPatternWeights();
    return levelRun?weights:pacedEndlessWeights(PATTERNS,weights,spawnedWaves);
  };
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
    const section = document.createElement('details');
    section.id = 'nova-ad-test';
    section.className = 'guideItem';
    const heading = document.createElement('summary');
    heading.textContent = 'Developer ad test';
    const description = document.createElement('p');
    description.textContent = 'Test ads only. Online and consent required; Google may process device or diagnostic data. No charges or test-button rewards.';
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
    const interstitial = addButton(section, policy.enabled ? 'TURN OFF TEST BREAK ADS' : 'ENABLE TEST BREAK ADS');
    interstitial.addEventListener('click', async () => {
      if (controller.busy || storeBusy) return;
      if (policy.enabled) policy.enable(false);
      else {
        // The local scheme must be active to confirm no permanent ad-removal purchase.
        if (!store) { status.textContent = 'Local test store unavailable; ads stay off.'; return; }
        let checked = false;
        await runStore(async () => { await refreshStore(); checked = true; });
        if (!checked) { status.textContent = 'Could not verify ad removal; ads stay off.'; return; }
        policy.enable(!removedAds);
      }
      interstitial.textContent = policy.enabled ? 'TURN OFF TEST BREAK ADS' : 'ENABLE TEST BREAK ADS';
      status.textContent = removedAds ? 'No ads between runs.' : 'Test break ads ' + (policy.enabled ? 'on: 3 eligible runs, 15 seconds minimum, 2-minute cooldown.' : 'off.');
    });
    const demo = addButton(section, 'WATCH TEST BREAK AD');
    demo.addEventListener('click', async () => {
      if (controller.busy || storeBusy) return;
      demo.disabled = true;
      status.textContent = 'Checking consent and loading full-screen demo advert…';
      const result = await controller.run('interstitial');
      status.textContent = result === 'dismissed' ? 'Test break ad dismissed. No reward granted.' : (messages[result] || 'Test break ad unavailable.');
      demo.disabled = false;
    });
    const privacy = addButton(section, 'ADVERTISING PRIVACY OPTIONS');
    privacy.addEventListener('click', async () => {
      if (controller.busy) return;
      privacy.disabled = true;
      const result = await controller.run('privacy');
      status.textContent = result === 'privacy-updated' ? 'Advertising privacy options updated.' : 'Privacy form unavailable. No change made.';
      privacy.disabled = false;
    });
    section.append(heading, description, button, interstitial, demo, privacy, status); panel.append(section);
  }
  function addText(parent, tag, value) {
    const el = document.createElement(tag); el.textContent = value; parent.append(el); return el;
  }
  function addButton(parent, value) {
    const el = addText(parent, 'button', value); el.type = 'button'; el.className = 'wide'; return el;
  }
  function startReviveCountdown(run) {
    overlay.replaceChildren();
    const panel=document.createElement('div');panel.className='panel nova-countdown';
    addText(panel,'h1','Get ready');
    const counter=addText(panel,'div','3');counter.className='nova-count-number';counter.setAttribute('aria-live','polite');
    addText(panel,'p','Shield ready');
    overlay.append(panel);overlay.classList.remove('hidden');overlay.scrollTop=0;
    page='revive-countdown';
    let timer, remaining=3;
    const current=()=>state==='paused'&&page==='revive-countdown'&&ledger.current===run&&panel.isConnected;
    const inactive=()=>document.hidden||nativeSceneInactive;
    const stop=()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('novaSceneActive',visibility);window.removeEventListener('novaSceneInactive',visibility);};
    function tick(){
      if(!current()){stop();return;}
      if(inactive())return;
      remaining--;
      if(remaining>0){counter.textContent=String(remaining);timer=setTimeout(tick,1000);return;}
      stop();
      if(!resumeGame()&&current())showPausePanel();
    }
    function visibility(){
      clearTimeout(timer);
      if(!current()){stop();return;}
      remaining=3;counter.textContent='3';
      if(!inactive())timer=setTimeout(tick,1000);
    }
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('novaSceneActive',visibility);
    window.addEventListener('novaSceneInactive',visibility);
    if(!inactive())timer=setTimeout(tick,1000);
  }
  function renderRevive(run) {
    overlay.replaceChildren();
    const panel = document.createElement('div'); panel.className = 'panel nova-revive';
    addText(panel, 'h1', 'Second chance?');
    const icon=addText(panel,'div','✦');icon.className='nova-revive-icon';icon.setAttribute('aria-hidden','true');
    addText(panel, 'p', 'Keep going with a 3s shield.');
    const ad = addButton(panel, 'Watch ad · Revive');
    const end = addButton(panel, 'End run'); end.classList.add('secondary');
    addText(panel,'small','Test ad · Once per run · Online only');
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
      status.textContent = 'Loading ad…';
      const result = await ledger.claim(run, 'revive', eligible, () => {
        if (!ensureProfileReady()) return false;
        rewindUnfinishedWaves();
        shield = Math.max(shield, 3); spawnTimer = Math.max(spawnTimer, .75);
        deathFx = null; clearMovementInput(); player.targetXRatio = player.xRatio;
        state = 'paused'; page = 'pause'; lastTime = 0; updateRunTools();
        return true;
      });
      if (result === 'granted') {
        // Start only after the verified ad reward and close; all gameplay stays frozen.
        startReviveCountdown(run);
        return;
      }
      if (!eligible()) return;
      status.textContent = messages[result] || 'No reward received.';
      ad.textContent = result === 'save-failed' ? 'Retry revive' : 'Watch ad · Revive';
      ad.disabled = end.disabled = false;
    });
  }
  const originalReset = resetGame;
  resetGame = function (...args) {
    if (controller.busy || storeBusy || nativeSceneInactive || document.hidden) return false;
    const ok = originalReset.apply(this, args);
    if (ok) {
      ledger.reset(); countedRun = false;
      activeTrial = trial.consume(!levelRun);
      if (activeTrial?.kind === 'magnet') collectDrop({kind:'magnet'}, 'trial');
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
    const btn = addButton(section, 'Double coins · +' + amount);
    addText(section,'small','Test ad · Optional');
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
      addText(section, 'p', 'Ready for Endless: ' + pending.label);
      addButton(section, 'Cancel').addEventListener('click', () => { trial.clear(); section.remove(); mountTrial(); });
    } else {
      const index = skinPage ? selection : trailSelection;
      const item = skinPage ? catalog[index] : trailPage ? trailCatalog[index] : null;
      const owned = skinPage ? profile.owned.includes(index) : trailPage ? profile.ownedTrails.includes(index) : false;
      if ((skinPage || trailPage) && (!item || item[1] === null || owned)) return;
      const offer = skinPage || trailPage ? {kind: skinPage ? 'skin' : 'trail', index, label: item[0] + ' (one run)'} : {kind: 'magnet', label: '30s Magnet'};
      const btn = addButton(section, (skinPage||trailPage?'Try for one run':'Watch ad · 30s Magnet'));
      addText(section,'small',(skinPage||trailPage?'Next Endless run':'Next Endless run')+' · Test ad');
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
    else (panel.querySelector('.shopAction') || panel.querySelector('#nova-power-grid') || panel.querySelector('h2'))?.after(section);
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
  let storeRefreshPending = false;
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
  // Native-only purchase presentation. The original game's web Locker is unchanged.
  const style = document.createElement('style');
  style.textContent = `
    .nova-four-tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}
    .nova-four-tabs button{min-width:0;font-size:clamp(10px,2.9vw,14px);letter-spacing:0;padding:12px 2px;white-space:nowrap}
    .nova-store-content{text-align:left}
    .nova-store-title{font-size:17px;margin:19px 0 8px;color:#e0f6ff}
    .nova-store-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
    .nova-product{display:flex;flex-direction:column;gap:6px;min-width:0;padding:9px;border:1px solid #29465b;border-radius:15px;background:linear-gradient(155deg,#122a3c,#0a1524 72%);overflow:hidden}
    .nova-product h3{font-size:16px;margin:0;text-align:left;color:#e7f7ff;line-height:1.23;letter-spacing:0}
    .nova-product p{font-size:12px;color:#b4d6e5;margin:0 0 4px;line-height:1.35;flex:1}
    .nova-product canvas{display:block;width:100%;height:auto;aspect-ratio:16/10;border-radius:9px;background:radial-gradient(ellipse at center,#193750 0%,#0a1421 75%)}
    .nova-product.coins canvas{background:radial-gradient(ellipse at center,#45361b 0%,#101b29 72%)}
    .nova-product.premium canvas{background:radial-gradient(ellipse at center,#392b4e 0%,#101b29 72%)}
    .nova-product .nova-price{width:100%;margin-top:auto;min-height:43px;padding:9px 4px;font-size:14px;letter-spacing:0;border-radius:10px}
    .nova-product .nova-price:active:not(:disabled){transform:scale(.97)}
    .nova-product .nova-price:disabled{opacity:.6}
    .nova-store-note{color:#aac7d7;font-size:12px;line-height:1.45;margin:9px 0}
    .nova-store-tools{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}
    .nova-store-tools button{flex:1;min-height:42px;padding:8px 5px;font-size:12px;letter-spacing:0}
    .nova-store-status{min-height:20px;color:#b7e8ee;font-size:13px;line-height:1.4}
    @media(prefers-reduced-motion:reduce){.nova-product .nova-price:active{transform:none}}
    .nova-revive h1{letter-spacing:2px;font-size:clamp(22px,6.8vw,33px)}
    .nova-revive-icon{font-size:67px;color:#85efff;text-shadow:0 0 28px #54cfff;margin:12px 0}
    .nova-revive small{display:block;font-size:11px;color:#8ca9b9;margin-top:8px}
    .nova-revive .secondary{background:#0d2031;color:#bfefff;box-shadow:none}
    .nova-home #homeAvatar{width:100px;height:84px}
    .nova-home .homeBrand{font-size:clamp(27px,8vw,35px);margin:5px 0;letter-spacing:2px}
    .nova-home .homeTag{display:none}
    .nova-home .modeButtons{margin:10px 0}
    .nova-home .modeButtons button{min-height:58px}
    .nova-home .rankCard{padding:8px;margin:8px 0}
    .nova-home .rankCard small{display:none}
    .nova-home .rankCard progress{margin-top:4px}
    .nova-home .nova-home-nav{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:8px 0}
    .nova-home .nova-home-nav button{font-size:12px;letter-spacing:0;min-height:48px;padding:7px 3px;background:#0f2132;border-color:#294b60;color:#c9e7f2;box-shadow:none}
    #nova-trial{padding:8px;margin:7px 0;text-align:center}
    #nova-trial button{font-size:12px;letter-spacing:0;padding:9px 4px;margin:0;min-height:42px}
    #nova-trial small{font-size:11px;color:#bbd5e0}
    #nova-trial p:empty{display:none}
    .nova-map{position:relative;text-align:center}
    .nova-chapters{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px;margin:8px 0 12px}
    .nova-chapters button{padding:8px 3px;min-height:40px;font-size:13px;background:#0e2031;color:#b9d6e2;border-color:#2a475c;box-shadow:none;letter-spacing:0}
    .nova-chapters button.current{color:var(--chapter,#70eaff);border-color:var(--chapter,#70eaff)}
    .nova-map-header{margin:5px 0 10px;display:flex;justify-content:space-between;align-items:center;color:#c9dfea;font-size:12px;gap:5px}
    .nova-map-header strong{color:var(--chapter,#70eaff);font-size:14px;text-align:left}
    .nova-map-path{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:repeat(5,68px);gap:6px 0;isolation:isolate;margin:0 4px}
    .nova-map-cell{display:flex;align-items:center;justify-content:center;position:relative}
    .nova-map-cell::after{content:'';position:absolute;z-index:-1;background:#263b50;border-radius:4px}
    .nova-map-cell.link-right::after{height:3px;width:100%;left:50%;top:50%}
    .nova-map-cell.link-left::after{height:3px;width:100%;right:50%;top:50%}
    .nova-map-cell.link-down::after{width:3px;height:calc(100% + 6px);left:50%;top:50%}
    .nova-map-cell.cleared::after{background:var(--chapter,#70eaff)}
    .nova-map-cell button{width:58px;height:58px;border:2px solid #34495c;border-radius:22px;background:#0d1c2b;color:#a4c3d4;box-shadow:none;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:3px;letter-spacing:0;gap:0;position:relative}
    .nova-map-cell button strong{font-size:19px;line-height:1.1}
    .nova-map-cell button small{font-size:10px;letter-spacing:0;color:#a7becc;line-height:1}
    .nova-map-cell button.cleared{border-color:var(--chapter,#70eaff);color:#e5faff}
    .nova-map-cell button.current{border-color:#6deaff;background:#16455b;color:#fff;box-shadow:0 0 15px #70eaff44}
    .nova-map-cell button.boss{border-radius:15px;border-color:#c997ef}
    .nova-map-cell button:disabled{opacity:1;color:#728b9c;background:#101925;border-color:#253646}
    .nova-map-cell button .node-stars{font-size:11px;color:#f9d06b;letter-spacing:0;line-height:1.1}
    .nova-map-detail{border:1px solid #2d495b;border-radius:12px;background:#102131;text-align:left;padding:10px;margin:8px 0}
    .nova-map-detail h3{margin:0 0 3px;font-size:15px;color:#e9faff}
    .nova-map-detail p{margin:3px 0;font-size:12px;color:#b1cbd9}
    .nova-map-detail button{margin-top:8px;padding:9px 4px;font-size:14px;letter-spacing:0;width:100%}
    .nova-map-detail details{font-size:12px;color:#b6d2e0;margin-top:7px}
    .nova-power-switch{display:flex;gap:6px;margin:8px 0}
    .nova-power-switch button{flex:1;background:#0d2031;color:#b6d4e4;box-shadow:none;letter-spacing:0;padding:10px 4px;font-size:14px}
    .nova-power-switch button.current{border-color:#70eaff;color:#70eaff}
    .nova-power-card .nova-power-icon{display:grid;place-items:center;height:70px;font-size:40px;font-weight:bold;line-height:1;color:var(--ink);background:radial-gradient(ellipse,#274760 0%,#0c1a2b 74%);border-radius:9px;text-shadow:0 0 14px var(--ink)}
    .nova-power-card h3{font-size:14px}
    .nova-power-card .nova-price{font-size:13px}
    .nova-power-card .nova-stock{font-size:12px;color:#ffda70;font-weight:bold;margin:2px 0}
    .nova-power-grid{margin-top:10px}
    .nova-result{padding:4px 0;margin:0 auto}
    .nova-result h1{font-size:clamp(25px,7vw,34px);letter-spacing:1.5px;margin:8px 0}
    .nova-result .nova-result-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
    .nova-result .nova-result-head button{width:auto;min-width:84px;padding:10px 12px;font-size:13px;letter-spacing:0;box-shadow:none;background:#102638;color:#bfefff}
    .nova-result .nova-result-head .wallet{font-size:14px;margin:0;color:#ffd56e}
    .nova-result .resultHero{padding:12px 9px;margin:6px 0 12px}
    .nova-result .nova-result-stats{display:flex;justify-content:space-around;gap:6px;margin-top:9px;color:#c2deeb;font-size:13px}
    .nova-result .nova-result-stats strong{display:block;font-size:18px;color:#e6faff}
    .nova-result .resultActions{gap:7px;margin:7px 0}
    .nova-result .resultActions button{padding:11px 4px;letter-spacing:.04em;font-size:14px}
    .nova-result #nova-double-test{margin:8px 0;padding:8px}
    .nova-result #nova-double-test button{font-size:13px;letter-spacing:0;margin:0}
    .nova-result #nova-double-test small{display:block;text-align:center;color:#aec9d6;font-size:11px}
    .nova-result #nova-double-test p:empty{display:none}
    .nova-result details{text-align:left;border:1px solid #29495a;border-radius:10px;background:#0b1b29;padding:10px;margin:7px 0;font-size:13px;color:#b5d4e0}
    .nova-result details summary{cursor:pointer;font-weight:700}
    .nova-result details .resultActions button{font-size:12px}
    .nova-result .runProgress,.nova-result .nextRunGoal{margin:8px 0;font-size:12px}
    .nova-result .mini{font-size:12px}
    @media(max-height:700px){.nova-map-path{grid-template-rows:repeat(5,57px)}.nova-map-cell button{height:51px;width:51px}.nova-map-cell.link-down::after{height:calc(100% + 6px)}}

    /* A single compact, phone-first arcade theme. No negative margins or clipped headers. */
    body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
    #overlay{padding:max(10px,env(safe-area-inset-top)) 14px max(14px,env(safe-area-inset-bottom));background:radial-gradient(ellipse at 50% 15%,#102c40c9,#050a13f2 72%);scroll-padding-top:64px;}
    #overlay .panel{max-width:410px;margin:0 auto;padding-bottom:12px;}
    #overlay:has(.nova-home,.nova-revive,.nova-countdown,.nova-result) .panel{margin:auto}
    #overlay .top{position:sticky;top:0;margin:0 0 12px;padding:4px 2px 9px;border-radius:0;background:#0b1826f5;box-shadow:0 5px 10px #050a1355;gap:8px}
    #overlay .top button{min-height:44px;padding:8px 13px;background:#152a3c;border-color:#345267;font-size:14px;letter-spacing:0}
    #overlay .top strong{font-size:15px;white-space:nowrap}
    #overlay h2{font-size:25px;letter-spacing:-.45px;margin:10px 0 14px}
    #overlay h1{letter-spacing:-.5px}
    #overlay button{letter-spacing:0;min-height:44px;box-shadow:none;touch-action:manipulation}
    #overlay button:not(.tile):not(.current):not(:disabled):active{transform:scale(.97)}
    #overlay button:focus-visible,#overlay summary:focus-visible{outline:2px solid #b3fbff;outline-offset:3px}
    #overlay .shopTabs{gap:5px;position:relative;margin:0 0 10px}
    #overlay .shopTabs button{font-size:clamp(10px,3vw,13px);min-width:0;white-space:normal;padding:7px 3px;border-radius:11px;background:#0b1928;color:#c7dceb}
    #overlay .shopTabs button.current{background:#174355;border-color:#5bddef;color:#a5faff}
    .nova-home-header{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px}
    .nova-home .nova-home-header .rankCard{flex:1;padding:6px 0;margin:0;border:0;background:none}
    .nova-home .nova-home-header .rankTop strong{font-size:14px}
    .nova-home .nova-home-header .rankTop span{font-size:11px}
    .nova-home .nova-home-header .wallet{white-space:nowrap;margin:0;border:1px solid #745d2f;background:#261e17;padding:9px 12px;border-radius:22px;font-size:14px}
    .nova-home #homeAvatar{width:124px;height:100px;margin:5px auto 0;filter:drop-shadow(0 0 20px #57d7fc22)}
    .nova-home .homeBrand{font-size:clamp(30px,9vw,40px);font-weight:900;letter-spacing:.04em!important;line-height:1.08;margin:4px 0 14px;color:#edfcff;text-shadow:0 0 28px #28cbff60}
    .nova-home .modeButtons{grid-template-columns:1fr;gap:9px;margin:14px 0 8px}
    .nova-home .modeButtons button{display:flex;justify-content:space-between;align-items:center;text-align:left;gap:5px;min-height:65px;padding:14px 17px;border-radius:18px;box-shadow:none}
    .nova-home .modeButtons strong{font-size:19px}
    .nova-home .modeButtons button span{font-size:12px;margin:0;white-space:nowrap}
    .nova-home #startButton{background:linear-gradient(112deg,#a1faff,#55cfe9);border-color:#9ff5fc;color:#071923}
    .nova-home .modeButtons .secondary{background:linear-gradient(115deg,#203b54,#14233b);color:#e1f5ff;border-color:#365c7c}
    .nova-home .best{margin:9px 0 13px;font-size:13px;letter-spacing:0;color:#aac4d6}
    .nova-home .nova-home-nav{gap:8px;margin-top:11px}
    .nova-home .nova-home-nav button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:62px;padding:7px 2px;font-size:12px;border-radius:14px;background:#101f31}
    .nova-nav-icon{font-size:21px;line-height:1.05;color:#7de7fe}
    .nova-home .nova-home-nav button[data-go="rewards"] .nova-nav-icon{color:#ffd47a}
    #nova-trial{border:1px solid #304762;background:#111d2d;border-radius:13px;margin:8px 0;padding:8px}
    #nova-trial button,#nova-double-test button{background:#172f42;color:#8bedfd;border-color:#3a6076;font-size:14px;min-height:44px}
    #nova-trial p,#nova-double-test p{font-size:12px}
    .nova-power-switch{background:#071321;border-radius:13px;padding:4px;gap:4px;margin:8px 0 10px}
    .nova-power-switch button{font-size:14px;border:0;min-height:44px;border-radius:10px}
    .nova-power-switch button.current{color:#a5faff;background:#23495b}
    .nova-power-grid{gap:9px;margin:0}
    .nova-power-card{padding:8px;gap:5px;background:radial-gradient(ellipse at 50% 0%,#233c52,#101b2d 66%);border:1px solid #344b62;border-radius:16px;overflow:hidden}
    .nova-power-card canvas.nova-power-icon{height:57px;width:100%;aspect-ratio:auto;object-fit:contain;background:transparent;border-radius:10px}
    .nova-power-info{text-align:center;min-width:0}
    .nova-power-card h3{font-size:15px;margin:0;text-align:center}
    .nova-power-card p{font-size:12px;color:#c2d6e6;margin:3px 0}
    .nova-power-card .nova-stock{display:block;font-size:12px;color:#ffd67a;margin:2px 0}
    .nova-power-card .nova-price{font-size:13px;min-height:44px;margin-top:3px;background:#7ce7f7;border:0;color:#0b1a25;padding:7px 3px}
    .nova-power-card.nova-power-wide{grid-column:1/-1;display:grid;grid-template-columns:minmax(56px,.75fr) minmax(0,1.2fr) minmax(85px,1fr);align-items:center;gap:6px;padding:9px}
    .nova-power-wide .nova-power-info{text-align:left}
    .nova-power-wide .nova-power-info h3{text-align:left}
    .nova-power-wide .nova-price{margin:0}
    .nova-power-wide canvas.nova-power-icon{height:52px}
    .nova-store-grid:not(.nova-power-grid){gap:10px}
    .nova-product:not(.nova-power-card){padding:9px;border-radius:17px;border-color:#314760}
    .nova-product:not(.nova-power-card) h3{font-size:15px}
    .nova-product:not(.nova-power-card) p{font-size:12px;line-height:1.4}
    .nova-product:not(.nova-power-card) .nova-price{background:#86eafa;color:#071824;border:0}
    .nova-product:not(.nova-power-card) .nova-price.secondary{background:#183447;color:#b3f0ff}
    .nova-store-status:empty{display:none}
    .nova-store-status{font-size:12px;margin:8px 0}
    .nova-map-path{grid-template-rows:repeat(5,61px);gap:6px 0}
    .nova-map-cell button{border-radius:50%;width:56px;height:56px;min-height:44px}
    .nova-map-cell button.boss{border-radius:17px}
    .nova-map-cell button:disabled{opacity:.68}
    .nova-map-detail{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:4px 8px;padding:12px;border-radius:15px}
    .nova-map-detail h3,.nova-map-detail p{grid-column:1}
    .nova-map-detail button{grid-column:2;grid-row:1/3;width:auto;min-width:96px;margin:0}
    .nova-map-detail details{grid-column:1/-1;min-height:36px}
    .nova-map-detail details summary{padding:8px 0;cursor:pointer}
    .cosmeticFilters{flex-wrap:nowrap;overflow-x:auto;padding:0 0 6px;scrollbar-width:none}
    .cosmeticFilters button{flex:none;min-height:44px!important;white-space:nowrap}
    .lockerPreview{border-radius:18px;margin-bottom:9px}
    .lockerPreview canvas{height:clamp(94px,24vw,130px);object-fit:cover}
    .tile{border-radius:14px;min-height:98px}
    .shopAction{margin:0 0 10px;border-radius:13px}
    .nova-result h1{font-size:34px;margin:13px 0}
    .nova-result .nova-result-head button{background:#233c51;color:#e3f8ff;padding:10px 17px;min-width:96px}
    .nova-result .resultHero{border-radius:22px;padding:18px 10px;background:radial-gradient(ellipse at top,#233d55,#0c1929 80%);margin-bottom:10px}
    .nova-result .resultHero .bigScore{font-size:clamp(47px,14vw,68px);letter-spacing:-2px}
    .nova-result .resultHero .scoreLabel{font-size:13px;letter-spacing:0}
    .nova-result .nova-result-stats{margin:12px 0 0}
    .nova-result .nova-result-stats span{display:block;font-size:12px;color:#b5c7d4}
    .nova-result .resultActions button{min-height:52px;font-size:17px;border-radius:14px}
    .nova-result details{background:transparent;border:0;border-bottom:1px solid #375168;border-radius:0}
    .nova-revive,.nova-countdown{text-align:center}
    .nova-revive h1{font-size:34px;margin:8px 0}
    .nova-revive p{font-size:16px;color:#c9dfec}
    .nova-revive button{min-height:52px;font-size:16px;border-radius:15px;margin:8px 0}
    .nova-countdown h1{font-size:29px;margin-bottom:12px;color:#e9faff}
    .nova-count-number{font-size:clamp(86px,29vw,126px);line-height:1.3;font-weight:900;color:#a6f6ff;text-shadow:0 0 34px #41d8ff8c;font-variant-numeric:tabular-nums}
    .nova-countdown p{color:#b8dce9;font-size:15px}
    .settingRow{padding:9px 2px}
    .settingRow strong{font-size:15px}
    .volumeRow{padding:5px 2px 10px}
    #nova-ad-test summary,.nova-more summary{cursor:pointer;font-weight:700;padding:8px 0;min-height:44px;color:#b6e7f5}
    #nova-ad-test button{font-size:13px;padding:10px 4px;margin-top:8px}
    .nova-more{padding:8px 0;border-bottom:1px solid #31485e;margin:8px 0;text-align:left}
    .statTile{background:#0f2234;border-radius:14px}
    .loginGrid{gap:7px}
    .loginDay{border-radius:15px}
    .task button,.challengeTask button{border-radius:11px}
    @media(max-width:350px){#overlay{padding-left:9px;padding-right:9px}.nova-home .modeButtons strong{font-size:16px}.nova-home .nova-home-header .rankTop span{font-size:10px}.nova-power-card h3{font-size:14px}.nova-power-card.nova-power-wide{grid-template-columns:55px minmax(0,1fr) 85px}.nova-power-grid{gap:7px}}
    @media(max-height:700px){.nova-home #homeAvatar{width:94px;height:78px}.nova-home .modeButtons button{min-height:54px;padding:9px 12px}.nova-home .nova-home-nav button{min-height:54px}.nova-map-path{grid-template-rows:repeat(5,52px)}.nova-map-cell button{width:48px;height:48px}.nova-power-card canvas.nova-power-icon{height:48px}}
    @media(prefers-reduced-motion:reduce){#overlay button{transform:none!important;animation:none!important}}

    #overlay .panel[data-nova-surface] [hidden]{display:none!important}
    #overlay:has([data-nova-surface]){background:radial-gradient(ellipse at 80% -10%,#35286888,transparent 52%),radial-gradient(ellipse at 0 33%,#0b365481,transparent 56%),#040917ed}
    #overlay .panel[data-nova-surface] .top{position:static;background:none;box-shadow:none;padding:0;margin:0 0 8px}
    #overlay .panel .top button{background:none;border:0;padding:0 8px 0 0;color:#bcecff}
    #overlay .panel>.top+h2{font-size:clamp(26px,8vw,35px);font-weight:900;letter-spacing:-1px;text-align:left;margin:0 0 16px}
    #overlay .orbit-icon{width:26px;height:26px;display:block;position:static;filter:drop-shadow(0 2px 7px #7ccaff50)}
    #overlay .orbit-art{width:100%;height:auto;display:block;position:static;pointer-events:none}
    #overlay .sky{position:relative;display:grid;place-items:center;height:clamp(98px,21vh,210px)}
    #overlay .sky canvas{grid-area:1/1;margin:0;max-height:100%;object-fit:contain}
    #overlay .sky .orbit-art{position:absolute;height:115%;max-height:none}
    #overlay .nova-home .homeBrand{font-style:italic;letter-spacing:-.04em!important;text-shadow:0 4px 0 #225284,0 0 27px #6aeaff70}
    #overlay .nova-home .nova-home-nav button{background:transparent;border:0;color:#d5e7ff;gap:7px}
    #overlay #nova-trial{background:none;border:0;padding:0}
    #overlay #nova-trial button{background:#122138;color:#91e8ff;border:1px dashed #417499;border-radius:24px}
    #overlay .shopTabs,#overlay .missions{display:flex;gap:0;border-bottom:1px solid #ffffff26;margin:0 0 10px}
    #overlay .shopTabs button,#overlay .missions button{margin:0;flex:auto;padding:0 2px;background:none;border:0;border-bottom:3px solid transparent;border-radius:0;color:#acbcd6;font-size:clamp(11px,3.4vw,15px)}
    #overlay .shopTabs button.current,#overlay .missions button[aria-pressed=true]{border-color:#7bf3ff;color:#82f5ff;background:linear-gradient(transparent,#47ebff15)}
    #overlay .picker{display:flex;gap:6px;align-items:center;margin:0 0 8px}
    #overlay select{font:inherit;font-size:14px;color:#d7f2ff;background:#121f39;border:1px solid #304361;border-radius:14px;padding:0 8px;min-height:44px;max-width:40%}
    #overlay .picker .dailyOffer{margin:0;flex:1;background:none;border:0;padding:0;font-size:12px;text-align:right}
    #overlay .lockerPreview{background:radial-gradient(ellipse,#163052,#0c1226);border:0;border-radius:22px}
    #overlay .previewName{background:transparent;border:none;gap:6px}
    #overlay .previewName strong{margin-right:auto}
    #overlay .tiles .tile{border:1px solid #ffffff14;background:radial-gradient(ellipse at 50% 26%,#24365177,transparent 62%),#101a30;padding:8px 2px;border-radius:18px;overflow-wrap:anywhere}
    #overlay .tiles .selected{border-color:var(--ink);background:#163047}
    #overlay .tiles .tile .rarity{display:none}
    #overlay .missions button{font-size:16px}
    .missions span{background:#ffce73;color:#160d23;font-size:12px;padding:2px 6px;border-radius:20px;margin-left:6px}
    #overlay .challengeReset{padding:10px 0;border:none;background:none;font-size:13px}
    #overlay .challengeTask{display:grid;grid-template-columns:28px 1fr auto;gap:10px;border:0;padding:17px 4px;align-items:center;border-bottom:1px solid #ffffff19}
    #overlay .challengeTask strong{font-size:15px;line-height:1.3}
    #overlay .challengeTask button{width:auto;min-width:0;padding:6px 10px;font-size:13px;border-radius:25px}
    #overlay .challengeTask button:disabled{background:none;border:0;color:#ffdc83;opacity:1;padding:0}
    #overlay .collected{opacity:.72}
    #overlay .collected button:disabled{color:#85ffdc}
    #overlay .claimable button{background:linear-gradient(120deg,#fff1ae,#ffbf4e);border:none;color:#351d07}
    #overlay progress{appearance:none;-webkit-appearance:none;border:0;background:#263652;height:5px;border-radius:10px;overflow:hidden}
    #overlay progress::-webkit-progress-bar{background:#263652}
    #overlay progress::-webkit-progress-value{background:linear-gradient(90deg,#778bff,#5feaff)}
    #overlay .lesson{text-align:center;margin:3vh auto 0}
    #overlay .lesson small{color:#78eaff;letter-spacing:3px}
    #overlay .lesson h3{font-size:28px;margin:12px 0}
    #overlay .lesson p{color:#c6d5ee;line-height:1.5;font-size:16px;min-height:5em;margin:0 auto;max-width:31ch}
    .steps{display:flex;gap:10px}
    #overlay .steps button:first-child{width:58px;background:#192641;color:white;font-size:22px}
    #overlay #nova-store .nova-store-title{display:none}
    #nova-store .nova-store-grid{margin:10px 0}
    #nova-store .nova-product.coins h3{text-align:center;color:#ffdc7e}
    #nova-store .nova-product:not(.coins){grid-column:1/-1;display:grid;grid-template-columns:22% 1fr auto;gap:4px 8px;align-items:center;background:linear-gradient(110deg,#202544,#101a2f);border:0;padding:12px 8px}
    #nova-store .nova-product:not(.coins) canvas{grid-area:1/1/3/2;background:none;transform:scale(1.22)}
    #nova-store .nova-product:not(.coins) p{grid-area:2/2;margin:0}
    #nova-store .nova-product:not(.coins) .nova-price{grid-area:1/3/3/4;margin:auto;min-width:65px;font-size:13px}
    #nova-store .nova-product:not(.coins) .nova-price.secondary{grid-area:3/2/4/4}
    #nova-store .nova-product .nova-price:disabled{background:transparent;color:#85f8de;opacity:1}
    #overlay .nova-result h1,#overlay .nova-countdown{font-style:italic;text-shadow:0 3px #384484}
    #overlay :is(.statTile,.loginDay,.nova-power-card,.settingRow){border-color:#ffffff18;background:linear-gradient(135deg,#1b2943aa,#0e162999);border-radius:18px}
    #overlay .orbit-art{mask-image:linear-gradient(transparent,#000 16%,#000 84%,transparent);-webkit-mask-image:linear-gradient(transparent,#000 16%,#000 84%,transparent)}
    #overlay .nova-map-path{position:relative;isolation:isolate}
    #overlay .nova-map-path>.orbit-art{position:absolute;inset:0;z-index:-1;height:100%;object-fit:cover;opacity:.69}
    #overlay .nova-map-cell button.current:not(:disabled){box-shadow:0 0 18px var(--chapter),inset 0 0 14px #7bf3ff88}
    #overlay .nova-map-cell button:disabled{opacity:1;color:#8da3c2;background:#131d36}
    #overlay .nova-map-cell button.boss{border-color:#bd85eb;color:#debaff}
    #overlay .loginDay.current{background:radial-gradient(ellipse at top,#765329,#302235);border-color:#ffcd68;box-shadow:0 0 16px #ed961922}
    #overlay .loginDay.grand{background:linear-gradient(120deg,#382966,#152e51);position:relative}
    #overlay .loginDay.grand canvas{position:absolute;top:50%;left:13%;transform:translateY(-50%);width:36px;height:36px}
    #overlay .settingRow{padding:6px 10px}
    #overlay .settingRow button{border-radius:25px;min-width:68px}
    #overlay .nova-result .resultHero{position:relative;background:none;border:none;isolation:isolate}
    #overlay .nova-result .resultHero>.orbit-art{position:absolute;inset:0;z-index:-1;height:95%;object-fit:contain}
    #overlay .nova-result .bigScore{font-style:italic;text-shadow:0 0 24px #4ecbff80}
    #overlay .statTile{border:none;background:none;text-align:center}
    #overlay .statTile strong{color:#8ff3ff;font-size:25px}
    #overlay .statTile canvas{margin:0 auto 6px}
    #overlay .profileTabs button{background:none;border:none;border-radius:0;border-bottom:2px solid #ffffff20}
    #overlay .profileTabs button.current{border-color:#74edff}
    #overlay .nova-home .nova-home-nav button:active{background:#85eaff14}
    /* Keep the established menu structure and space artwork. A restrained,
       consistent blue palette and tactile action styling replace the gradients. */
    #overlay{--nova-bg:#070d18;--nova-surface:#101d30;--nova-edge:#2c415a;--nova-ink:#f2f7ff;--nova-muted:#b6c7da;--nova-accent:#82e8f6;color:var(--nova-ink)}
    #overlay:has([data-nova-surface]){background:radial-gradient(ellipse at 50% 21%,#152b45 0%,#0a1527 42%,#070d18 78%)}
    #overlay .panel{color:var(--nova-ink)}
    #overlay .panel>.top+h2{font-weight:800;letter-spacing:-.75px;color:var(--nova-ink)}
    #overlay .panel .top button{color:#e1ecfa}
    #overlay .nova-home-header{margin-bottom:8px;gap:12px}
    #overlay .nova-home .nova-home-header .rankTop span{color:var(--nova-muted)}
    #overlay .nova-home .nova-home-header .wallet{background:#132033;border:1px solid #3b4854;color:#ffdc8e;border-radius:11px}
    #overlay progress,#overlay progress::-webkit-progress-bar{background:#26364b}
    #overlay progress::-webkit-progress-value{background:#82e8f6}
    #overlay .sky{height:clamp(105px,22vh,206px);isolation:isolate}
    #overlay .sky #homeAvatar{width:132px;height:110px;z-index:1}
    #overlay .nova-home .homeBrand{font-size:clamp(30px,9.8vw,42px);font-weight:900;letter-spacing:-.045em!important;font-style:italic;text-shadow:0 2px 0 #32506b,0 0 18px #65c6ff35;margin:4px 0 16px;color:#f0f6ff}
    #overlay .nova-home .modeButtons{grid-template-columns:1fr;gap:10px;margin:12px 0 9px}
    #overlay .nova-home .modeButtons button{position:relative;display:flex;align-items:center;justify-content:flex-start;text-align:left;min-height:61px;gap:10px;padding:11px 14px;border-radius:12px;box-shadow:0 3px 0 #385477}
    #overlay .nova-home #startButton{background:#85e8f6;border:1px solid #a5f3ff;color:#071725;box-shadow:0 4px 0 #35738f}
    #overlay .nova-home .modeButtons .secondary{background:#182b43;border:1px solid #3d5875;color:#f1f6ff;box-shadow:0 3px 0 #0a1425}
    #overlay .nova-home .modeButtons strong{font-size:clamp(16px,4.6vw,21px);letter-spacing:-.35px;font-weight:800}
    #overlay .nova-home .modeButtons button span{margin-left:auto;color:inherit;font-size:11px;opacity:.92;font-weight:600}
    #overlay .nova-home .modeButtons .mode-icon{width:26px;height:26px;flex:0 0 26px;filter:none}
    #overlay .nova-home .modeButtons button:active:not(:disabled){transform:translateY(2px);box-shadow:none}
    #overlay .nova-home #nova-trial{margin:9px 0 5px;padding:0;border:none}
    #overlay #nova-trial button,#overlay #nova-double-test button{background:#111e30;border:1px solid #3c5875;color:#bfe8f3;border-radius:10px;box-shadow:none}
    #overlay .nova-home #nova-trial button{width:100%;font-size:13px;min-height:44px}
    #overlay #nova-trial small,#overlay #nova-double-test small{color:var(--nova-muted);font-size:11px}
    #overlay .nova-home .best{font-size:12px;letter-spacing:.02em;color:#c4d3e4;margin:12px 0 8px}
    #overlay .nova-home .nova-home-nav{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:8px 0 0;padding:8px 0 0;border-top:1px solid #ffffff16}
    #overlay .nova-home .nova-home-nav button{color:#e1ebfc;background:transparent;border:none;border-radius:10px;gap:6px;font-size:12px;min-height:58px;box-shadow:none}
    #overlay .nova-home .nova-home-nav button:active{background:#203752}
    #overlay .nova-home .nova-home-nav .orbit-icon{filter:none;width:26px;height:26px}
    #overlay :is(.shopTabs,.missions,.profileTabs) button{color:#b8c8dc;background:transparent}
    #overlay :is(.shopTabs,.missions,.profileTabs) button:is(.current,[aria-pressed=true]){background:transparent;color:#95effb;border-color:#82e8f6}
    #overlay .picker select{background:#101d30;border-color:#354962;color:#e9f2ff;border-radius:10px}
    #overlay .lockerPreview{background:#101d30;border:1px solid #304660;border-radius:13px}
    #overlay .tiles .tile{background:#121f32;border:1px solid #293e56;border-radius:12px;box-shadow:none}
    #overlay .tiles .tile.selected{background:#1a3249;border-color:#91edf8}
    #overlay .nova-product:not(.nova-power-card),#overlay .nova-product.nova-power-card{background:#121f32;border:1px solid #2b415a;border-radius:12px}
    #overlay #nova-store .nova-product:not(.coins){background:#142338;border:1px solid #2b415a;border-radius:12px}
    #overlay .nova-product canvas,#overlay .nova-product.coins canvas,#overlay .nova-product.premium canvas{background:#0b1627;border-radius:9px}
    #overlay .nova-product .nova-price,#overlay .nova-product:not(.nova-power-card) .nova-price{background:#85e8f6;border:1px solid #a0eff8;color:#071725;border-radius:9px;font-weight:800;box-shadow:0 2px #3c8399}
    #overlay .nova-product .nova-price:disabled,#overlay .nova-product:not(.nova-power-card) .nova-price:disabled{background:#182c41;color:#b5c7d9;border:1px solid #3b536d;box-shadow:none;opacity:.8}
    #overlay .nova-product .nova-price.secondary,#overlay .nova-product:not(.nova-power-card) .nova-price.secondary{background:#1a3046;color:#ccebf7;border-color:#3f5870;box-shadow:none}
    #overlay .nova-store-tools button.secondary{background:#15263c;color:#d4e7f6;border:1px solid #3b536d;border-radius:9px;box-shadow:none}
    #overlay .nova-power-switch{background:#0d1929;border:1px solid #2b405a;border-radius:10px}
    #overlay .nova-power-switch button{background:transparent;color:#c4d4e8;border-radius:7px}
    #overlay .nova-power-switch button.current{background:#2b485f;color:#d6f9ff}
    #overlay .claimable button{background:#f4cf83;color:#2c2515;box-shadow:0 2px #ac8246;border-radius:9px}
    #overlay .challengeTask{border-bottom-color:#ffffff16}
    #overlay .nova-map-cell button.current:not(:disabled){box-shadow:0 0 10px #7bf3ff55;border:2px solid #8ceef8}
    #overlay .nova-map-detail{background:#111e30;border-color:#30455d;border-radius:12px}
    #overlay .loginDay.current{background:#293449;border:1px solid #efc77f;box-shadow:none}
    #overlay .loginDay.grand{background:#1a2c44}
    #overlay .nova-result .resultActions button,#overlay .nova-revive button,#overlay .lesson .steps button:last-child{background:#85e8f6;border:1px solid #9febf8;color:#071725;border-radius:10px;box-shadow:0 3px #376a85}
    #overlay .nova-result .resultActions .secondary,#overlay .nova-revive button.secondary{background:#14253b;border:1px solid #3c5671;color:#e3f0ff;box-shadow:none}
    #overlay .nova-result .bigScore{text-shadow:0 0 15px #4ecbff40}
    #overlay button:focus-visible,#overlay summary:focus-visible,#overlay select:focus-visible{outline:2px solid #c6f7ff;outline-offset:3px}
    /* Pause is an in-game overlay, not a scrolling menu page. */
    #overlay:has(>.nova-pause){padding-top:max(12px,env(safe-area-inset-top));padding-bottom:max(12px,env(safe-area-inset-bottom));background:rgba(3,8,17,.72);backdrop-filter:blur(3px);scroll-padding-top:0}
    #overlay>.panel.nova-pause{box-sizing:border-box;width:100%;max-width:340px;margin:auto;padding:25px 18px 20px;border:1px solid #54768b;border-radius:24px;background:radial-gradient(ellipse at top,#243e56 0%,#14243a 45%,#101b2d 95%);box-shadow:0 20px 54px #0009;text-align:center}
    #overlay .nova-pause .pause-mark{width:64px;height:64px;margin:0 auto 12px;border-radius:50%;display:flex;align-items:center;justify-content:center;gap:7px;background:#172e45;border:1px solid #79bdcc;box-shadow:0 0 25px #61d1ef24}
    #overlay .nova-pause .pause-mark::before,#overlay .nova-pause .pause-mark::after{content:'';display:block;width:8px;height:26px;border-radius:3px;background:#9feaf7;box-shadow:0 0 12px #7bdbf663}
    #overlay .nova-pause h1{font-size:clamp(27px,8vw,34px);letter-spacing:-.6px;margin:0 0 22px;color:#f2f7ff;text-shadow:none;font-weight:850}
    #overlay .nova-pause .resultActions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
    #overlay .nova-pause .resultActions button{display:flex;align-items:center;justify-content:center;gap:8px;min-width:0;margin:0;border-radius:12px;font-size:15px;font-weight:700;line-height:1.2;padding:10px 6px}
    #overlay .nova-pause .resultActions [data-go=resume]{grid-column:1/-1;min-height:62px;background:#85e8f6;color:#071725;border:1px solid #b5f4fc;font-size:21px;font-weight:850;box-shadow:0 4px #35738f}
    #overlay .nova-pause .resultActions [data-go=settings]{background:#1a2e45;color:#e1ecfa;border:1px solid #405b72;min-height:50px}
    #overlay .nova-pause .resultActions [data-go=end-run]{background:#1d273b;color:#f2bec0;border:1px solid #664653;min-height:50px}
    #overlay .nova-pause .resultActions .orbit-icon{width:22px;height:22px;flex:0 0 22px;filter:none}
    #overlay .nova-pause .stop-icon{display:block;width:12px;height:12px;border:2px solid currentColor;border-radius:3px;flex:0 0 12px}
    #overlay .nova-pause .resultActions [data-go=resume]:active:not(:disabled){transform:translateY(2px);box-shadow:0 1px #35738f}
    @media(max-height:420px){#overlay>.panel.nova-pause{padding:14px 14px 12px}#overlay .nova-pause .pause-mark{width:44px;height:44px;margin-bottom:6px}#overlay .nova-pause h1{margin-bottom:12px}}
    #overlay .nova-home .nova-home-header button.wallet{display:flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:7px 8px 7px 10px;letter-spacing:0;font-size:clamp(12px,3.7vw,15px);box-shadow:none}
    #overlay .nova-home .nova-home-header .wallet .coin-plus{display:grid;place-items:center;width:24px;height:24px;background:#efcd83;color:#322314;border-radius:7px;font-size:21px;line-height:1;font-weight:800}
    #overlay .nova-home .nova-home-header button.wallet:active{background:#26374b;transform:translateY(1px)}
    #nova-coin-shop{box-sizing:border-box;position:fixed;inset:0 0 auto;margin:clamp(18px,12vh,110px) auto 0;width:min(calc(100% - 28px),410px);max-height:calc(100% - max(34px,18vh));overflow:auto;padding:18px 15px 12px;border:1px solid #8a7048;border-radius:22px;background:radial-gradient(ellipse at 50% 0%,#46351d 0%,#17243a 40%,#101a2b 85%);color:#f5f1e5;text-align:center;box-shadow:0 16px 45px #000a}
    #nova-coin-shop[open]{animation:novaCoinDrop .22s ease-out both}
    #nova-coin-shop::backdrop{background:#030711b8;backdrop-filter:blur(4px)}
    @keyframes novaCoinDrop{from{opacity:0;transform:translateY(-12px) scale(.97)}to{opacity:1;transform:none}}
    #nova-coin-shop .coin-shop-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
    #nova-coin-shop h2{font-size:24px;color:#ffdf96;margin:0;text-align:left;letter-spacing:-.6px;font-weight:850}
    #nova-coin-shop .coin-shop-balance{color:#f9d58d;font-weight:700;font-size:13px;text-align:left;margin:3px 0 0}
    #nova-coin-shop .coin-close{flex:0 0 44px;width:44px;min-height:44px;margin:0;padding:0;border-radius:50%;border:1px solid #ffffff35;background:#1b2637;color:#fff;box-shadow:none;font-size:26px;line-height:1}
    #nova-coin-shop .coin-offers{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin:14px 0 8px}
    #nova-coin-shop .coin-offers article{min-width:0;display:flex;flex-direction:column;align-items:center;padding:6px 8px 10px;overflow:hidden;border:1px solid #8b744b;border-radius:15px;background:radial-gradient(ellipse at 50% 35%,#5c4525 0%,#2a2a30 52%,#182337 95%)}
    #nova-coin-shop .coin-offers canvas{width:100%;height:auto;aspect-ratio:16/10;display:block}
    #nova-coin-shop .coin-offers h3{margin:0;color:#ffe3a3;font-size:clamp(20px,6vw,27px);letter-spacing:-.7px;font-variant-numeric:tabular-nums}
    #nova-coin-shop .coin-offers small{color:#e1d7bc;font-size:12px;margin:0 0 10px}
    #nova-coin-shop .coin-buy{width:100%;min-height:44px;margin:0;padding:8px 2px;border-radius:10px;color:#292012;background:linear-gradient(#ffe8a9,#eac16b);border:1px solid #ffe5aa;font-size:16px;font-weight:850;letter-spacing:0;box-shadow:0 3px #9b712c}
    #nova-coin-shop .coin-buy:active:not(:disabled){transform:translateY(2px);box-shadow:none}
    #nova-coin-shop .coin-buy:disabled{opacity:.55}
    #nova-coin-shop .coin-test-note{margin:12px 0 2px;font-size:11px;color:#c6c7cf}
    #nova-coin-shop .coin-status{margin:6px 0;font-size:13px;color:#d4e5f3;line-height:1.35}
    #nova-coin-shop .coin-status:empty{display:none}
    #nova-coin-shop .coin-retry{background:#21334a;color:#f1f5ff;border:1px solid #667d95;box-shadow:none;min-height:44px;font-size:14px;margin:8px 0}
    @media(prefers-reduced-motion:reduce){#nova-coin-shop[open]{animation:none}}
    @media(max-height:700px){#overlay .sky{height:110px}#overlay .nova-home #homeAvatar{width:100px;height:84px}#overlay .nova-home .modeButtons button{min-height:52px;padding:9px 11px}#overlay .nova-home .nova-home-nav button{min-height:51px}}


  `;
  document.head.append(style);
  function drawStoreArt(canvas, offer) {
    const c = canvas.getContext('2d');
    if (!c) return;
    c.clearRect(0,0,320,200);
    function coin(x,y,r,tilt=0) {
      c.save(); c.translate(x,y); c.rotate(tilt);
      c.shadowColor='#ffbb45'; c.shadowBlur=14;
      c.fillStyle='#b57123'; c.beginPath(); c.ellipse(0,5,r,r*.76,0,0,Math.PI*2); c.fill();
      const fill=c.createLinearGradient(-r,-r,r,r); fill.addColorStop(0,'#fff5a4');fill.addColorStop(.46,'#ffd05c');fill.addColorStop(1,'#b87420');
      c.fillStyle=fill;c.beginPath();c.ellipse(0,0,r,r*.76,0,0,Math.PI*2);c.fill();c.shadowBlur=0;
      c.strokeStyle='#ffeeb0';c.lineWidth=2;c.stroke();
      c.strokeStyle='#9f651c';c.lineWidth=2;c.beginPath();c.ellipse(0,0,r*.77,r*.56,0,0,Math.PI*2);c.stroke();
      c.fillStyle='#fff6b2';c.beginPath();c.ellipse(0,0,r*.34,r*.25,0,0,Math.PI*2);c.fill();
      c.restore();
    }
    if (offer.type === 'coins') {
      const large = offer.amount > 500;
      const stacks = large ? [[83,142,4],[225,143,5],[159,139,7]] : [[118,140,3],[199,145,2]];
      for (const [x,y,count] of stacks) for(let i=0;i<count;i++) coin(x,y-i*9,large?43:42);
      coin(large?163:157,large?64:81,large?43:40,-.25);
      if(large) coin(244,98,32,.29);
    } else if (offer.type==='premium') {
      if (premiumSkin>=0 && premiumTrail>=0) {
        const item=trailCatalog[premiumTrail];
        const points=Array.from({length:25},(_,i)=>({x:160+Math.sin(i*.21)*45,y:64+i*4.5,age:i/24*TRAIL_LIFE}));
        strokeTrail(c,points,item[2],2,item[3]);
        drawAvatar(c,160,65,premiumSkin,4.2);
      }
    } else {
      c.save();c.translate(160,100);c.shadowColor='#65ecff';c.shadowBlur=22;
      c.lineWidth=6;c.strokeStyle='#78ecff';c.fillStyle='#123044';
      c.beginPath();c.moveTo(0,-66);c.lineTo(60,-43);c.lineTo(50,17);c.quadraticCurveTo(35,54,0,70);c.quadraticCurveTo(-35,54,-50,17);c.lineTo(-60,-43);c.closePath();c.fill();c.stroke();
      c.shadowBlur=0;c.strokeStyle='#d0faff';c.lineWidth=5;c.strokeRect(-30,-20,60,40);c.fillStyle='#d0faff';c.font='bold 20px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('AD',0,1);
      c.strokeStyle='#ffd578';c.lineWidth=8;c.lineCap='round';c.beginPath();c.moveTo(-36,36);c.lineTo(36,-36);c.stroke();c.restore();
    }
  }
  // Both shop entrances use exactly the same native verification and delivery path.
  function buyTestOffer(offer) {
    return runStore(async()=>{
      const response=await store.buy({productId:offer.id});
      if(response?.status==='pending'){storeNotice='Purchase pending. Check again later.';return;}
      if(response?.status==='cancelled'){storeNotice='Purchase cancelled.';return;}
      if(response?.status!=='verified')throw Error('Unverified test purchase');
      const incomplete=await refreshStore();
      storeNotice=incomplete?'Delivery pending. Refresh to retry.':'Test purchase complete.';
    });
  }
  function renderCoinShop(dialog) {
    dialog.querySelector('.coin-shop-balance').textContent='◉ '+numberLabel(profile.coins)+' coins';
    const content=dialog.querySelector('.coin-shop-content');content.replaceChildren();
    const offers=shopOffers(storeSnapshot?.products).filter(offer=>offer.type==='coins');
    if(offers.length){
      const grid=document.createElement('div');grid.className='coin-offers';content.append(grid);
      for(const offer of offers){
        const card=document.createElement('article');grid.append(card);
        const art=document.createElement('canvas');art.width=320;art.height=200;art.setAttribute('aria-hidden','true');card.append(art);drawStoreArt(art,offer);
        addText(card,'h3',numberLabel(offer.amount));addText(card,'small','Coins');
        const buy=addButton(card,offer.price);buy.className='coin-buy';buy.disabled=storeBusy;
        buy.setAttribute('aria-label','Buy '+offer.title+' for '+offer.price);
        buy.addEventListener('click',()=>buyTestOffer(offer));
      }
    }else addText(content,'p',storeBusy?'Loading coins…':'Coins unavailable right now.').className='coin-status';
    if(!storeBusy&&(!offers.length||/pending|unavailable/i.test(storeNotice))){
      const retry=addButton(content,'Refresh');retry.className='coin-retry';
      retry.addEventListener('click',()=>runStore(async()=>{storeNotice=await refreshStore()?'Delivery pending. Refresh to retry.':'';}));
    }
    const status=addText(content,'p',storeNotice.startsWith('Shop unavailable.')?'Shop unavailable. Please refresh.':storeNotice);status.className='coin-status';status.setAttribute('role','status');
  }
  window.addEventListener('keydown', event=>{
    const dialog=overlay.querySelector('#nova-coin-shop[open]');
    if(dialog&&!dialog.contains(event.target)){event.stopImmediatePropagation();if(event.key===' ')event.preventDefault();}
  },true);
  function openCoinShop(trigger) {
    if(!store||storeBusy||controller.busy||state!=='menu'||page||overlay.querySelector('#nova-coin-shop'))return;
    const dialog=document.createElement('dialog');dialog.id='nova-coin-shop';dialog.setAttribute('aria-labelledby','nova-coin-title');
    const header=document.createElement('div');header.className='coin-shop-head';dialog.append(header);
    const title=document.createElement('div');header.append(title);
    addText(title,'h2','Get coins').id='nova-coin-title';addText(title,'p','').className='coin-shop-balance';
    const close=addButton(header,'×');close.className='coin-close';close.setAttribute('aria-label','Close coin shop');
    const content=document.createElement('div');content.className='coin-shop-content';dialog.append(content);
    addText(dialog,'p','Test purchases · No real charges').className='coin-test-note';
    const dismiss=()=>{if(!storeBusy)dialog.close();};
    close.addEventListener('click',dismiss);
    dialog.addEventListener('cancel',event=>{event.preventDefault();dismiss();});
    dialog.addEventListener('click',event=>{
      if(event.target!==dialog)return;
      const r=dialog.getBoundingClientRect();
      if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dismiss();
    });
    dialog.addEventListener('close',()=>{dialog.remove();trigger.setAttribute('aria-expanded','false');if(trigger.isConnected)trigger.focus({preventScroll:true});});
    // Never let the base game's keyboard shortcuts start a run behind the shop.
    dialog.addEventListener('keydown',event=>event.stopPropagation());
    overlay.append(dialog);trigger.setAttribute('aria-expanded','true');dialog.showModal();
    storeNotice='';renderCoinShop(dialog);close.focus({preventScroll:true});
    void runStore(async()=>{storeNotice=await refreshStore()?'Delivery pending. Refresh to retry.':'';});
  }
  function renderTestStore(section) {
    const old = section.querySelector('.nova-store-content');
    if (old) old.remove();
    const content = document.createElement('div'); content.className = 'nova-store-content';
    section.append(content);
    const note=addText(content,'p','Test prices · No charge');note.className='nova-store-note';
    if (storeSnapshot) {
      const offers=shopOffers(storeSnapshot.products);
      for (const [label, list] of [['Coin bundles',offers.filter(o=>o.type==='coins')],['Extras',offers.filter(o=>o.type!=='coins')]]) {
        if(!list.length) continue;
        const heading=addText(content,'h2',label);heading.className='nova-store-title';
        const grid=document.createElement('div');grid.className='nova-store-grid';content.append(grid);
        for (const offer of list) {
          const owned=storeSnapshot.entitlements.includes(offer.id);
          const card=document.createElement('article');card.className='nova-product '+offer.type;grid.append(card);
          const art=document.createElement('canvas');art.width=320;art.height=200;art.setAttribute('aria-hidden','true');card.append(art);
          drawStoreArt(art,offer);
          addText(card,'h3',offer.title);
          if(offer.type!=='coins')addText(card,'p',offer.description);
          const btn=addButton(card,owned?'✓ Owned':offer.price);btn.className='nova-price';
          btn.setAttribute('aria-label',owned?offer.title+' owned':'Buy '+offer.title+' for '+offer.price);
          btn.disabled=owned||storeBusy;
          btn.addEventListener('click',()=>buyTestOffer(offer));
          if(offer.type==='premium'&&owned){
            const equip=addButton(card,premiumEquipped?'UNEQUIP SET':'EQUIP SET');equip.className='nova-price secondary';
            equip.addEventListener('click',()=>{premiumEquipped=!premiumEquipped;renderTestStore(section);});
          }
        }
      }
      if(!offers.length)addText(content,'p','No local products loaded. Verify the Nova-Local-Test scheme in Xcode.');
    } else {
      addText(content,'p',storeBusy?'Loading shop…':'Tap Refresh to load the test shop.');
    }
    const tools=document.createElement('div');tools.className='nova-store-tools';content.append(tools);
    const refresh=addButton(tools,'Refresh');refresh.classList.add('secondary');
    refresh.addEventListener('click',()=>runStore(async()=>{const pending=await refreshStore();storeNotice=pending?'Pending delivery; retry refresh.':'Shop refreshed.';}));
    const restore=addButton(tools,'Restore purchases');restore.classList.add('secondary');
    restore.addEventListener('click',()=>runStore(async()=>{
      const pending=await refreshStore(true);
      storeNotice=pending?'Some delivery still pending.':storeSnapshot.entitlements.length?'Purchases restored.':'Nothing to restore.';
    }));
    const status=addText(content,'p',storeNotice);status.className='nova-store-status';status.setAttribute('role','status');
  }
  async function runStore(operation) {
    if (!store || storeBusy || controller.busy || state !== 'menu') return;
    storeBusy = true;
    const controls = [...overlay.querySelectorAll('button')].map(b => [b,b.disabled]);
    for (const [b] of controls) b.disabled = true;
    const activeCoinShop=overlay.querySelector('#nova-coin-shop[open]');
    if(activeCoinShop){activeCoinShop.setAttribute('aria-busy','true');renderCoinShop(activeCoinShop);}
    try { await operation(); }
    catch { policy.enable(false); storeNotice = 'Shop unavailable. Run Nova-Local-Test in Xcode and refresh.'; storeSnapshot = null; }
    finally {
      storeBusy = false;
      for (const [b, disabled] of controls) if (b.isConnected) b.disabled = disabled;
      const panel = overlay.querySelector('#nova-store'); if (panel) renderTestStore(panel);
      const wallet = overlay.querySelector('#walletAmount'); if (wallet) wallet.textContent = numberLabel(profile.coins);
      const coinTrigger=overlay.querySelector('#nova-coin-trigger'); if(coinTrigger)coinTrigger.setAttribute('aria-label','Get coins, balance '+numberLabel(profile.coins));
      const coinDialog=overlay.querySelector('#nova-coin-shop[open]'); if(coinDialog){coinDialog.removeAttribute('aria-busy');renderCoinShop(coinDialog);}
    }
  }
  function showStorePanel() {
    if(!store||storeBusy||controller.busy||state!=='menu')return;
    page='nova-store';overlay.classList.remove('impactReveal');
    overlay.innerHTML='<div class="panel"><div class="top"><button data-go="back">‹ Back</button><strong>◉ <span id="walletAmount"></span></strong></div><h2>Shops</h2>'+shopTabs('nova-store')+'<section id="nova-store"></section></div>';
    overlay.querySelector('#walletAmount').textContent=numberLabel(profile.coins);
    overlay.scrollTop=0;
    mountStore();
    const section=overlay.querySelector('#nova-store');
    renderTestStore(section);
    void runStore(async()=>{const pending=await refreshStore();storeNotice=pending?'Pending delivery; retry refresh.':'';});
  }
  function mountStore() {
    if(!store||state!=='menu'||!['shop','trails','powers','nova-store'].includes(page))return;
    const tabs=overlay.querySelector('.shopTabs');
    if(!tabs||tabs.querySelector('#nova-shop-tab'))return;
    tabs.classList.add('nova-four-tabs');
    const tab=addButton(tabs,'Shops');tab.id='nova-shop-tab';tab.className=page==='nova-store'?'current':'';
    if(page==='nova-store')tab.setAttribute('aria-current','page');
    tab.addEventListener('click',()=>{if(page!=='nova-store')showStorePanel();});
  }
  // Native updates are hints only. Do not consume anything during gameplay.
  function refreshPendingStore() {
    if (!storeRefreshPending || document.hidden || state !== 'menu' || storeBusy || controller.busy) return;
    storeRefreshPending = false;
    void runStore(async () => {
      const incomplete = await refreshStore();
      storeNotice = incomplete ? 'Pending delivery; retry refresh.' : '';
    });
  }
  subscribeStoreUpdates(store, () => {
    storeRefreshPending = true;
    // A possible revocation must not leave automatic ads enabled on stale data.
    policy.enable(false);
    refreshPendingStore();
  });
  // Refresh entitlements on return to the app only in the local test scheme.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      if (storeSnapshot) storeRefreshPending = true;
      refreshPendingStore();
    }
  });

  let mapChapter=0, mapSelected=0, powerMode='items';
  function renderLevelMap(panel, initial=false) {
    if(!panel || page!=='levels')return;
    if(initial) {
      mapSelected=Math.min(profile.clearedLevels,levels.length-1);
      mapChapter=Math.floor(mapSelected/15);
      panel.querySelector('.levelList')?.remove();
      for(const el of [...panel.children])if(el.classList.contains('mini'))el.remove();
    }
    panel.querySelector('#nova-level-map')?.remove();
    const map=document.createElement('section');map.id='nova-level-map';map.className='nova-map';
    panel.querySelector('h2')?.after(map);
    const chapter=chapters[mapChapter];map.style.setProperty('--chapter',chapter.color);
    const tabs=document.createElement('div');tabs.className='nova-chapters';map.append(tabs);
    for(let i=0;i<chapters.length;i++){
      const tab=addButton(tabs,'World '+(i+1));tab.className=i===mapChapter?'current':'';
      tab.setAttribute('aria-label','World '+(i+1)+': '+chapters[i].name);
      if(i===mapChapter)tab.setAttribute('aria-current','page');
      tab.addEventListener('click',()=>{
        mapChapter=i;mapSelected=Math.min(i*15+14,Math.max(i*15,profile.clearedLevels));renderLevelMap(panel);
      });
    }
    const header=document.createElement('div');header.className='nova-map-header';map.append(header);
    addText(header,'strong',chapter.name);addText(header,'span',profile.clearedLevels+'/'+levels.length+' · ★ '+campaignStarTotal());
    const path=document.createElement('div');path.className='nova-map-path';map.append(path);orbit(path);
    for(let offset=0;offset<15;offset++){
      const i=mapChapter*15+offset,l=levels[i],pos=levelMapPosition(offset);
      if(!l)continue;
      const cell=document.createElement('div');cell.className='nova-map-cell link-'+pos.link+(i<profile.clearedLevels?' cleared':'');
      cell.style.gridRow=String(pos.row);cell.style.gridColumn=String(pos.col);path.append(cell);
      const node=addButton(cell,'');node.className=(i<profile.clearedLevels?'cleared ':'')+(i===mapSelected?'current ':'')+(l.boss?'boss':'');
      const open=levelUnlocked(i),stars=profile.levelStars[i]||0;
      node.disabled=!open;node.setAttribute('aria-label','Level '+(i+1)+', '+l.name+', '+(open?stars+' of 3 stars':'locked'));
      addText(node,'strong',String(i+1));
      if(l.boss)addText(node,'small','BOSS');
      const mini=addText(node,'span',open?'★'.repeat(stars)+'☆'.repeat(3-stars):'🔒');mini.className='node-stars';
      node.addEventListener('click',()=>{if(open){mapSelected=i;renderLevelMap(panel);}});
    }
    const l=levels[mapSelected],open=levelUnlocked(mapSelected);
    if(!l)return;
    const detail=document.createElement('div');detail.className='nova-map-detail';map.append(detail);
    addText(detail,'h3',(mapSelected+1)+' · '+(l.boss?chapter.boss:l.name));
    addText(detail,'p',open?(mapSelected<profile.clearedLevels?'Best '+numberLabel(profile.levelBest[mapSelected]):'◉ '+l.reward+' first clear'):'Locked · Clear the previous levels');
    const play=addButton(detail,open?(mapSelected<profile.clearedLevels?'REPLAY':'PLAY'):'LOCKED');play.dataset.go='level-'+mapSelected;play.disabled=!open;
    const goals=document.createElement('details');detail.append(goals);
    addText(goals,'summary','Star goals');
    addText(goals,'p','★ Clear the level');addText(goals,'p','★★ '+l.coinGoal+' regular coins');addText(goals,'p','★★★ Coin goal + 400 skill points (score '+(l.baseline+400)+')');
  }
  const powerShort={boost:'Hyperdrive',magnet:'Magnet',shield:'Shield',doubleCoins:'2× Coins',doubleScore:'2× Score'};
  function drawPowerArt(art,kind,color){
    const c=art.getContext('2d');if(!c)return;
    c.save();c.translate(80,40);c.strokeStyle=color;c.fillStyle=color;c.lineWidth=6;c.lineCap='round';c.lineJoin='round';c.shadowColor=color;c.shadowBlur=12;
    if(kind==='magnet'){
      c.beginPath();c.moveTo(-20,18);c.lineTo(-20,-3);c.arc(0,-3,20,Math.PI,0);c.lineTo(20,18);c.stroke();
      c.shadowBlur=0;c.strokeStyle='#f6fbff';c.beginPath();c.moveTo(-20,11);c.lineTo(-20,18);c.moveTo(20,11);c.lineTo(20,18);c.stroke();
    }else if(kind==='shield'){
      c.beginPath();c.moveTo(0,-28);c.lineTo(23,-18);c.lineTo(20,3);c.quadraticCurveTo(16,19,0,28);c.quadraticCurveTo(-16,19,-20,3);c.lineTo(-23,-18);c.closePath();c.stroke();
    }else if(kind==='boost'){
      c.beginPath();c.moveTo(-22,5);c.lineTo(4,-25);c.lineTo(23,-25);c.lineTo(23,-6);c.lineTo(-7,21);c.stroke();
      c.beginPath();c.moveTo(-26,20);c.lineTo(-7,1);c.stroke();
    }else{
      c.font='bold 31px system-ui';c.textAlign='right';c.textBaseline='middle';c.fillText('2×',-9,1);
      c.translate(23,0);
      if(kind==='doubleCoins'){c.beginPath();c.arc(0,0,21,0,Math.PI*2);c.stroke();c.lineWidth=3;c.beginPath();c.moveTo(0,-10);c.lineTo(0,10);c.stroke();}
      else{c.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,r=i%2?10:24;if(i)c.lineTo(Math.cos(a)*r,Math.sin(a)*r);else c.moveTo(Math.cos(a)*r,Math.sin(a)*r);}c.closePath();c.fill();}
    }c.restore();
  }
  function renderPowerGrid(panel,initial=false){
    if(!panel||page!=='powers')return;
    if(initial){for(const el of [...panel.children])if(el.classList.contains('powerCard')||el.classList.contains('mini'))el.remove();}
    panel.querySelector('#nova-power-grid')?.remove();
    const section=document.createElement('section');section.id='nova-power-grid';
    panel.querySelector('.shopTabs')?.after(section);
    const tabs=document.createElement('div');tabs.className='nova-power-switch';section.append(tabs);
    for(const [key,label] of [['items','Buy'],['upgrades','Upgrades']]){
      const tab=addButton(tabs,label);tab.className=powerMode===key?'current':'';
      tab.setAttribute('aria-pressed',String(powerMode===key));tab.addEventListener('click',()=>{powerMode=key;renderPowerGrid(panel);});
    }
    const grid=document.createElement('div');grid.className='nova-store-grid nova-power-grid';section.append(grid);
    for(const [kind,item] of Object.entries(powerCatalog)){
      if(!Number.isSafeInteger(item.price)||item.price<=0)continue;
      const upgrade=powerMode==='upgrades',spec=upgradeCatalog[kind],tier=profile.upgrades[kind],max=tier===spec.values.length-1,stock=profile.stock[kind];
      const card=document.createElement('article');card.className='nova-product nova-power-card';card.style.setProperty('--ink',item.color);grid.append(card);
      if(kind==='doubleScore')card.classList.add('nova-power-wide');
      const art=document.createElement('canvas');art.width=160;art.height=80;art.className='nova-power-icon';art.setAttribute('aria-hidden','true');card.append(art);drawPowerArt(art,kind,item.color);
      const info=document.createElement('div');info.className='nova-power-info';card.append(info);
      addText(info,'h3',powerShort[kind]);
      const value=powerValue(kind),unit=spec.unit;
      addText(info,'p',upgrade?(value+' '+unit+(max?'':' → '+spec.values[tier+1]+' '+unit)):(kind==='boost'?value+' pts · Endless':kind==='magnet'?'Attract coins · '+value+'s':kind==='shield'?'Protection · '+value+'s':'Lasts '+value+'s'));
      const stockText=addText(info,'span',upgrade?'Level '+tier+'/'+(spec.values.length-1):stock+'/'+MAX_STOCK+' ready');stockText.className='nova-stock';
      const cost=upgrade?spec.costs[tier]:item.price,unavailable=upgrade?max:stock>=MAX_STOCK;
      const button=addButton(card,unavailable?(upgrade?'Max level':'Full'):(upgrade?'Upgrade':'Buy')+' · ◉ '+numberLabel(cost));button.className='nova-price';
      button.dataset.go=upgrade?'upgrade-'+kind+'-'+tier:'power-'+kind;button.disabled=unavailable||profile.coins<cost;
      if(!unavailable&&profile.coins<cost){button.title='Need '+numberLabel(cost-profile.coins)+' more coins';button.textContent='◉ '+numberLabel(cost);}
      button.setAttribute('aria-label',unavailable?powerShort[kind]+' '+button.textContent:(upgrade?'Upgrade ':'Buy ')+powerShort[kind]+' for '+cost+' coins');
    }
    if(powerMode==='upgrades'){const hint=addText(section,'small','Upgrades are permanent. Buy power-ups separately.');hint.className='nova-store-note';}
  }
  function mountCompactResult(){
    if(!['over','complete'].includes(state)||page==='levels')return;
    const panel=overlay.querySelector('.panel'),hero=panel?.querySelector('.resultHero'),retry=panel?.querySelector('#restartButton');
    if(!panel||!hero||!retry||panel.classList.contains('nova-result'))return;
    const complete=state==='complete',l=levelRun?levels[levelRun.index]:null;
    const title=panel.querySelector('h1'),home=panel.querySelector('button[data-go="home"]'),wallet=panel.querySelector('.wallet');
    if(!title||!home||!wallet)return;
    const detailNodes=[...panel.querySelectorAll('.runProgress,.friendGoal,.nextRunGoal')];
    const shareNodes=[...panel.querySelectorAll('[data-go="share-score"],[data-go="share-card"],#shareFeedback,#shareLink')];
    const next=panel.querySelector('[data-go="next-level"]'),map=panel.querySelector('[data-go="levels"]');
    const originalHero=hero.cloneNode(true);originalHero.querySelectorAll('canvas').forEach(el=>el.remove());originalHero.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
    const newBest=!!hero.querySelector('.recordTag');
    const coinIcon=hero.querySelector('#resultCoinIcon');
    panel.replaceChildren();panel.classList.add('nova-result');
    const header=document.createElement('div');header.className='nova-result-head';panel.append(header);
    home.textContent='⌂ Home';header.append(home,wallet);
    title.removeAttribute('style');title.textContent=complete?'Level complete!':l?'Try again':'Run over';panel.append(title);
    if(l)addText(panel,'small',(levelRun.index+1)+' · '+l.name);
    hero.replaceChildren();panel.append(hero);orbit(hero);
    if(complete){const stars=addText(hero,'div','★'.repeat(levelRun.stars)+'☆'.repeat(3-levelRun.stars));stars.style.color='#ffd66f';stars.style.fontSize='32px';stars.setAttribute('aria-label',levelRun.stars+' of 3 stars');}
    const label=addText(hero,'div','SCORE');label.className='scoreLabel';
    const points=addText(hero,'div',numberLabel(Math.floor(score)));points.className='bigScore';
    if(newBest){const badge=addText(hero,'small','NEW BEST');badge.className='recordTag';}
    const stats=document.createElement('div');stats.className='nova-result-stats';hero.append(stats);
    const first=document.createElement('div');stats.append(first);addText(first,'strong',l?levelRun.cleared+'/'+l.route.length:numberLabel(best));addText(first,'span',l?'Waves':'Best');
    const second=document.createElement('div');stats.append(second);addText(second,'strong','◉ '+numberLabel(runCoins));addText(second,'span','Coins');
    const third=document.createElement('div');stats.append(third);addText(third,'strong','+'+numberLabel(Math.max(0,profile.xp-runStartXP)));addText(third,'span','XP');
    if(coinIcon)coinIcon.remove();
    const actions=document.createElement('div');actions.className='resultActions retryAction';panel.append(actions);
    if(next){next.textContent='Next level';actions.append(next);}
    retry.textContent=complete?'Replay':'Try again';actions.append(retry);
    if(map){map.textContent='Level map';actions.append(map);}
    const details=document.createElement('details');panel.append(details);addText(details,'summary','Stats & sharing');
    if(l){originalHero.className='mini';details.append(originalHero);}else addText(details,'p','Best weave ×'+bestWeave);
    for(const el of detailNodes)details.append(el);
    if(shareNodes.length){const share=document.createElement('div');share.className='resultActions';details.append(share);for(const el of shareNodes)share.append(el);}
    overlay.scrollTop=0;
  }
  function mountCompactHome(panel){
    if(state!=='menu'||page||!panel.querySelector('#homeNav'))return;
    const nav=panel.querySelector('#homeNav');
    if(nav.querySelector('.nova-home-nav'))return;
    panel.classList.add('nova-home');
    const avatar=panel.querySelector('#homeAvatar');
    if(avatar&&!avatar.closest('.sky')){
      const sky=document.createElement('div');sky.className='sky';avatar.before(sky);sky.append(avatar);orbit(sky);
    }
    panel.querySelector('.nova-home-header')?.remove();
    const buttons=[...nav.querySelectorAll('button[data-go]')];
    const grid=document.createElement('div');grid.className='nova-home-nav';
    for(const btn of buttons){
      const action=btn.dataset.go;
      const labels={shop:['◈','Locker'],tasks:['★',btn.textContent],profile:['●','Profile'],rewards:['✦',btn.textContent.includes('Ready')?'Rewards •':'Rewards'],guide:['?','How to play'],settings:['⚙','Settings']};
      const [,label]=labels[action]||['',btn.textContent];
      btn.replaceChildren();emblem(btn,action);addText(btn,'span',label);grid.append(btn);
    }
    nav.querySelectorAll('.nav').forEach(el=>el.remove());
    nav.append(grid);
    const header=document.createElement('div');header.className='nova-home-header';panel.prepend(header);
    const rank=nav.querySelector('.rankCard'),wallet=nav.querySelector('.wallet');if(rank)header.append(rank);
    if(wallet&&store){
      const trigger=document.createElement('button');trigger.type='button';trigger.className='wallet';trigger.id='nova-coin-trigger';
      trigger.setAttribute('aria-label','Get coins, balance '+numberLabel(profile.coins));trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-expanded','false');
      const amount=wallet.querySelector('#walletAmount');trigger.append(document.createTextNode('◉ '),amount);
      addText(trigger,'span','+').className='coin-plus';trigger.querySelector('.coin-plus').setAttribute('aria-hidden','true');
      trigger.addEventListener('click',()=>openCoinShop(trigger));header.append(trigger);wallet.remove();
    }else if(wallet)header.append(wallet);
    const start=panel.querySelector('#startButton'),levelsButton=panel.querySelector('[data-go="levels"]');
    if(start){start.replaceChildren();emblem(start,'play');addText(start,'strong','Play Endless');addText(start,'span','Beat your best');}
    if(levelsButton){levelsButton.replaceChildren();emblem(levelsButton,'route');addText(levelsButton,'strong','Campaign');addText(levelsButton,'span',profile.clearedLevels+' / '+levels.length+' levels');}
    const bestNode=panel.querySelector('#menuBest');if(bestNode)bestNode.textContent='Best score  '+numberLabel(best);
  }
  // Decorative art only. All buttons still dispatch the original game actions.
  function emblem(parent,kind){
    const paths={
      shop:'M3 9L8 3H24L29 9L16 28Z M3 9H29M11 9L16 28L21 9L16 3L11 9',
      tasks:'M9 4H23V12Q23 20 16 21Q9 20 9 12Z M9 7H3Q3 16 10 16M23 7H29Q29 16 22 16M16 21V27M10 28H22',
      rewards:'M4 14H28V27H4ZM2 9H30V14H2ZM16 9V27M16 9C-2 9 9 -5 16 9C23 -5 34 9 16 9',
      profile:'M10 10A6 6 0 1 0 22 10A6 6 0 1 0 10 10M5 28Q5 19 16 19T27 28Z',
      guide:'M4 6Q10 3 16 8Q22 3 28 6V26Q22 23 16 28Q10 23 4 26ZM16 8V28',
      settings:'M4 9H10M16 9H28M4 23H17M23 23H28M10 9A3 3 0 1 0 16 9A3 3 0 1 0 10 9M17 23A3 3 0 1 0 23 23A3 3 0 1 0 17 23',
      spark:'M16 2Q17 15 30 16Q17 17 16 30Q15 17 2 16Q15 15 16 2Z',
      coin:'M4 16A12 12 0 1 0 28 16A12 12 0 1 0 4 16M16 10V22',
      speed:'M4 22L16 10L28 22M7 12L16 3L25 12', play:'M10 5L27 16L10 27Z', route:'M6 25V7H15V21H26V7 M22 11L26 7L30 11'
    };
    const art=document.createElement('canvas');art.width=art.height=96;art.setAttribute('aria-hidden','true');
    art.className='orbit-icon';parent.prepend(art);
    const g=art.getContext('2d');g.scale(3,3);g.lineJoin=g.lineCap='round';g.lineWidth=2.2;
    g.strokeStyle=({tasks:'#ffcf83',coin:'#ffcf83',rewards:'#ffcf83',shop:'#a5dbf8',profile:'#a5dbf8',guide:'#a5dbf8',settings:'#a5dbf8',route:'#9ce8f5'})[kind]||'#82e8f6';
    if(kind==='play'||kind==='route'){art.classList.add('mode-icon');}
    if(kind==='play'){g.fillStyle='#11283b';g.fill(new Path2D(paths.play));}
    else g.stroke(new Path2D(paths[kind]||paths.spark));
  }

  function orbit(parent,step=0){
    const art=document.createElement('canvas');art.width=720;art.height=432;
    art.className='orbit-art';art.setAttribute('aria-hidden','true');parent.prepend(art);
    const g=art.getContext('2d');g.scale(2,2);
    const light=g.createRadialGradient(180,104,2,180,104,175);
    light.addColorStop(0,'#144b70aa');light.addColorStop(.55,'#122a4990');light.addColorStop(1,'#0c192700');
    g.fillStyle=light;g.fillRect(0,0,360,216);
    for(let i=1;i<78;i++){
      g.fillStyle=i%6?'#a8c4eb55':'#eaf4ff';g.beginPath();g.arc((i*173)%354,(i*i*47)%206+5,i%5*.26,0,7);g.fill();
    }
    for(const radius of [96,128,161]){
      g.strokeStyle='#91b9e735';g.beginPath();g.ellipse(180,108,radius,radius*.36,-.35,0,7);g.stroke();
    }
    if(!step)return;
    function dot(x,y,r,c){
      g.shadowBlur=26;g.shadowColor=c;g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,7);g.fill();
      g.strokeStyle='#fffe';g.lineWidth=2;g.stroke();g.shadowBlur=0;
    }
    if(step===2)for(const [x,y] of [[120,82],[238,149],[272,54]]){
      g.fillStyle=g.shadowColor='#ff486a';g.shadowBlur=20;g.beginPath();g.moveTo(x,y-15);g.lineTo(x+14,y+12);g.lineTo(x-14,y+12);g.fill();g.shadowBlur=0;
    }
    if(step===3)for(let i=0;i<5;i++)dot(207+i*24,82-36*Math.sin(i*.6),8,i===3?'#57baff':'#ffbd32');
    if(step===4){
      g.strokeStyle='#77ffdd';g.lineWidth=4;g.stroke(new Path2D('M180 47L228 66Q226 135 180 157Q134 135 132 66Z'));
    }
    if(step===5)for(let i=0;i<20;i++)for(let j=0;j<3;j++){
      g.fillStyle=(i+j)%2?'#f7faff':'#243c6f';g.fillRect(80+i*10,40+j*10,10,10);
    }
    const tail=g.createLinearGradient(65,205,180,98);tail.addColorStop(0,'#845eff00');tail.addColorStop(1,'#8effff');
    g.strokeStyle=tail;g.lineCap='round';g.lineWidth=6;g.shadowBlur=18;g.shadowColor='#59eaff';
    g.stroke(new Path2D('M65 205C75 126 182 188 180 99'));dot(180,99,17,'#63eaff');dot(180,99,10,'#fff');
    if(step===1){g.strokeStyle='#c6faff';g.stroke(new Path2D('M79 99H142M90 88L79 99L90 110M281 99H218M270 88L281 99L270 110'))}
  }

  function teach(panel){
    const lessons=[
      ['Drag to steer','Slide left or right to find a gap.'],
      ['Dodge hazards','Alternate sides for five close calls without a shield for 100 points and 5 coins.'],
      ['Grab the gold','Pick up coins, blue sparks and power-ups.'],
      ['Tap a power-up','Use a magnet during Coin Rush. Save Hyperdrive for Endless.'],
      ['Pick a run','Race to the finish in Campaign or chase your best in Endless.']
    ];
    panel.querySelectorAll('.guideItem').forEach(node=>node.remove());
    const box=addText(panel,'section','');box.className='lesson';
    const scene=addText(box,'div',''),copy=addText(box,'div','');copy.setAttribute('aria-live','polite');
    const controls=addText(box,'div','');controls.className='steps';
    const prev=addButton(controls,'‹');prev.setAttribute('aria-label','Previous tip');
    const next=addButton(controls,'Next');
    let i=0;
    function render(){
      scene.replaceChildren();orbit(scene,i+1);copy.replaceChildren();
      addText(copy,'small',(i+1)+' / '+lessons.length);
      addText(copy,'h3',lessons[i][0]);addText(copy,'p',lessons[i][1]);
      prev.disabled=i===0;next.textContent=i===lessons.length-1?'Done':'Next  ›';
    }
    prev.onclick=()=>{if(i>0){i--;render()}};
    next.onclick=()=>{if(i===lessons.length-1)panel.querySelector('.top button').click();else{i++;render()}};
    render();
  }
  let missionTab='daily';
  function missions(panel){
    panel.querySelectorAll('.challengeHeading,.challengeHint').forEach(el=>el.remove());
    const timer=panel.querySelector('.challengeReset');
    timer.querySelector('span').textContent='Claim by midnight UK';
    const tabs=addText(panel,'div','');tabs.className='missions';timer.before(tabs);
    const rows=[...panel.querySelectorAll('.challengeTask')];
    for(const row of rows){
      const btn=row.querySelector('button'),title=row.querySelector('strong').textContent;
      row.dataset.set=btn.dataset.go.startsWith('claim-daily-')?'daily':'normal';
      emblem(row,/coin/i.test(title)?'coin':/spark/i.test(title)?'spark':/travel|boost/i.test(title)?'speed':'tasks');
      const reward=row.querySelector('.challengeReward');
      if(!btn.disabled){
        btn.textContent='Claim '+reward.textContent;row.classList.add('claimable');
      }else if(btn.textContent==='Claimed'){
        btn.textContent='✓ Claimed';row.classList.add('collected');
      }else btn.textContent=reward.textContent;
      btn.setAttribute('aria-label',title+' · '+(btn.disabled&&!row.classList.contains('collected')?'Reward ':'')+btn.textContent);
      reward.parentNode.textContent=reward.parentNode.firstChild.textContent.split(' ·')[0];
      if(row.classList.contains('collected')||!btn.disabled)row.querySelector('progress').hidden=true;
    }
    const hint=addText(panel,'p','Claim to unlock a new challenge.');hint.className='mini';timer.after(hint);
    function switchTo(set){
      missionTab=set;timer.hidden=set!=='daily';hint.hidden=set==='daily';
      for(const row of rows)row.hidden=row.dataset.set!==set;
      for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.set===set));
    }
    for(const set of ['daily','normal']){
      const count=rows.filter(r=>r.dataset.set===set&&r.classList.contains('claimable')).length;
      const b=addButton(tabs,set==='daily'?'Daily':'Ongoing');b.dataset.set=set;
      if(count)addText(b,'span',String(count));
      b.onclick=()=>switchTo(set);
    }
    switchTo(missionTab);
  }

  function gallery(panel){
    const filters=panel.querySelector('.cosmeticFilters');if(!filters)return;
    const picker=addText(panel,'div','');picker.className='picker';filters.before(picker);
    const select=addText(picker,'select','');select.setAttribute('aria-label','Filter collection');
    const choices=[...filters.querySelectorAll('button')];
    for(const choice of choices){
      const option=addText(select,'option',choice.textContent==='All'?'All styles':choice.textContent);
      option.selected=choice.classList.contains('current');
    }
    select.onchange=()=>choices[select.selectedIndex]?.click();filters.hidden=true;
    const offer=panel.querySelector('.dailyOffer');
    if(offer){offer.textContent=offer.textContent.replace('TODAY’S DEAL · ','').replace('15% OFF','−15% today');picker.append(offer)}
    const action=panel.querySelector('.shopAction');
    if(action?.disabled&&action.textContent.trim().toLowerCase()==='equipped')action.hidden=true;
    const selected=panel.querySelector('.tile.selected .rarity'),name=panel.querySelector('.previewName strong');
    if(selected&&name)name.after(selected.cloneNode(true));
  }
  function polishProgress(panel){
    const gift=panel.querySelector('.loginDay.grand');
    if(gift)emblem(gift,'rewards');
    for(const entry of panel.querySelectorAll('.statGrid:first-of-type .statTile,.rankCard + .statGrid .statTile')){
      const name=entry.querySelector('span')?.textContent||'';
      emblem(entry,/Coins/.test(name)?'coin':/Best/.test(name)?'tasks':/Campaign/.test(name)?'spark':'speed');
    }
  }

  function polishPanel(panel){
    if(panel.dataset.novaSurface!==undefined)return;
    panel.dataset.novaSurface=state==='menu'?(page||'home'):state==='paused'?'pause':'result';
    const top=panel.querySelector('.top button');if(top)top.textContent='‹ Back';
    const heading=panel.querySelector('h2');
    if(page==='levels'&&heading)heading.textContent='Campaign';
    if(page==='shop'&&heading)heading.textContent='Locker';
    if(page==='trails'&&heading)heading.textContent='Trails';
    if(page==='settings'){
      for(const row of panel.querySelectorAll('.settingRow')){
        const label=row.querySelector('strong'),hint=row.querySelector('p');
        if(label?.textContent==='Haptic feedback')label.textContent='Vibration';
        if(hint&&label?.textContent!=='Reduced motion')hint.remove();
        else if(hint)hint.textContent='Less animation';
      }
      for(const row of panel.querySelectorAll('.volumeRow label'))if(row.firstChild?.nodeType===3)row.firstChild.nodeValue=row.firstChild.nodeValue.replace('Sound effect volume','Sound volume');
    }
    if(page==='profile'){
      const stats=panel.querySelector('.statGrid');if(stats&&stats.children.length>4){
        const more=document.createElement('details');more.className='nova-more';addText(more,'summary','All stats');
        const other=document.createElement('div');other.className='statGrid';
        const tiles=[...stats.children];const primary=tiles.filter(el=>/^(Best Endless score|Runs finished|Campaign levels cleared|Coins collected)$/.test(el.querySelector('span')?.textContent));
        if(primary.length===4){for(const el of tiles)if(!primary.includes(el))other.append(el);for(const el of primary)stats.append(el);more.append(other);stats.after(more);}
      }
      for(const el of panel.querySelectorAll('.mini'))if(el.textContent.startsWith('New lifetime totals'))el.remove();
    }
    if(page==='rewards'){
      const mini=panel.querySelectorAll('.mini');if(mini[0])mini[0].textContent='Play daily to keep your streak. Miss a day and it resets.';
      if(mini[1])mini[1].textContent=mini[1].textContent.split(' · ')[0];
    }
    if(page==='tasks')missions(panel);else missionTab='daily';
    if(page==='guide')teach(panel);
    if(page==='profile'||page==='rewards')polishProgress(panel);
    if(page==='shop'||page==='trails')gallery(panel);
    if(state==='paused'&&page==='pause'){
      panel.classList.add('nova-pause');
      panel.querySelector('.description')?.remove();
      const heading=panel.querySelector('h1');
      if(heading){
        heading.textContent='Paused';
        const mark=document.createElement('div');mark.className='pause-mark';mark.setAttribute('aria-hidden','true');heading.before(mark);
      }
      for(const btn of panel.querySelectorAll('button[data-go]')){
        const action=btn.dataset.go;
        const label=({resume:'Resume',settings:'Settings','end-run':'End run'})[action];
        if(!label)continue;
        btn.replaceChildren();
        if(action==='resume'||action==='settings')emblem(btn,action==='resume'?'play':'settings');
        else{const stop=document.createElement('span');stop.className='stop-icon';stop.setAttribute('aria-hidden','true');btn.append(stop);}
        addText(btn,'span',label);
      }
    }
    if(page==='shop'||page==='trails'){
      const buy=panel.querySelector('.shopAction');
      if(buy)buy.textContent=buy.textContent.replace(' more coins',' coins').replace('Reward locked','Locked reward');
    }
  }
  function mountGameUI(){
    const panel=overlay.querySelector('.panel');
    if(!panel)return;
    polishPanel(panel);
    mountCompactHome(panel);
    if(page==='levels'&&panel.querySelector('.levelList'))renderLevelMap(panel,true);
    if(page==='powers'&&panel.querySelector('.powerCard'))renderPowerGrid(panel,true);
    mountCompactResult();
  }
  function mountAll() { mountGameUI(); mount(); mountDouble(); mountTrial(); mountStore(); refreshPendingStore(); }
  new MutationObserver(mountAll).observe(overlay, { childList: true, subtree: true });
  mountAll();
})();
