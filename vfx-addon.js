(() => {
  'use strict';
  if (window.__vfxAddonLoaded) return;
  window.__vfxAddonLoaded = true;

  const SUPABASE_URL = 'https://tdexmxocxygkghygtfct.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_4yRGNKQUwwoM5XXICv9CVw_PqUxhWpD';
  const SUPPORT_EMAIL = 'support@vfxnovel.in';

  const storyMeta = new Map();    // key: story_id -> { views, is_contest, contest_badge, word_count, title }
  const storyByTitle = new Map(); // key: normalized title -> meta
  let isMutating = false;
  let decorateTimer = null;

  function normTitle(t) {
    return String(t || '').trim().toLowerCase().replace(/\s+/g, ' ');
  }

  function countWords(text) {
    const cleaned = String(text || '').trim();
    if (!cleaned) return 0;
    return (cleaned.match(/\S+/g) || []).length;
  }

  function formatViews(n) {
    const num = Number(n || 0);
    return Number.isFinite(num) ? num.toLocaleString('en-IN') : '0';
  }

  function cacheStoryMeta(rows) {
    if (!Array.isArray(rows)) return;
    rows.forEach((r) => {
      if (!r || typeof r !== 'object') return;
      const id = String(r.story_id || r.id || '');
      if (!id) return;
      const prev = storyMeta.get(id) || {};
      const meta = {
        id,
        title: r.title || prev.title || '',
        views: r.views !== undefined && r.views !== null ? Number(r.views) : (prev.views || 0),
        is_contest: Boolean(r.is_contest || r.entry_id || r.contest_id || prev.is_contest),
        contest_badge: r.contest_badge || r.badge_label || prev.contest_badge || '',
        word_count: r.word_count !== undefined && r.word_count !== null ? Number(r.word_count) : (prev.word_count || 0)
      };
      storyMeta.set(id, meta);
      if (meta.title) storyByTitle.set(normTitle(meta.title), meta);
    });
  }

  // 1) मुख्य Read Feed की क्वेरी को ऑटोमैटिक views DESC (सबसे ज़्यादा व्यूज टॉप पर) करना
  const origFetch = window.fetch.bind(window);
  window.fetch = async function (input, init) {
    try {
      let url = typeof input === 'string' ? input : (input && input.url ? input.url : '');
      const method = ((init && init.method) || (input && input.method) || 'GET').toUpperCase();

      if (method === 'GET' && url.includes(SUPABASE_URL) && url.includes('/rest/v1/stories?')) {
        const u = new URL(url);
        const isMainFeed =
          u.searchParams.get('status') === 'eq.published' &&
          !u.searchParams.has('author_id') &&
          u.searchParams.get('order') === 'published_at.desc';

        if (isMainFeed) {
          u.searchParams.set('order', 'views.desc.nullslast,published_at.desc');
          const updatedUrl = u.toString();
          input = typeof input === 'string' ? updatedUrl : new Request(updatedUrl, input);
          url = updatedUrl;
        }
      }

      const res = await origFetch(input, init);

      if (
        method === 'GET' &&
        res &&
        res.ok &&
        url.includes(SUPABASE_URL) &&
        (url.includes('/rest/v1/stories?') || url.includes('/rest/v1/contest_public_feed?'))
      ) {
        res
          .clone()
          .json()
          .then((data) => {
            if (Array.isArray(data)) {
              cacheStoryMeta(data);
              scheduleDecorate();
            }
          })
          .catch(() => {});
      }

      return res;
    } catch (_) {
      return origFetch(input, init);
    }
  };

  function injectStyles() {
    if (document.getElementById('vfx-addon-style')) return;
    const style = document.createElement('style');
    style.id = 'vfx-addon-style';
    style.textContent = `
      .vfx-card-views {
        margin-top: 4px;
        font-size: 10.5px;
        color: var(--muted, #a5a6b5);
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
        line-height: 1.3;
      }
      .vfx-contest-tag {
        color: var(--accent, #d8b46a);
        font-weight: 700;
      }
      .vfx-reader-wc {
        text-align: right;
        font-size: 13px;
        font-weight: 700;
        color: var(--muted, #a5a6b5);
        padding: 8px 10px 14px;
        letter-spacing: 0.3px;
        user-select: none;
      }
      .vfx-reader-views {
        color: var(--accent, #d8b46a);
        font-weight: 600;
      }
      .vfx-contest-views {
        margin-top: 6px;
        font-size: 11px;
        color: var(--muted, #a5a6b5);
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }
      .vfx-support-footer {
        margin: 28px 0 8px;
        padding-top: 14px;
        border-top: 1px solid var(--line, #292c3d);
        text-align: center;
        font-size: 12px;
        color: var(--muted, #a5a6b5);
      }
      @media (max-width: 520px) {
        .vfx-card-views { font-size: 9.5px; gap: 4px; }
      }
    `;
    document.head.appendChild(style);
  }

  // 2) रीडर में हर रचना/भाग के नीचे दाएँ कोने पर "शब्द = X" और व्यूज दिखाना
  function updateReaderWordCountAndViews() {
    const contentEl = document.getElementById('readerContent');
    const metaEl = document.getElementById('readerMeta');
    if (!contentEl) return;

    let wcEl = document.getElementById('vfxReaderWordCount');
    if (!wcEl) {
      wcEl = document.createElement('div');
      wcEl.id = 'vfxReaderWordCount';
      wcEl.className = 'vfx-reader-wc';
      contentEl.insertAdjacentElement('afterend', wcEl);
    }

    const wc = countWords(contentEl.textContent);
    const label = wc > 0 ? `शब्द = ${wc}` : '';
    if (wcEl.textContent !== label) {
      wcEl.textContent = label;
    }

    if (metaEl) {
      const h2 = metaEl.querySelector('h2');
      const infoRow = metaEl.querySelector('.muted');
      if (h2 && infoRow && !infoRow.querySelector('.vfx-reader-views')) {
        const meta = storyByTitle.get(normTitle(h2.textContent));
        if (meta) {
          const span = document.createElement('span');
          span.className = 'vfx-reader-views';
          span.textContent = ` · 👁 ${formatViews(meta.views)} views`;
          infoRow.appendChild(span);
        }
      }
    }
  }

  // 3) कहानी कार्ड्स पर व्यूज दिखाना और मुख्य Read Feed को views के हिसाब से टॉप पर रखना
  function decorateGrid(gridId, sortByViews) {
    const grid = document.getElementById(gridId);
    if (!grid) return;
    const cards = Array.from(grid.querySelectorAll('article.book[data-story]'));
    if (!cards.length) return;

    isMutating = true;
    try {
      if (sortByViews && storyMeta.size > 0) {
        const sorted = cards
          .map((el, idx) => {
            const meta = storyMeta.get(String(el.dataset.story || ''));
            return { el, idx, views: meta ? meta.views : -1 };
          })
          .sort((a, b) => (b.views - a.views) || (a.idx - b.idx));

        let orderChanged = false;
        for (let i = 0; i < sorted.length; i++) {
          if (sorted[i].el !== cards[i]) {
            orderChanged = true;
            break;
          }
        }
        if (orderChanged) {
          const frag = document.createDocumentFragment();
          sorted.forEach((item) => frag.appendChild(item.el));
          grid.appendChild(frag);
        }
      }

      cards.forEach((card) => {
        const id = String(card.dataset.story || '');
        const meta = storyMeta.get(id);
        if (!meta) return;
        const info = card.querySelector('.bookinfo');
        if (!info) return;

        let badge = info.querySelector('.vfx-card-views');
        if (!badge) {
          badge = document.createElement('div');
          badge.className = 'vfx-card-views';
          info.appendChild(badge);
        }

        const contestPart = meta.is_contest
          ? `<span class="vfx-contest-tag">🏆 प्रतियोगिता</span>`
          : '';
        const html = `<span>👁 ${formatViews(meta.views)} views</span>${contestPart}`;
        if (badge.innerHTML !== html) {
          badge.innerHTML = html;
        }
      });
    } finally {
      isMutating = false;
    }
  }

  // 4) प्रतियोगिता सेक्शन (#vfx-contest-root) में भी सभी को व्यूज दिखना सुनिश्चित करना
  function decorateContestRoot() {
    const root = document.getElementById('vfx-contest-root');
    if (!root || storyMeta.size === 0) return;

    isMutating = true;
    try {
      const candidates = root.querySelectorAll('[data-story], [data-story-id], article, .card');
      candidates.forEach((card) => {
        if (card.querySelector('.vfx-contest-views')) return;
        const text = (card.textContent || '').toLowerCase();
        if (text.includes('views') || text.includes('व्यू') || text.includes('👁')) return;

        const id = card.dataset.story || card.dataset.storyId || '';
        let meta = id ? storyMeta.get(String(id)) : null;

        if (!meta) {
          const titleEl = card.querySelector('strong, h3, h4, b');
          if (titleEl) {
            meta = storyByTitle.get(normTitle(titleEl.textContent));
          }
        }
        if (!meta) return;

        const el = document.createElement('div');
        el.className = 'vfx-contest-views';
        el.textContent = `👁 ${formatViews(meta.views)} views`;
        card.appendChild(el);
      });
    } finally {
      isMutating = false;
    }
  }

  // 5) प्रोफेशनल सपोर्ट ईमेल (support@vfxnovel.in) जोड़ना
  function injectSupportEmail() {
    const profilePage = document.getElementById('page-profile');
    if (profilePage && !document.getElementById('vfxProfileSupportLink')) {
      const privacyLink = profilePage.querySelector('a[href*="privacy"]');
      if (privacyLink && privacyLink.parentElement) {
        const sep = document.createTextNode(' · ');
        const a = document.createElement('a');
        a.id = 'vfxProfileSupportLink';
        a.className = 'footlink';
        a.href = `mailto:${SUPPORT_EMAIL}`;
        a.textContent = `संपर्क: ${SUPPORT_EMAIL}`;
        privacyLink.parentElement.appendChild(sep);
        privacyLink.parentElement.appendChild(a);
      }
    }

    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn && !document.getElementById('vfxSettingsSupportCard')) {
      const card = document.createElement('div');
      card.id = 'vfxSettingsSupportCard';
      card.className = 'card';
      card.innerHTML = `
        <h3>सहायता और संपर्क</h3>
        <p class="muted" style="font-size:12px;margin:0 0 10px">
          प्रतियोगिता, कॉपीराइट या किसी भी तकनीकी मदद के लिए हमें ईमेल करें:
        </p>
        <div class="row between wrap">
          <a href="mailto:${SUPPORT_EMAIL}" style="font-weight:700;text-decoration:none">${SUPPORT_EMAIL}</a>
          <button type="button" class="btn sm" id="vfxCopySupportBtn">ईमेल कॉपी करें</button>
        </div>
      `;
      logoutBtn.parentElement.insertBefore(card, logoutBtn);

      const copyBtn = document.getElementById('vfxCopySupportBtn');
      if (copyBtn) {
        copyBtn.onclick = () => {
          if (navigator.clipboard) {
            navigator.clipboard.writeText(SUPPORT_EMAIL).then(() => {
              copyBtn.textContent = 'कॉपी हो गया ✓';
              setTimeout(() => (copyBtn.textContent = 'ईमेल कॉपी करें'), 2000);
            }).catch(() => {});
          }
        };
      }
    }

    const readPage = document.getElementById('page-read');
    if (readPage && !document.getElementById('vfxReadSupportFooter')) {
      const foot = document.createElement('div');
      foot.id = 'vfxReadSupportFooter';
      foot.className = 'vfx-support-footer';
      foot.innerHTML = `VFX NOVEL · सहायता: <a class="footlink" href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a> · <a class="footlink" href="./privacy.html">Privacy Policy</a>`;
      readPage.appendChild(foot);
    }
  }

  function runDecorators() {
    decorateGrid('storyGrid', true);
    decorateGrid('profileWorksGrid', false);
    decorateGrid('pubAuthorWorksGrid', false);
    decorateContestRoot();
    updateReaderWordCountAndViews();
  }

  function scheduleDecorate() {
    clearTimeout(decorateTimer);
    decorateTimer = setTimeout(runDecorators, 60);
  }

  async function fetchFallbackMeta() {
    const headers = { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY };
    try {
      if (storyMeta.size === 0) {
        const r1 = await origFetch(
          `${SUPABASE_URL}/rest/v1/stories?select=id,title,views,is_contest,contest_badge&status=eq.published&order=views.desc.nullslast&limit=200`,
          { headers }
        );
        if (r1.ok) cacheStoryMeta(await r1.json());
      }
    } catch (_) {}

    try {
      const r2 = await origFetch(
        `${SUPABASE_URL}/rest/v1/contest_public_feed?select=entry_id,story_id,title,views,word_count,badge_label&order=views.desc.nullslast&limit=100`,
        { headers }
      );
      if (r2.ok) cacheStoryMeta(await r2.json());
    } catch (_) {}

    scheduleDecorate();
  }

  function observeTarget(id, config, cb) {
    const el = document.getElementById(id);
    if (!el) return;
    const obs = new MutationObserver(() => {
      if (isMutating) return;
      cb();
    });
    obs.observe(el, config);
  }

  function startAddon() {
    injectStyles();
    injectSupportEmail();
    runDecorators();

    observeTarget('storyGrid', { childList: true }, scheduleDecorate);
    observeTarget('profileWorksGrid', { childList: true }, scheduleDecorate);
    observeTarget('pubAuthorWorksGrid', { childList: true }, scheduleDecorate);
    observeTarget('vfx-contest-root', { childList: true, subtree: true }, scheduleDecorate);
    observeTarget('readerContent', { childList: true, characterData: true, subtree: true }, updateReaderWordCountAndViews);
    observeTarget('readerMeta', { childList: true, subtree: true }, updateReaderWordCountAndViews);

    setTimeout(fetchFallbackMeta, 1200);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startAddon);
  } else {
    startAddon();
  }
})();


