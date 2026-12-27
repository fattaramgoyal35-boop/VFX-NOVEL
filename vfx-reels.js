/* VFX NOVEL - Instagram-Style Vertical Reels (v3.9.1) */
(function () {
  'use strict';
  if (window.__VFX_REELS_V391__) return;
  window.__VFX_REELS_V391__ = true;

  const THEMES = [
    { id: 'royal',    name: 'रॉयल',     bg: 'linear-gradient(160deg,#1a0b2e 0%,#431c5d 55%,#0d0618 100%)', color: '#fdf2ff', accent: '#f5b942' },
    { id: 'sunset',   name: 'गोधूलि',    bg: 'linear-gradient(160deg,#2b0f1f 0%,#9e2a2b 55%,#e09f3e 100%)', color: '#fff7ed', accent: '#ffd166' },
    { id: 'ocean',    name: 'सागर',     bg: 'linear-gradient(160deg,#031d2c 0%,#0b4f6c 55%,#01baef 100%)', color: '#ecfeff', accent: '#7dd3fc' },
    { id: 'midnight', name: 'अर्धरात्रि', bg: 'linear-gradient(160deg,#020617 0%,#0f172a 55%,#1e293b 100%)', color: '#f8fafc', accent: '#94a3b8' },
    { id: 'forest',   name: 'अरण्य',    bg: 'linear-gradient(160deg,#081c15 0%,#1b4332 55%,#40916c 100%)', color: '#ecfdf5', accent: '#95d5b2' },
    { id: 'rose',     name: 'गुलाब',    bg: 'linear-gradient(160deg,#2a0814 0%,#7a1c3a 55%,#c94c70 100%)', color: '#fff1f2', accent: '#fda4af' },
    { id: 'paper',    name: 'स्याही',    bg: 'linear-gradient(160deg,#f5efe6 0%,#e8dcc8 60%,#d8c3a5 100%)', color: '#2b1e16', accent: '#8b4513' },
    { id: 'gold',     name: 'स्वर्ण',    bg: 'linear-gradient(160deg,#1c1608 0%,#5c4209 55%,#b8860b 100%)', color: '#fefce8', accent: '#fde047' },
    { id: 'desert',   name: 'मरुस्थल',   bg: 'linear-gradient(160deg,#3d1f0e 0%,#9c4a1a 55%,#d98e4d 100%)', color: '#fff7ed', accent: '#fed7aa' },
    { id: 'lavender', name: 'नीलकमल',   bg: 'linear-gradient(160deg,#1e1b4b 0%,#4c1d95 55%,#8b5cf6 100%)', color: '#f5f3ff', accent: '#c4b5fd' },
    { id: 'crimson',  name: 'क्रिमसन',   bg: 'linear-gradient(160deg,#1f0306 0%,#660708 55%,#a4161a 100%)', color: '#fef2f2', accent: '#fca5a5' },
    { id: 'emerald',  name: 'पन्ना',    bg: 'linear-gradient(160deg,#022c22 0%,#065f46 55%,#10b981 100%)', color: '#ecfdf5', accent: '#6ee7b7' },
    { id: 'coffee',   name: 'कॉफ़ी',    bg: 'linear-gradient(160deg,#1a110b 0%,#3c2415 55%,#6f4e37 100%)', color: '#faf5f0', accent: '#d6b49c' },
    { id: 'neon',     name: 'नियॉन',    bg: 'linear-gradient(160deg,#090014 0%,#240046 50%,#7209b7 100%)', color: '#ffffff', accent: '#f72585' },
    { id: 'slate',    name: 'मेघ',      bg: 'linear-gradient(160deg,#111827 0%,#374151 55%,#6b7280 100%)', color: '#f9fafb', accent: '#d1d5db' }
  ];

  const TRACKS = [
    { label: 'कोई संगीत नहीं', url: '' },
    { label: 'बाँसुरी (Flute)', url: './flute.mp3' },
    { label: 'गंभीर (Serious)', url: './serious.mp3' },
    { label: 'हास्य (Funny)', url: './funny.mp3' }
  ];

  let reels = [];
  let audioEl = null;
  let muted = false;
  let selectedMood = 'royal';
  let loadedOnce = false;
  let currentUid = null;
  let authBound = false;
  let feedObserver = null;

  function getSb() {
    return window.sb && typeof window.sb.from === 'function' ? window.sb : null;
  }

  function themeOf(id) {
    return THEMES.find(t => t.id === id) || THEMES[0];
  }

  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function sortReels() {
    reels.sort((a, b) => {
      const pDiff = Number(!!b.pinned) - Number(!!a.pinned);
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
    if (document.getElementById('vfxReelsV391Style')) return;
    const st = document.createElement('style');
    st.id = 'vfxReelsV391Style';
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
      .vr-side button{width:46px;height:46px;border-radius:50%;border:1px solid rgba(255,255,255,.28);background:rgba(0,0,0,.36);backdrop-filter:blur(6px);color:#fff;font-size:18px;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-direction:column;line-height:1}
      .vr-side button.active-pin{border-color:#f5b942;background:rgba(245,185,66,.28)}
      .vr-side small{font-size:11px;margin-top:2px;font-weight:600}
      .vr-heart-pop{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(0);font-size:78px;pointer-events:none;opacity:0;transition:transform .28s ease,opacity .28s ease;z-index:8}
      .vr-heart-pop.show{transform:translate(-50%,-50%) scale(1.1);opacity:1}
      .vr-empty{height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;color:#e5e7eb;text-align:center;padding:24px}
      #vfxReelComposer{position:fixed;inset:0;z-index:99995;background:rgba(0,0,0,.78);display:none;align-items:center;justify-content:center;padding:16px}
      #vfxReelComposer.open{display:flex}
      .vr-modal{background:#111827;color:#f9fafb;border:1px solid #374151;border-radius:16px;width:100%;max-width:460px;padding:18px;max-height:92vh;overflow-y:auto}
      .vr-modal textarea{width:100%;min-height:120px;border-radius:12px;border:1px solid #374151;background:#0b1220;color:#fff;padding:12px;font-size:15px;box-sizing:border-box;resize:vertical}
      .vr-themes{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin:12px 0}
      .vr-theme-dot{height:38px;border-radius:10px;border:2px solid transparent;cursor:pointer;font-size:10px;font-weight:700;display:flex;align-items:end;justify-content:center;padding-bottom:3px;color:#fff;text-shadow:0 1px 4px #000}
      .vr-theme-dot.active{border-color:#f5b942;transform:scale(1.05)}
      .vr-row{display:flex;gap:8px;margin-top:12px;justify-content:flex-end}
      .vr-select{width:100%;padding:9px 10px;border-radius:10px;border:1px solid #374151;background:#0b1220;color:#fff}
      .vr-check{display:flex;align-items:center;gap:8px;margin-top:10px;font-size:13px;color:#e5e7eb;cursor:pointer}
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
            ${TRACKS.map(t => `<option value="${esc(t.url)}">${esc(t.label)}</option>`).join('')}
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
        `<button type="button" class="vr-theme-dot${t.id === selectedMood ? ' active' : ''}" data-mood="${t.id}" style="background:${t.bg}">${esc(t.name)}</button>`
      ).join('');
      picker.onclick = e => {
        const b = e.target.closest('[data-mood]');
        if (!b) return;
        selectedMood = b.dataset.mood;
        picker.querySelectorAll('.vr-theme-dot').forEach(el => el.classList.toggle('active', el.dataset.mood === selectedMood));
      };
      document.getElementById('vrCancelComposer').onclick = () => cm.classList.remove('open');
      document.getElementById('vrPublishBtn').onclick = publishReel;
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
      .from('reels')
      .select('*')
      .order('pinned', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) {
      console.error('[VFX REELS] Supabase load error:', error);
      return null;
    }
    reels = Array.isArray(data) ? data : [];
    sortReels();
    loadedOnce = true;
    renderProfileReelsSync();
    return reels;
  }

  function playTrack(url) {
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
      const th = themeOf(r.mood);
      const isOwner = !!(currentUid && r.user_id && String(r.user_id) === String(currentUid));
      return `
        <section class="vr-slide" data-idx="${i}" data-id="${esc(r.id)}" data-track="${esc(r.track || '')}" style="background:${th.bg};color:${th.color}">
          <div class="vr-heart-pop">❤️</div>
          <div class="vr-card">${esc(r.text)}</div>
          <div class="vr-meta">
            <div class="vr-author">@${esc(r.author || 'लेखक')} ${r.pinned ? '<span class="vr-badge">📌 पिन</span>' : ''} <span class="vr-badge">${esc(th.name)}</span></div>
          </div>
          <div class="vr-side">
            <button type="button" data-like="${esc(r.id)}" title="लाइक">❤️<small>${Number(r.likes || 0)}</small></button>
            <button type="button" data-share="${esc(r.id)}" title="शेयर">↗</button>
            ${isOwner ? `<button type="button" data-pin="${esc(r.id)}" class="${r.pinned ? 'active-pin' : ''}" title="${r.pinned ? 'अनपिन करें' : 'पिन करें'}">📌</button>` : ''}
            ${isOwner ? `<button type="button" data-delete="${esc(r.id)}" title="रील हटाएँ">🗑️</button>` : ''}
          </div>
        </section>
      `;
    }).join('');

    let lastTap = 0;
    feed.onclick = async e => {
      const likeBtn = e.target.closest('[data-like]');
      if (likeBtn) {
        await likeReel(likeBtn.dataset.like);
        return;
      }
      const shareBtn = e.target.closest('[data-share]');
      if (shareBtn) {
        const item = reels.find(x => String(x.id) === String(shareBtn.dataset.share));
        if (item) {
          const shareText = `${item.text}\n— ${item.author || 'VFX NOVEL'}\nhttps://vfxnovel.in`;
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
          await likeReel(slide.dataset.id);
        }
        lastTap = now;
      }
    };

    feedObserver = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting && en.intersectionRatio >= 0.6) {
          playTrack(en.target.dataset.track || '');
        }
      });
    }, { root: feed, threshold: 0.6 });
    feed.querySelectorAll('.vr-slide').forEach(s => feedObserver.observe(s));

    if (startId) {
      const target = feed.querySelector(`[data-id="${CSS.escape(String(startId))}"]`);
      if (target) target.scrollIntoView({ behavior: 'auto' });
    }
  }

  async function likeReel(id) {
    const sb = getSb();
    const item = reels.find(x => String(x.id) === String(id));
    if (!item || !sb) return;
    const optimistic = Number(item.likes || 0) + 1;
    item.likes = optimistic;
    const countEl = document.querySelector(`[data-like="${CSS.escape(String(id))}"] small`);
    if (countEl) countEl.textContent = optimistic;

    // Prefer RPC so any viewer (logged-in or guest) can increment likes safely despite owner-only UPDATE RLS
    const { data: rpcVal, error: rpcErr } = await sb.rpc('increment_reel_like', { p_reel_id: id });
    if (!rpcErr && typeof rpcVal === 'number') {
      item.likes = rpcVal;
      if (countEl) countEl.textContent = rpcVal;
      return;
    }

    // Fallback for reel owner if RPC is not yet installed
    if (currentUid && String(item.user_id) === String(currentUid)) {
      const { error } = await sb.from('reels').update({ likes: optimistic }).eq('id', id).eq('user_id', currentUid);
      if (error) console.warn('[VFX REELS] Like update error:', error);
    } else if (rpcErr) {
      console.warn('[VFX REELS] increment_reel_like RPC missing or failed:', rpcErr.message || rpcErr);
    }
  }

  async function togglePinReel(id) {
    const sb = getSb();
    const item = reels.find(x => String(x.id) === String(id));
    if (!item || !sb || !currentUid || String(item.user_id) !== String(currentUid)) return;
    const nextPinned = !item.pinned;
    const { error } = await sb
      .from('reels')
      .update({ pinned: nextPinned })
      .eq('id', id)
      .eq('user_id', currentUid);

    if (error) {
      console.error('[VFX REELS] Pin update failed:', error);
      alert('पिन अपडेट नहीं हो सका: ' + (error.message || 'त्रुटि'));
      return;
    }
    item.pinned = nextPinned;
    sortReels();
    renderFeed(id);
    renderProfileReelsSync();
  }

  async function deleteReel(id) {
    const sb = getSb();
    const item = reels.find(x => String(x.id) === String(id));
    if (!item || !sb || !currentUid || String(item.user_id) !== String(currentUid)) return;
    if (!confirm('क्या आप इस रील को हमेशा के लिए हटाना चाहते हैं?')) return;

    const { error } = await sb
      .from('reels')
      .delete()
      .eq('id', id)
      .eq('user_id', currentUid);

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
    const track = document.getElementById('vrTrackSelect').value || '';
    const pinned = !!(document.getElementById('vrPinInput') && document.getElementById('vrPinInput').checked);
    if (!txt) return alert('कृपया पहले कुछ लिखें।');
    if (!sb) return alert('Supabase कनेक्शन तैयार नहीं है।');

    const { data: sess } = await sb.auth.getUser();
    const user = sess && sess.user;
    if (!user) return alert('रील प्रकाशित करने के लिए कृपया लॉगिन करें।');
    currentUid = user.id;

    const profilePen = document.getElementById('profileName')?.textContent?.trim();
    const author = (profilePen && profilePen !== 'अतिथि लेखक' ? profilePen : '') ||
      (user.user_metadata && (user.user_metadata.name || user.user_metadata.full_name)) ||
      (user.email ? user.email.split('@')[0] : 'लेखक');

    const btn = document.getElementById('vrPublishBtn');
    if (btn) btn.disabled = true;

    try {
      const { data, error } = await sb
        .from('reels')
        .insert([{ user_id: user.id, text: txt, mood: selectedMood, track, pinned, author, likes: 0 }])
        .select()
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

    const mine = reels.filter(r => r && String(r.user_id) === String(currentUid));
    if (cnt) cnt.textContent = `${mine.length} रील`;

    if (!mine.length) {
      grid.innerHTML = '<div class="empty">अभी कोई रील नहीं है।</div>';
      return;
    }

    grid.innerHTML = mine.map(r => {
      const th = themeOf(r.mood);
      return `
        <div class="card" data-open-reel="${esc(r.id)}" style="background:${th.bg};color:${th.color};padding:14px;border-radius:12px;cursor:pointer;min-height:110px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;font-weight:600;font-size:13px">
          ${r.pinned ? '<span style="font-size:10px;opacity:.9">📌 पिन</span>' : ''}
          <div>${esc(r.text.length > 75 ? r.text.slice(0, 75) + '…' : r.text)}</div>
          <small style="font-size:11px;opacity:.85">❤️ ${Number(r.likes || 0)}</small>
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
