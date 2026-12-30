/* VFX NOVEL — Instagram-Style Vertical Reels (v4.0)
 * Connected to Supabase tables: story_reels, reel_likes, reel_comments
 * 15 design themes, vertical snap swipe, double-tap like, comments, pin/delete & MP3 audio
 */
(function () {
  'use strict';
  if (window.__VFX_REELS_V40__) return;
  window.__VFX_REELS_V40__ = true;

  const THEMES = [
    { id: 'royal',      name: 'रॉयल',      bg: 'linear-gradient(160deg,#1a0b2e 0%,#431c5d 55%,#0d0618 100%)', color: '#fdf2ff' },
    { id: 'love',       name: 'प्रेम',      bg: 'linear-gradient(160deg,#2a0814 0%,#7a1c3a 55%,#c94c70 100%)', color: '#fff1f2' },
    { id: 'sunset',     name: 'गोधूलि',     bg: 'linear-gradient(160deg,#2b0f1f 0%,#9e2a2b 55%,#e09f3e 100%)', color: '#fff7ed' },
    { id: 'ocean',      name: 'सागर',      bg: 'linear-gradient(160deg,#031d2c 0%,#0b4f6c 55%,#01baef 100%)', color: '#ecfeff' },
    { id: 'night',      name: 'अर्धरात्रि',  bg: 'linear-gradient(160deg,#020617 0%,#0f172a 55%,#1e293b 100%)', color: '#f8fafc' },
    { id: 'poetry',     name: 'काव्य',      bg: 'linear-gradient(160deg,#081c15 0%,#1b4332 55%,#40916c 100%)', color: '#ecfdf5' },
    { id: 'paper',      name: 'स्याही',     bg: 'linear-gradient(160deg,#f5efe6 0%,#e8dcc8 60%,#d8c3a5 100%)', color: '#2b1e16' },
    { id: 'gold',       name: 'स्वर्ण',     bg: 'linear-gradient(160deg,#1c1608 0%,#5c4209 55%,#b8860b 100%)', color: '#fefce8' },
    { id: 'devotional', name: 'भक्ति',      bg: 'linear-gradient(160deg,#3d1f0e 0%,#9c4a1a 55%,#d98e4d 100%)', color: '#fff7ed' },
    { id: 'satire',     name: 'व्यंग्य',     bg: 'linear-gradient(160deg,#1e1b4b 0%,#4c1d95 55%,#8b5cf6 100%)', color: '#f5f3ff' },
    { id: 'motivation', name: 'प्रेरणा',     bg: 'linear-gradient(160deg,#1f0306 0%,#660708 55%,#a4161a 100%)', color: '#fef2f2' },
    { id: 'rain',       name: 'बारिश',      bg: 'linear-gradient(160deg,#022c22 0%,#065f46 55%,#10b981 100%)', color: '#ecfdf5' },
    { id: 'memory',     name: 'यादें',      bg: 'linear-gradient(160deg,#1a110b 0%,#3c2415 55%,#6f4e37 100%)', color: '#faf5f0' },
    { id: 'neon',       name: 'बेबाक',      bg: 'linear-gradient(160deg,#090014 0%,#240046 50%,#7209b7 100%)', color: '#ffffff' },
    { id: 'sad',        name: 'उदास',       bg: 'linear-gradient(160deg,#111827 0%,#1f2937 55%,#4b5563 100%)', color: '#f9fafb' }
  ];

  const THEME_ALIASES = {
    default: 'royal',
    midnight: 'night',
    rose: 'love',
    forest: 'poetry',
    desert: 'devotional',
    lavender: 'satire',
    crimson: 'motivation',
    emerald: 'rain',
    coffee: 'memory',
    slate: 'sad',
    funny: 'gold',
    hope: 'sunset',
    raw: 'neon'
  };

  const TRACKS = [
    { id: 'none',    label: 'कोई संगीत नहीं',  url: '' },
    { id: 'flute',   label: 'बाँसुरी (Flute)',  url: './flute.mp3' },
    { id: 'serious', label: 'गंभीर (Serious)', url: './serious.mp3' },
    { id: 'funny',   label: 'हास्य (Funny)',   url: './funny.mp3' }
  ];

  let reels = [];
  let likeCounts = new Map();
  let likedByMe = new Set();
  let commentCounts = new Map();
  let audioEl = null;
  let muted = false;
  let selectedTheme = 'royal';
  let loadedOnce = false;
  let currentUid = null;
  let authBound = false;
  let feedObserver = null;
  let activeCommentReelId = null;

  function getSb() {
    return window.sb && typeof window.sb.from === 'function' ? window.sb : null;
  }

  function themeOf(id) {
    const key = String(id || 'royal').trim().toLowerCase();
    const mapped = THEME_ALIASES[key] || key;
    return THEMES.find(t => t.id === mapped) || THEMES[0];
  }

  function resolveTrackUrl(val) {
    const raw = String(val || '').trim();
    if (!raw || raw.toLowerCase() === 'none') return '';
    if (raw.includes('.mp3') || raw.startsWith('./') || raw.startsWith('http')) return raw;
    const found = TRACKS.find(t => t.id === raw.toLowerCase());
    return found ? found.url : '';
  }

  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function sortReels() {
    reels.sort((a, b) => {
      const pDiff = Number(!!b.is_pinned) - Number(!!a.is_pinned);
      if (pDiff !== 0) return pDiff;
      const ta = a.created_at ? new Date(a.created_at).getTime() : 0;
      const tb = b.created_at ? new Date(b.created_at).getTime() : 0;
      return tb - ta;
    });
  }

  async function refreshUserId() {
    const sb = getSb();
    if (!sb) {
      currentUid = null;
      return null;
    }
    try {
      const { data } = await sb.auth.getUser();
      currentUid = data && data.user ? data.user.id : null;
    } catch (_) {
      currentUid = null;
    }
    return currentUid;
  }

  function ensureStyles() {
    if (document.getElementById('vfxReelsV40Style')) return;
    const st = document.createElement('style');
    st.id = 'vfxReelsV40Style';
    st.textContent = `
      #vfxReelsOverlay{position:fixed;inset:0;z-index:99990;background:#000;display:none;flex-direction:column;font-family:inherit}
      #vfxReelsOverlay.open{display:flex}
      .vr-topbar{position:absolute;top:0;left:0;right:0;z-index:10;display:flex;align-items:center;justify-content:space-between;padding:12px 14px;background:linear-gradient(to bottom,rgba(0,0,0,.72),transparent);color:#fff}
      .vr-topbar .vr-title{font-weight:700;font-size:15px}
      .vr-top-actions{display:flex;gap:8px;align-items:center}
      .vr-btn-icon{background:rgba(255,255,255,.16);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,.22);color:#fff;border-radius:999px;padding:6px 12px;font-size:13px;cursor:pointer}
      .vr-feed{flex:1;overflow-y:scroll;scroll-snap-type:y mandatory;-webkit-overflow-scrolling:touch;height:100%}
      .vr-feed::-webkit-scrollbar{display:none}
      .vr-slide{position:relative;height:100dvh;min-height:100vh;width:100%;scroll-snap-align:start;scroll-snap-stop:always;display:flex;align-items:center;justify-content:center;padding:72px 22px 96px;box-sizing:border-box;overflow:hidden;user-select:none}
      .vr-card{max-width:560px;width:100%;text-align:center;line-height:1.75;font-size:clamp(19px,4.6vw,26px);font-weight:600;white-space:pre-wrap;word-break:break-word;text-shadow:0 2px 12px rgba(0,0,0,.22)}
      .vr-meta{position:absolute;left:16px;right:78px;bottom:24px;z-index:5;display:flex;flex-direction:column;gap:6px}
      .vr-author{font-weight:700;font-size:14px;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
      .vr-badge{font-size:11px;padding:2px 8px;border-radius:999px;background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.25)}
      .vr-side{position:absolute;right:12px;bottom:24px;z-index:6;display:flex;flex-direction:column;gap:12px;align-items:center}
      .vr-side button{width:46px;height:46px;border-radius:50%;border:1px solid rgba(255,255,255,.28);background:rgba(0,0,0,.36);backdrop-filter:blur(6px);color:#fff;font-size:17px;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-direction:column;line-height:1}
      .vr-side button.liked{border-color:#fb7185;background:rgba(244,63,94,.28)}
      .vr-side button.active-pin{border-color:#f5b942;background:rgba(245,185,66,.28)}
      .vr-side small{font-size:11px;margin-top:2px;font-weight:600}
      .vr-heart-pop{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(0);font-size:78px;pointer-events:none;opacity:0;transition:transform .28s ease,opacity .28s ease;z-index:8}
      .vr-heart-pop.show{transform:translate(-50%,-50%) scale(1.1);opacity:1}
      .vr-empty{height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;color:#e5e7eb;text-align:center;padding:24px}
      #vfxReelComposer,#vfxReelComments{position:fixed;inset:0;z-index:99995;background:rgba(0,0,0,.76);display:none;align-items:flex-end;justify-content:center;padding:12px}
      #vfxReelComposer.open,#vfxReelComments.open{display:flex}
      .vr-modal{background:#111827;color:#f9fafb;border:1px solid #374151;border-radius:18px;width:100%;max-width:480px;padding:18px;max-height:88vh;overflow-y:auto;box-sizing:border-box}
      .vr-modal textarea{width:100%;min-height:110px;border-radius:12px;border:1px solid #374151;background:#0b1220;color:#fff;padding:12px;font-size:15px;box-sizing:border-box;resize:vertical}
      .vr-themes{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin:12px 0}
      .vr-theme-dot{height:38px;border-radius:10px;border:2px solid transparent;cursor:pointer;font-size:10px;font-weight:700;display:flex;align-items:end;justify-content:center;padding-bottom:3px;color:#fff;text-shadow:0 1px 4px #000}
      .vr-theme-dot.active{border-color:#f5b942;transform:scale(1.05)}
      .vr-row{display:flex;gap:8px;margin-top:12px;justify-content:flex-end}
      .vr-select{width:100%;padding:9px 10px;border-radius:10px;border:1px solid #374151;background:#0b1220;color:#fff}
      .vr-check{display:flex;align-items:center;gap:8px;margin-top:10px;font-size:13px;color:#e5e7eb;cursor:pointer}
      .vr-c-list{max-height:46vh;overflow-y:auto;display:flex;flex-direction:column;gap:8px;margin:10px 0}
      .vr-c-item{background:#1f2937;border-radius:10px;padding:8px 10px;font-size:13px;line-height:1.45}
      .vr-c-item b{display:block;font-size:12px;color:#f5b942;margin-bottom:2px}
      .vr-c-form{display:flex;gap:8px;margin-top:8px}
      .vr-c-form input{flex:1;padding:10px 12px;border-radius:10px;border:1px solid #374151;background:#0b1220;color:#fff;font-size:14px}
    `;
    document.head.appendChild(st);
  }

  function ensureDOM() {
    ensureStyles();
    if (!document.getElementById('vfxReelsOverlay')) {
      const ov = document.createElement('div');
      ov.id = 'vfxReelsOverlay';
      ov.innerHTML = `
        <div class="vr-topbar">
          <div class="vr-title">रील फ़ीड</div>
          <div class="vr-top-actions">
            <button class="vr-btn-icon" id="vrMuteBtn" type="button">🔊</button>
            <button class="vr-btn-icon" id="vrNewBtn" type="button">＋ नई रील</button>
            <button class="vr-btn-icon" id="vrCloseBtn" type="button">✕</button>
          </div>
        </div>
        <div class="vr-feed" id="vrFeed"></div>
      `;
      document.body.appendChild(ov);

      document.getElementById('vrCloseBtn').onclick = closeReels;
      document.getElementById('vrNewBtn').onclick = openComposer;
      document.getElementById('vrMuteBtn').onclick = () => {
        muted = !muted;
        if (audioEl) audioEl.muted = muted;
        document.getElementById('vrMuteBtn').textContent = muted ? '🔇' : '🔊';
      };
    }

    if (!document.getElementById('vfxReelComposer')) {
      const cm = document.createElement('div');
      cm.id = 'vfxReelComposer';
      cm.innerHTML = `
        <div class="vr-modal">
          <h3 style="margin:0 0 10px">नई रील बनाएँ</h3>
          <textarea id="vrInputText" maxlength="400" placeholder="अपनी कविता, शायरी या संवाद यहाँ लिखें..."></textarea>
          <div style="font-size:12px;color:#9ca3af;margin-top:10px">डिज़ाइन थीम चुनें (15 थीम)</div>
          <div class="vr-themes" id="vrThemePicker"></div>
          <div style="font-size:12px;color:#9ca3af;margin:8px 0 4px">बैकग्राउंड संगीत</div>
          <select class="vr-select" id="vrTrackSelect">
            ${TRACKS.map(t => `<option value="${esc(t.id)}">${esc(t.label)}</option>`).join('')}
          </select>
          <label class="vr-check">
            <input type="checkbox" id="vrPinInput"> सबसे ऊपर पिन करें (📌)
          </label>
          <div class="vr-row">
            <button class="vr-btn-icon" id="vrCancelComposer" type="button">रद्द करें</button>
            <button class="vr-btn-icon" id="vrPublishBtn" type="button" style="background:#f5b942;color:#111;border:none;font-weight:700">प्रकाशित करें</button>
          </div>
        </div>
      `;
      document.body.appendChild(cm);

      const picker = document.getElementById('vrThemePicker');
      picker.innerHTML = THEMES.map(t =>
        `<button type="button" class="vr-theme-dot${t.id === selectedTheme ? ' active' : ''}" data-theme-id="${t.id}" style="background:${t.bg}">${esc(t.name)}</button>`
      ).join('');
      picker.onclick = e => {
        const b = e.target.closest('[data-theme-id]');
        if (!b) return;
        selectedTheme = b.dataset.themeId;
        picker.querySelectorAll('.vr-theme-dot').forEach(el => el.classList.toggle('active', el.dataset.themeId === selectedTheme));
      };
      document.getElementById('vrCancelComposer').onclick = () => cm.classList.remove('open');
      document.getElementById('vrPublishBtn').onclick = publishReel;
    }

    if (!document.getElementById('vfxReelComments')) {
      const cbox = document.createElement('div');
      cbox.id = 'vfxReelComments';
      cbox.innerHTML = `
        <div class="vr-modal">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <h3 style="margin:0">टिप्पणियाँ</h3>
            <button class="vr-btn-icon" id="vrCloseComments" type="button">✕</button>
          </div>
          <div class="vr-c-list" id="vrCommentsList"><div style="color:#9ca3af;font-size:13px">लोड हो रहा है…</div></div>
          <form class="vr-c-form" id="vrCommentForm">
            <input id="vrCommentInput" maxlength="300" placeholder="अपनी टिप्पणी लिखें..." autocomplete="off">
            <button class="vr-btn-icon" type="submit" style="background:#f5b942;color:#111;border:none;font-weight:700">भेजें</button>
          </form>
        </div>
      `;
      document.body.appendChild(cbox);
      document.getElementById('vrCloseComments').onclick = () => {
        cbox.classList.remove('open');
        activeCommentReelId = null;
      };
      cbox.onclick = e => {
        if (e.target === cbox) {
          cbox.classList.remove('open');
          activeCommentReelId = null;
        }
      };
      document.getElementById('vrCommentForm').onsubmit = async e => {
        e.preventDefault();
        await postComment();
      };
    }
  }

  async function loadReels(force = false) {
    await refreshUserId();
    if (loadedOnce && !force && reels.length) {
      renderProfileReelsSync();
      return reels;
    }
    const sb = getSb();
    if (!sb) {
      console.error('[VFX REELS] window.sb उपलब्ध नहीं है।');
      return null;
    }

    const { data, error } = await sb
      .from('story_reels')
      .select('id, author_id, author_name, story_id, dialogue_text, theme, created_at, views_count, is_pinned, sound_effect')
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      console.error('[VFX REELS] story_reels load error:', error);
      return null;
    }

    reels = Array.isArray(data) ? data : [];
    sortReels();

    // Load like counts & comment counts for loaded reels
    likeCounts = new Map();
    likedByMe = new Set();
    commentCounts = new Map();

    if (reels.length) {
      const ids = reels.map(r => r.id);
      const [likesRes, commRes] = await Promise.all([
        sb.from('reel_likes').select('reel_id, user_id').in('reel_id', ids),
        sb.from('reel_comments').select('reel_id').in('reel_id', ids)
      ]);

      if (!likesRes.error && Array.isArray(likesRes.data)) {
        likesRes.data.forEach(row => {
          const rid = String(row.reel_id);
          likeCounts.set(rid, (likeCounts.get(rid) || 0) + 1);
          if (currentUid && String(row.user_id) === String(currentUid)) {
            likedByMe.add(rid);
          }
        });
      }
      if (!commRes.error && Array.isArray(commRes.data)) {
        commRes.data.forEach(row => {
          const rid = String(row.reel_id);
          commentCounts.set(rid, (commentCounts.get(rid) || 0) + 1);
        });
      }
    }

    loadedOnce = true;
    renderProfileReelsSync();
    return reels;
  }

  function playTrack(soundVal) {
    const url = resolveTrackUrl(soundVal);
    if (!audioEl) {
      audioEl = new Audio();
      audioEl.loop = true;
    }
    if (!url) {
      audioEl.pause();
      audioEl.src = '';
      return;
    }
    if (audioEl.getAttribute('data-src') !== url) {
      audioEl.setAttribute('data-src', url);
      audioEl.src = url;
    }
    audioEl.muted = muted;
    audioEl.play().catch(() => {});
  }

  function renderFeed(startId) {
    const feed = document.getElementById('vrFeed');
    if (!feed) return;
    if (feedObserver) {
      feedObserver.disconnect();
      feedObserver = null;
    }
    if (!reels.length) {
      playTrack('');
      feed.innerHTML = `<div class="vr-empty"><div>अभी कोई रील उपलब्ध नहीं है।</div><button class="vr-btn-icon" id="vrEmptyNewBtn" type="button">＋ पहली रील बनाएँ</button></div>`;
      const btn = document.getElementById('vrEmptyNewBtn');
      if (btn) btn.onclick = openComposer;
      return;
    }

    feed.innerHTML = reels.map((r, i) => {
      const th = themeOf(r.theme);
      const rid = String(r.id);
      const likes = likeCounts.get(rid) || 0;
      const isLiked = likedByMe.has(rid);
      const cCount = commentCounts.get(rid) || 0;
      const isOwner = !!(currentUid && r.author_id && String(r.author_id) === String(currentUid));

      return `
        <section class="vr-slide" data-idx="${i}" data-id="${esc(rid)}" data-sound="${esc(r.sound_effect || '')}" style="background:${th.bg};color:${th.color}">
          <div class="vr-heart-pop">❤️</div>
          <div class="vr-card">${esc(r.dialogue_text)}</div>
          <div class="vr-meta">
            <div class="vr-author">@${esc(r.author_name || 'लेखक')} <span class="vr-badge" data-views="${esc(rid)}">👁 ${Number(r.views_count || 0)}</span> ${r.is_pinned ? '<span class="vr-badge">📌 पिन</span>' : ''} <span class="vr-badge">${esc(th.name)}</span></div>
          </div>
          <div class="vr-side">
            <button type="button" data-like="${esc(rid)}" class="${isLiked ? 'liked' : ''}" title="लाइक">${isLiked ? '❤️' : '🤍'}<small>${likes}</small></button>
            <button type="button" data-comment="${esc(rid)}" title="टिप्पणियाँ">💬<small>${cCount}</small></button>
            <button type="button" data-share="${esc(rid)}" title="शेयर">↗</button>
            ${isOwner ? `<button type="button" data-pin="${esc(rid)}" class="${r.is_pinned ? 'active-pin' : ''}" title="${r.is_pinned ? 'अनपिन करें' : 'पिन करें'}">📌</button>` : ''}
            ${isOwner ? `<button type="button" data-delete="${esc(rid)}" title="रील हटाएँ">🗑️</button>` : ''}
          </div>
        </section>
      `;
    }).join('');

    let lastTap = 0;
    feed.onclick = async e => {
      const likeBtn = e.target.closest('[data-like]');
      if (likeBtn) {
        await toggleLikeReel(likeBtn.dataset.like, false);
        return;
      }
      const commentBtn = e.target.closest('[data-comment]');
      if (commentBtn) {
        await openComments(commentBtn.dataset.comment);
        return;
      }
      const shareBtn = e.target.closest('[data-share]');
      if (shareBtn) {
        const item = reels.find(x => String(x.id) === String(shareBtn.dataset.share));
        if (item) {
          const shareText = `${item.dialogue_text}\n— ${item.author_name || 'VFX NOVEL'}\nhttps://vfxnovel.in`;
          if (navigator.share) {
            navigator.share({ text: shareText }).catch(() => {});
          } else if (navigator.clipboard) {
            navigator.clipboard.writeText(shareText).catch(() => {});
          }
        }
        return;
      }
      const pinBtn = e.target.closest('[data-pin]');
      if (pinBtn) {
        await togglePinReel(pinBtn.dataset.pin);
        return;
      }
      const delBtn = e.target.closest('[data-delete]');
      if (delBtn) {
        await deleteReel(delBtn.dataset.delete);
        return;
      }
      const slide = e.target.closest('.vr-slide');
      if (slide) {
        const now = Date.now();
        if (now - lastTap < 300) {
          const pop = slide.querySelector('.vr-heart-pop');
          if (pop) {
            pop.classList.add('show');
            setTimeout(() => pop.classList.remove('show'), 450);
          }
          await toggleLikeReel(slide.dataset.id, true);
        }
        lastTap = now;
      }
    };

    feedObserver = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting && en.intersectionRatio >= 0.6) {
          playTrack(en.target.dataset.sound || '');
          countViewLater(en.target.dataset.id);
        }
      });
    }, { root: feed, threshold: 0.6 });
    feed.querySelectorAll('.vr-slide').forEach(s => feedObserver.observe(s));

    if (startId) {
      const target = feed.querySelector(`[data-id="${CSS.escape(String(startId))}"]`);
      if (target) target.scrollIntoView({ behavior: 'auto' });
    }
  }

  // 3 सेकंड तक स्क्रीन पर रहने पर ही रील का व्यू गिना जाए
  let viewTimer = null;
  const countedViews = new Set();
  function countViewLater(rid) {
    clearTimeout(viewTimer);
    if (!rid || countedViews.has(rid)) return;
    viewTimer = setTimeout(async () => {
      const sb = getSb();
      const slide = document.querySelector(`.vr-slide[data-id="${CSS.escape(String(rid))}"]`);
      if (!sb || document.hidden || !slide || !slide.getClientRects().length) return;
      let key = localStorage.getItem('vfx_guest_viewer_id');
      if (!key) {
        key = 'g_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
        localStorage.setItem('vfx_guest_viewer_id', key);
      }
      const { data, error } = await sb.rpc('record_reel_view', { p_reel_id: String(rid), p_viewer_key: key });
      if (error) return console.warn('[VFX REELS] view', error.message);
      countedViews.add(rid);
      const item = reels.find(x => String(x.id) === String(rid));
      if (item) item.views_count = Number(data || 0);
      const el = document.querySelector(`[data-views="${CSS.escape(String(rid))}"]`);
      if (el) el.textContent = `👁 ${Number(data || 0)}`;
    }, 3000);
  }

  function updateLikeButtonUI(rid) {
    const btn = document.querySelector(`[data-like="${CSS.escape(String(rid))}"]`);
    if (!btn) return;
    const isLiked = likedByMe.has(String(rid));
    const count = likeCounts.get(String(rid)) || 0;
    btn.classList.toggle('liked', isLiked);
    btn.innerHTML = `${isLiked ? '❤️' : '🤍'}<small>${count}</small>`;
  }

  async function toggleLikeReel(id, onlyLike = false) {
    const sb = getSb();
    const rid = String(id);
    if (!sb) return;
    await refreshUserId();
    if (!currentUid) {
      alert('लाइक करने के लिए कृपया पहले Google Login करें।');
      return;
    }

    const already = likedByMe.has(rid);
    if (onlyLike && already) return;

    if (already) {
      likedByMe.delete(rid);
      likeCounts.set(rid, Math.max(0, (likeCounts.get(rid) || 1) - 1));
      updateLikeButtonUI(rid);
      const { error } = await sb.from('reel_likes').delete().eq('reel_id', rid).eq('user_id', currentUid);
      if (error) {
        likedByMe.add(rid);
        likeCounts.set(rid, (likeCounts.get(rid) || 0) + 1);
        updateLikeButtonUI(rid);
        console.warn('[VFX REELS] Unlike error:', error);
      }
    } else {
      likedByMe.add(rid);
      likeCounts.set(rid, (likeCounts.get(rid) || 0) + 1);
      updateLikeButtonUI(rid);
      const { error } = await sb.from('reel_likes').insert([{ reel_id: rid, user_id: currentUid }]);
      if (error) {
        likedByMe.delete(rid);
        likeCounts.set(rid, Math.max(0, (likeCounts.get(rid) || 1) - 1));
        updateLikeButtonUI(rid);
        console.warn('[VFX REELS] Like error:', error);
      }
    }
    renderProfileReelsSync();
  }

  async function openComments(id) {
    ensureDOM();
    activeCommentReelId = String(id);
    const modal = document.getElementById('vfxReelComments');
    const list = document.getElementById('vrCommentsList');
    modal.classList.add('open');
    list.innerHTML = '<div style="color:#9ca3af;font-size:13px">टिप्पणियाँ लोड हो रही हैं…</div>';

    const sb = getSb();
    if (!sb) return;
    const { data, error } = await sb
      .from('reel_comments')
      .select('id, author_name, content, created_at')
      .eq('reel_id', activeCommentReelId)
      .order('created_at', { ascending: true })
      .limit(100);

    if (error) {
      list.innerHTML = '<div style="color:#f87171;font-size:13px">टिप्पणियाँ लोड नहीं हो सकीं।</div>';
      return;
    }
    const rows = Array.isArray(data) ? data : [];
    commentCounts.set(activeCommentReelId, rows.length);
    const cBtn = document.querySelector(`[data-comment="${CSS.escape(activeCommentReelId)}"] small`);
    if (cBtn) cBtn.textContent = rows.length;

    if (!rows.length) {
      list.innerHTML = '<div style="color:#9ca3af;font-size:13px">अभी कोई टिप्पणी नहीं है। पहली टिप्पणी लिखें!</div>';
      return;
    }
    list.innerHTML = rows.map(c =>
      `<div class="vr-c-item"><b>${esc(c.author_name || 'पाठक')}</b><div>${esc(c.content)}</div></div>`
    ).join('');
    list.scrollTop = list.scrollHeight;
  }

  async function postComment() {
    const sb = getSb();
    const inp = document.getElementById('vrCommentInput');
    const content = (inp && inp.value || '').trim();
    if (!content || !activeCommentReelId || !sb) return;

    await refreshUserId();
    if (!currentUid) {
      alert('टिप्पणी करने के लिए कृपया पहले Google Login करें।');
      return;
    }
    const profilePen = document.getElementById('profileName')?.textContent?.trim();
    const author_name = (profilePen && profilePen !== 'अतिथि लेखक' ? profilePen : 'पाठक');

    const { error } = await sb
      .from('reel_comments')
      .insert([{ reel_id: activeCommentReelId, user_id: currentUid, author_name, content }]);

    if (error) {
      alert('टिप्पणी नहीं भेजी जा सकी: ' + (error.message || 'त्रुटि'));
      return;
    }
    inp.value = '';
    await openComments(activeCommentReelId);
  }

  async function togglePinReel(id) {
    const sb = getSb();
    const item = reels.find(x => String(x.id) === String(id));
    if (!item || !sb || !currentUid || String(item.author_id) !== String(currentUid)) return;
    const nextPinned = !item.is_pinned;
    const { error } = await sb
      .from('story_reels')
      .update({ is_pinned: nextPinned })
      .eq('id', id)
      .eq('author_id', currentUid);

    if (error) {
      console.error('[VFX REELS] Pin update failed:', error);
      alert('पिन अपडेट नहीं हो सका: ' + (error.message || 'त्रुटि'));
      return;
    }
    item.is_pinned = nextPinned;
    sortReels();
    renderFeed(id);
    renderProfileReelsSync();
  }

  async function deleteReel(id) {
    const sb = getSb();
    const item = reels.find(x => String(x.id) === String(id));
    if (!item || !sb || !currentUid || String(item.author_id) !== String(currentUid)) return;
    if (!confirm('क्या आप इस रील को हमेशा के लिए हटाना चाहते हैं?')) return;

    const { error } = await sb
      .from('story_reels')
      .delete()
      .eq('id', id)
      .eq('author_id', currentUid);

    if (error) {
      console.error('[VFX REELS] Delete failed:', error);
      alert('रील हटाई नहीं जा सकी: ' + (error.message || 'त्रुटि'));
      return;
    }
    reels = reels.filter(x => String(x.id) !== String(id));
    renderFeed(null);
    renderProfileReelsSync();
  }

  async function publishReel() {
    const sb = getSb();
    const txt = (document.getElementById('vrInputText').value || '').trim();
    const sound_effect = document.getElementById('vrTrackSelect').value || 'none';
    const is_pinned = !!(document.getElementById('vrPinInput') && document.getElementById('vrPinInput').checked);
    if (!txt) return alert('कृपया पहले कुछ लिखें।');
    if (!sb) return alert('Supabase कनेक्शन तैयार नहीं है।');

    const { data: sess } = await sb.auth.getUser();
    const user = sess && sess.user;
    if (!user) return alert('रील प्रकाशित करने के लिए कृपया लॉगिन करें।');
    currentUid = user.id;

    const profilePen = document.getElementById('profileName')?.textContent?.trim();
    const author_name = (profilePen && profilePen !== 'अतिथि लेखक' ? profilePen : '') ||
      (user.user_metadata && (user.user_metadata.name || user.user_metadata.full_name)) ||
      (user.email ? user.email.split('@')[0] : 'लेखक');

    const btn = document.getElementById('vrPublishBtn');
    if (btn) btn.disabled = true;

    try {
      const { data, error } = await sb
        .from('story_reels')
        .insert([{
          author_id: user.id,
          author_name,
          dialogue_text: txt,
          theme: selectedTheme,
          views_count: 0,
          is_pinned,
          sound_effect
        }])
        .select('id, author_id, author_name, story_id, dialogue_text, theme, created_at, views_count, is_pinned, sound_effect')
        .single();

      if (error) {
        console.error('[VFX REELS] Publish failed:', error);
        alert('रील प्रकाशित नहीं हो सकी: ' + (error.message || 'त्रुटि'));
        return;
      }

      document.getElementById('vrInputText').value = '';
      if (document.getElementById('vrPinInput')) document.getElementById('vrPinInput').checked = false;
      document.getElementById('vfxReelComposer').classList.remove('open');
      reels.unshift(data);
      sortReels();
      renderFeed(data.id);
      renderProfileReelsSync();
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function renderProfileReelsSync() {
    const grid = document.getElementById('profileReelsGrid');
    const cnt = document.getElementById('profileReelsCount');
    if (!grid) return;

    await refreshUserId();
    if (!currentUid) {
      if (cnt) cnt.textContent = '0 रील';
      grid.innerHTML = '<div class="empty">अपनी रीलें देखने के लिए लॉगिन करें।</div>';
      return;
    }

    const mine = reels.filter(r => r && String(r.author_id) === String(currentUid));
    if (cnt) cnt.textContent = `${mine.length} रील`;

    if (!mine.length) {
      grid.innerHTML = '<div class="empty">अभी कोई रील नहीं है।</div>';
      return;
    }

    grid.innerHTML = mine.map(r => {
      const th = themeOf(r.theme);
      const rid = String(r.id);
      const likes = likeCounts.get(rid) || 0;
      const txt = r.dialogue_text || '';
      return `
        <div class="card" data-open-reel="${esc(rid)}" style="background:${th.bg};color:${th.color};padding:14px;border-radius:12px;cursor:pointer;min-height:110px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;font-weight:600;font-size:13px">
          ${r.is_pinned ? '<span style="font-size:10px;opacity:.9">📌 पिन</span>' : ''}
          <div>${esc(txt.length > 75 ? txt.slice(0, 75) + '…' : txt)}</div>
          <small style="font-size:11px;opacity:.85">❤️ ${likes}</small>
        </div>
      `;
    }).join('');
    grid.onclick = e => {
      const card = e.target.closest('[data-open-reel]');
      if (card) openReels(false, card.dataset.openReel);
    };
  }

  async function openReels(force = false, startId = null) {
    ensureDOM();
    document.getElementById('vfxReelsOverlay').classList.add('open');
    await loadReels(force);
    renderFeed(startId);
  }

  function closeReels() {
    clearTimeout(viewTimer);
    const ov = document.getElementById('vfxReelsOverlay');
    if (ov) ov.classList.remove('open');
    if (feedObserver) {
      feedObserver.disconnect();
      feedObserver = null;
    }
    playTrack('');
  }

  function openComposer() {
    ensureDOM();
    document.getElementById('vfxReelComposer').classList.add('open');
  }

  function bindAuthAndProfileSync() {
    const sb = getSb();
    if (sb && !authBound) {
      authBound = true;
      sb.auth.onAuthStateChange((_ev, session) => {
        currentUid = session && session.user ? session.user.id : null;
        setTimeout(() => {
          loadReels(true);
        }, 150);
      });
    }

    if (!document.documentElement.dataset.vfxReelsNavBound) {
      document.documentElement.dataset.vfxReelsNavBound = '1';
      document.addEventListener('click', e => {
        const navBtn = e.target && e.target.closest ? e.target.closest('[data-page="profile"]') : null;
        if (navBtn) {
          setTimeout(() => { loadReels(false); }, 150);
        }
      });
    }
  }

  window.VFXReels = {
    open: openReels,
    close: closeReels,
    reload: () => loadReels(true),
    publish: openComposer,
    openComposer: openComposer,
    syncProfile: renderProfileReelsSync
  };

  function boot() {
    bindAuthAndProfileSync();
    loadReels(false);
  }

  window.addEventListener('vfx:ready', boot);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 500));
  } else {
    setTimeout(boot, 500);
  }
})();

        
