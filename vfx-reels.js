(() => {
  'use strict';

  const SUPABASE_URL = 'https://tdexmxocxygkghygtfct.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_4yRGNKQUwwoM5XXICv9CVw_PqUxhWpD';

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  function formatNum(n) {
    const num = Number(n || 0);
    if (num >= 1000000) return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
    return String(num);
  }

  function fallbackAvatar(name = 'VFX') {
    const initials = (String(name || 'VFX').trim().split(/\s+/).map(x => x[0]).slice(0, 2).join('') || 'V').toUpperCase();
    return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="100%" height="100%" rx="60" fill="#292c3d"/><text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle" font-family="Arial" font-size="42" fill="#d8b46a">${initials}</text></svg>`
    );
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (el) {
      el.textContent = msg;
      el.classList.add('show');
      clearTimeout(window.__vfxReelToast);
      window.__vfxReelToast = setTimeout(() => el.classList.remove('show'), 2600);
    } else {
      alert(msg);
    }
  }

  // -------------------- 1. CSS --------------------
  const style = document.createElement('style');
  style.textContent = `
    .reel-fab-btn{
      width:42px;height:42px;border-radius:12px;border:1px solid var(--accent,#d8b46a);
      background:linear-gradient(135deg,#2a2112,#d8b46a33);
      color:var(--accent2,#f0d69a);display:inline-flex;align-items:center;justify-content:center;
      position:relative;box-shadow:0 0 14px rgba(216,180,106,.35);
      animation:reelPulse 2.4s ease-in-out infinite;cursor:pointer;padding:0;
    }
    .reel-fab-btn svg{width:22px;height:22px}
    @keyframes reelPulse{
      0%,100%{box-shadow:0 0 10px rgba(216,180,106,.28);transform:scale(1)}
      50%{box-shadow:0 0 22px rgba(216,180,106,.75);transform:scale(1.06)}
    }
    .reelsview{
      position:fixed;inset:0;background:#090a10;z-index:45;display:none;flex-direction:column;
    }
    .reelsview.open{display:flex}
    .reels-top{
      position:absolute;top:0;left:0;right:0;z-index:5;display:flex;
      justify-content:space-between;align-items:center;gap:8px;
      padding:calc(12px + env(safe-area-inset-top)) 14px 12px;
      background:linear-gradient(to bottom,rgba(0,0,0,.72),transparent);
    }
    .reels-track{
      flex:1;overflow-y:auto;scroll-snap-type:y mandatory;overscroll-behavior:contain;
    }
    .reel-slide{
      height:100dvh;width:100%;scroll-snap-align:start;scroll-snap-stop:always;
      display:flex;align-items:center;justify-content:center;padding:74px 20px 108px;
      position:relative;
    }
    .reel-bubble{
      width:min(520px,100%);min-height:240px;border-radius:26px;padding:28px 24px;
      display:flex;align-items:center;justify-content:center;text-align:center;
      font-family:Georgia,"Noto Serif Devanagari",serif;font-size:21px;line-height:1.75;
      white-space:pre-wrap;box-shadow:0 24px 60px rgba(0,0,0,.45);
      border:1px solid rgba(255,255,255,.15);word-break:break-word;position:relative;
    }
    .reel-sound-tag{
      position:absolute;top:12px;right:14px;font-size:11px;opacity:.82;
      background:rgba(0,0,0,.28);padding:3px 9px;border-radius:99px;font-family:Inter,sans-serif;
    }
    .reel-pin-tag{
      position:absolute;top:12px;left:14px;font-size:11px;opacity:.92;
      background:rgba(0,0,0,.35);padding:3px 9px;border-radius:99px;font-family:Inter,sans-serif;
    }
    .reel-footer{
      position:absolute;bottom:0;left:0;right:0;padding:18px 18px calc(22px + env(safe-area-inset-bottom));
      background:linear-gradient(to top,rgba(0,0,0,.86),transparent);
      display:flex;align-items:flex-end;justify-content:space-between;gap:12px;
    }
    .reel-author{display:flex;align-items:center;gap:10px;min-width:0}
    .reel-author img{width:40px;height:40px;border-radius:50%;object-fit:cover;border:1.5px solid var(--accent,#d8b46a)}
    .reel-actions{display:flex;flex-direction:column;gap:7px;align-items:flex-end}
    .reel-view-pill{
      font-size:11px;color:rgba(255,255,255,.8);background:rgba(255,255,255,.08);
      border:1px solid rgba(255,255,255,.14);border-radius:99px;padding:4px 10px;
    }
    .reel-modalback{
      position:fixed;inset:0;background:#000a;z-index:60;display:none;
      align-items:flex-end;justify-content:center;padding:12px;
    }
    .reel-modalback.open{display:flex}
    .vfx-avatar-col{
      display:flex;flex-direction:column;align-items:center;gap:6px;flex-shrink:0;
    }
    .vfx-avatar-views{
      font-size:11px;color:var(--accent2,#f0d69a);background:var(--panel2,#1b1e2d);
      border:1px solid var(--line,#292c3d);border-radius:99px;padding:2px 9px;
      white-space:nowrap;font-weight:700;
    }
    .vfx-profile-tabs{
      display:flex;gap:8px;margin:10px 0 14px;
    }
    .vfx-profile-tab{
      flex:1;display:inline-flex;align-items:center;justify-content:center;gap:6px;
      padding:9px 12px;border-radius:12px;border:1px solid var(--line,#292c3d);
      background:var(--panel,#151724);color:var(--muted,#a5a6b5);font-size:13px;font-weight:700;
      cursor:pointer;
    }
    .vfx-profile-tab.active{
      background:var(--accent,#d8b46a);color:#1c170e;border-color:var(--accent,#d8b46a);
    }
    .vfx-profile-reels-grid{
      display:grid;grid-template-columns:repeat(auto-fill,minmax(145px,1fr));gap:10px;
    }
    .vfx-reel-mini{
      border-radius:16px;padding:14px 12px;min-height:170px;display:flex;
      flex-direction:column;justify-content:space-between;position:relative;
      cursor:pointer;border:1px solid rgba(255,255,255,.14);overflow:hidden;
    }
    .vfx-reel-mini-text{
      font-family:Georgia,"Noto Serif Devanagari",serif;font-size:13.5px;line-height:1.55;
      display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden;
      white-space:pre-wrap;text-align:center;margin:auto 0;
    }
    .vfx-reel-mini-foot{
      display:flex;align-items:center;justify-content:space-between;gap:6px;
      font-size:11px;margin-top:10px;padding-top:8px;border-top:1px solid rgba(255,255,255,.14);
    }
    .vfx-mini-pinbtn{
      border:0;background:rgba(0,0,0,.35);color:#fff;border-radius:8px;
      padding:3px 7px;font-size:10px;cursor:pointer;
    }
    .vfx-chat-reel-card{
      display:flex;flex-direction:column;gap:8px;width:min(240px,100%);
      padding:12px 13px;border-radius:16px;
      background:linear-gradient(145deg,#1d1810,#141624 70%);
      border:1px solid rgba(216,180,106,.55);
      box-shadow:0 8px 22px rgba(0,0,0,.35);
      cursor:pointer;text-align:left;color:#f5f3ef;
      transition:transform .15s ease,border-color .15s ease;
    }
    .vfx-chat-reel-card:active{transform:scale(.98)}
    .vfx-chat-reel-head{
      display:flex;align-items:center;justify-content:space-between;gap:6px;
      font-size:11px;color:var(--accent2,#f0d69a);font-weight:700;
      border-bottom:1px solid rgba(255,255,255,.1);padding-bottom:6px;
    }
    .vfx-chat-reel-body{
      font-family:Georgia,"Noto Serif Devanagari",serif;
      font-size:14px;line-height:1.55;text-align:center;
      padding:10px 8px;border-radius:12px;
      background:rgba(255,255,255,.05);
      white-space:pre-wrap;word-break:break-word;
      display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden;
    }
    .vfx-chat-reel-cta{
      display:flex;align-items:center;justify-content:center;gap:6px;
      padding:7px 10px;border-radius:10px;
      background:linear-gradient(135deg,#d8b46a,#b88c3e);
      color:#1a140a;font-size:12px;font-weight:800;
    }
    @media(max-width:520px){
      .vfx-profile-reels-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
    }
  `;
  document.head.appendChild(style);

  // -------------------- 2. REAL MP3 AUDIO ENGINE --------------------
  const SOUND_LABELS = {
    none: 'कोई साउंड नहीं',
    flute: '🪈 बांसुरी',
    funny: '😄 फनी',
    serious: '🎭 सीरियस'
  };

  const SOUND_FILES = {
    flute: './flute.mp3',
    funny: './funny.mp3',
    serious: './serious.mp3'
  };

  const audioEngine = {
    player: null,
    muted: false,
    currentType: 'none',
    previewTimer: null,

    ensurePlayer() {
      if (!this.player) {
        this.player = new Audio();
        this.player.loop = true;
        this.player.volume = 0.6;
        this.player.preload = 'auto';
      }
      return this.player;
    },

    stop() {
      clearTimeout(this.previewTimer);
      if (this.player) {
        try {
          this.player.pause();
          this.player.currentTime = 0;
        } catch (e) {}
      }
      this.currentType = 'none';
    },

    play(type) {
      const target = type || 'none';
      if (this.muted || target === 'none' || !SOUND_FILES[target]) {
        this.stop();
        return;
      }
      const p = this.ensurePlayer();
      if (this.currentType === target && !p.paused) return;
      this.currentType = target;
      p.loop = true;
      p.src = SOUND_FILES[target];
      p.currentTime = 0;
      p.play().catch(() => {});
    },

    preview(type) {
      if (!type || type === 'none' || !SOUND_FILES[type]) {
        return showToast('पहले कोई साउंड इफेक्ट चुनें।');
      }
      this.stop();
      const p = this.ensurePlayer();
      p.loop = false;
      p.src = SOUND_FILES[type];
      p.currentTime = 0;
      p.play().then(() => {
        this.previewTimer = setTimeout(() => this.stop(), 5000);
      }).catch(() => {
        showToast(`${type}.mp3 फ़ाइल अभी GitHub में अपलोड नहीं है।`);
      });
    }
  };

  // -------------------- 3. STATE --------------------
  const rState = {
    sb: null,
    user: null,
    profile: null,
    authors: [],
    reels: [],
    myStories: [],
    viewedSet: new Set(),
    observer: null,
    activeSlideSound: 'none'
  };

  function avatarFor(uid, name) {
    const a = rState.authors.find(x => String(x.user_id) === String(uid));
    return a?.avatar_url || fallbackAvatar(name);
  }

  function openReelModal(html) {
    const back = document.getElementById('reelModalBack');
    const body = document.getElementById('reelModalBody');
    body.innerHTML = html;
    back.classList.add('open');
  }

  function closeReelModal() {
    audioEngine.stop();
    document.getElementById('reelModalBack').classList.remove('open');
    document.getElementById('reelModalBody').innerHTML = '';
  }

  async function refreshUserData() {
    if (!rState.sb) return;
    const { data: { session } } = await rState.sb.auth.getSession();
    rState.user = session?.user || null;
    if (rState.user) {
      const [{ data: authRow }, { data: stories }] = await Promise.all([
        rState.sb.from('authors').select('pen_name,full_name').eq('user_id', rState.user.id).maybeSingle(),
        rState.sb.from('stories').select('id,title').eq('author_id', rState.user.id).eq('status', 'published')
      ]);
      rState.profile = authRow || null;
      rState.myStories = stories || [];
    } else {
      rState.profile = null;
      rState.myStories = [];
    }
    syncStudioReelButton();
  }

  async function loadAuthorsList() {
    try {
      const { data } = await rState.sb.rpc('list_public_authors');
      rState.authors = data || [];
    } catch (e) {}
  }

  // -------------------- 4. CLICKABLE REEL CARDS IN CHAT --------------------
  const REEL_TAG_RE = /\[REEL:([0-9a-fA-F-]{8,64})\]/;
  const REEL_PARTIAL_RE = /\[REEL:[^\]]*\]?/g;

  function buildChatReelCard(reelId, rawText) {
    const clean = String(rawText || '').replace(REEL_PARTIAL_RE, '').trim();
    const authorMatch = clean.match(/रील\s*\(([^)]+)\)/);
    const authorName = authorMatch ? authorMatch[1].trim() : 'VFX NOVEL';
    const quoteMatch = clean.match(/[""]([\s\S]+)[""]/);
    let dialogue = quoteMatch
      ? quoteMatch[1].trim()
      : clean.replace(/^🎬\s*VFX NOVEL\s*रील\s*\([^)]*\)\s*:?\s*/i, '').replace(/^["“]|["”]$/g, '').trim();
    if (!dialogue) dialogue = 'शेयर की गई रील देखें';

    const card = document.createElement('div');
    card.className = 'vfx-chat-reel-card';
    card.dataset.chatOpenReel = reelId;
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.innerHTML = `
      <div class="vfx-chat-reel-head">
        <span>🎬 रील</span>
        <span style="opacity:.85;font-weight:600">${esc(authorName)}</span>
      </div>
      <div class="vfx-chat-reel-body">${esc(dialogue)}</div>
      <div class="vfx-chat-reel-cta">▶ रील देखें</div>
    `;
    return card;
  }

  function enhanceChatReelMessages() {
    if (!document.body) return;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const matchedNodes = [];
    let node;
    while ((node = walker.nextNode())) {
      const val = node.nodeValue;
      if (!val || !val.includes('[REEL:')) continue;
      const parent = node.parentElement;
      if (!parent) continue;
      const tag = parent.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA' || tag === 'INPUT') continue;
      if (parent.closest('#reelsView, #reelModalBack')) continue;
      matchedNodes.push(node);
    }

    matchedNodes.forEach(textNode => {
      const parent = textNode.parentElement;
      if (!parent) return;

      // 1) चैट लिस्ट (इनबॉक्स) में बटन/कार्ड नहीं दिखाना — सिर्फ़ साफ़ प्रीव्यू रखें
      if (parent.closest('.thread, .threadmain, .threads, #chatThreads, #dmThreads')) {
        textNode.nodeValue = textNode.nodeValue.replace(REEL_PARTIAL_RE, '').trimEnd();
        return;
      }

      // 2) असली चैट बॉक्स के अंदर रील बबल कार्ड बनाएँ
      const match = textNode.nodeValue.match(REEL_TAG_RE);
      if (!match) return;
      const reelId = match[1];

      const msgEl = parent.closest('.msg, .bubble, .chat-msg, .dm-msg, .message') || parent;
      if (msgEl.dataset.vfxReelCardDone === reelId) return;

      const fullText = msgEl.textContent || textNode.nodeValue;
      const card = buildChatReelCard(reelId, fullText);

      // यदि मैसेज बबल छोटा है (असली चैट बबल), तो टाइमस्टैम्प बचाकर अंदर रील कार्ड लगाएँ
      const isSafeMsgBox = msgEl !== document.body && !msgEl.id?.toLowerCase().includes('messages') && msgEl.querySelectorAll('.msg, .bubble, .chat-msg').length === 0;
      if (isSafeMsgBox) {
        const timeEl = msgEl.querySelector('small, .time, .msg-time, .meta');
        msgEl.innerHTML = '';
        msgEl.appendChild(card);
        if (timeEl) {
          timeEl.style.marginTop = '6px';
          timeEl.style.display = 'block';
          msgEl.appendChild(timeEl);
        }
        msgEl.dataset.vfxReelCardDone = reelId;
      } else {
        textNode.nodeValue = '';
        parent.insertBefore(card, textNode.nextSibling);
        parent.dataset.vfxReelCardDone = reelId;
      }
    });
  }

  function setupChatReelObserver() {
    enhanceChatReelMessages();
    let timer = null;
    new MutationObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(enhanceChatReelMessages, 80);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });

    document.addEventListener('click', e => {
      const btn = e.target.closest('[data-chat-open-reel]');
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      openReels({ startReelId: btn.dataset.chatOpenReel });
    });
  }

  // -------------------- 5. CLICKABLE FOLLOWERS & FOLLOWING DRAWERS --------------------
  async function enhanceFollowDrawers() {
    if (!rState.user || !rState.sb) return;
    const fDrawer = document.getElementById('followersDrawer');
    const fgDrawer = document.getElementById('followingDrawer');
    if (!fDrawer && !fgDrawer) return;
    if (!rState.authors.length) await loadAuthorsList();

    try {
      const uid = rState.user.id;
      const [{ data: fRows }, { data: fgRows }] = await Promise.all([
        rState.sb.from('follows').select('follower_id').eq('following_id', uid),
        rState.sb.from('follows').select('following_id').eq('follower_id', uid)
      ]);
      const nameOf = id => {
        const a = rState.authors.find(x => String(x.user_id) === String(id));
        return a ? (a.pen_name || a.full_name || 'लेखक') : 'पाठक';
      };
      const rowHtml = id => `<div class="row between" style="padding:7px 2px;border-bottom:1px solid var(--line);cursor:pointer" data-open-author="${esc(id)}"><span class="authorlink">${esc(nameOf(id))}</span><small class="muted">प्रोफ़ाइल →</small></div>`;

      if (fDrawer) {
        fDrawer.innerHTML = (fRows && fRows.length)
          ? fRows.map(r => rowHtml(r.follower_id)).join('')
          : '<span class="muted">अभी कोई फ़ॉलोअर नहीं।</span>';
      }
      if (fgDrawer) {
        fgDrawer.innerHTML = (fgRows && fgRows.length)
          ? fgRows.map(r => rowHtml(r.following_id)).join('')
          : '<span class="muted">आपने अभी किसी को फ़ॉलो नहीं किया।</span>';
      }
    } catch (e) {
      console.warn('follow drawers enhance error', e);
    }
  }

  // -------------------- 6. PERMANENT TOTAL STORY VIEWS UNDER PROFILE PHOTO --------------------
  function ensureAvatarViewWrapper(avatarId, badgeId) {
    const img = document.getElementById(avatarId);
    if (!img) return null;
    let badge = document.getElementById(badgeId);
    if (badge) return badge;

    const col = document.createElement('div');
    col.className = 'vfx-avatar-col';
    img.parentNode.insertBefore(col, img);
    col.appendChild(img);

    badge = document.createElement('div');
    badge.className = 'vfx-avatar-views';
    badge.id = badgeId;
    badge.textContent = '👁 0 व्यूज़';
    col.appendChild(badge);
    return badge;
  }

  async function updateTotalStoryViewsFor(authorId, badgeId) {
    const badge = document.getElementById(badgeId);
    if (!badge || !rState.sb) return;
    if (!authorId) {
      badge.textContent = '👁 0 व्यूज़';
      return;
    }
    try {
      const { data, error } = await rState.sb
        .from('stories')
        .select('views')
        .eq('author_id', authorId);
      if (error) throw error;
      const total = (data || []).reduce((sum, row) => sum + Number(row.views || 0), 0);
      badge.textContent = `👁 ${formatNum(total)} व्यूज़`;
      badge.title = `कुल कहानी व्यूज़: ${total.toLocaleString('en-IN')}`;
    } catch (e) {
      console.warn('total views error', e);
    }
  }

  // -------------------- 7. PROFILE REELS UI (OWN CLEAN + PUBLIC TABS) --------------------
  function ensureOwnProfileReelsUI() {
    const worksGrid = document.getElementById('profileWorksGrid');
    if (!worksGrid || document.getElementById('myProfReelsGrid')) return;

    const prevHead = worksGrid.previousElementSibling;
    if (prevHead && prevHead.classList.contains('sectionhead')) {
      prevHead.classList.add('hidden');
    }
    worksGrid.classList.add('hidden');

    const head = document.createElement('div');
    head.className = 'sectionhead';
    head.innerHTML = '<h2>🎬 मेरी रील्स</h2><span class="pill" id="myProfReelCount">0 रील्स</span>';

    const reelsGrid = document.createElement('div');
    reelsGrid.className = 'vfx-profile-reels-grid';
    reelsGrid.id = 'myProfReelsGrid';
    reelsGrid.innerHTML = '<div class="empty" style="grid-column:1/-1">अभी कोई रील नहीं।</div>';

    worksGrid.parentNode.insertBefore(head, worksGrid);
    worksGrid.parentNode.insertBefore(reelsGrid, worksGrid);

    reelsGrid.onclick = async e => {
      const pinBtn = e.target.closest('[data-mini-pin]');
      if (pinBtn) {
        e.stopPropagation();
        const rid = pinBtn.dataset.miniPin;
        const currPin = pinBtn.dataset.pinned === '1';
        await togglePinReel(rid, currPin);
        if (rState.user) loadProfileReels(rState.user.id, 'myProf', true);
        return;
      }
      const card = e.target.closest('[data-open-profile-reel]');
      if (card) {
        openReels({ authorId: card.dataset.authorId, startReelId: card.dataset.openProfileReel });
      }
    };
  }

  function ensurePublicAuthorReelsUI() {
    const worksGrid = document.getElementById('pubAuthorWorksGrid');
    if (!worksGrid || document.getElementById('pubProfTabs')) return;

    const tabs = document.createElement('div');
    tabs.className = 'vfx-profile-tabs';
    tabs.id = 'pubProfTabs';
    tabs.innerHTML = `
      <button type="button" class="vfx-profile-tab active" data-vfx-ptab="stories">📚 रचनाएँ</button>
      <button type="button" class="vfx-profile-tab" data-vfx-ptab="reels">🎬 रील्स <span id="pubProfReelCount">(0)</span></button>
    `;

    const reelsGrid = document.createElement('div');
    reelsGrid.className = 'vfx-profile-reels-grid hidden';
    reelsGrid.id = 'pubProfReelsGrid';
    reelsGrid.innerHTML = '<div class="empty" style="grid-column:1/-1">अभी कोई रील नहीं।</div>';

    worksGrid.parentNode.insertBefore(tabs, worksGrid);
    worksGrid.parentNode.insertBefore(reelsGrid, worksGrid.nextSibling);

    tabs.onclick = e => {
      const btn = e.target.closest('[data-vfx-ptab]');
      if (!btn) return;
      const mode = btn.dataset.vfxPtab;
      tabs.querySelectorAll('.vfx-profile-tab').forEach(b => b.classList.toggle('active', b === btn));
      worksGrid.classList.toggle('hidden', mode !== 'stories');
      reelsGrid.classList.toggle('hidden', mode !== 'reels');
    };

    reelsGrid.onclick = e => {
      const card = e.target.closest('[data-open-profile-reel]');
      if (card) {
        openReels({ authorId: card.dataset.authorId, startReelId: card.dataset.openProfileReel });
      }
    };
  }

  async function loadProfileReels(authorId, tabPrefix, isOwn) {
    const grid = document.getElementById(tabPrefix + 'ReelsGrid');
    const countEl = document.getElementById(tabPrefix + 'ReelCount');
    if (!grid || !rState.sb) return;
    if (!authorId) {
      if (countEl) countEl.textContent = isOwn ? '0 रील्स' : '(0)';
      grid.innerHTML = '<div class="empty" style="grid-column:1/-1">अभी कोई रील नहीं।</div>';
      return;
    }
    try {
      const { data, error } = await rState.sb
        .from('story_reels')
        .select('*')
        .eq('author_id', authorId)
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false });
      if (error) throw error;
      const list = data || [];
      if (countEl) countEl.textContent = isOwn ? `${list.length} रील्स` : `(${list.length})`;
      if (!list.length) {
        grid.innerHTML = '<div class="empty" style="grid-column:1/-1">अभी कोई रील नहीं।</div>';
        return;
      }
      grid.innerHTML = list.map(r => `
        <div class="vfx-reel-mini theme${esc(r.theme || 'gold')}" data-open-profile-reel="${esc(r.id)}" data-author-id="${esc(authorId)}">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:10px;opacity:.9;margin-bottom:6px">
            <span>${r.is_pinned ? '📌 पिन' : ''}</span>
            <span>${r.sound_effect && r.sound_effect !== 'none' ? SOUND_LABELS[r.sound_effect]?.split(' ')[0] || '🎵' : ''}</span>
          </div>
          <div class="vfx-reel-mini-text">${esc(r.dialogue_text)}</div>
          <div class="vfx-reel-mini-foot">
            <span>👁 ${formatNum(r.views_count || 0)}</span>
            ${isOwn ? `<button type="button" class="vfx-mini-pinbtn" data-mini-pin="${esc(r.id)}" data-pinned="${r.is_pinned ? '1' : '0'}">${r.is_pinned ? 'अनपिन' : '📌 पिन'}</button>` : ''}
          </div>
        </div>
      `).join('');
    } catch (e) {
      console.warn('profile reels error', e);
    }
  }

  async function togglePinReel(reelId, currentlyPinned) {
    if (!rState.user) return showToast('पहले लॉगिन करें।');
    try {
      const { error } = await rState.sb
        .from('story_reels')
        .update({ is_pinned: !currentlyPinned })
        .eq('id', reelId)
        .eq('author_id', rState.user.id);
      if (error) throw error;
      showToast(currentlyPinned ? 'रील अनपिन हो गई।' : 'रील प्रोफ़ाइल में सबसे ऊपर पिन हो गई।');
      return true;
    } catch (e) {
      showToast('पिन अपडेट नहीं हुआ: ' + e.message);
      return false;
    }
  }

  // -------------------- 8. STUDIO REEL BUTTON --------------------
  function ensureStudioReelButton() {
    const newStoryBtn = document.getElementById('newStoryBtn');
    if (!newStoryBtn || document.getElementById('studioNewReelBtn')) return;

    const btnWrap = document.createElement('div');
    btnWrap.className = 'row';
    btnWrap.style.gap = '8px';
    newStoryBtn.parentNode.insertBefore(btnWrap, newStoryBtn);
    btnWrap.appendChild(newStoryBtn);

    const reelBtn = document.createElement('button');
    reelBtn.type = 'button';
    reelBtn.className = 'btn';
    reelBtn.id = 'studioNewReelBtn';
    reelBtn.textContent = '＋ नई रील';
    reelBtn.onclick = async () => {
      await refreshUserData();
      showAddReelModal(true);
    };
    btnWrap.appendChild(reelBtn);
    syncStudioReelButton();
  }

  function syncStudioReelButton() {
    const reelBtn = document.getElementById('studioNewReelBtn');
    if (reelBtn) reelBtn.classList.toggle('hidden', !rState.user);
  }

  // -------------------- 9. FULL-SCREEN REELS VIEWER --------------------
  function updateMuteButtonUI() {
    const btn = document.getElementById('reelsMuteBtn');
    if (btn) btn.textContent = audioEngine.muted ? '🔇' : '🔊';
  }

  async function openReels(opts = {}) {
    document.getElementById('reelsView').classList.add('open');
    const nav = document.getElementById('bottomNav');
    if (nav) nav.classList.add('hidden');
    updateMuteButtonUI();
    await refreshUserData();
    if (!rState.authors.length) await loadAuthorsList();
    await loadReels(opts);
  }

  function closeReels() {
    audioEngine.stop();
    if (rState.observer) {
      rState.observer.disconnect();
      rState.observer = null;
    }
    document.getElementById('reelsView').classList.remove('open');
    const nav = document.getElementById('bottomNav');
    if (nav) nav.classList.remove('hidden');
  }

  function setupSlideObserver() {
    if (rState.observer) rState.observer.disconnect();
    const track = document.getElementById('reelsTrack');
    if (!track) return;

    rState.observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting || entry.intersectionRatio < 0.6) return;
        const slide = entry.target;
        const rid = slide.dataset.reelId;
        const authorId = slide.dataset.reelAuthor;
        const sound = slide.dataset.reelSound || 'none';
        rState.activeSlideSound = sound;

        if (document.getElementById('reelsView').classList.contains('open')) {
          audioEngine.play(sound);
        }

        const isOwnReel = rState.user && String(authorId) === String(rState.user.id);
        if (rid && !isOwnReel && !rState.viewedSet.has(rid)) {
          rState.viewedSet.add(rid);
          rState.sb.rpc('increment_reel_views', { p_reel_id: rid }).then(({ error }) => {
            if (!error) {
              const vEl = slide.querySelector('[data-reel-view-count]');
              if (vEl) {
                const next = Number(vEl.dataset.rawViews || 0) + 1;
                vEl.dataset.rawViews = String(next);
                vEl.textContent = formatNum(next);
              }
            }
          }).catch(() => {});
        }
      });
    }, { root: track, threshold: 0.65 });

    track.querySelectorAll('.reel-slide[data-reel-id]').forEach(s => rState.observer.observe(s));
  }

  async function loadReels(opts = {}) {
    const track = document.getElementById('reelsTrack');
    track.innerHTML = '<div class="reel-slide"><div class="muted">रील्स लोड हो रही हैं…</div></div>';
    audioEngine.stop();
    try {
      const uid = rState.user?.id || null;
      let query = rState.sb.from('story_reels').select('*');
      if (opts.authorId) {
        query = query.eq('author_id', opts.authorId).order('is_pinned', { ascending: false }).order('created_at', { ascending: false });
      } else {
        query = query.order('created_at', { ascending: false }).limit(60);
      }

      const [{ data: reels, error }, { data: myFollows }, { data: allLikes }] = await Promise.all([
        query,
        uid ? rState.sb.from('follows').select('following_id').eq('follower_id', uid) : Promise.resolve({ data: [] }),
        rState.sb.from('reel_likes').select('reel_id,user_id')
      ]);
      if (error) throw error;
      rState.reels = reels || [];

      // अगर चैट से कोई पुरानी रील खोली गई हो जो टॉप 60 में न हो, तो उसे अलग से लाएँ
      if (opts.startReelId && !rState.reels.some(r => String(r.id) === String(opts.startReelId))) {
        const { data: singleReel } = await rState.sb.from('story_reels').select('*').eq('id', opts.startReelId).maybeSingle();
        if (singleReel) rState.reels.unshift(singleReel);
      }

      const followSet = new Set((myFollows || []).map(f => String(f.following_id)));
      const likeCountMap = {};
      const myLikedSet = new Set();
      (allLikes || []).forEach(l => {
        const rid = String(l.reel_id);
        likeCountMap[rid] = (likeCountMap[rid] || 0) + 1;
        if (uid && String(l.user_id) === String(uid)) myLikedSet.add(rid);
      });

      if (!rState.reels.length) {
        track.innerHTML = '<div class="reel-slide"><div class="empty">अभी कोई रील नहीं है।</div></div>';
        return;
      }

      track.innerHTML = rState.reels.map(r => {
        const rid = String(r.id);
        const isMe = uid && String(r.author_id) === String(uid);
        const isFol = followSet.has(String(r.author_id));
        const isLiked = myLikedSet.has(rid);
        const lCount = likeCountMap[rid] || 0;
        const vCount = Number(r.views_count || 0);
        const sound = r.sound_effect || 'none';
        const av = avatarFor(r.author_id, r.author_name);

        return `<div class="reel-slide" data-reel-id="${esc(rid)}" data-reel-author="${esc(r.author_id)}" data-reel-sound="${esc(sound)}">
          <div class="reel-bubble theme${esc(r.theme || 'gold')}">
            ${r.is_pinned ? '<span class="reel-pin-tag">📌 पिन</span>' : ''}
            ${sound !== 'none' ? `<span class="reel-sound-tag">${esc(SOUND_LABELS[sound] || sound)}</span>` : ''}
            <div>${esc(r.dialogue_text)}</div>
          </div>
          <div class="reel-footer">
            <div class="reel-author">
              <img src="${esc(av)}" alt="" data-open-author="${esc(r.author_id)}" style="cursor:pointer">
              <div style="min-width:0">
                <b style="display:block;font-size:14px;cursor:pointer" data-open-author="${esc(r.author_id)}">${esc(r.author_name || 'लेखक')}</b>
                ${!isMe ? `<button type="button" class="btn sm ${isFol ? '' : 'primary'}" data-reel-follow="${esc(r.author_id)}" style="margin-top:4px;padding:4px 10px;font-size:11px">${isFol ? '✓ Following' : '＋ Follow'}</button>` : ''}
              </div>
            </div>
            <div class="reel-actions">
              <span class="reel-view-pill">👁 <span data-reel-view-count data-raw-views="${vCount}">${formatNum(vCount)}</span></span>
              <button type="button" class="btn sm ${isLiked ? 'primary' : ''}" data-reel-like="${esc(rid)}">${isLiked ? '♥' : '♡'} <span>${lCount}</span></button>
              <button type="button" class="btn sm" data-reel-share="${esc(rid)}">↗ Share</button>
              ${r.story_id ? `<button type="button" class="btn sm" data-reel-story="${esc(r.story_id)}">📖 कहानी पढ़ें</button>` : ''}
              ${isMe ? `<button type="button" class="btn sm" data-reel-pin="${esc(rid)}" data-pinned="${r.is_pinned ? '1' : '0'}">${r.is_pinned ? '📌 अनपिन' : '📌 पिन'}</button>` : ''}
              ${isMe ? `<button type="button" class="btn sm danger" data-reel-delete="${esc(rid)}">हटाएँ</button>` : ''}
            </div>
          </div>
        </div>`;
      }).join('');

      setupSlideObserver();

      if (opts.startReelId) {
        const target = track.querySelector(`.reel-slide[data-reel-id="${opts.startReelId}"]`);
        if (target) target.scrollIntoView({ behavior: 'instant' });
      }
    } catch (e) {
      console.error('Reels error:', e);
      track.innerHTML = '<div class="reel-slide"><div class="empty">रील्स लोड नहीं हो सकीं।</div></div>';
    }
  }

  // -------------------- 10. ADD REEL & SHARE MODALS --------------------
  function showAddReelModal(fromStudio = false) {
    if (!rState.user) return showToast('रील डालने के लिए पहले Google Login करें।');
    audioEngine.stop();
    const storyOpts = rState.myStories.map(s => `<option value="${esc(s.id)}">${esc(s.title)}</option>`).join('');
    openReelModal(`
      <h2>नई रील</h2>
      <div class="field"><label>डायलॉग या पंक्तियाँ *</label><textarea id="vfxReelText" maxlength="500" placeholder="अपनी कहानी का कोई डायलॉग या पंक्ति लिखें…"></textarea></div>
      <div class="field"><label>थीम</label><select id="vfxReelTheme"><option value="gold">Gold</option><option value="midnight">Midnight</option><option value="paper">Paper</option><option value="rose">Rose</option></select></div>
      <div class="field">
        <label>साउंड इफेक्ट</label>
        <div class="row" style="gap:8px">
          <select id="vfxReelSound" style="flex:1">
            <option value="none">कोई साउंड नहीं</option>
            <option value="flute">🪈 बांसुरी (Flute)</option>
            <option value="funny">😄 फनी (Funny)</option>
            <option value="serious">🎭 सीरियस (Serious)</option>
          </select>
          <button type="button" class="btn sm" id="vfxPreviewSoundBtn">▶ सुनें</button>
        </div>
      </div>
      <div class="field"><label>कहानी से जोड़ें (वैकल्पिक)</label><select id="vfxReelStoryId"><option value="">कोई नहीं</option>${storyOpts}</select></div>
      <div class="actions">
        <button type="button" class="btn primary" id="vfxSaveReelBtn" data-from-studio="${fromStudio ? '1' : '0'}">पब्लिश करें</button>
        <button type="button" class="btn" id="vfxCloseReelModal">रद्द करें</button>
      </div>
    `);
  }

  async function saveReel(fromStudio) {
    const text = (document.getElementById('vfxReelText')?.value || '').trim();
    if (!text) return showToast('कृपया कुछ लिखें।');
    const btn = document.getElementById('vfxSaveReelBtn');
    if (btn) btn.disabled = true;
    try {
      const name = rState.profile?.pen_name || rState.profile?.full_name || rState.user.user_metadata?.full_name || 'लेखक';
      const { error } = await rState.sb.from('story_reels').insert({
        author_id: rState.user.id,
        author_name: name,
        story_id: document.getElementById('vfxReelStoryId')?.value || null,
        dialogue_text: text,
        theme: document.getElementById('vfxReelTheme')?.value || 'gold',
        sound_effect: document.getElementById('vfxReelSound')?.value || 'none'
      });
      if (error) throw error;
      closeReelModal();
      showToast('आपकी रील लाइव हो गई!');
      if (document.getElementById('reelsView').classList.contains('open')) {
        await loadReels();
      }
      if (rState.user) {
        loadProfileReels(rState.user.id, 'myProf', true);
      }
      if (fromStudio) {
        openReels();
      }
    } catch (e) {
      showToast('रील सेव नहीं हुई: ' + e.message);
      if (btn) btn.disabled = false;
    }
  }

  async function openShareModal(reelId) {
    if (!rState.user) return showToast('दोस्त को रील भेजने के लिए पहले लॉगिन करें।');
    const reel = rState.reels.find(r => String(r.id) === String(reelId));
    if (!reel) return;
    if (!rState.authors.length) await loadAuthorsList();
    const others = rState.authors.filter(a => String(a.user_id) !== String(rState.user.id));

    const listHtml = others.length
      ? others.map(a => {
          const name = a.pen_name || a.full_name || 'लेखक';
          return `<div class="thread" data-send-reel-to="${esc(a.user_id)}" data-send-reel-name="${esc(name)}" data-send-reel-id="${esc(reelId)}">
            <img class="avatar" src="${esc(a.avatar_url || fallbackAvatar(name))}" alt="">
            <div class="threadmain"><strong>${esc(name)}</strong><small>@${esc(a.username || 'author')}</small></div>
            <button type="button" class="btn sm primary">भेजें</button>
          </div>`;
        }).join('')
      : '<div class="empty">चैट में भेजने के लिए अभी कोई अन्य लेखक नहीं मिला।</div>';

    openReelModal(`
      <h2>रील शेयर करें</h2>
      <div class="card muted" style="font-size:13px;white-space:pre-wrap">"${esc(reel.dialogue_text.slice(0, 120))}${reel.dialogue_text.length > 120 ? '…' : ''}"</div>
      <div style="max-height:45vh;overflow:auto">${listHtml}</div>
      <div class="actions">
        <button type="button" class="btn" id="vfxCopyReelBtn" data-reel-id="${esc(reelId)}">📋 टेक्स्ट कॉपी करें</button>
        <button type="button" class="btn" id="vfxCloseReelModal">बंद करें</button>
      </div>
    `);
  }

  // -------------------- 11. SYNC OBSERVERS & INIT --------------------
  function setupPageSyncObservers() {
    const profilePage = document.getElementById('page-profile');
    if (profilePage) {
      new MutationObserver(async () => {
        if (profilePage.classList.contains('active')) {
          await refreshUserData();
          const uid = rState.user?.id || null;
          updateTotalStoryViewsFor(uid, 'myTotalStoryViews');
          loadProfileReels(uid, 'myProf', true);
          enhanceFollowDrawers();
        }
      }).observe(profilePage, { attributes: true, attributeFilter: ['class'] });

      profilePage.querySelectorAll('[data-drawer="followersDrawer"],[data-drawer="followingDrawer"]').forEach(btn => {
        btn.addEventListener('click', () => setTimeout(enhanceFollowDrawers, 60));
      });
    }

    const pubFollowBtn = document.getElementById('pubAuthorFollowBtn');
    if (pubFollowBtn) {
      new MutationObserver(() => {
        const aid = pubFollowBtn.dataset.authorId;
        if (aid) {
          updateTotalStoryViewsFor(aid, 'pubTotalStoryViews');
          loadProfileReels(aid, 'pubProf', false);
        }
      }).observe(pubFollowBtn, { attributes: true, attributeFilter: ['data-author-id'] });
    }

    const studioPage = document.getElementById('page-studio');
    if (studioPage) {
      new MutationObserver(async () => {
        if (studioPage.classList.contains('active')) {
          await refreshUserData();
        }
      }).observe(studioPage, { attributes: true, attributeFilter: ['class'] });
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) audioEngine.stop();
    });
  }

  async function initReels() {
    if (!window.supabase?.createClient) return;
    rState.sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true }
    });

    const topActions = document.querySelector('.top-actions');
    if (topActions && !document.getElementById('openReelsBtn')) {
      const btn = document.createElement('button');
      btn.className = 'reel-fab-btn';
      btn.id = 'openReelsBtn';
      btn.setAttribute('aria-label', 'Story Reels');
      btn.title = 'Story Reels';
      btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="5"></rect><path d="M3 9h18"></path><path d="M8 3l3 6"></path><path d="M14 3l3 6"></path><polygon points="10 12 16 15.5 10 19 10 12" fill="currentColor" stroke="none"></polygon></svg>`;
      topActions.insertBefore(btn, topActions.firstChild);
      btn.onclick = () => openReels();
    }

    if (!document.getElementById('reelsView')) {
      const wrap = document.createElement('div');
      wrap.innerHTML = `
        <div class="reelsview" id="reelsView">
          <div class="reels-top">
            <button type="button" class="iconbtn" id="reelsBack" aria-label="वापस">←</button>
            <div class="row" style="gap:8px">
              <button type="button" class="iconbtn" id="reelsMuteBtn" aria-label="साउंड">🔊</button>
              <button type="button" class="btn primary sm" id="addReelBtn">＋ नई रील</button>
            </div>
          </div>
          <div class="reels-track" id="reelsTrack"></div>
        </div>
        <div class="reel-modalback" id="reelModalBack"><div class="modal" id="reelModalBody"></div></div>
      `;
      document.body.appendChild(wrap);
    }

    ensureStudioReelButton();
    ensureAvatarViewWrapper('profileAvatar', 'myTotalStoryViews');
    ensureAvatarViewWrapper('pubAuthorAvatar', 'pubTotalStoryViews');
    ensureOwnProfileReelsUI();
    ensurePublicAuthorReelsUI();
    setupPageSyncObservers();
    setupChatReelObserver();

    document.getElementById('reelsBack').onclick = closeReels;
    document.getElementById('addReelBtn').onclick = () => showAddReelModal(false);
    document.getElementById('reelsMuteBtn').onclick = () => {
      audioEngine.muted = !audioEngine.muted;
      updateMuteButtonUI();
      if (audioEngine.muted) audioEngine.stop();
      else audioEngine.play(rState.activeSlideSound);
    };

    document.getElementById('reelModalBack').onclick = e => {
      if (e.target.id === 'reelModalBack') closeReelModal();
    };

    document.getElementById('reelModalBody').onclick = async e => {
      if (e.target.id === 'vfxCloseReelModal') return closeReelModal();
      if (e.target.id === 'vfxPreviewSoundBtn') {
        const s = document.getElementById('vfxReelSound')?.value || 'none';
        audioEngine.preview(s);
        return;
      }
      if (e.target.id === 'vfxSaveReelBtn') {
        return saveReel(e.target.dataset.fromStudio === '1');
      }
      if (e.target.id === 'vfxCopyReelBtn') {
        const reel = rState.reels.find(r => String(r.id) === String(e.target.dataset.reelId));
        if (reel && navigator.clipboard) {
          navigator.clipboard.writeText(`${reel.dialogue_text}\n— ${reel.author_name || 'लेखक'} (VFX NOVEL)`);
          showToast('रील टेक्स्ट कॉपी हो गया!');
        }
        return;
      }
      const sendTo = e.target.closest('[data-send-reel-to]');
      if (sendTo) {
        const targetId = sendTo.dataset.sendReelTo;
        const targetName = sendTo.dataset.sendReelName;
        const reel = rState.reels.find(r => String(r.id) === String(sendTo.dataset.sendReelId));
        if (!reel) return;
        const senderName = rState.profile?.pen_name || rState.profile?.full_name || 'लेखक';
        const msgText = `🎬 VFX NOVEL रील (${reel.author_name || 'लेखक'}):\n\n"${reel.dialogue_text}"\n[REEL:${reel.id}]`;
        const { error } = await rState.sb.from('direct_messages').insert({
          sender_id: rState.user.id,
          receiver_id: targetId,
          sender_name: senderName,
          receiver_name: targetName,
          content: msgText,
          is_read: false
        });
        if (error) return showToast('रील नहीं भेजी जा सकी: ' + error.message);
        closeReelModal();
        showToast(`${targetName} को रील भेज दी गई!`);
      }
    };

    document.getElementById('reelsTrack').onclick = async e => {
      if (e.target.closest('[data-open-author]')) {
        closeReels();
        return;
      }

      const fBtn = e.target.closest('[data-reel-follow]');
      if (fBtn) {
        const uid = rState.user?.id, aid = fBtn.dataset.reelFollow;
        if (!uid) return showToast('फ़ॉलो करने के लिए पहले लॉगिन करें।');
        const { data } = await rState.sb.from('follows').select('id').eq('follower_id', uid).eq('following_id', aid).maybeSingle();
        const res = data
          ? await rState.sb.from('follows').delete().eq('id', data.id)
          : await rState.sb.from('follows').insert({ follower_id: uid, following_id: aid });
        if (res.error) return showToast('Follow अपडेट नहीं हुआ।');
        fBtn.textContent = data ? '＋ Follow' : '✓ Following';
        fBtn.classList.toggle('primary', !!data);
        return;
      }

      const lBtn = e.target.closest('[data-reel-like]');
      if (lBtn) {
        const uid = rState.user?.id, rid = lBtn.dataset.reelLike;
        if (!uid) return showToast('लाइक करने के लिए पहले लॉगिन करें।');
        const countSpan = lBtn.querySelector('span');
        const curr = Number(countSpan.textContent || 0);
        const { data } = await rState.sb.from('reel_likes').select('id').eq('reel_id', rid).eq('user_id', uid).maybeSingle();
        if (data) {
          await rState.sb.from('reel_likes').delete().eq('id', data.id);
          lBtn.classList.remove('primary');
          lBtn.firstChild.textContent = '♡ ';
          countSpan.textContent = String(Math.max(0, curr - 1));
        } else {
          await rState.sb.from('reel_likes').insert({ reel_id: rid, user_id: uid });
          lBtn.classList.add('primary');
          lBtn.firstChild.textContent = '♥ ';
          countSpan.textContent = String(curr + 1);
        }
        return;
      }

      const shBtn = e.target.closest('[data-reel-share]');
      if (shBtn) return openShareModal(shBtn.dataset.reelShare);

      const sBtn = e.target.closest('[data-reel-story]');
      if (sBtn) {
        closeReels();
        const card = document.querySelector(`[data-story="${sBtn.dataset.reelStory}"]`);
        if (card) card.click();
        else showToast('कहानी होम पेज पर खोजें।');
        return;
      }

      const pBtn = e.target.closest('[data-reel-pin]');
      if (pBtn) {
        const rid = pBtn.dataset.reelPin;
        const currPinned = pBtn.dataset.pinned === '1';
        const ok = await togglePinReel(rid, currPinned);
        if (ok) {
          pBtn.dataset.pinned = currPinned ? '0' : '1';
          pBtn.textContent = currPinned ? '📌 पिन' : '📌 अनपिन';
          if (rState.user) loadProfileReels(rState.user.id, 'myProf', true);
        }
        return;
      }

      const dBtn = e.target.closest('[data-reel-delete]');
      if (dBtn && confirm('क्या यह रील हटानी है?')) {
        const { error } = await rState.sb.from('story_reels').delete().eq('id', dBtn.dataset.reelDelete).eq('author_id', rState.user.id);
        if (error) return showToast('रील नहीं हटी।');
        await loadReels();
        if (rState.user) loadProfileReels(rState.user.id, 'myProf', true);
      }
    };

    await refreshUserData();
    if (rState.user) {
      updateTotalStoryViewsFor(rState.user.id, 'myTotalStoryViews');
      loadProfileReels(rState.user.id, 'myProf', true);
      enhanceFollowDrawers();
    }
    rState.sb.auth.onAuthStateChange(() => {
      setTimeout(async () => {
        await refreshUserData();
        if (rState.user) {
          updateTotalStoryViewsFor(rState.user.id, 'myTotalStoryViews');
          loadProfileReels(rState.user.id, 'myProf', true);
          enhanceFollowDrawers();
        }
      }, 200);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initReels);
  } else {
    initReels();
  }
})();
