(() => {
  'use strict';
  if (window.__vfxAddonLoaded) return;
  window.__vfxAddonLoaded = true;

  const SUPABASE_URL = 'https://tdexmxocxygkghygtfct.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_4yRGNKQUwwoM5XXICv9CVw_PqUxhWpD';
  const SUPPORT_EMAIL = 'support@vfxnovel.in';

  // Anti-cheat Read Time settings
  const IDLE_LIMIT_MS = 45000;      // 45 सेकंड तक स्क्रीन न हिलने पर टाइमर रुक जाएगा
  const FLUSH_INTERVAL_SEC = 20;    // हर 20 सेकंड की एक्टिव रीडिंग पर सेव होगा
  const MIN_FLUSH_SEC = 8;          // कम से कम 8 सेकंड पढ़ने पर ही सेव होगा

  const storyMeta = new Map();      // story_id -> { id, title, author_id, views, is_contest, contest_badge, word_count, avg_rating, rating_count, read_seconds, cover_url, published_at, created_at }
  const storyByTitle = new Map();   // normalized title -> meta
  const loggedViewsSession = new Set();

  let isMutating = false;
  let decorateTimer = null;

  // Read Time active state
  let currentReadStory = null;      // { id, author_id, title, wordCount, maxDailySec }
  let pendingReadSeconds = 0;
  let lastActivityTs = Date.now();
  let isWindowFocused = !document.hidden;

  // Dashboard period state
  let dashPeriod = '30d';           // '30d' or 'today'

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

  function formatDurationHindi(totalSec) {
    const s = Math.max(0, Math.floor(Number(totalSec || 0)));
    if (s < 60) return `${s} सेकंड`;
    const mins = Math.floor(s / 60);
    if (mins < 60) return `${mins} मिनट`;
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return remMins > 0 ? `${hrs} घंटे ${remMins} मि.` : `${hrs} घंटे`;
  }

  function getTodayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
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
            return { token: session.access_token, userId: String(session.user.id) };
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

  // Anti-cheat: शब्दों के हिसाब से एक दिन की अधिकतम वैध पठन सीमा
  function calcMaxDailySeconds(wordCount) {
    const wc = Math.max(50, Number(wordCount || 0));
    return Math.max(60, Math.min(3600, Math.ceil((wc / 120) * 60)));
  }

  function getDailyLoggedSeconds(storyId) {
    try {
      return Number(localStorage.getItem(`vfx-rt-${getTodayKey()}-${storyId}`) || 0);
    } catch (_) {
      return 0;
    }
  }

  function addDailyLoggedSeconds(storyId, sec) {
    try {
      const key = `vfx-rt-${getTodayKey()}-${storyId}`;
      const prev = Number(localStorage.getItem(key) || 0);
      localStorage.setItem(key, String(prev + sec));
    } catch (_) {}
  }

  function calcRankScore(m) {
    if (!m) return -1;
    const v = Number(m.views || 0);
    const avg = Number(m.avg_rating || 0);
    const cnt = Number(m.rating_count || 0);
    const rtMins = Math.floor(Number(m.read_seconds || 0) / 60);
    const ratingBoost = avg > 0 ? (avg * 10) + (avg * Math.min(cnt, 25) * 8) : 0;
    const readTimeBoost = Math.min(rtMins, 300) * 3;
    return v + ratingBoost + readTimeBoost;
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
        author_id: r.author_id ? String(r.author_id) : (prev.author_id || ''),
        views: r.views !== undefined && r.views !== null ? Number(r.views) : (prev.views || 0),
        is_contest: Boolean(r.is_contest || r.entry_id || r.contest_id || prev.is_contest),
        contest_badge: r.contest_badge || r.badge_label || prev.contest_badge || '',
        word_count: r.word_count !== undefined && r.word_count !== null ? Number(r.word_count) : (prev.word_count || 0),
        cover_url: r.cover_url || prev.cover_url || '',
        published_at: r.published_at || prev.published_at || '',
        created_at: r.created_at || prev.created_at || '',
        avg_rating: prev.avg_rating || 0,
        rating_count: prev.rating_count || 0,
        read_seconds: prev.read_seconds || 0
      };
      storyMeta.set(id, meta);
      if (meta.title) storyByTitle.set(normTitle(meta.title), meta);
    });
  }

  // 1) मुख्य Read Feed की क्वेरी को ऑटोमैटिक views DESC करना और मेटाडेटा कैश करना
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
      .vfx-card-readtime {
        color: #0284c7;
        font-weight: 600;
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
      .vfx-reader-rt {
        color: #0284c7;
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

      /* Dedicated "मेरी रचनाएँ" Page Overlay */
      .vfx-myworks-overlay {
        display: none;
        position: fixed;
        inset: 0;
        z-index: 9990;
        background: var(--bg, #ffffff);
        color: var(--text, #0f172a);
        overflow-y: auto;
        padding-bottom: 84px;
      }
      .vfx-myworks-overlay.open {
        display: block;
      }
      .vfx-myworks-topbar {
        position: sticky;
        top: 0;
        z-index: 10;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 12px 14px;
        background: var(--nav, rgba(255, 255, 255, 0.96));
        border-bottom: 1px solid var(--line, #e2e8f0);
        backdrop-filter: blur(8px);
      }
      .vfx-myworks-back {
        border: 1px solid var(--line, #e2e8f0);
        background: var(--panel, #ffffff);
        color: var(--text, #0f172a);
        border-radius: 10px;
        padding: 6px 12px;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
      }
      .vfx-myworks-heading {
        font-size: 16px;
        font-weight: 800;
        margin: 0;
        flex: 1;
        text-align: center;
      }
      .vfx-myworks-body {
        max-width: 680px;
        margin: 0 auto;
        padding: 14px;
      }
      .vfx-mw-section-title {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 14px;
        font-weight: 800;
        color: var(--text, #0f172a);
        margin: 6px 0 10px;
      }
      .vfx-mw-section-sub {
        font-size: 11px;
        font-weight: 600;
        color: var(--muted, #64748b);
      }
      .vfx-mw-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin-bottom: 20px;
      }
      .vfx-mw-card {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 10px;
        border-radius: 14px;
        border: 1px solid var(--line, #e2e8f0);
        background: var(--panel, #ffffff);
        cursor: pointer;
        text-align: left;
        width: 100%;
        box-shadow: 0 1px 3px rgba(15, 23, 42, 0.03);
      }
      .vfx-mw-card.top-pick {
        border-color: #bae6fd;
        background: linear-gradient(90deg, rgba(240, 249, 255, 0.75) 0%, var(--panel, #ffffff) 65%);
      }
      :root[data-theme="midnight"] .vfx-mw-card.top-pick {
        border-color: rgba(14, 165, 233, 0.35);
        background: var(--panel, #161822);
      }
      .vfx-mw-cover {
        width: 52px;
        height: 70px;
        border-radius: 9px;
        object-fit: cover;
        flex-shrink: 0;
        background: linear-gradient(135deg, #0ea5e9, #1d4ed8);
        display: flex;
        align-items: center;
        justify-content: center;
        color: #ffffff;
        font-size: 20px;
        font-weight: 800;
      }
      .vfx-mw-info {
        flex: 1;
        min-width: 0;
      }
      .vfx-mw-rank {
        display: inline-block;
        font-size: 10.5px;
        font-weight: 800;
        color: #0284c7;
        background: rgba(14, 165, 233, 0.12);
        padding: 2px 7px;
        border-radius: 999px;
        margin-bottom: 4px;
      }
      .vfx-mw-title {
        font-size: 14px;
        font-weight: 700;
        color: var(--text, #0f172a);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        margin-bottom: 4px;
      }
      .vfx-mw-meta {
        font-size: 11.5px;
        color: var(--muted, #64748b);
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
      }
      .vfx-mw-empty {
        text-align: center;
        padding: 28px 16px;
        color: var(--muted, #64748b);
        font-size: 13px;
        border: 1px dashed var(--line, #e2e8f0);
        border-radius: 14px;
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

  // 5-स्टार रेटिंग लोड और सेव करना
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

  // सभी कहानियों का कुल पठन समय (story_read_time) लोड करना
  async function fetchReadTimeSummary() {
    try {
      const r = await origFetch(
        `${SUPABASE_URL}/rest/v1/story_read_time?select=story_id,seconds&limit=2000`,
        { headers: getHeaders(false) }
      );
      if (!r.ok) return;
      const rows = await r.json();
      if (!Array.isArray(rows)) return;
      const totals = new Map();
      rows.forEach((row) => {
        const sid = String(row.story_id || '');
        const sec = Number(row.seconds || 0);
        if (!sid || sec <= 0) return;
        totals.set(sid, (totals.get(sid) || 0) + sec);
      });
      totals.forEach((sec, sid) => {
        const prev = storyMeta.get(sid) || { id: sid };
        prev.read_seconds = sec;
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

  // Anti-Cheat Read Time Tracker (Active Reading Only)
  function isReaderVisible() {
    const contentEl = document.getElementById('readerContent');
    if (!contentEl) return false;
    if (contentEl.offsetParent === null) return false;
    return countWords(contentEl.textContent) > 0;
  }

  function flushReadTime(useKeepalive) {
    if (!currentReadStory || pendingReadSeconds < MIN_FLUSH_SEC) return;

    // 1. Self-Read Block: लेखक खुद अपनी रचना पढ़े तो समय सेव न हो
    const sess = getAuthSession();
    if (sess && currentReadStory.author_id && sess.userId === currentReadStory.author_id) {
      pendingReadSeconds = 0;
      return;
    }

    // 2. Daily & Word-Count Cap
    const alreadyToday = getDailyLoggedSeconds(currentReadStory.id);
    const remainingAllowed = Math.max(0, currentReadStory.maxDailySec - alreadyToday);
    if (remainingAllowed <= 0) {
      pendingReadSeconds = 0;
      return;
    }

    const secToSend = Math.min(pendingReadSeconds, remainingAllowed);
    if (secToSend < MIN_FLUSH_SEC) return;

    pendingReadSeconds = 0;
    addDailyLoggedSeconds(currentReadStory.id, secToSend);

    const payload = {
      story_id: currentReadStory.id,
      author_id: currentReadStory.author_id || null,
      reader_key: getDeviceRaterKey(),
      seconds: secToSend
    };

    try {
      origFetch(`${SUPABASE_URL}/rest/v1/story_read_time`, {
        method: 'POST',
        headers: getHeaders(true),
        body: JSON.stringify(payload),
        keepalive: Boolean(useKeepalive)
      }).catch(() => {});
    } catch (_) {}
  }

  function syncActiveReadStory() {
    if (!isReaderVisible()) {
      if (currentReadStory) {
        flushReadTime(true);
        currentReadStory = null;
      }
      return;
    }

    const meta = getCurrentReaderStory();
    const contentEl = document.getElementById('readerContent');
    if (!meta || !contentEl) return;

    if (!currentReadStory || currentReadStory.id !== meta.id) {
      if (currentReadStory) flushReadTime(true);
      const wc = countWords(contentEl.textContent);
      currentReadStory = {
        id: meta.id,
        author_id: meta.author_id || '',
        title: meta.title || '',
        wordCount: wc,
        maxDailySec: calcMaxDailySeconds(wc)
      };
      pendingReadSeconds = 0;
      lastActivityTs = Date.now();
    }
  }

  function startReadTimeTracker() {
    const markActive = () => { lastActivityTs = Date.now(); };
    ['scroll', 'touchstart', 'touchmove', 'mousemove', 'keydown', 'click'].forEach((ev) => {
      window.addEventListener(ev, markActive, { passive: true });
    });

    window.addEventListener('focus', () => {
      isWindowFocused = true;
      lastActivityTs = Date.now();
    });
    window.addEventListener('blur', () => {
      isWindowFocused = false;
      flushReadTime(true);
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        isWindowFocused = false;
        flushReadTime(true);
      } else {
        isWindowFocused = true;
        lastActivityTs = Date.now();
      }
    });
    window.addEventListener('pagehide', () => flushReadTime(true));

    setInterval(() => {
      syncActiveReadStory();
      if (!currentReadStory) return;
      if (document.hidden || !isWindowFocused) return;
      if (Date.now() - lastActivityTs > IDLE_LIMIT_MS) return;

      const sess = getAuthSession();
      if (sess && currentReadStory.author_id && sess.userId === currentReadStory.author_id) return;
      if (getDailyLoggedSeconds(currentReadStory.id) >= currentReadStory.maxDailySec) return;

      pendingReadSeconds += 1;
      if (pendingReadSeconds >= FLUSH_INTERVAL_SEC) {
        flushReadTime(false);
      }
    }, 1000);
  }

  // 2) रीडर में शब्द गिनती, व्यूज, पठन समय, 5-स्टार रेटिंग और एक्शन बटन (Like/Follow/Share/Comments) को नीचे लाना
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
        if (infoRow) {
          if (!infoRow.querySelector('.vfx-reader-views')) {
            const span = document.createElement('span');
            span.className = 'vfx-reader-views';
            span.textContent = ` · 👁 ${formatViews(meta.views)} views`;
            infoRow.appendChild(span);
          }
          if (meta.read_seconds >= 60 && !infoRow.querySelector('.vfx-reader-rt')) {
            const rtSpan = document.createElement('span');
            rtSpan.className = 'vfx-reader-rt';
            rtSpan.textContent = ` · ⏱ ${formatDurationHindi(meta.read_seconds)}`;
            infoRow.appendChild(rtSpan);
          }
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

  // 3) कहानी कार्ड्स पर व्यूज, औसत रेटिंग और पठन समय दिखाना + कम्बाइंड स्कोर रैंकिंग
  function decorateGrid(gridId, sortByScore) {
    const grid = document.getElementById(gridId);
    if (!grid) return;
    const cards = Array.from(grid.querySelectorAll('article.book[data-story]'));
    if (!cards.length) return;

    isMutating = true;
    try {
      if (sortByScore && storyMeta.size > 0) {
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
        const rtMins = Math.floor(Number(meta.read_seconds || 0) / 60);
        const rtPart = rtMins >= 1
          ? `<span class="vfx-card-readtime">⏱ ${rtMins} मि.</span>`
          : '';
        const contestPart = meta.is_contest
          ? `<span class="vfx-contest-tag">🏆 प्रतियोगिता</span>`
          : '';
        const html = `<span>👁 ${formatViews(meta.views)} views</span>${ratingPart}${rtPart}${contestPart}`;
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

  // 6) अलग "मेरी रचनाएँ" पेज (ऊपर टॉप रचनाएँ, नीचे सबसे नई प्रकाशित पहले)
  function ensureMyWorksOverlay() {
    let overlay = document.getElementById('vfxMyWorksOverlay');
    if (overlay) return overlay;

    overlay = document.createElement('div');
    overlay.id = 'vfxMyWorksOverlay';
    overlay.className = 'vfx-myworks-overlay';
    overlay.innerHTML = `
      <div class="vfx-myworks-topbar">
        <button type="button" class="vfx-myworks-back" id="vfxMyWorksClose">← वापस</button>
        <h3 class="vfx-myworks-heading">📚 मेरी रचनाएँ</h3>
        <span style="width:64px"></span>
      </div>
      <div class="vfx-myworks-body" id="vfxMyWorksBody">
        <div class="vfx-mw-empty">रचनाएँ लोड हो रही हैं...</div>
      </div>
    `;
    document.body.appendChild(overlay);

    overlay.querySelector('#vfxMyWorksClose').addEventListener('click', () => {
      overlay.classList.remove('open');
    });

    return overlay;
  }

  function openStoryFromMyWorks(storyId) {
    const overlay = document.getElementById('vfxMyWorksOverlay');
    if (overlay) overlay.classList.remove('open');

    const card = document.querySelector(`article.book[data-story="${storyId}"]`);
    if (card) {
      card.click();
      return;
    }

    // यदि कार्ड अभी DOM में नहीं है तो Read पेज पर जाएँ और फिर खोलें
    const navRead = document.querySelector('.bottomnav [data-page="read"], #navRead');
    if (navRead) navRead.click();
    setTimeout(() => {
      const retryCard = document.querySelector(`article.book[data-story="${storyId}"]`);
      if (retryCard) retryCard.click();
    }, 350);
  }

  function renderMyWorkCard(story, rankIndex) {
    const meta = storyMeta.get(String(story.id)) || {};
    const views = Number(story.views ?? meta.views ?? 0);
    const avgRating = Number(meta.avg_rating || 0);
    const readSec = Number(meta.read_seconds || 0);
    const rtMins = Math.floor(readSec / 60);

    const coverHtml = story.cover_url
      ? `<img class="vfx-mw-cover" src="${escapeHtml(story.cover_url)}" alt="">`
      : `<div class="vfx-mw-cover">📖</div>`;

    const rankBadge = rankIndex
      ? `<div class="vfx-mw-rank">🏆 #${rankIndex} टॉप रचना</div>`
      : '';

    const ratingHtml = avgRating > 0 ? `<span style="color:#f59e0b;font-weight:700">⭐ ${avgRating}</span>` : '';
    const rtHtml = rtMins >= 1 ? `<span style="color:#0284c7;font-weight:600">⏱ ${rtMins} मि.</span>` : '';

    return `
      <button type="button" class="vfx-mw-card ${rankIndex ? 'top-pick' : ''}" data-open-story="${escapeHtml(story.id)}">
        ${coverHtml}
        <div class="vfx-mw-info">
          ${rankBadge}
          <div class="vfx-mw-title">${escapeHtml(story.title || 'बिना शीर्षक')}</div>
          <div class="vfx-mw-meta">
            <span>👁 ${formatViews(views)} views</span>
            ${ratingHtml}
            ${rtHtml}
          </div>
        </div>
      </button>
    `;
  }

  async function openMyWorksPage() {
    const overlay = ensureMyWorksOverlay();
    const body = overlay.querySelector('#vfxMyWorksBody');
    overlay.classList.add('open');

    const sess = getAuthSession();
    if (!sess || !sess.userId) {
      body.innerHTML = '<div class="vfx-mw-empty">अपनी रचनाएँ देखने के लिए कृपया लॉगिन करें।</div>';
      return;
    }

    body.innerHTML = '<div class="vfx-mw-empty">आपकी रचनाएँ लोड हो रही हैं...</div>';

    try {
      const res = await origFetch(
        `${SUPABASE_URL}/rest/v1/stories?select=id,title,cover_url,views,published_at,created_at,author_id&author_id=eq.${sess.userId}&status=eq.published&order=published_at.desc.nullslast,created_at.desc`,
        { headers: getHeaders(true) }
      );
      if (!res.ok) {
        body.innerHTML = '<div class="vfx-mw-empty">रचनाएँ लोड नहीं हो सकीं। कृपया दोबारा प्रयास करें।</div>';
        return;
      }
      const rows = await res.json();
      if (!Array.isArray(rows) || rows.length === 0) {
        body.innerHTML = '<div class="vfx-mw-empty">अभी आपकी कोई प्रकाशित रचना नहीं है। लिखना शुरू करें!</div>';
        return;
      }

      cacheStoryMeta(rows);

      // 1) टॉप रचनाएँ (व्यूज़ + रेटिंग + पठन समय स्कोर के हिसाब से टॉप 3)
      const byRank = [...rows].sort((a, b) => {
        const ma = storyMeta.get(String(a.id)) || a;
        const mb = storyMeta.get(String(b.id)) || b;
        return calcRankScore(mb) - calcRankScore(ma);
      });
      const topCount = Math.min(3, byRank.length);
      const topStories = byRank.slice(0, topCount);
      const topIds = new Set(topStories.map((s) => String(s.id)));

      // 2) बाकी रचनाएँ (सबसे लास्ट प्रकाशित सबसे पहले - Newest First)
      const byNewest = [...rows].sort((a, b) => {
        const ta = new Date(a.published_at || a.created_at || 0).getTime();
        const tb = new Date(b.published_at || b.created_at || 0).getTime();
        return tb - ta;
      });
      const restStories = byNewest.filter((s) => !topIds.has(String(s.id)));

      let html = `
        <div class="vfx-mw-section-title">
          <span>🏆 टॉप रचनाएँ</span>
          <span class="vfx-mw-section-sub">व्यूज़, रेटिंग व पठन समय</span>
        </div>
        <div class="vfx-mw-list">
          ${topStories.map((s, idx) => renderMyWorkCard(s, idx + 1)).join('')}
        </div>
      `;

      if (restStories.length > 0) {
        html += `
          <div class="vfx-mw-section-title">
            <span>🕒 बाकी रचनाएँ</span>
            <span class="vfx-mw-section-sub">सबसे नई पहले (${restStories.length})</span>
          </div>
          <div class="vfx-mw-list">
            ${restStories.map((s) => renderMyWorkCard(s, 0)).join('')}
          </div>
        `;
      } else if (rows.length > 1) {
        html += `
          <div class="vfx-mw-section-title">
            <span>🕒 प्रकाशन क्रम (सबसे नई पहले)</span>
            <span class="vfx-mw-section-sub">कुल ${rows.length}</span>
          </div>
          <div class="vfx-mw-list">
            ${byNewest.map((s) => renderMyWorkCard(s, 0)).join('')}
          </div>
        `;
      }

      body.innerHTML = html;
      body.querySelectorAll('[data-open-story]').forEach((btn) => {
        btn.addEventListener('click', () => openStoryFromMyWorks(btn.dataset.openStory));
      });
    } catch (_) {
      body.innerHTML = '<div class="vfx-mw-empty">नेटवर्क त्रुटि। कृपया एक सेकंड बाद फिर प्रयास करें।</div>';
    }
  }

  // 7) प्रोफ़ाइल पेज: 3 कॉम्पैक्ट बटन (मेरी रचनाएँ | मोनेटाइजेशन | डैशबोर्ड) + ग्रोथ डैशबोर्ड (आज और पिछले 30 दिन)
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
      setVal('vfxDashReadTime', '0 मिनट', 'लॉगिन आवश्यक');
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
      const sRes = await origFetch(
        `${SUPABASE_URL}/rest/v1/stories?select=id,views&author_id=eq.${sess.userId}`,
        { headers }
      );
      const myStories = sRes.ok ? await sRes.json() : [];
      const storyIds = Array.isArray(myStories) ? myStories.map((s) => s.id) : [];
      const inList = storyIds.length ? `(${storyIds.join(',')})` : null;

      // 1. फ़ॉलोअर्स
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
      let totalReadSec = 0;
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

        // 3. लाइक्स (इंगेजमेंट)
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

        // 5. व्यूज़ (story_views_log)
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

        // 6. कुल पठन समय (story_read_time)
        try {
          const rtRes = await origFetch(
            `${SUPABASE_URL}/rest/v1/story_read_time?select=seconds&story_id=in.${inList}&created_at=gte.${encodeURIComponent(sinceIso)}`,
            { headers }
          );
          if (rtRes.ok) {
            const rtData = await rtRes.json();
            if (Array.isArray(rtData)) {
              totalReadSec = rtData.reduce((acc, row) => acc + Number(row.seconds || 0), 0);
            }
          }
        } catch (_) {}
      }

      const periodLabel = dashPeriod === 'today' ? 'आज की बढ़त' : 'पिछले 30 दिन';
      setVal('vfxDashViews', formatViews(periodViews), periodLabel);
      setVal('vfxDashFollowers', '+' + formatViews(newFollowers), periodLabel);
      setVal('vfxDashReviews', formatViews(newComments), 'नई टिप्पणियाँ');
      setVal('vfxDashEngage', formatViews(newLikes + newComments), `${newLikes} लाइक · ${newComments} समीक्षा`);
      setVal('vfxDashRating', avgRatingText, ratingSub);
      setVal(
        'vfxDashReadTime',
        formatDurationHindi(totalReadSec),
        dashPeriod === 'today' ? 'आज का असली पठन समय' : 'पिछले 30 दिन का पठन समय'
      );
    } catch (_) {}
  }

  function setupProfileCompactAndDashboard() {
    const profilePage = document.getElementById('page-profile');
    if (!profilePage || profilePage.querySelector('.vfx-profile-tri-row')) return;

    const buttons = Array.from(profilePage.querySelectorAll('button, a'));
    const origWorksBtn = buttons.find((el) => (el.textContent || '').includes('मेरी रचनाएँ'));
    const monetizeBtn = buttons.find((el) => (el.textContent || '').includes('मोनेटाइजेशन'));

    if (!origWorksBtn || !monetizeBtn) return;

    const triRow = document.createElement('div');
    triRow.className = 'vfx-profile-tri-row';
    origWorksBtn.parentElement.insertBefore(triRow, origWorksBtn);

    // "मेरी रचनाएँ" को सीधे स्टूडियो में जाने से रोककर अपना नया पेज खोलने के लिए नया बटन बनाएँ
    const newWorksBtn = document.createElement('button');
    newWorksBtn.type = 'button';
    newWorksBtn.id = 'vfxProfileMyWorksBtn';
    newWorksBtn.className = 'vfx-profile-tri-btn';
    newWorksBtn.innerHTML = '<span>📚</span><span>मेरी रचनाएँ</span>';
    newWorksBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openMyWorksPage();
    });
    origWorksBtn.style.display = 'none';

    monetizeBtn.classList.add('vfx-profile-tri-btn');

    const dashBtn = document.createElement('button');
    dashBtn.type = 'button';
    dashBtn.id = 'vfxProfileDashBtn';
    dashBtn.className = 'vfx-profile-tri-btn';
    dashBtn.innerHTML = '<span>📊</span><span>डैशबोर्ड</span>';

    triRow.appendChild(newWorksBtn);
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
        <div class="vfx-dash-card wide">
          <div>
            <div class="vfx-dash-k">⏱ कुल पठन समय (Read Time)</div>
            <div class="vfx-dash-sub" id="vfxDashReadTimeSub">पिछले 30 दिन का पठन समय</div>
          </div>
          <div class="vfx-dash-v" id="vfxDashReadTime">...</div>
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
          `${SUPABASE_URL}/rest/v1/stories?select=id,title,author_id,views,is_contest,contest_badge,cover_url,published_at,created_at&status=eq.published&order=views.desc.nullslast&limit=200`,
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
    fetchReadTimeSummary();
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
    startReadTimeTracker();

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


/* =========================================================
   1. AUTO COVER IMAGE COMPRESSOR (ऑटो इमेज कंप्रेसर)
   2MB-10MB की कवर फ़ोटो चुनते ही अपने आप ~150KB (HD) हो जाएगी
   ========================================================= */
(function initAutoImageCompressor() {
  const MAX_WIDTH = 900;     // बुक कवर के लिए पर्याप्त HD चौड़ाई
  const QUALITY = 0.78;      // साफ़ क्वालिटी, कम MB

  document.addEventListener('change', async function (e) {
    const input = e.target;
    if (!input || input.tagName !== 'INPUT' || input.type !== 'file') return;
    if (input.dataset.vfxCompressed === '1') {
      input.dataset.vfxCompressed = '0';
      return;
    }

    const file = input.files && input.files[0];
    if (!file || !file.type.startsWith('image/')) return;
    if (file.size <= 250 * 1024) return; // 250KB से छोटी फ़ोटो को बदलने की ज़रूरत नहीं

    e.stopImmediatePropagation();

    try {
      const compressedFile = await compressImageFile(file, MAX_WIDTH, QUALITY);
      const dt = new DataTransfer();
      dt.items.add(compressedFile);
      input.files = dt.files;
      input.dataset.vfxCompressed = '1';

      const oldKB = Math.round(file.size / 1024);
      const newKB = Math.round(compressedFile.size / 1024);
      showVfxMiniToast(`कवर ऑटो-कंप्रेस हो गया: ${oldKB}KB → ${newKB}KB`);

      input.dispatchEvent(new Event('change', { bubbles: true }));
    } catch (err) {
      console.error('Image compression failed:', err);
    }
  }, true);

  function compressImageFile(file, maxWidth, quality) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onerror = reject;
      reader.onload = (ev) => {
        const img = new Image();
        img.src = ev.target.result;
        img.onerror = reject;
        img.onload = () => {
          let width = img.width;
          let height = img.height;
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);

          canvas.toBlob(
            (blob) => {
              if (!blob) return reject(new Error('Blob creation failed'));
              const newName = file.name.replace(/\.[^.]+$/, '') + '.jpg';
              resolve(new File([blob], newName, { type: 'image/jpeg', lastModified: Date.now() }));
            },
            'image/jpeg',
            quality
          );
        };
      };
    });
  }

  function showVfxMiniToast(msg) {
    const t = document.createElement('div');
    t.textContent = msg;
    t.style.cssText =
      'position:fixed;bottom:80px;left:50%;transform:translateX(-50%);background:#0f172a;color:#fff;padding:10px 16px;border-radius:999px;font-size:13px;z-index:99999;box-shadow:0 4px 12px rgba(0,0,0,0.25);';
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 3000);
  }
})();


/* =========================================================
   2. ACTIVE #HASHTAGS + TAG/GENRE SEARCH (टैग और जॉनर सर्च)
   डिस्क्रिप्शन के #टैग क्लिकेबल होंगे और सर्च बॉक्स में भी काम करेंगे
   ========================================================= */
(function initActiveHashtagsAndSearch() {
  const style = document.createElement('style');
  style.textContent = `
    .vfx-hashtag {
      color: #0284c7;
      font-weight: 600;
      cursor: pointer;
      display: inline-block;
      margin: 0 2px;
    }
    .vfx-hashtag:hover { text-decoration: underline; }
  `;
  document.head.appendChild(style);

  const HASHTAG_REGEX = /#([\u0900-\u097F\w]+)/g;
  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'CODE', 'PRE', 'A', 'BUTTON']);
  let storySearchIndex = [];

  function normalizeText(str) {
    return (str || '')
      .toLowerCase()
      .replace(/[#_]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  async function loadStoriesIndexFromDB() {
    try {
      const sbClient = window.supabaseClient || window.sb || window._supabase;
      if (!sbClient || typeof sbClient.from !== 'function') return;

      const { data, error } = await sbClient
        .from('stories')
        .select('id, title, category, description, summary, tags');

      if (!error && Array.isArray(data)) {
        storySearchIndex = data.map((s) => ({
          id: String(s.id),
          titleNorm: normalizeText(s.title),
          fullText: normalizeText(
            `${s.title || ''} ${s.category || ''} ${s.description || ''} ${s.summary || ''} ${s.tags || ''}`
          ),
        }));
      }
    } catch (e) {}
  }

  function linkifyHashtags(root = document.body) {
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    const nodesToReplace = [];
    let node;

    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent || SKIP_TAGS.has(parent.tagName)) continue;
      if (parent.isContentEditable || parent.classList.contains('vfx-hashtag')) continue;
      if (HASHTAG_REGEX.test(node.nodeValue)) {
        nodesToReplace.push(node);
      }
      HASHTAG_REGEX.lastIndex = 0;
    }

    nodesToReplace.forEach((textNode) => {
      const span = document.createElement('span');
      span.innerHTML = textNode.nodeValue.replace(HASHTAG_REGEX, (match) => {
        return `<span class="vfx-hashtag" data-vfx-tag="${match}">${match}</span>`;
      });
      textNode.replaceWith(span);
    });
  }

  function applyTagAwareSearch(query) {
    const q = normalizeText(query);
    const cards = document.querySelectorAll(
      '[data-story-id], .story-card, .book-card, .novel-card'
    );
    if (!cards.length) return;

    cards.forEach((card) => {
      if (!q) {
        card.style.display = '';
        return;
      }

      const cardText = normalizeText(card.innerText);
      const storyId = card.getAttribute('data-story-id');

      let dbMatch = false;
      if (storySearchIndex.length) {
        const matchedStory = storySearchIndex.find(
          (s) => (storyId && s.id === storyId) || (s.titleNorm && cardText.includes(s.titleNorm))
        );
        if (matchedStory && matchedStory.fullText.includes(q)) {
          dbMatch = true;
        }
      }

      const isMatch = cardText.includes(q) || dbMatch;
      card.style.display = isMatch ? '' : 'none';
    });
  }

  document.addEventListener('input', function (e) {
    const el = e.target;
    if (!el || el.tagName !== 'INPUT') return;
    const isSearch =
      el.type === 'search' ||
      /search|खोज/i.test(el.id || '') ||
      /search|खोज/i.test(el.placeholder || '');

    if (!isSearch) return;
    setTimeout(() => applyTagAwareSearch(el.value), 60);
  });

  document.addEventListener('click', function (e) {
    const tagEl = e.target.closest('.vfx-hashtag');
    if (!tagEl) return;

    e.preventDefault();
    e.stopPropagation();

    const tag = tagEl.getAttribute('data-vfx-tag');
    const cleanTag = normalizeText(tag);

    const searchInput = document.querySelector(
      'input[type="search"], input[id*="search" i], input[placeholder*="खोज" i], input[placeholder*="search" i]'
    );

    if (searchInput) {
      searchInput.value = cleanTag;
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
      searchInput.focus();
      searchInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      navigator.clipboard?.writeText(tag);
      alert(`टैग चुना गया: ${tag}`);
    }
  });

  let timer;
  const observer = new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(() => linkifyHashtags(document.body), 300);
  });

  window.addEventListener('DOMContentLoaded', () => {
    loadStoriesIndexFromDB();
    linkifyHashtags(document.body);
    observer.observe(document.body, { childList: true, subtree: true });
  });
})();
/* =========================================================
   3. UNIQUE STORY VIEW SYSTEM (पक्का यूनिक व्यू सिस्टम)
   ========================================================= */
window.recordUniqueVfxView = async function (storyId) {
  if (!storyId) return;
  try {
    const sbClient = window.supabaseClient || window.sb || window._supabase;
    if (!sbClient) return;

    // 1. लॉग-इन यूज़र है तो उसकी user.id लें, वरना ब्राउज़र की पक्की Guest ID बनाएँ
    let viewerKey = '';
    const { data: authData } = await sbClient.auth.getUser();
    if (authData && authData.user && authData.user.id) {
      viewerKey = 'u_' + authData.user.id;
    } else {
      let guestId = localStorage.getItem('vfx_guest_viewer_id');
      if (!guestId) {
        guestId = 'g_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
        localStorage.setItem('vfx_guest_viewer_id', guestId);
      }
      viewerKey = guestId;
    }

    // 2. Supabase फ़ंक्शन को कॉल करें
    await sbClient.rpc('increment_unique_story_view', {
      p_story_id: String(storyId),
      p_viewer_key: viewerKey,
    });
  } catch (err) {
    console.error('Unique view error:', err);
  }
};
