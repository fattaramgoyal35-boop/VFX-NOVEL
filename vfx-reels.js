(() => {
  'use strict';

  const SUPABASE_URL = 'https://tdexmxocxygkghygtfct.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_4yRGNKQUwwoM5XXICv9CVw_PqUxhWpD';

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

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

  // 1. CSS इंजेक्ट करें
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
      justify-content:space-between;align-items:center;
      padding:calc(12px + env(safe-area-inset-top)) 14px 12px;
      background:linear-gradient(to bottom,rgba(0,0,0,.7),transparent);
    }
    .reels-track{
      flex:1;overflow-y:auto;scroll-snap-type:y mandatory;overscroll-behavior:contain;
    }
    .reel-slide{
      height:100dvh;width:100%;scroll-snap-align:start;scroll-snap-stop:always;
      display:flex;align-items:center;justify-content:center;padding:74px 20px 104px;
      position:relative;
    }
    .reel-bubble{
      width:min(520px,100%);min-height:250px;border-radius:26px;padding:28px 24px;
      display:flex;align-items:center;justify-content:center;text-align:center;
      font-family:Georgia,"Noto Serif Devanagari",serif;font-size:21px;line-height:1.75;
      white-space:pre-wrap;box-shadow:0 24px 60px rgba(0,0,0,.45);
      border:1px solid rgba(255,255,255,.15);word-break:break-word;
    }
    .reel-footer{
      position:absolute;bottom:0;left:0;right:0;padding:18px 18px calc(22px + env(safe-area-inset-bottom));
      background:linear-gradient(to top,rgba(0,0,0,.85),transparent);
      display:flex;align-items:flex-end;justify-content:space-between;gap:12px;
    }
    .reel-author{display:flex;align-items:center;gap:10px;min-width:0}
    .reel-author img{width:40px;height:40px;border-radius:50%;object-fit:cover;border:1.5px solid var(--accent,#d8b46a)}
    .reel-actions{display:flex;flex-direction:column;gap:8px;align-items:flex-end}
    .reel-modalback{
      position:fixed;inset:0;background:#000a;z-index:60;display:none;
      align-items:flex-end;justify-content:center;padding:12px;
    }
    .reel-modalback.open{display:flex}
  `;
  document.head.appendChild(style);

  const rState = { sb: null, user: null, profile: null, authors: [], reels: [], myStories: [] };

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
  }

  async function loadAuthorsList() {
    try {
      const { data } = await rState.sb.rpc('list_public_authors');
      rState.authors = data || [];
    } catch (e) {}
  }

  async function openReels() {
    document.getElementById('reelsView').classList.add('open');
    const nav = document.getElementById('bottomNav');
    if (nav) nav.classList.add('hidden');
    await refreshUserData();
    if (!rState.authors.length) await loadAuthorsList();
    await loadReels();
  }

  function closeReels() {
    document.getElementById('reelsView').classList.remove('open');
    const nav = document.getElementById('bottomNav');
    if (nav) nav.classList.remove('hidden');
  }

  async function loadReels() {
    const track = document.getElementById('reelsTrack');
    track.innerHTML = '<div class="reel-slide"><div class="muted">रील्स लोड हो रही हैं…</div></div>';
    try {
      const uid = rState.user?.id || null;
      const [{ data: reels, error }, { data: myFollows }, { data: allLikes }] = await Promise.all([
        rState.sb.from('story_reels').select('*').order('created_at', { ascending: false }).limit(50),
        uid ? rState.sb.from('follows').select('following_id').eq('follower_id', uid) : Promise.resolve({ data: [] }),
        rState.sb.from('reel_likes').select('reel_id,user_id')
      ]);
      if (error) throw error;
      rState.reels = reels || [];

      const followSet = new Set((myFollows || []).map(f => String(f.following_id)));
      const likeCountMap = {};
      const myLikedSet = new Set();
      (allLikes || []).forEach(l => {
        const rid = String(l.reel_id);
        likeCountMap[rid] = (likeCountMap[rid] || 0) + 1;
        if (uid && String(l.user_id) === String(uid)) myLikedSet.add(rid);
      });

      if (!rState.reels.length) {
        track.innerHTML = '<div class="reel-slide"><div class="empty">अभी कोई रील नहीं है। ऊपर <b>＋ रील डालें</b> से पहला डायलॉग लिखें!</div></div>';
        return;
      }

      track.innerHTML = rState.reels.map(r => {
        const rid = String(r.id);
        const isMe = uid && String(r.author_id) === String(uid);
        const isFol = followSet.has(String(r.author_id));
        const isLiked = myLikedSet.has(rid);
        const lCount = likeCountMap[rid] || 0;
        const av = avatarFor(r.author_id, r.author_name);

        return `<div class="reel-slide">
          <div class="reel-bubble theme${esc(r.theme || 'gold')}">${esc(r.dialogue_text)}</div>
          <div class="reel-footer">
            <div class="reel-author">
              <img src="${esc(av)}" alt="" data-open-author="${esc(r.author_id)}" style="cursor:pointer">
              <div style="min-width:0">
                <b style="display:block;font-size:14px;cursor:pointer" data-open-author="${esc(r.author_id)}">${esc(r.author_name || 'लेखक')}</b>
                ${!isMe ? `<button type="button" class="btn sm ${isFol ? '' : 'primary'}" data-reel-follow="${esc(r.author_id)}" style="margin-top:4px;padding:4px 10px;font-size:11px">${isFol ? '✓ Following' : '＋ Follow'}</button>` : ''}
              </div>
            </div>
            <div class="reel-actions">
              <button type="button" class="btn sm ${isLiked ? 'primary' : ''}" data-reel-like="${esc(rid)}">${isLiked ? '♥' : '♡'} <span>${lCount}</span></button>
              <button type="button" class="btn sm" data-reel-share="${esc(rid)}">↗ Share</button>
              ${r.story_id ? `<button type="button" class="btn sm" data-reel-story="${esc(r.story_id)}">📖 कहानी पढ़ें</button>` : ''}
              ${isMe ? `<button type="button" class="btn sm danger" data-reel-delete="${esc(rid)}">हटाएँ</button>` : ''}
            </div>
          </div>
        </div>`;
      }).join('');
    } catch (e) {
      console.error('Reels error:', e);
      track.innerHTML = '<div class="reel-slide"><div class="empty">रील्स लोड नहीं हो सकीं।</div></div>';
    }
  }

  function showAddReelModal() {
    if (!rState.user) return showToast('रील डालने के लिए पहले Google Login करें।');
    const storyOpts = rState.myStories.map(s => `<option value="${esc(s.id)}">${esc(s.title)}</option>`).join('');
    openReelModal(`
      <h2>नई रील (डायलॉग / बबल)</h2>
      <div class="field"><label>डायलॉग या मज़ेदार पंक्तियाँ *</label><textarea id="vfxReelText" maxlength="500" placeholder="अपनी कहानी का कोई दमदार डायलॉग या मज़ेदार बात लिखें…"></textarea></div>
      <div class="field"><label>थीम</label><select id="vfxReelTheme"><option value="gold">Gold</option><option value="midnight">Midnight</option><option value="paper">Paper</option><option value="rose">Rose</option></select></div>
      <div class="field"><label>किस कहानी से जोड़ें? (वैकल्पिक)</label><select id="vfxReelStoryId"><option value="">कोई नहीं</option>${storyOpts}</select></div>
      <div class="actions">
        <button type="button" class="btn primary" id="vfxSaveReelBtn">रील पब्लिश करें</button>
        <button type="button" class="btn" id="vfxCloseReelModal">रद्द करें</button>
      </div>
    `);
  }

  async function saveReel() {
    const text = (document.getElementById('vfxReelText')?.value || '').trim();
    if (!text) return showToast('कृपया कोई डायलॉग या पंक्ति लिखें।');
    const btn = document.getElementById('vfxSaveReelBtn');
    if (btn) btn.disabled = true;
    try {
      const name = rState.profile?.pen_name || rState.profile?.full_name || rState.user.user_metadata?.full_name || 'लेखक';
      const { error } = await rState.sb.from('story_reels').insert({
        author_id: rState.user.id,
        author_name: name,
        story_id: document.getElementById('vfxReelStoryId')?.value || null,
        dialogue_text: text,
        theme: document.getElementById('vfxReelTheme')?.value || 'gold'
      });
      if (error) throw error;
      closeReelModal();
      await loadReels();
      showToast('आपकी रील लाइव हो गई!');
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

  function initReels() {
    if (!window.supabase?.createClient) return;
    rState.sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true }
    });

    // 2. ऊपर Header में रील आइकन जोड़ें
    const topActions = document.querySelector('.top-actions');
    if (topActions && !document.getElementById('openReelsBtn')) {
      const btn = document.createElement('button');
      btn.className = 'reel-fab-btn';
      btn.id = 'openReelsBtn';
      btn.setAttribute('aria-label', 'Story Reels');
      btn.title = 'Story Reels';
      btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="5"></rect><path d="M3 9h18"></path><path d="M8 3l3 6"></path><path d="M14 3l3 6"></path><polygon points="10 12 16 15.5 10 19 10 12" fill="currentColor" stroke="none"></polygon></svg>`;
      topActions.insertBefore(btn, topActions.firstChild);
      btn.onclick = openReels;
    }

    // 3. रील स्क्रीन और मॉडल HTML जोड़ें
    if (!document.getElementById('reelsView')) {
      const wrap = document.createElement('div');
      wrap.innerHTML = `
        <div class="reelsview" id="reelsView">
          <div class="reels-top">
            <button type="button" class="iconbtn" id="reelsBack" aria-label="वापस">←</button>
            <button type="button" class="btn primary sm" id="addReelBtn">＋ रील डालें</button>
          </div>
          <div class="reels-track" id="reelsTrack"></div>
        </div>
        <div class="reel-modalback" id="reelModalBack"><div class="modal" id="reelModalBody"></div></div>
      `;
      document.body.appendChild(wrap);
    }

    // 4. इवेंट्स जोड़ें
    document.getElementById('reelsBack').onclick = closeReels;
    document.getElementById('addReelBtn').onclick = showAddReelModal;

    document.getElementById('reelModalBack').onclick = e => {
      if (e.target.id === 'reelModalBack') closeReelModal();
    };

    document.getElementById('reelModalBody').onclick = async e => {
      if (e.target.id === 'vfxCloseReelModal') return closeReelModal();
      if (e.target.id === 'vfxSaveReelBtn') return saveReel();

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
        const msgText = `🎬 VFX NOVEL रील (${reel.author_name || 'लेखक'}):\n\n"${reel.dialogue_text}"`;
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

      const dBtn = e.target.closest('[data-reel-delete]');
      if (dBtn && confirm('क्या यह रील हटानी है?')) {
        const { error } = await rState.sb.from('story_reels').delete().eq('id', dBtn.dataset.reelDelete).eq('author_id', rState.user.id);
        if (error) return showToast('रील नहीं हटी।');
        loadReels();
      }
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initReels);
  } else {
    initReels();
  }
})();