/* === VFX NOVEL: Clean White + Water-Blue UI + Safety Button next to Themes === */
(() => {
  'use strict';

  const STYLE_ID = 'vfx-water-white-ui';
  if (document.getElementById(STYLE_ID)) return;

  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    /* 1. White Theme (Default Primary) with Water-Blue Accent */
    :root[data-theme="white"] {
      color-scheme: light;
      --bg: #ffffff;
      --panel: #ffffff;
      --panel2: #f0f9ff;
      --text: #0f172a;
      --muted: #64748b;
      --line: #e2e8f0;
      --accent: #0ea5e9;
      --accent2: #0284c7;
      --nav: rgba(255, 255, 255, 0.96);
    }

    /* 2. Paper Theme */
    :root[data-theme="paper"] {
      color-scheme: light;
      --bg: #f6f1e7;
      --panel: #fbf8f2;
      --panel2: #efe7d8;
      --text: #221d15;
      --muted: #6c6253;
      --line: #e0d6c5;
      --accent: #0284c7;
      --accent2: #0369a1;
      --nav: rgba(251, 248, 242, 0.96);
    }

    /* 3. Clean Header: No overlapping, compact brand */
    .top {
      display: flex !important;
      align-items: center !important;
      justify-content: space-between !important;
      gap: 8px !important;
      padding: 10px 14px !important;
    }
    .top .brand {
      flex-shrink: 0 !important;
      white-space: nowrap !important;
      font-size: 16px !important;
      letter-spacing: 0.8px !important;
      line-height: 1.1 !important;
    }
    .top .brand small {
      display: block !important;
      font-size: 8px !important;
      letter-spacing: 1.8px !important;
      opacity: 0.75;
    }
    .top .top-actions {
      display: flex !important;
      align-items: center !important;
      gap: 6px !important;
      flex-shrink: 0 !important;
    }
    .top .iconbtn {
      width: 34px !important;
      height: 34px !important;
      border-radius: 10px !important;
      font-size: 16px !important;
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
    }

    /* Hide extra AI / Safety / Reels icons from top bar only (keep them functional in DOM) */
    .top .vfx-hide-in-top {
      display: none !important;
    }

    /* 4. Hero action row (Write + Watch Reel) */
    .vfx-hero-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 12px;
      align-items: center;
    }
    .vfx-btn-water {
      background: transparent;
      border: 1.5px solid #0ea5e9;
      color: #0284c7;
      border-radius: 999px;
      padding: 7px 14px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .vfx-btn-reel {
      background: rgba(14, 165, 233, 0.08);
      border: 1px solid #cbd5e1;
      color: inherit;
      border-radius: 999px;
      padding: 7px 14px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    /* 5. Bottom Navigation: Clean size + Water-blue + button */
    .bottomnav .navitem {
      font-size: 10px !important;
      padding: 6px 2px !important;
    }
    .bottomnav .navitem span {
      font-size: 17px !important;
      line-height: 1.1 !important;
    }
    .bottomnav .navitem[data-page="write"] span,
    .bottomnav .navitem.nav-write span {
      background: #0ea5e9 !important;
      color: #ffffff !important;
      width: 40px !important;
      height: 40px !important;
      border-radius: 50% !important;
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      font-size: 22px !important;
      box-shadow: 0 4px 12px rgba(14, 165, 233, 0.35) !important;
      margin-top: -14px !important;
    }

    /* 6. 3-Mode Bar + Safety Button inside Settings */
    .vfx-mode-bar {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      align-items: center;
      margin-top: 6px;
    }
    .vfx-mode-btn.active {
      background: #0ea5e9 !important;
      color: #ffffff !important;
      border-color: #0ea5e9 !important;
      font-weight: 700 !important;
    }
  `;
  document.head.appendChild(style);

  function applyThemeMode(mode) {
    const valid = ['white', 'paper', 'midnight'].includes(mode) ? mode : 'white';
    document.documentElement.dataset.theme = valid;
    try { localStorage.setItem('vfx-theme', valid); } catch (_) {}
    document.querySelectorAll('.vfx-mode-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.vfxMode === valid);
    });
  }

  function tidyTopHeader() {
    const topActions = document.querySelector('.top .top-actions');
    if (!topActions) return;
    Array.from(topActions.children).forEach((el) => {
      const id = (el.id || '').toLowerCase();
      const title = (el.getAttribute('title') || el.getAttribute('aria-label') || '').toLowerCase();
      const txt = (el.textContent || '').toLowerCase();
      const isNotif = id.includes('notif') || title.includes('notif') || txt.includes('🔔');
      const isSetting = id.includes('setting') || title.includes('setting') || txt.includes('⚙');
      if (!isNotif && !isSetting) {
        el.classList.add('vfx-hide-in-top');
      } else {
        el.classList.remove('vfx-hide-in-top');
      }
    });
  }

  function addHeroButtons() {
    const hero = document.querySelector('.hero, #hero, .hero-card');
    if (!hero || hero.querySelector('.vfx-hero-actions')) return;

    const wrap = document.createElement('div');
    wrap.className = 'vfx-hero-actions';

    const writeBtn = document.createElement('button');
    writeBtn.type = 'button';
    writeBtn.className = 'vfx-btn-water';
    writeBtn.innerHTML = '✍️ लिखना शुरू करें';
    writeBtn.addEventListener('click', () => {
      const navWrite = document.querySelector('.bottomnav [data-page="write"], #navWrite');
      if (navWrite) navWrite.click();
    });

    const reelBtn = document.createElement('button');
    reelBtn.type = 'button';
    reelBtn.className = 'vfx-btn-reel';
    reelBtn.innerHTML = '🎬 रील देखें';
    reelBtn.addEventListener('click', () => {
      const reelTrigger = document.querySelector('[id*="reel" i], [data-page="reels"], [title*="reel" i]');
      if (reelTrigger) {
        reelTrigger.click();
      } else {
        alert('रील सेक्शन अभी लोड हो रहा है। कृपया एक सेकंड बाद फिर प्रयास करें।');
      }
    });

    wrap.appendChild(writeBtn);
    wrap.appendChild(reelBtn);
    hero.appendChild(wrap);
  }

  function addSafetyBtnNextToThemes() {
    const modeBar = document.querySelector('.vfx-mode-bar');
    if (!modeBar || modeBar.querySelector('#vfx-settings-safety-btn')) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'vfx-settings-safety-btn';
    btn.className = 'btn sm';
    btn.style.cssText = 'border:1px solid #0ea5e9; color:#0284c7; background:rgba(14,165,233,0.08); font-weight:600;';
    btn.innerHTML = '🛡️ सुरक्षा व नियम';

    btn.addEventListener('click', () => {
      const topActions = document.querySelector('.top .top-actions');
      if (!topActions) return;
      const safetyTrigger = Array.from(topActions.children).find((el) => {
        const t = ((el.id || '') + ' ' + (el.getAttribute('title') || '') + ' ' + (el.getAttribute('aria-label') || '') + ' ' + (el.textContent || '')).toLowerCase();
        return t.includes('safety') || t.includes('rule') || t.includes('shield') || t.includes('सुरक्षा') || t.includes('🛡');
      });
      if (safetyTrigger) {
        safetyTrigger.click();
      }
    });

    modeBar.appendChild(btn);
  }

  function setupSettingsModes() {
    const settingsPage = document.getElementById('page-settings');
    if (!settingsPage) return;

    if (!settingsPage.querySelector('.vfx-mode-bar')) {
      const existingThemeBtn = settingsPage.querySelector('[data-theme]');
      const container = existingThemeBtn ? existingThemeBtn.parentElement : null;
      if (!container) return;

      const bar = document.createElement('div');
      bar.className = 'vfx-mode-bar';
      bar.innerHTML = `
        <button type="button" class="btn sm vfx-mode-btn" data-vfx-mode="white">White</button>
        <button type="button" class="btn sm vfx-mode-btn" data-vfx-mode="paper">Paper</button>
        <button type="button" class="btn sm vfx-mode-btn" data-vfx-mode="midnight">Night</button>
      `;
      bar.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-vfx-mode]');
        if (btn) applyThemeMode(btn.dataset.vfxMode);
      });

      container.innerHTML = '';
      container.appendChild(bar);
    }

    addSafetyBtnNextToThemes();
  }

  function initVfxUI() {
    const saved = (() => { try { return localStorage.getItem('vfx-theme'); } catch (_) { return null; } })();
    applyThemeMode(saved || 'white');
    tidyTopHeader();
    addHeroButtons();
    setupSettingsModes();

    setTimeout(() => {
      tidyTopHeader();
      addHeroButtons();
      setupSettingsModes();
    }, 1200);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initVfxUI);
  } else {
    initVfxUI();
  }
})();
