/* =====================================================================
   VFX NOVEL — REELS / STATUS FEED (vfx-reels.js)
   Self-healing hook for Read "रील देखें" button, Profile "मेरी रील",
   Studio reel composer, 14 moods, pin, double-tap like & MP3 tracks.
   ===================================================================== */
(() => {
  'use strict';

  const MOODS = [
    { id: 'default', label: 'सामान्य', emoji: '✨', bg: 'linear-gradient(135deg,#1f2438,#111422)' },
    { id: 'love', label: 'प्रेम', emoji: '💖', bg: 'linear-gradient(135deg,#5b1b3a,#230b19)' },
    { id: 'sad', label: 'उदास', emoji: '🌧️', bg: 'linear-gradient(135deg,#1b334d,#0b131f)' },
    { id: 'funny', label: 'हास्य', emoji: '😄', bg: 'linear-gradient(135deg,#5c4110,#231705)' },
    { id: 'royal', label: 'राजसी', emoji: '👑', bg: 'linear-gradient(135deg,#4d3612,#1c1306)' },
    { id: 'devotional', label: 'भक्ति', emoji: '🪔', bg: 'linear-gradient(135deg,#5c2810,#210d05)' },
    { id: 'motivation', label: 'प्रेरणा', emoji: '🔥', bg: 'linear-gradient(135deg,#4d1b1b,#1d0909)' },
    { id: 'night', label: 'रात', emoji: '🌙', bg: 'linear-gradient(135deg,#1a1f47,#090b1c)' },
    { id: 'rain', label: 'बारिश', emoji: '💧', bg: 'linear-gradient(135deg,#153d47,#08181c)' },
    { id: 'satire', label: 'व्यंग्य', emoji: '🎭', bg: 'linear-gradient(135deg,#3b2354,#160c21)' },
    { id: 'poetry', label: 'काव्य', emoji: '🖋️', bg: 'linear-gradient(135deg,#1f3d33,#0b1914)' },
    { id: 'memory', label: 'यादें', emoji: '📷', bg: 'linear-gradient(135deg,#4a2e25,#1c110d)' },
    { id: 'hope', label: 'आशा', emoji: '🌅', bg: 'linear-gradient(135deg,#54371b,#211408)' },
    { id: 'raw', label: 'बेबाक', emoji: '⚡', bg: 'linear-gradient(135deg,#2e2e36,#101014)' }
  ];

  const MP3_TRACKS = [
    { id: 'none', name: 'बिना म्यूज़िक', file: '' },
    { id: 'flute', name: 'बाँसुरी (MP3)', file: './flute.mp3' },
    { id: 'funny', name: 'कॉमेडी (MP3)', file: './funny.mp3' },
    { id: 'serious', name: 'गंभीर (MP3)', file: './serious.mp3' }
  ];

  let sbClient = null;
  let reels = [];
  let currentIndex = 0;
  let audioEl = null;
  let selectedMood = MOODS[0].id;
  let reelsLoaded = false;

  function ensureStyles() {
    if (document.getElementById('vfx-reels-style')) return;
    const style = document.createElement('style');
    style.id = 'vfx-reels-style';
    style.textContent = `
      #reelsView{
        position:fixed;inset:0;z-index:9990;display:none;flex-direction:column;
        background:#090b12;color:#fff;
      }
      #reelsView.open{display:flex;}
      .vfx-r-top{
        display:flex;align-items:center;justify-content:space-between;
        padding:12px 16px;background:rgba(10,12,20,.92);
        border-bottom:1px solid rgba(255,255,255,.12);
      }
      .vfx-r-btn{
        border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.08);
        color:#fff;border-radius:999px;padding:7px 13px;font-size:13px;font-weight:700;cursor:pointer;
      }
      .vfx-r-stage{
        flex:1;display:flex;align-items:center;justify-content:center;padding:18px;
      }
      .vfx-r-card{
        width:min(420px,100%);min-height:64vh;border-radius:24px;
        padding:24px 20px;display:flex;flex-direction:column;justify-content:space-between;
        border:1px solid rgba(255,255,255,.16);box-shadow:0 20px 50px rgba(0,0,0,.55);
        user-select:none;
      }
      .vfx-r-pin{
        align-self:flex-start;background:rgba(216,180,106,.22);
        border:1px solid rgba(216,180,106,.65);color:#ffe7b3;
        padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700;
      }
      .vfx-r-text{
        font-size:21px;line-height:1.65;font-weight:600;text-align:center;
        white-space:pre-wrap;margin:20px 0;
      }
      .vfx-r-meta{
        display:flex;align-items:center;justify-content:space-between;font-size:13px;opacity:.92;
      }
      .vfx-r-actions{
        display:flex;gap:8px;flex-wrap:wrap;justify-content:center;
        padding:12px 14px 18px;background:rgba(10,12,20,.95);
      }
      #reelsComposer{
        position:fixed;inset:0;z-index:9996;display:none;align-items:center;justify-content:center;
        background:rgba(0,0,0,.78);padding:16px;
      }
      #reelsComposer.open{display:flex;}
      .vfx-r-box{
        width:min(440px,100%);background:#141826;border:1px solid rgba(216,180,106,.45);
        border-radius:20px;padding:18px;display:flex;flex-direction:column;gap:12px;color:#fff;
      }
      .vfx-r-box textarea,.vfx-r-box select{
        width:100%;border-radius:12px;border:1px solid rgba(255,255,255,.16);
        background:#0c0f19;color:#fff;padding:10px 12px;font-size:14px;
      }
      .vfx-mood-row{display:flex;flex-wrap:wrap;gap:6px;max-height:112px;overflow:auto;}
      .vfx-mood-chip{
        border:1px solid rgba(255,255,255,.16);background:#1c2133;color:#fff;
        border-radius:999px;padding:5px 10px;font-size:12px;cursor:pointer;
      }
      .vfx-mood-chip.active{background:#d8b46a;color:#181208;font-weight:800;}
    `;
    document.head.appendChild(style);
  }

  function ensureModals() {
    if (!document.getElementById('reelsView')) {
      const view = document.createElement('div');
      view.id = 'reelsView';
      view.innerHTML = `
        <div class="vfx-r-top">
          <button type="button" class="vfx-r-btn" id="reelsBack">← वापस</button>
          <strong>रील फ़ीड</strong>
          <button type="button" class="vfx-r-btn" id="reelsCreateBtn">＋ नई रील</button>
        </div>
        <div class="vfx-r-stage" id="reelsStage"></div>
        <div class="vfx-r-actions">
          <button type="button" class="vfx-r-btn" id="reelsPrev">▲ पिछली</button>
          <button type="button" class="vfx-r-btn" id="reelsAudioBtn">🔊 म्यूज़िक</button>
          <button type="button" class="vfx-r-btn" id="reelsPinBtn">📌 पिन</button>
          <button type="button" class="vfx-r-btn" id="reelsNext">▼ अगली</button>
        </div>
      `;
      document.body.appendChild(view);
    }

    if (!document.getElementById('reelsComposer')) {
      const comp = document.createElement('div');
      comp.id = 'reelsComposer';
      comp.innerHTML = `
        <div class="vfx-r-box">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>नई रील बनाएं</strong>
            <button type="button" class="vfx-r-btn" id="closeComposerBtn">✕</button>
          </div>
          <textarea id="reelTextInput" rows="4" placeholder="यहाँ अपनी पंक्ति, शायरी या संदेश लिखें..."></textarea>
          <div class="vfx-mood-row" id="reelMoodList"></div>
          <select id="reelTrackSelect">
            ${MP3_TRACKS.map(t => `<option value="${t.file}">${t.name}</option>`).join('')}
          </select>
          <label style="display:flex;align-items:center;gap:8px;font-size:13px;">
            <input type="checkbox" id="reelPinCheck" /> सबसे ऊपर पिन करें
          </label>
          <button type="button" class="vfx-r-btn" id="publishReelBtn" style="background:#d8b46a;color:#181208;">पोस्ट करें</button>
        </div>
      `;
      document.body.appendChild(comp);

      const moodWrap = document.getElementById('reelMoodList');
      MOODS.forEach((m, i) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'vfx-mood-chip' + (i === 0 ? ' active' : '');
        chip.textContent = `${m.emoji} ${m.label}`;
        chip.onclick = () => {
          selectedMood = m.id;
          moodWrap.querySelectorAll('.vfx-mood-chip').forEach(c => c.classList.remove('active'));
          chip.classList.add('active');
        };
        moodWrap.appendChild(chip);
      });

      document.getElementById('closeComposerBtn').onclick = () => comp.classList.remove('open');
      document.getElementById('publishReelBtn').onclick = publishReel;
    }

    document.getElementById('reelsBack').onclick = closeReels;
    document.getElementById('reelsCreateBtn').onclick = openComposer;
    document.getElementById('reelsPrev').onclick = () => {
      if (!reels.length) return;
      currentIndex = (currentIndex - 1 + reels.length) % reels.length;
      renderReel();
    };
    document.getElementById('reelsNext').onclick = () => {
      if (!reels.length) return;
      currentIndex = (currentIndex + 1) % reels.length;
      renderReel();
    };
    document.getElementById('reelsAudioBtn').onclick = toggleAudio;
    document.getElementById('reelsPinBtn').onclick = togglePinCurrent;
  }

  function sortReels() {
    reels.sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned));
  }

  function getReelText(r) {
    return r?.text || r?.content || r?.body || r?.caption || r?.shayari || '';
  }

  async function queryReelsRows(client) {
    const tries = [
      () => client.from('reels').select('*').order('pinned', { ascending: false }).order('created_at', { ascending: false }).limit(50),
      () => client.from('reels').select('*').order('created_at', { ascending: false }).limit(50),
      () => client.from('reels').select('*').limit(50)
    ];
    for (const fn of tries) {
      try {
        const res = await fn();
        if (!res.error && Array.isArray(res.data)) return res.data;
      } catch (_) {}
    }
    return null;
  }

  function renderProfileReelsSync() {
    const profilePage = document.getElementById('page-profile');
    const grid = document.getElementById('profileWorksGrid');
    if (!profilePage || !grid) return;

    profilePage.querySelectorAll('h2').forEach(h => {
      if (h.textContent && h.textContent.trim() === 'लेखक की रचनाएँ') {
        h.textContent = 'मेरी रील';
        h.dataset.vfxReelsHeading = '1';
      }
    });

    const cnt = document.getElementById('profileWorksCount');
    const realReels = reels.filter(r => r && r.id !== 'welcome_1');
    if (cnt) cnt.textContent = realReels.length + ' रील';
    if (!realReels.length) return;

    grid.innerHTML = realReels.map((r, idx) => {
      const m = MOODS.find(x => x.id === r.mood) || MOODS[0];
      return `<article class="book" data-vfx-reel-idx="${idx}" style="background:${m.bg};color:#fff;padding:12px;min-height:140px;display:flex;flex-direction:column;justify-content:space-between;">
        <small style="opacity:.9">${r.pinned ? '📌 पिन' : m.emoji + ' ' + m.label}</small>
        <div style="font-size:13px;line-height:1.45;overflow:hidden;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;">${esc(getReelText(r))}</div>
        <small style="opacity:.9">✍️ ${esc(r.author || 'लेखक')} · ❤️ ${Number(r.likes || 0)}</small>
      </article>`;
    }).join('');

    grid.querySelectorAll('[data-vfx-reel-idx]').forEach(card => {
      card.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        currentIndex = Number(card.dataset.vfxReelIdx) || 0;
        openReels(true);
      };
    });
  }

  async function loadReels(force = false) {
    if (reelsLoaded && !force && reels.length > 1) {
      renderProfileReelsSync();
      return;
    }
    const client = window.sb || sbClient || null;
    if (client) sbClient = client;

    let fetched = null;
    if (client) fetched = await queryReelsRows(client);

    if (Array.isArray(fetched) && fetched.length) {
      reels = fetched;
    } else if (!reels.length || force) {
      reels = [{
        id: 'welcome_1',
        text: 'शब्दों की दुनिया में आपका स्वागत है। पिन की गई रील सबसे ऊपर दिखेगी।',
        mood: 'royal',
        track: './flute.mp3',
        pinned: true,
        author: 'बेबाक',
        likes: 1
      }];
    }
    reelsLoaded = true;
    sortReels();
    renderProfileReelsSync();
  }

  async function publishReel() {
    const text = (document.getElementById('reelTextInput').value || '').trim();
    if (!text) return;
    const track = document.getElementById('reelTrackSelect').value || '';
    const pinned = !!document.getElementById('reelPinCheck').checked;
    const author =
      document.getElementById('profileName')?.textContent?.trim() ||
      'बेबाक';

    const item = {
      id: 'local_' + Date.now(),
      text,
      mood: selectedMood,
      track,
      pinned,
      author,
      likes: 0,
      created_at: new Date().toISOString()
    };

    if (sbClient) {
      try {
        const { data } = await sbClient
          .from('reels')
          .insert([{ text, mood: selectedMood, track, pinned, author }])
          .select()
          .single();
        if (data) Object.assign(item, data);
      } catch (_) {}
    }

    reels.unshift(item);
    sortReels();
    currentIndex = 0;
    document.getElementById('reelTextInput').value = '';
    document.getElementById('reelPinCheck').checked = false;
    document.getElementById('reelsComposer').classList.remove('open');
    openReels();
  }

  function stopAudio() {
    if (audioEl) {
      try { audioEl.pause(); } catch (_) {}
      audioEl = null;
    }
  }

  function playTrack(file) {
    stopAudio();
    if (!file) return;
    try {
      audioEl = new Audio(file);
      audioEl.loop = true;
      audioEl.play().catch(() => {});
    } catch (_) {}
  }

  function toggleAudio() {
    const item = reels[currentIndex];
    if (!item || !item.track) return;
    if (audioEl && !audioEl.paused) {
      audioEl.pause();
    } else {
      playTrack(item.track);
    }
  }

  function togglePinCurrent() {
    const item = reels[currentIndex];
    if (!item) return;
    item.pinned = !item.pinned;
    sortReels();
    currentIndex = 0;
    renderReel();
  }

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderReel() {
    const stage = document.getElementById('reelsStage');
    if (!stage) return;
    const item = reels[currentIndex];
    if (!item) {
      stage.innerHTML = '<p>अभी कोई रील नहीं है।</p>';
      return;
    }
    const mood = MOODS.find(m => m.id === item.mood) || MOODS[0];
    stage.innerHTML = `
      <div class="vfx-r-card" id="activeReelCard" style="background:${mood.bg};">
        <div>${item.pinned ? '<span class="vfx-r-pin">📌 पिन किया गया</span>' : `<span class="vfx-r-pin">${mood.emoji} ${mood.label}</span>`}</div>
        <div class="vfx-r-text">${esc(getReelText(item))}</div>
        <div class="vfx-r-meta">
          <span>✍️ ${esc(item.author || 'लेखक')}</span>
          <span id="reelLikeCount">❤️ ${Number(item.likes || 0)}</span>
        </div>
      </div>
    `;
    const card = document.getElementById('activeReelCard');
    if (card) {
      card.ondblclick = () => {
        item.likes = Number(item.likes || 0) + 1;
        const el = document.getElementById('reelLikeCount');
        if (el) el.textContent = `❤️ ${item.likes}`;
      };
    }
    if (item.track) playTrack(item.track);
    else stopAudio();
  }

  async function openReels() {
    ensureStyles();
    ensureModals();
    sbClient = window.sb || sbClient || null;
    await loadReels(false);
    document.getElementById('reelsView').classList.add('open');
    renderReel();
  }

  function closeReels() {
    stopAudio();
    const view = document.getElementById('reelsView');
    if (view) view.classList.remove('open');
  }

  function openComposer() {
    ensureStyles();
    ensureModals();
    sbClient = window.sb || sbClient || null;
    document.getElementById('reelsComposer').classList.add('open');
  }

  function syncProfileReelsLabel() {
    const profilePage = document.getElementById('page-profile');
    if (!profilePage) return;
    profilePage.querySelectorAll('h2').forEach(h => {
      if (h.textContent && h.textContent.trim() === 'लेखक की रचनाएँ') {
        h.textContent = 'मेरी रील';
        h.dataset.vfxReelsHeading = '1';
      }
    });
  }

  function matchesReelsButton(el) {
    if (!el || el.closest('#reelsView, #reelsComposer')) return false;
    if (el.id === 'openReelsBtn') return true;
    if (el.matches && el.matches('[data-open-reels]')) return true;
    const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
    return txt.includes('रील देखें');
  }

  function matchesCreateReelButton(el) {
    if (!el || el.closest('#reelsView, #reelsComposer')) return false;
    if (el.id === 'createReelBtn' || el.id === 'newReelBtn') return true;
    if (el.matches && el.matches('[data-create-reel]')) return true;
    const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
    return txt.includes('नई रील');
  }

  function bindGlobalDelegation() {
    if (document.documentElement.dataset.vfxReelsDelegated === '1') return;
    document.documentElement.dataset.vfxReelsDelegated = '1';

    document.addEventListener('click', (e) => {
      const target = e.target && e.target.closest ? e.target.closest('button,a,[role="button"],.btn,.chip,.pill,.card') : null;
      if (!target) return;

      if (matchesCreateReelButton(target)) {
        e.preventDefault();
        e.stopPropagation();
        openComposer();
        return;
      }

      if (matchesReelsButton(target)) {
        e.preventDefault();
        e.stopPropagation();
        openReels();
        return;
      }

      // Clicking "मेरी रील" heading on Profile opens Reels feed
      if (target.closest && target.closest('#page-profile') && target.dataset && target.dataset.vfxReelsHeading === '1') {
        e.preventDefault();
        e.stopPropagation();
        openReels();
      }
    }, true);
  }

  window.VFXReels = { open: openReels, close: closeReels, openComposer };

  function boot() {
    ensureStyles();
    bindGlobalDelegation();
    syncProfileReelsLabel();
    if (window.sb && !sbClient) {
      sbClient = window.sb;
      loadReels(false);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
  window.addEventListener('load', boot);
  window.addEventListener('vfx:ready', boot);
})();
