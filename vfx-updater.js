/* =====================================================================
   VFX NOVEL — AUTO UPDATE BANNER (vfx-updater.js)
   Simple popup: "नया अपडेट आया है" + "अभी अपडेट करें"
   ===================================================================== */
(() => {
  'use strict';

  const VERSION_KEY = 'vfx_app_version';
  const VERSION_URL = './version.json';
  let popupShown = false;

  // Inject minimal dark-gold styling matching VFX NOVEL
  const style = document.createElement('style');
  style.id = 'vfx-updater-style';
  style.textContent = `
    .vfx-upd-back{
      position:fixed;inset:0;background:rgba(0,0,0,.72);z-index:9999;
      display:flex;align-items:center;justify-content:center;padding:20px;
      backdrop-filter:blur(6px);animation:vfxUpdFade .22s ease;
    }
    @keyframes vfxUpdFade{from{opacity:0}to{opacity:1}}
    .vfx-upd-card{
      width:min(320px,100%);background:linear-gradient(155deg,#171a29,#0f111c);
      border:1.5px solid rgba(216,180,106,.55);border-radius:22px;
      padding:26px 22px 22px;text-align:center;color:#f5f3ef;
      box-shadow:0 24px 60px rgba(0,0,0,.65);
      font-family:Inter,system-ui,-apple-system,sans-serif;
    }
    .vfx-upd-ico{
      width:52px;height:52px;margin:0 auto 12px;border-radius:50%;
      background:linear-gradient(135deg,rgba(216,180,106,.22),rgba(216,180,106,.06));
      border:1px solid rgba(216,180,106,.45);display:grid;place-items:center;
      font-size:24px;
    }
    .vfx-upd-title{
      font-size:18px;font-weight:800;margin:0 0 18px;color:#fff9ec;
      line-height:1.4;
    }
    .vfx-upd-btn{
      width:100%;border:0;border-radius:14px;padding:12px 16px;
      background:linear-gradient(135deg,#e2be72,#c1923f);color:#1a140a;
      font-size:15px;font-weight:800;cursor:pointer;
      box-shadow:0 8px 22px rgba(216,180,106,.32);
      transition:transform .15s ease,opacity .15s ease;
    }
    .vfx-upd-btn:active{transform:scale(.97)}
    .vfx-upd-btn:disabled{opacity:.7;cursor:wait}
  `;
  document.head.appendChild(style);

  async function applyUpdate(latestVersion, btn) {
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'अपडेट हो रहा है…';
    }
    try {
      localStorage.setItem(VERSION_KEY, latestVersion);
    } catch (_) {}

    // Clear all browser/PWA caches
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map(k => caches.delete(k)));
      }
    } catch (_) {}

    // Refresh or unregister service workers so fresh files load
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map(r => r.update().catch(() => {})));
      }
    } catch (_) {}

    // Force fresh reload with cache-busting parameter
    const url = new URL(window.location.href);
    url.searchParams.set('v', latestVersion);
    window.location.replace(url.toString());
  }

  function showUpdatePopup(latestVersion) {
    if (popupShown || document.getElementById('vfxUpdatePopup')) return;
    popupShown = true;

    const back = document.createElement('div');
    back.className = 'vfx-upd-back';
    back.id = 'vfxUpdatePopup';
    back.innerHTML = `
      <div class="vfx-upd-card" role="dialog" aria-modal="true">
        <div class="vfx-upd-ico">🚀</div>
        <h3 class="vfx-upd-title">नया अपडेट आया है</h3>
        <button type="button" class="vfx-upd-btn" id="vfxDoUpdateBtn">अभी अपडेट करें</button>
      </div>
    `;
    document.body.appendChild(back);

    const btn = document.getElementById('vfxDoUpdateBtn');
    if (btn) {
      btn.onclick = () => applyUpdate(latestVersion, btn);
    }
  }

  async function checkVersion() {
    try {
      const res = await fetch(`${VERSION_URL}?t=${Date.now()}`, {
        cache: 'no-store'
      });
      if (!res.ok) return;
      const data = await res.json();
      const latest = String(data?.version || '').trim();
      if (!latest) return;

      let stored = null;
      try {
        stored = localStorage.getItem(VERSION_KEY);
      } catch (_) {}

      if (!stored) {
        // First time setup: save current version silently
        try {
          localStorage.setItem(VERSION_KEY, latest);
        } catch (_) {}
        return;
      }

      if (stored !== latest) {
        showUpdatePopup(latest);
      }
    } catch (_) {}
  }

  // Check on load and whenever user returns to the app
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', checkVersion);
  } else {
    checkVersion();
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkVersion();
  });
})();
