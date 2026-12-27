/* =====================================================================
   VFX NOVEL — SAFE VERSION CHECKER / UPDATER (vfx-updater.js)
   Non-intrusive: never mutates DOM layout, never reloads in a loop,
   only checks ./version.json and shows an optional dismissible banner.
   ===================================================================== */
(() => {
  'use strict';

  const VERSION_URL = './version.json';
  const STORAGE_KEY = 'vfx_seen_version';
  const CHECK_DELAY_MS = 1800;

  let bannerShown = false;

  function currentSeenVersion() {
    try {
      return localStorage.getItem(STORAGE_KEY) || '';
    } catch (_) {
      return '';
    }
  }

  function saveSeenVersion(v) {
    try {
      localStorage.setItem(STORAGE_KEY, String(v || ''));
    } catch (_) {}
  }

  function showUpdateBanner(remoteVersion, notes) {
    if (bannerShown || document.getElementById('vfxSafeUpdateBanner')) return;
    bannerShown = true;

    const bar = document.createElement('div');
    bar.id = 'vfxSafeUpdateBanner';
    bar.style.cssText = [
      'position:fixed',
      'left:12px',
      'right:12px',
      'bottom:84px',
      'z-index:9950',
      'display:flex',
      'align-items:center',
      'justify-content:space-between',
      'gap:10px',
      'padding:10px 14px',
      'border-radius:14px',
      'background:#181c2b',
      'color:#f3f2f7',
      'border:1px solid rgba(216,180,106,.55)',
      'box-shadow:0 12px 30px rgba(0,0,0,.45)',
      'font-size:13px'
    ].join(';');

    const text = document.createElement('div');
    text.style.flex = '1';
    text.textContent = notes
      ? `नया अपडेट (v${remoteVersion}): ${notes}`
      : `नया अपडेट उपलब्ध है (v${remoteVersion})`;

    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;gap:8px;flex-shrink:0;';

    const reloadBtn = document.createElement('button');
    reloadBtn.type = 'button';
    reloadBtn.textContent = 'अपडेट करें';
    reloadBtn.style.cssText =
      'border:0;border-radius:999px;padding:6px 12px;background:#d8b46a;color:#181208;font-weight:800;cursor:pointer;';

    const dismissBtn = document.createElement('button');
    dismissBtn.type = 'button';
    dismissBtn.textContent = 'बाद में';
    dismissBtn.style.cssText =
      'border:1px solid rgba(255,255,255,.22);border-radius:999px;padding:6px 10px;background:transparent;color:#fff;cursor:pointer;';

    reloadBtn.onclick = async () => {
      saveSeenVersion(remoteVersion);
      try {
        if ('serviceWorker' in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map(r => r.update().catch(() => {})));
        }
      } catch (_) {}
      const url = new URL(location.href);
      url.searchParams.set('v', String(remoteVersion || Date.now()));
      location.replace(url.toString());
    };

    dismissBtn.onclick = () => {
      saveSeenVersion(remoteVersion);
      bar.remove();
    };

    actions.appendChild(reloadBtn);
    actions.appendChild(dismissBtn);
    bar.appendChild(text);
    bar.appendChild(actions);
    document.body.appendChild(bar);
  }

  async function checkVersion() {
    try {
      const res = await fetch(`${VERSION_URL}?_=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      const remoteVersion = data && (data.version || data.v || data.build);
      if (!remoteVersion) return;

      const seen = currentSeenVersion();
      if (!seen) {
        saveSeenVersion(remoteVersion);
        return;
      }
      if (String(remoteVersion) !== String(seen)) {
        showUpdateBanner(remoteVersion, data.notes || data.message || '');
      }
    } catch (_) {
      // Fail silently so app UI and auth are never affected.
    }
  }

  function start() {
    setTimeout(checkVersion, CHECK_DELAY_MS);
  }

  if (document.readyState === 'complete') {
    start();
  } else {
    window.addEventListener('load', start, { once: true });
  }
})();
