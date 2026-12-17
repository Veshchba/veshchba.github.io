(() => {
  'use strict';
  const rawId = window.VESHCHBA_ANALYTICS?.metricaCounterId;
  const id = Number.isSafeInteger(rawId) && rawId > 0 ? rawId : null;
  const consentKey = 'veshchba.analytics.consent.v1';
  const attributionKey = 'veshchba.analytics.utm.v1';
  const allowed = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  const stores = new Set(['rustore', 'google_play']);
  const placements = new Set(['hero', 'bottom']);
  const choicePanel = document.getElementById('analytics-consent');
  const settings = document.getElementById('analytics-settings');

  function getStorage(storage, key) {
    try { return window[storage].getItem(key); } catch { return null; }
  }
  function setStorage(storage, key, value) {
    try { window[storage].setItem(key, value); } catch { /* private browsing */ }
  }
  function removeStorage(storage, key) {
    try { window[storage].removeItem(key); } catch { /* private browsing */ }
  }

  // Read only allow-listed campaign fields. Do not copy arbitrary query parameters.
  function readCampaign() {
    const params = new URLSearchParams(location.search);
    const campaign = {};
    for (const key of allowed) {
      const value = params.get(key);
      if (value) campaign[key] = value.trim().slice(0, 150);
    }
    return campaign;
  }
  const currentCampaign = readCampaign();
  let campaign = { ...currentCampaign };
  let consent = id ? getStorage('localStorage', consentKey) : null;
  let initialized = false;
  function restoreCampaign() {
    if (Object.keys(currentCampaign).length) {
      campaign = { ...currentCampaign };
    } else {
      try {
        const previous = JSON.parse(getStorage('sessionStorage', attributionKey) || '{}');
        campaign = {};
        for (const key of allowed) if (typeof previous[key] === 'string') campaign[key] = previous[key].slice(0, 150);
      } catch { campaign = {}; }
    }
    setStorage('sessionStorage', attributionKey, JSON.stringify(campaign));
  }
  function pushEvent(event, details = {}) {
    const payload = { event, game: 'night_obhod', ...campaign, ...details };
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(payload);
    return payload;
  }
  function initMetrica() {
    if (!id || consent !== 'yes' || initialized) return;
    initialized = true;
    restoreCampaign();
    window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
    window.ym.l = window.ym.l || Date.now();
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://mc.yandex.ru/metrika/tag.js';
    document.head.appendChild(script);
    window.ym(id, 'init', { clickmap: false, trackLinks: false, accurateTrackBounce: true, webvisor: false });
    if (Object.keys(campaign).length) window.ym(id, 'params', { campaign });
    pushEvent('landing_view');
  }
  function setConsent(next) {
    const wasInitialized = initialized;
    consent = next;
    setStorage('localStorage', consentKey, next);
    choicePanel.hidden = true;
    if (next === 'yes') {
      initMetrica();
    } else {
      removeStorage('sessionStorage', attributionKey);
      campaign = { ...currentCampaign };
      // Stop an already-loaded tag by reloading with the declined preference.
      if (wasInitialized) {
        try { window.ym(id, 'destruct'); } catch { /* blocked or unavailable */ }
        if (getStorage('localStorage', consentKey) === 'no') location.reload();
        else initialized = false;
      }
    }
  }
  if (id) {
    settings.hidden = false;
    choicePanel.hidden = consent === 'yes' || consent === 'no';
    settings.addEventListener('click', () => { choicePanel.hidden = !choicePanel.hidden; });
    document.getElementById('analytics-accept').addEventListener('click', () => setConsent('yes'));
    document.getElementById('analytics-decline').addEventListener('click', () => setConsent('no'));
    if (consent === 'yes') initMetrica();
  } else {
    // Preview only: ephemeral dataLayer to verify UTMs and click events locally.
    // No browser storage or external analytics script is used in this mode.
    pushEvent('landing_view');
  }

  // Store links are ordinary anchors (work without JavaScript and ad blockers).
  // Opening a new tab keeps the landing page alive for asynchronous analytics.
  function onStoreClick(event) {
    if (event.type === 'auxclick' && event.button !== 1) return;
    const link = event.target.closest('a[data-store][data-placement]');
    if (!link || !stores.has(link.dataset.store) || !placements.has(link.dataset.placement)) return;
    if (id && consent !== 'yes') return;
    const details = { store: link.dataset.store, placement: link.dataset.placement };
    pushEvent('store_click', details);
    if (id && initialized && typeof window.ym === 'function') {
      const goal = details.store === 'rustore' ? 'rustore_click' : 'google_play_click';
      try { window.ym(id, 'reachGoal', goal, { ...details, ...campaign }); } catch { /* links remain functional */ }
    }
  }
  document.addEventListener('click', onStoreClick);
  document.addEventListener('auxclick', onStoreClick);
})();
