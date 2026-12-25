(() => {
  'use strict';
  if (window.__vfxAddonLoaded) return;
  window.__vfxAddonLoaded = true;

  const SUPABASE_URL = 'https://tdexmxocxygkghygtfct.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_4yRGNKQUwwoM5XXICv9CVw_PqUxhWpD';
  const SUPPORT_EMAIL = 'support@vfxnovel.in';

  const storyMeta = new Map();    // key: story_id -> { id, title, author_id, views, is_contest, contest_badge, word_count, avg_rating, rating_count }
  const storyByTitle = new Map(); // key: normalized title -> meta
  const loggedViewsSession = new Set();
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

  function getAuthSession() {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('sb-') && k.endsWith('-auth-token')) {
          const raw = localStorage.getItem(k);
          if (!raw) continue;
          const parsed = JSON.parse(raw);
          const session = parsed && (parsed.currentSession || parsed);
          if (session && session.access_token && session.user && session.user.id) {
            return { token: session.access_token, userId: session.user.id };
          }
        }
      }
    } catch (_) {}
    return null;
  }

  function getHeaders(withAuth) {
    const h = {
      apikey: SUPABASE_KEY,
      Authorization: 'Bearer ' + SUPABASE_KEY,
      'Content-Type': 'application/json'
    };
    if (withAuth) {
      const sess = getAuthSession();
      if (sess && sess.token) {
        h.Authorization = 'Bearer ' + sess.token;
      }
    }
    return h;
  }

  function getDeviceRaterKey() {
    const sess = getAuthSession();
    if (sess && sess.userId) return 'u_' + sess.userId;
    try {
      let k = localStorage.getItem('vfx-rater-key');
      if (!k) {
        k = 'g_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
        localStorage.setItem('vfx-rater-key', k);
      }
      return k;
    } catch (_) {
      return 'g_anon';
    }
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
        author_id: r.author_id || prev.author_id || '',
        views: r.views !== undefined && r.views !== null ? Number(r.views) : (prev.views || 0),
        is_contest: Boolean(r.is_contest || r.entry_id || r.contest_id || prev.is_contest),
        contest_badge: r.contest_badge || r.badge_label || prev.contest_badge || '',
        word_count: r.word_count !== undefined && r.word_count !== null ? Number(r.word_count) : (prev.word_count || 0),
        avg_rating: prev.avg_rating || 0,
        rating_count: prev.rating_count || 0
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
        color: var(--muted, #64748b);
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
        line-height: 1.3;
      }
      .vfx-contest-tag {
        color: var(--accent, #0ea5e9);
        font-weight: 700;
      }
      .vfx-card-rating {
        color: #f59e0b;
        font-weight: 700;
      }
      .vfx-reader-wc {
        text-align: right;
        font-size: 13px;
        font-weight: 700;
        color: var(--muted, #64748b);
        padding: 8px 10px 10px;
        letter-spacing: 0.3px;
        user-select: none;
      }
      .vfx-reader-views {
        color: var(--accent, #0ea5e9);
        font-weight: 600;
      }
      .vfx-contest-views {
        margin-top: 6px;
        font-size: 11px;
        color: var(--muted, #64748b);
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }
      .vfx-support-footer {
        margin: 28px 0 8px;
        padding-top: 14px;
        border-top: 1px solid var(--line, #e2e8f0);
        text-align: center;
        font-size: 12px;
        color: var(--muted, #64748b);
      }

      /* Reader Bottom Actions & 5-Star Rating */
      .vfx-reader-bottom-wrap {
        margin: 10px 0 18px;
        padding: 14px;
        border-radius: 14px;
        border: 1px solid var(--line, #e2e8f0);
        background: var(--panel, #ffffff);
      }
      .vfx-rating-box {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px;
        padding-bottom: 12px;
        margin-bottom: 12px;
        border-bottom: 1px solid var(--line, #e2e8f0);
      }
      .vfx-rating-label {
        font-size: 13px;
        font-weight: 600;
        color: var(--text, #0f172a);
      }
      .vfx-stars {
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }
      .vfx-star-btn {
        background: none;
        border: none;
        font-size: 22px;
        line-height: 1;
        cursor: pointer;
        padding: 2px;
        color: #cbd5e1;
        transition: transform 0.12s ease, color 0.12s ease;
      }
      .vfx-star-btn.active {
        color: #f59e0b;
      }
      .vfx-star-btn:active {
        transform: scale(1.2);
      }
      .vfx-rating-avg {
        font-size: 12px;
        color: var(--muted, #64748b);
        font-weight: 600;
        margin-left: 4px;
      }
      .vfx-reader-actions-row {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
        justify-content: flex-start;
      }

      /* Profile Compact 3-Button Row & Growth Dashboard */
      .vfx-profile-tri-row {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 8px;
        margin: 12px 0;
      }
      .vfx-profile-tri-btn {
        display: flex !important;
        flex-direction: column !important;
        align-items: center !important;
        justify-content: center !important;
        gap: 4px !important;
        padding: 10px 6px !important;
        min-height: 62px !important;
        width: 100% !important;
        margin: 0 !important;
        border-radius: 14px !important;
        border: 1px solid var(--line, #e2e8f0) !important;
        background: var(--panel, #ffffff) !important;
        color: var(--text, #0f172a) !important;
        font-size: 12px !important;
        font-weight: 700 !important;
        text-align: center !important;
        cursor: pointer !important;
        box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04) !important;
      }
      .vfx-profile-tri-btn.vfx-dash-active {
        border-color: #0ea5e9 !important;
        background: rgba(14, 165, 233, 0.08) !important;
        color: #0284c7 !important;
      }

      .vfx-dash-panel {
        display: none;
        margin: 0 0 16px;
        padding: 14px;
        border-radius: 16px;
        border: 1px solid #bae6fd;
        background: linear-gradient(180deg, rgba(240, 249, 255, 0.9) 0%, var(--panel, #ffffff) 100%);
      }
      :root[data-theme="midnight"] .vfx-dash-panel {
        border-color: rgba(14, 165, 233, 0.35);
        background: var(--panel, #161822);
      }
      .vfx-dash-panel.open {
        display: block;
      }
      .vfx-dash-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 12px;
        flex-wrap: wrap;
      }
      .vfx-dash-title {
        font-size: 15px;
        font-weight: 800;
        color: var(--text, #0f172a);
        margin: 0;
      }
      .vfx-dash-tabs {
        display: inline-flex;
        background: var(--panel2, #f0f9ff);
        border: 1px solid var(--line, #e2e8f0);
        border-radius: 999px;
        padding: 2px;
        gap: 2px;
      }
      .vfx-dash-tab {
        border: none;
        background: transparent;
        color: var(--muted, #64748b);
        font-size: 11.5px;
        font-weight: 700;
        padding: 5px 11px;
        border-radius: 999px;
        cursor: pointer;
      }
      .vfx-dash-tab.active {
        background: #0ea5e9;
        color: #ffffff;
      }
      .vfx-dash-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 8px;
      }
      .vfx-dash-card {
        background: var(--panel, #ffffff);
        border: 1px solid var(--line, #e2e8f0);
        border-radius: 12px;
        padding: 10px 12px;
      }
      .vfx-dash-card.wide {
        grid-column: span 2;
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .vfx-dash-k {
        font-size: 11.5px;
        color: var(--muted, #64748b);
        font-weight: 600;
        margin-bottom: 4px;
      }
      .vfx-dash-v {
        font-size: 19px;
        font-weight: 800;
        color: var(--text, #0f172a);
        line-height: 1.1;
      }
      .vfx-dash-sub {
        font-size: 10.5px;
        color: #0284c7;
        font-weight: 600;
        margin-top: 3px;
      }
      @media (max-width: 520px) {
        .vfx-card-views { font-size: 9.5px; gap: 4px; }
      }
    `;
    document.head.appendChild(style);
  }

  // रीडर में वर्तमान कहानी की पहचान
  function getCurrentReaderStory() {
    const metaEl = document.getElementById('readerMeta');
    if (!metaEl) return null;
    const h2 = metaEl.querySelector('h2');
    if (!h2) return null;
    return storyByTitle.get(normTitle(h2.textContent)) || null;
  }

  // आज/30 दिन के व्यूज़ के लिए सेशन में एक बार व्यू लॉग करना
  async function logStoryView(meta) {
    if (!meta || !meta.id || loggedViewsSession.has(meta.id)) return;
    loggedViewsSession.add(meta.id);
    try {
      await origFetch(`${SUPABASE_URL}/rest/v1/story_views_log`, {
        method: 'POST',
        headers: getHeaders(true),
        body: JSON.stringify({
          story_id: meta.id,
          author_id: meta.author_id || null
        })
      });
    } catch (_) {}
  }

  // 5-स्टार रेटिंग सेव और लोड करना
  async function fetchRatingsSummary() {
    try {
      const r = await origFetch(
        `${SUPABASE_URL}/rest/v1/story_ratings?select=story_id,rating&limit=1000`,
        { headers: getHeaders(false) }
      );
      if (!r.ok) return;
      const rows = await r.json();
      if (!Array.isArray(rows)) return;
      const agg = new Map();
      rows.forEach((row) => {
        const sid = String(row.story_id || '');
        const val = Number(row.rating || 0);
        if (!sid || val < 1 || val > 5) return;
        const cur = agg.get(sid) || { sum: 0, count: 0 };
        cur.sum += val;
        cur.count += 1;
        agg.set(sid, cur);
      });
      agg.forEach((v, sid) => {
        const prev = storyMeta.get(sid) || { id: sid };
        prev.avg_rating = Number((v.sum / v.count).toFixed(1));
        prev.rating_count = v.count;
        storyMeta.set(sid, prev);
      });
      scheduleDecorate();
    } catch (_) {}
  }

  async function submitStoryRating(storyId, stars, statusEl) {
    if (!storyId) return;
    const raterKey = getDeviceRaterKey();
    const sess = getAuthSession();
    try {
      localStorage.setItem('vfx-rated-' + storyId, String(stars));
    } catch (_) {}

    if (statusEl) statusEl.textContent = 'सेव हो रहा है...';
    try {
      const headers = getHeaders(true);
      headers.Prefer = 'resolution=merge-duplicates';
      const r = await origFetch(`${SUPABASE_URL}/rest/v1/story_ratings?on_conflict=story_id,rater_key`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          story_id: storyId,
          user_id: sess ? sess.userId : null,
          rater_key: raterKey,
          rating: stars
        })
      });
      if (r.ok) {
        if (statusEl) statusEl.textContent = `आपने ${stars}★ रेटिंग दी ✓`;
        fetchRatingsSummary();
      } else {
        if (statusEl) statusEl.textContent = `${stars}★ सहेजा गया`;
      }
    } catch (_) {
      if (statusEl) statusEl.textContent = `${stars}★ सहेजा गया`;
    }
  }

  // 2) रीडर में शब्द गिनती, व्यूज, 5-स्टार रेटिंग और एक्शन बटन (Like/Follow/Share/Comments) को नीचे लाना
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

    const meta = getCurrentReaderStory();
    if (meta) {
      logStoryView(meta);
      if (metaEl) {
        const infoRow = metaEl.querySelector('.muted');
        if (infoRow && !infoRow.querySelector('.vfx-reader-views')) {
          const span = document.createElement('span');
          span.className = 'vfx-reader-views';
          span.textContent = ` · 👁 ${formatViews(meta.views)} views`;
          infoRow.appendChild(span);
        }
      }
    }

    relocateReaderActionsAndRating(contentEl, wcEl, meta);
  }

  function relocateReaderActionsAndRating(contentEl, wcEl, meta) {
    let wrap = document.getElementById('vfxReaderBottomWrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'vfxReaderBottomWrap';
      wrap.className = 'vfx-reader-bottom-wrap';
      wrap.innerHTML = `
        <div class="vfx-rating-box">
          <span class="vfx-rating-label">इस रचना को रेटिंग दें:</span>
          <div class="vfx-stars" id="vfxReaderStars">
            <button type="button" class="vfx-star-btn" data-star="1">★</button>
            <button type="button" class="vfx-star-btn" data-star="2">★</button>
            <button type="button" class="vfx-star-btn" data-star="3">★</button>
            <button type="button" class="vfx-star-btn" data-star="4">★</button>
            <button type="button" class="vfx-star-btn" data-star="5">★</button>
            <span class="vfx-rating-avg" id="vfxReaderRatingAvg"></span>
          </div>
        </div>
        <div class="vfx-reader-actions-row" id="vfxReaderBottomActions"></div>
      `;
      (wcEl || contentEl).insertAdjacentElement('afterend', wrap);

      const starsWrap = wrap.querySelector('#vfxReaderStars');
      starsWrap.addEventListener('click', (e) => {
        const btn = e.target.closest('.vfx-star-btn');
        if (!btn) return;
        const val = Number(btn.dataset.star || 0);
        if (!val) return;
        starsWrap.querySelectorAll('.vfx-star-btn').forEach((b) => {
          b.classList.toggle('active', Number(b.dataset.star) <= val);
        });
        const curMeta = getCurrentReaderStory();
        const avgEl = wrap.querySelector('#vfxReaderRatingAvg');
        submitStoryRating(curMeta ? curMeta.id : null, val, avgEl);
      });
    }

    // वर्तमान कहानी की सेव की गई रेटिंग और औसत दिखाएँ
    const avgEl = wrap.querySelector('#vfxReaderRatingAvg');
    const starsBtns = wrap.querySelectorAll('.vfx-star-btn');
    if (meta && meta.id) {
      let savedStar = 0;
      try { savedStar = Number(localStorage.getItem('vfx-rated-' + meta.id) || 0); } catch (_) {}
      starsBtns.forEach((b) => b.classList.toggle('active', Number(b.dataset.star) <= savedStar));
      if (avgEl && !avgEl.textContent.includes('✓')) {
        avgEl.textContent = meta.avg_rating > 0 ? `⭐ ${meta.avg_rating} (${meta.rating_count})` : '';
      }
    }

    // ऊपर के Like / Follow / Share / Comments बटन नीचे लाएँ (select ड्रॉपडाउन ऊपर ही रहेगा)
    const actionsRow = wrap.querySelector('#vfxReaderBottomActions');
    const readerPage = contentEl.closest('section, main, .page') || document;
    const allBtns = Array.from(readerPage.querySelectorAll('button'));

    allBtns.forEach((btn) => {
      if (wrap.contains(btn) || contentEl.contains(btn)) return;
      const txt = (btn.textContent || '').trim().toLowerCase();
      const isAction =
        txt.includes('like') ||
        txt.includes('follow') ||
        txt.includes('share') ||
        txt.includes('comment') ||
        txt.includes('पसंद') ||
        txt.includes('फ़ॉलो') ||
        txt.includes('शेयर') ||
        txt.includes('कमेंट') ||
        txt.includes('टिप्पणी');
      if (isAction) {
        actionsRow.appendChild(btn);
      }
    });
  }

  // 3) कहानी कार्ड्स पर व्यूज और औसत रेटिंग दिखाना
  function decorateGrid(gridId, sortByViews) {
    const grid = document.getElementById(gridId);
    if (!grid) return;
    const cards = Array.from(grid.querySelectorAll('article.book[data-story]'));
    if (!cards.length) return;

    isMutating = true;
    try {
      if (sortByViews && storyMeta.size > 0) {
        const calcRankScore = (m) => {
          if (!m) return -1;
          const v = Number(m.views || 0);
          const avg = Number(m.avg_rating || 0);
          const cnt = Number(m.rating_count || 0);
          const ratingBoost = avg > 0 ? (avg * 10) + (avg * Math.min(cnt, 25) * 8) : 0;
          return v + ratingBoost;
        };
        const sorted = cards
          .map((el, idx) => {
            const meta = storyMeta.get(String(el.dataset.story || ''));
            return { el, idx, score: calcRankScore(meta) };
          })
          .sort((a, b) => (b.score - a.score) || (a.idx - b.idx));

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

        const ratingPart = meta.avg_rating > 0
          ? `<span class="vfx-card-rating">⭐ ${meta.avg_rating}</span>`
          : '';
        const contestPart = meta.is_contest
          ? `<span class="vfx-contest-tag">🏆 प्रतियोगिता</span>`
          : '';
        const html = `<span>👁 ${formatViews(meta.views)} views</span>${ratingPart}${contestPart}`;
        if (badge.innerHTML !== html) {
          badge.innerHTML = html;
        }
      });
    } finally {
      isMutating = false;
    }
  }

  // 4) प्रतियोगिता सेक्शन (#vfx-contest-root) में व्यूज दिखाना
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

  // 6) प्रोफ़ाइल पेज: 3 कॉम्पैक्ट बटन (मेरी रचनाएँ | मोनेटाइजेशन | डैशबोर्ड) + ग्रोथ डैशबोर्ड (आज और पिछले 30 दिन)
  let dashPeriod = '30d'; // '30d' or 'today'

  async function loadGrowthDashboardStats(panel) {
    const sess = getAuthSession();
    const setVal = (id, val, sub) => {
      const el = panel.querySelector('#' + id);
      if (el) el.textContent = val;
      if (sub !== undefined) {
        const sEl = panel.querySelector('#' + id + 'Sub');
        if (sEl) sEl.textContent = sub;
      }
    };

    if (!sess || !sess.userId) {
      setVal('vfxDashViews', '0', 'लॉगिन आवश्यक');
      setVal('vfxDashFollowers', '0');
      setVal('vfxDashReviews', '0');
      setVal('vfxDashEngage', '0');
      setVal('vfxDashRating', '—');
      return;
    }

    const now = new Date();
    const sinceDate = new Date(now);
    if (dashPeriod === 'today') {
      sinceDate.setHours(0, 0, 0, 0);
    } else {
      sinceDate.setDate(sinceDate.getDate() - 30);
    }
    const sinceIso = sinceDate.toISOString();
    const headers = getHeaders(true);

    try {
      // लेखक की सभी कहानियों की IDs लाएँ
      const sRes = await origFetch(
        `${SUPABASE_URL}/rest/v1/stories?select=id,views&author_id=eq.${sess.userId}`,
        { headers }
      );
      const myStories = sRes.ok ? await sRes.json() : [];
      const storyIds = Array.isArray(myStories) ? myStories.map((s) => s.id) : [];
      const inList = storyIds.length ? `(${storyIds.join(',')})` : null;

      // 1. फ़ॉलोअर्स (नए)
      let newFollowers = 0;
      try {
        const fRes = await origFetch(
          `${SUPABASE_URL}/rest/v1/follows?select=id&following_id=eq.${sess.userId}&created_at=gte.${encodeURIComponent(sinceIso)}`,
          { headers }
        );
        if (fRes.ok) {
          const fData = await fRes.json();
          newFollowers = Array.isArray(fData) ? fData.length : 0;
        }
      } catch (_) {}

      let newComments = 0;
      let newLikes = 0;
      let periodViews = 0;
      let avgRatingText = '—';
      let ratingSub = 'अभी कोई रेटिंग नहीं';

      if (inList) {
        // 2. कुल समीक्षाएँ (Comments)
        try {
          const cRes = await origFetch(
            `${SUPABASE_URL}/rest/v1/story_comments?select=id&story_id=in.${inList}&created_at=gte.${encodeURIComponent(sinceIso)}`,
            { headers }
          );
          if (cRes.ok) {
            const cData = await cRes.json();
            newComments = Array.isArray(cData) ? cData.length : 0;
          }
        } catch (_) {}

        // 3. लाइक्स (इंगेजमेंट के लिए)
        try {
          const lRes = await origFetch(
            `${SUPABASE_URL}/rest/v1/story_likes?select=id&story_id=in.${inList}&created_at=gte.${encodeURIComponent(sinceIso)}`,
            { headers }
          );
          if (lRes.ok) {
            const lData = await lRes.json();
            newLikes = Array.isArray(lData) ? lData.length : 0;
          }
        } catch (_) {}

        // 4. औसत रेटिंग
        try {
          const rRes = await origFetch(
            `${SUPABASE_URL}/rest/v1/story_ratings?select=rating&story_id=in.${inList}&created_at=gte.${encodeURIComponent(sinceIso)}`,
            { headers }
          );
          if (rRes.ok) {
            const rData = await rRes.json();
            if (Array.isArray(rData) && rData.length > 0) {
              const sum = rData.reduce((a, b) => a + Number(b.rating || 0), 0);
              avgRatingText = `⭐ ${(sum / rData.length).toFixed(1)}`;
              ratingSub = `${rData.length} पाठकों की रेटिंग`;
            }
          }
        } catch (_) {}

        // 5. व्यूज़ (story_views_log से)
        try {
          const vRes = await origFetch(
            `${SUPABASE_URL}/rest/v1/story_views_log?select=id&story_id=in.${inList}&created_at=gte.${encodeURIComponent(sinceIso)}`,
            { headers }
          );
          if (vRes.ok) {
            const vData = await vRes.json();
            periodViews = Array.isArray(vData) ? vData.length : 0;
          }
        } catch (_) {}
      }

      const periodLabel = dashPeriod === 'today' ? 'आज की बढ़त' : 'पिछले 30 दिन';
      setVal('vfxDashViews', formatViews(periodViews), periodLabel);
      setVal('vfxDashFollowers', '+' + formatViews(newFollowers), periodLabel);
      setVal('vfxDashReviews', formatViews(newComments), 'नई टिप्पणियाँ');
      setVal('vfxDashEngage', formatViews(newLikes + newComments), `${newLikes} लाइक · ${newComments} समीक्षा`);
      setVal('vfxDashRating', avgRatingText, ratingSub);
    } catch (_) {}
  }

  function setupProfileCompactAndDashboard() {
    const profilePage = document.getElementById('page-profile');
    if (!profilePage || profilePage.querySelector('.vfx-profile-tri-row')) return;

    const buttons = Array.from(profilePage.querySelectorAll('button, a'));
    const worksBtn = buttons.find((el) => (el.textContent || '').includes('मेरी रचनाएँ'));
    const monetizeBtn = buttons.find((el) => (el.textContent || '').includes('मोनेटाइजेशन'));

    if (!worksBtn || !monetizeBtn) return;

    const triRow = document.createElement('div');
    triRow.className = 'vfx-profile-tri-row';

    worksBtn.parentElement.insertBefore(triRow, worksBtn);

    worksBtn.classList.add('vfx-profile-tri-btn');
    monetizeBtn.classList.add('vfx-profile-tri-btn');

    const dashBtn = document.createElement('button');
    dashBtn.type = 'button';
    dashBtn.id = 'vfxProfileDashBtn';
    dashBtn.className = 'vfx-profile-tri-btn';
    dashBtn.innerHTML = '<span>📊</span><span>डैशबोर्ड</span>';

    triRow.appendChild(worksBtn);
    triRow.appendChild(monetizeBtn);
    triRow.appendChild(dashBtn);

    const panel = document.createElement('div');
    panel.id = 'vfxGrowthDashPanel';
    panel.className = 'vfx-dash-panel';
    panel.innerHTML = `
      <div class="vfx-dash-head">
        <h4 class="vfx-dash-title">📊 क्रिएटर ग्रोथ डैशबोर्ड</h4>
        <div class="vfx-dash-tabs">
          <button type="button" class="vfx-dash-tab active" data-period="30d">पिछले 30 दिन</button>
          <button type="button" class="vfx-dash-tab" data-period="today">आज</button>
        </div>
      </div>
      <div class="vfx-dash-grid">
        <div class="vfx-dash-card">
          <div class="vfx-dash-k">👁 व्यूज़</div>
          <div class="vfx-dash-v" id="vfxDashViews">...</div>
          <div class="vfx-dash-sub" id="vfxDashViewsSub">पिछले 30 दिन</div>
        </div>
        <div class="vfx-dash-card">
          <div class="vfx-dash-k">👥 फ़ॉलोअर्स</div>
          <div class="vfx-dash-v" id="vfxDashFollowers">...</div>
          <div class="vfx-dash-sub" id="vfxDashFollowersSub">पिछले 30 दिन</div>
        </div>
        <div class="vfx-dash-card">
          <div class="vfx-dash-k">🔥 इंगेजमेंट</div>
          <div class="vfx-dash-v" id="vfxDashEngage">...</div>
          <div class="vfx-dash-sub" id="vfxDashEngageSub">लाइक + समीक्षा</div>
        </div>
        <div class="vfx-dash-card">
          <div class="vfx-dash-k">💬 कुल समीक्षाएँ</div>
          <div class="vfx-dash-v" id="vfxDashReviews">...</div>
          <div class="vfx-dash-sub" id="vfxDashReviewsSub">नई टिप्पणियाँ</div>
        </div>
        <div class="vfx-dash-card wide">
          <div>
            <div class="vfx-dash-k">⭐ औसत रेटिंग</div>
            <div class="vfx-dash-sub" id="vfxDashRatingSub">पाठकों की रेटिंग</div>
          </div>
          <div class="vfx-dash-v" id="vfxDashRating">...</div>
        </div>
      </div>
    `;
    triRow.insertAdjacentElement('afterend', panel);

    dashBtn.addEventListener('click', () => {
      const isOpen = panel.classList.toggle('open');
      dashBtn.classList.toggle('vfx-dash-active', isOpen);
      if (isOpen) loadGrowthDashboardStats(panel);
    });

    panel.querySelectorAll('.vfx-dash-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        dashPeriod = tab.dataset.period || '30d';
        panel.querySelectorAll('.vfx-dash-tab').forEach((t) => {
          t.classList.toggle('active', t === tab);
        });
        loadGrowthDashboardStats(panel);
      });
    });
  }

  function runDecorators() {
    decorateGrid('storyGrid', true);
    decorateGrid('profileWorksGrid', false);
    decorateGrid('pubAuthorWorksGrid', false);
    decorateContestRoot();
    updateReaderWordCountAndViews();
    setupProfileCompactAndDashboard();
  }

  function scheduleDecorate() {
    clearTimeout(decorateTimer);
    decorateTimer = setTimeout(runDecorators, 60);
  }

  async function fetchFallbackMeta() {
    const headers = getHeaders(false);
    try {
      if (storyMeta.size === 0) {
        const r1 = await origFetch(
          `${SUPABASE_URL}/rest/v1/stories?select=id,title,author_id,views,is_contest,contest_badge&status=eq.published&order=views.desc.nullslast&limit=200`,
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

    fetchRatingsSummary();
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
    observeTarget('page-profile', { childList: true, subtree: true }, setupProfileCompactAndDashboard);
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
