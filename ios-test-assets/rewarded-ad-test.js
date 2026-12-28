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
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { createTestAds, demoUnit };
    return;
  }
  if (window.Capacitor?.getPlatform?.() !== 'ios') return;
  const overlay = document.getElementById('overlay');
  const plugin = window.Capacitor?.Plugins?.AdMob;
  if (!overlay || !plugin) return;
  const controller = createTestAds(plugin);
  const messages = {
    earned: 'Test reward received. No coins or gameplay rewards were added.',
    cancelled: 'Ad cancelled. No reward received.',
    'consent-blocked': 'Consent is not available or does not permit test ads. No ad requested.',
    'invalid-reward': 'No valid test reward was received.',
    unavailable: 'Test ad unavailable or consent request failed. Try again online.',
    busy: 'A test is already in progress.'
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
  new MutationObserver(mount).observe(overlay, { childList: true, subtree: true });
  mount();
})();
