/* =====================================================================
   VFX NOVEL — READING & WRITING REWARDS + ADMIN PANEL (vfx-rewards.js)
   Admin: heeraramgoyal54@gmail.com
   Redesigned Writing Challenge:
   - Author selects a NEW story (created after reward assignment)
   - Strict word count: if ANY published chapter < target_min_words -> Disqualified
   - Only linked story views & new followers after assignment are counted
   - Auto-closes at expires_at & freezes final report for Admin review/payment
   ===================================================================== */
(function () {
  'use strict';

  const ADMIN_EMAIL = 'heeraramgoyal54@gmail.com';
  let activeSeconds = 0;
  let lastActivityAt = Date.now();
  let timerInterval = null;
  let currentUser = null;

  function getSB() {
    return window.sb || window.supabaseClient || window._supabase || null;
  }

  function isAdmin() {
    return !!(currentUser && currentUser.email && currentUser.email.toLowerCase() === ADMIN_EMAIL.toLowerCase());
  }

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function wordCount(s) {
    return (String(s || '').trim().match(/\S+/g) || []).length;
  }

  function toast(msg) {
    const t = document.createElement('div');
    t.textContent = msg;
    t.style.cssText = 'position:fixed;left:50%;bottom:92px;transform:translateX(-50%);background:#0f172a;color:#fff;padding:10px 16px;border-radius:999px;font-size:13px;z-index:99999;box-shadow:0 4px 14px rgba(0,0,0,0.3);max-width:90%;text-align:center;';
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 3000);
  }

  function todayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function defaultEndLocalISO(days = 30) {
    const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${y}-${m}-${day}T${hh}:${mm}`;
  }

  function formatDateTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleString('hi-IN', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  }

  /* ---------------- LIVE EVALUATION & AUTO-EXPIRE ---------------- */
  async function evaluateWritingReward(sb, r) {
    const targetChaps = Number(r.target_chapters || 0);
    const targetMinWords = Number(r.target_min_words || 0);
    const targetViews = Number(r.target_views || 0);
    const targetFollowers = Number(r.target_followers || 0);
    const startFollowers = Number(r.start_followers || 0);

    // Current total followers of this author
    let totalFollowers = startFollowers;
    try {
      const { count } = await sb.from('follows').select('id', { count: 'exact', head: true }).eq('following_id', r.user_id);
      if (typeof count === 'number') totalFollowers = count;
    } catch (_) {}
    const newFollowers = Math.max(0, totalFollowers - startFollowers);

    if (!r.story_id) {
      return {
        linked: false,
        storyTitle: '',
        totalPublishedChapters: 0,
        validChapters: 0,
        shortChapters: 0,
        views: 0,
        newFollowers,
        targetMet: false,
        resultNote: 'लेखक ने अभी तक कोई नई कहानी लिंक नहीं की है।'
      };
    }

    let storyTitle = r.story_title || 'लिंक की गई कहानी';
    let views = 0;
    let totalPublishedChapters = 0;
    let validChapters = 0;
    let shortChapters = 0;

    try {
      const [{ data: story }, { data: chaps }] = await Promise.all([
        sb.from('stories').select('id, title, views, status').eq('id', r.story_id).maybeSingle(),
        sb.from('chapters').select('id, word_count, content, status').eq('story_id', r.story_id).eq('status', 'published')
      ]);

      if (story) {
        storyTitle = story.title || storyTitle;
        views = Number(story.views || 0);
      }
      const pubChaps = chaps || [];
      totalPublishedChapters = pubChaps.length;

      pubChaps.forEach((c) => {
        const wc = Number(c.word_count || 0) || wordCount(c.content || '');
        if (targetMinWords > 0 && wc < targetMinWords) {
          shortChapters += 1;
        } else {
          validChapters += 1;
        }
      });
    } catch (_) {}

    const reasons = [];
    if (totalPublishedChapters < targetChaps) {
      reasons.push(`भाग अधूरे (${totalPublishedChapters}/${targetChaps})`);
    }
    if (targetMinWords > 0 && shortChapters > 0) {
      reasons.push(`${shortChapters} भाग में ${targetMinWords} से कम शब्द हैं (अयोग्य)`);
    }
    if (views < targetViews) {
      reasons.push(`व्यूज़ अधूरे (${views}/${targetViews})`);
    }
    if (newFollowers < targetFollowers) {
      reasons.push(`नए फ़ॉलोअर्स अधूरे (${newFollowers}/${targetFollowers})`);
    }

    const targetMet = reasons.length === 0;
    const resultNote = targetMet
      ? 'सभी टारगेट समय पर पूरे हुए ✓'
      : 'अधूरा: ' + reasons.join(' · ');

    return {
      linked: true,
      storyTitle,
      totalPublishedChapters,
      validChapters,
      shortChapters,
      views,
      newFollowers,
      targetMet,
      resultNote
    };
  }

  async function autoExpireRewards(sb, rows) {
    if (!sb || !Array.isArray(rows) || !rows.length) return rows || [];
    const now = Date.now();
    const updated = [];

    for (const r of rows) {
      if (r.status === 'active' && r.expires_at && new Date(r.expires_at).getTime() <= now) {
        let patch = { status: 'expired' };
        if (r.reward_type === 'writing') {
          const ev = await evaluateWritingReward(sb, r);
          patch = {
            status: 'expired',
            story_title: ev.storyTitle || r.story_title || null,
            final_chapters: ev.totalPublishedChapters,
            final_valid_chapters: ev.validChapters,
            final_short_chapters: ev.shortChapters,
            final_views: ev.views,
            final_new_followers: ev.newFollowers,
            target_met: ev.targetMet,
            result_note: ev.resultNote
          };
        }
        try {
          const { error } = await sb.from('vfx_rewards').update(patch).eq('id', r.id);
          if (error) {
            await sb.from('vfx_rewards').update({ status: 'expired' }).eq('id', r.id);
          }
          updated.push({ ...r, ...patch });
        } catch (_) {
          updated.push({ ...r, status: 'expired' });
        }
      } else {
        updated.push(r);
      }
    }
    return updated;
  }

  /* ---------------- STYLES ---------------- */
  function injectStyles() {
    if (document.getElementById('vfx-rewards-style')) return;
    const style = document.createElement('style');
    style.id = 'vfx-rewards-style';
    style.textContent = `
      .vfx-rw-pill {
        display:inline-flex;align-items:center;gap:6px;
        border:1px solid var(--line, #292c3d);
        background:var(--panel, #151724);
        color:var(--text, #f3f2f7);
        border-radius:999px;padding:7px 13px;font-size:12px;font-weight:700;
        cursor:pointer;margin:6px 6px 0 0;transition:.2s;
      }
      .vfx-rw-pill:hover { border-color:var(--accent, #d8b46a); transform:translateY(-1px); }
      .vfx-rw-pill.admin-pill { background:linear-gradient(135deg,#b45309,#d97706); color:#fff; border-color:#f59e0b; }
      .vfx-rw-modal-back {

        position:fixed;inset:0;background:rgba(0,0,0,0.72);z-index:9999;
        display:none;align-items:flex-end;justify-content:center;padding:12px;
      }
      .vfx-rw-modal-back.open { display:flex; }
      .vfx-rw-modal {
        width:min(600px,100%);max-height:88vh;overflow:auto;
        background:var(--panel, #151724);color:var(--text, #f3f2f7);
        border:1px solid var(--line, #292c3d);border-radius:20px;padding:18px;
        box-shadow:0 20px 60px rgba(0,0,0,0.45);
      }
      .vfx-rw-head { display:flex;justify-content:space-between;align-items:center;margin-bottom:12px; }
      .vfx-rw-head h3 { margin:0;font-size:17px; }
      .vfx-rw-card {
        border:1px solid var(--line, #292c3d);background:var(--panel2, #1b1e2d);
        border-radius:14px;padding:14px;margin:10px 0;
      }
      .vfx-rw-bar { height:8px;background:rgba(128,128,128,0.22);border-radius:99px;overflow:hidden;margin:8px 0; }
      .vfx-rw-bar > i { display:block;height:100%;background:var(--accent, #d8b46a);border-radius:99px;transition:.3s; }
      .vfx-rw-ticks { display:flex;flex-wrap:wrap;gap:6px;margin:8px 0;font-size:15px; }
      .vfx-rw-badge { display:inline-block;padding:3px 9px;border-radius:99px;font-size:11px;font-weight:700; }
      .vfx-rw-badge.active { background:#0284c722;color:#38bdf8;border:1px solid #0284c7; }
      .vfx-rw-badge.completed { background:#16a34a22;color:#4ade80;border:1px solid #16a34a; }
      .vfx-rw-badge.claimed { background:#d9770622;color:#fbbf24;border:1px solid #d97706; }
      .vfx-rw-badge.paid { background:#10b98122;color:#34d399;border:1px solid #10b981; }
      .vfx-rw-badge.failed { background:#dc262622;color:#f87171;border:1px solid #dc2626; }
      .vfx-rw-badge.expired { background:#64748b22;color:#cbd5e1;border:1px solid #64748b; }
      .vfx-rw-input {
        width:100%;padding:10px 12px;border-radius:10px;border:1px solid var(--line, #292c3d);
        background:var(--panel, #151724);color:var(--text, #f3f2f7);margin:6px 0;
      }
      .vfx-rw-btn {
        border:1px solid var(--line, #292c3d);background:var(--panel, #151724);color:var(--text, #f3f2f7);
        border-radius:10px;padding:8px 13px;font-size:12px;font-weight:700;cursor:pointer;
      }
      .vfx-rw-btn.primary { background:var(--accent, #d8b46a);color:#1c170e;border-color:var(--accent, #d8b46a); }
      .vfx-rw-tabs { display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px; }
      .vfx-rw-tab { padding:6px 12px;border-radius:99px;font-size:12px;border:1px solid var(--line);background:transparent;color:var(--muted);cursor:pointer; }
      .vfx-rw-tab.active { background:var(--accent);color:#1c170e;border-color:var(--accent);font-weight:800; }
      .vfx-rw-stat-box { background:var(--panel, #151724);border:1px solid var(--line, #292c3d);border-radius:10px;padding:9px 11px;margin-top:8px;font-size:12px;line-height:1.6; }
    `;
    document.head.appendChild(style);
  }

  /* ---------------- MODAL HELPER ---------------- */
  function openRewardModal(html) {
    let back = document.getElementById('vfxRwModalBack');
    if (!back) {
      back = document.createElement('div');
      back.id = 'vfxRwModalBack';
      back.className = 'vfx-rw-modal-back';
      back.innerHTML = '<div class="vfx-rw-modal" id="vfxRwModalBody"></div>';
      back.addEventListener('click', (e) => {
        if (e.target === back) closeRewardModal();
      });
      document.body.appendChild(back);
    }
    document.getElementById('vfxRwModalBody').innerHTML = html;
    back.classList.add('open');
  }

  function closeRewardModal() {
    const back = document.getElementById('vfxRwModalBack');
    if (back) back.classList.remove('open');
  }
  window.closeVfxRewardModal = closeRewardModal;

  /* ---------------- 1. INJECT BUTTONS ---------------- */
  function injectUIButtons() {
    const hero = document.querySelector('#page-read .hero');
    if (hero && !document.getElementById('vfxReadingRewardBtn')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'vfxReadingRewardBtn';
      btn.className = 'vfx-rw-pill';
      btn.innerHTML = '🎁 रीडिंग रिवॉर्ड';
      btn.onclick = openReadingRewardModal;

      const existingActionRow = hero.querySelector('.actions, .row, div:last-child');
      if (existingActionRow && existingActionRow.querySelector('button')) {
        existingActionRow.appendChild(btn);
      } else {
        hero.appendChild(btn);
      }
    }

    if (hero) {
      let adminBtn = document.getElementById('vfxAdminRewardBtn');
      if (isAdmin() && !adminBtn) {
        adminBtn = document.createElement('button');
        adminBtn.type = 'button';
        adminBtn.id = 'vfxAdminRewardBtn';
        adminBtn.className = 'vfx-rw-pill admin-pill';
        adminBtn.innerHTML = '👑 एडमिन रिवॉर्ड पैनल';
        adminBtn.onclick = () => openAdminPanel('users');
        const readBtn = document.getElementById('vfxReadingRewardBtn');
        if (readBtn && readBtn.parentElement) {
          readBtn.parentElement.appendChild(adminBtn);
        } else {
          hero.appendChild(adminBtn);
        }
      } else if (!isAdmin() && adminBtn) {
        adminBtn.remove();
      }
    }

    const earnPage = document.getElementById('page-earnings');
    if (earnPage && !document.getElementById('vfxWritingRewardCard')) {
      const card = document.createElement('div');
      card.id = 'vfxWritingRewardCard';
      card.className = 'card';
      card.innerHTML = `
        <div class="row between wrap">
          <div>
            <b>✍️ लेखक राइटिंग रिवॉर्ड</b>
            <div class="muted" style="font-size:12px;margin-top:3px">एडमिन द्वारा दिए गए विशेष लेखन चैलेंज और बोनस टारगेट</div>
          </div>
          <button type="button" class="btn primary sm" id="openWritingRewardBtn">रिवॉर्ड देखें</button>
        </div>
      `;
      earnPage.appendChild(card);
      document.getElementById('openWritingRewardBtn').onclick = openWritingRewardModal;
    }
  }

  /* ---------------- 2. ANTI-CHEAT READING TIMER ---------------- */
  function startReadingTimer() {
    ['scroll', 'touchstart', 'click', 'mousemove', 'keydown'].forEach((ev) => {
      window.addEventListener(ev, () => { lastActivityAt = Date.now(); }, { passive: true });
    });

    clearInterval(timerInterval);
    timerInterval = setInterval(async () => {
      const readerPage = document.getElementById('page-reader');
      if (!readerPage || !readerPage.classList.contains('active')) return;
      if (document.hidden) return;
      if (Date.now() - lastActivityAt > 60000) return;
      if (!currentUser) return;

      activeSeconds += 5;
      if (activeSeconds >= 60) {
        activeSeconds = 0;
        const sb = getSB();
        if (sb) {
          try { await sb.rpc('add_reading_minute'); } catch (_) {}
        }
      }
    }, 5000);
  }

  /* ---------------- 3. USER READING REWARD MODAL ---------------- */
  async function openReadingRewardModal() {
    if (!currentUser) {
      return openRewardModal(`
        <div class="vfx-rw-head"><h3>🎁 रीडिंग रिवॉर्ड</h3><button class="vfx-rw-btn" onclick="closeVfxRewardModal()">✕</button></div>
        <div class="vfx-rw-card">रीडिंग रिवॉर्ड देखने और अपना रीडिंग टाइम जोड़ने के लिए पहले <b>Google Login</b> करें।</div>
      `);
    }

    openRewardModal(`<div class="vfx-rw-head"><h3>🎁 रीडिंग रिवॉर्ड</h3><button class="vfx-rw-btn" onclick="closeVfxRewardModal()">✕</button></div><p class="muted">लोड हो रहा है…</p>`);
    const sb = getSB();
    try {
      try { await sb.rpc('check_my_rewards_status'); } catch (_) {}

      const [{ data: rawRewards }, { data: todayLog }] = await Promise.all([
        sb.from('vfx_rewards').select('*').eq('user_id', currentUser.id).eq('reward_type', 'reading').order('created_at', { ascending: false }).limit(5),
        sb.from('user_reading_logs').select('minutes_read').eq('user_id', currentUser.id).eq('log_date', todayISO()).maybeSingle()
      ]);
      const rewards = await autoExpireRewards(sb, rawRewards || []);
      const todayMin = todayLog?.minutes_read || 0;

      if (!rewards.length) {
        return openRewardModal(`
          <div class="vfx-rw-head"><h3>🎁 रीडिंग रिवॉर्ड</h3><button class="vfx-rw-btn" onclick="closeVfxRewardModal()">✕</button></div>
          <div class="vfx-rw-card">
            <b>आज का आपका रीडिंग टाइम: ${todayMin} मिनट</b>
            <p class="muted" style="font-size:13px;margin-top:8px">अभी आपको कोई रीडिंग रिवॉर्ड टारगेट नहीं मिला है। रोज़ाना कहानियाँ पढ़ते रहें!</p>
          </div>
        `);
      }

      const cardsHtml = rewards.map((r) => renderRewardProgressCard(r, todayMin, null, [])).join('');
      openRewardModal(`
        <div class="vfx-rw-head"><h3>🎁 मेरा रीडिंग रिवॉर्ड</h3><button class="vfx-rw-btn" onclick="closeVfxRewardModal()">✕</button></div>
        ${cardsHtml}
      `);
      bindClaimButtons();
    } catch (e) {
      openRewardModal(`<div class="vfx-rw-head"><h3>🎁 रीडिंग रिवॉर्ड</h3><button class="vfx-rw-btn" onclick="closeVfxRewardModal()">✕</button></div><div class="vfx-rw-card">डेटा लोड नहीं हुआ: ${esc(e.message)}</div>`);
    }
  }

  /* ---------------- 4. WRITING REWARD MODAL (WITH NEW STORY SELECTOR) ---------------- */
  async function openWritingRewardModal() {
    if (!currentUser) return toast('पहले Google Login करें।');
    openRewardModal(`<div class="vfx-rw-head"><h3>✍️ लेखक राइटिंग रिवॉर्ड</h3><button class="vfx-rw-btn" onclick="closeVfxRewardModal()">✕</button></div><p class="muted">लोड हो रहा है…</p>`);
    const sb = getSB();
    try {
      const [{ data: rawRewards }, { data: myStories }] = await Promise.all([
        sb.from('vfx_rewards').select('*').eq('user_id', currentUser.id).eq('reward_type', 'writing').order('created_at', { ascending: false }).limit(5),
        sb.from('stories').select('id, title, created_at, updated_at, status').eq('author_id', currentUser.id).order('created_at', { ascending: false })
      ]);
      const rewards = await autoExpireRewards(sb, rawRewards || []);

      if (!rewards.length) {
        return openRewardModal(`
          <div class="vfx-rw-head"><h3>✍️ लेखक राइटिंग रिवॉर्ड</h3><button class="vfx-rw-btn" onclick="closeVfxRewardModal()">✕</button></div>
          <div class="vfx-rw-card">
            <b>अभी कोई राइटिंग रिवॉर्ड नहीं मिला है।</b>
            <p class="muted" style="font-size:13px;margin-top:8px">जैसे ही एडमिन आपको नया राइटिंग रिवॉर्ड टारगेट देंगे, वह यहाँ दिखाई देगा।</p>
          </div>
        `);
      }

      const evals = {};
      for (const r of rewards) {
        if (r.status === 'active') {
          evals[r.id] = await evaluateWritingReward(sb, r);
        }
      }

      const cardsHtml = rewards.map((r) => renderRewardProgressCard(r, 0, evals[r.id] || null, myStories || [])).join('');
      openRewardModal(`
        <div class="vfx-rw-head"><h3>✍️ लेखक राइटिंग रिवॉर्ड</h3><button class="vfx-rw-btn" onclick="closeVfxRewardModal()">✕</button></div>
        ${cardsHtml}
      `);
      bindClaimButtons();
      bindStoryLinkButtons(myStories || []);
    } catch (e) {
      openRewardModal(`<div class="vfx-rw-head"><h3>✍️ लेखक राइटिंग रिवॉर्ड</h3><button class="vfx-rw-btn" onclick="closeVfxRewardModal()">✕</button></div><div class="vfx-rw-card">त्रुटि: ${esc(e.message)}</div>`);
    }
  }

  function bindStoryLinkButtons(myStories) {
    document.querySelectorAll('[data-link-story-btn]').forEach((btn) => {
      btn.onclick = async () => {
        const rewardId = btn.dataset.linkStoryBtn;
        const sel = document.getElementById('storySel_' + rewardId);
        const storyId = sel ? sel.value : '';
        if (!storyId) return toast('कृपया पहले अपनी नई कहानी चुनें।');
        const st = myStories.find((x) => String(x.id) === String(storyId));
        if (!confirm(`क्या आप "${st?.title || 'इस कहानी'}" को इस रिवॉर्ड से जोड़ना चाहते हैं?\n\nनियम: एक बार जुड़ने के बाद कहानी बदली नहीं जा सकेगी और यह कहानी हमेशा के लिए VFX NOVEL पर लाइव रहेगी।`)) {
          return;
        }
        const sb = getSB();
        const { error } = await sb.from('vfx_rewards').update({
          story_id: storyId,
          story_title: st?.title || 'नई कहानी'
        }).eq('id', rewardId).eq('user_id', currentUser.id);
        if (error) return toast('कहानी लिंक नहीं हुई: ' + error.message);
        toast('कहानी सफलतापूर्वक चैलेंज से जुड़ गई ✓');
        openWritingRewardModal();
      };
    });
  }

  function renderRewardProgressCard(r, todayMin, liveEval, myStories) {
    const statusMap = {
      active: 'चल रहा है (Active)',
      completed: 'टारगेट पूरा! क्लेम करें',
      claimed: 'पेमेंट पेंडिंग (Claimed)',
      paid: 'भुगतान सफल ✓ (Paid)',
      failed: 'बंद हो गया ❌ (Failed)',
      expired: 'समय समाप्त (बंद)'
    };
    let progressHtml = '';

    if (r.reward_type === 'reading') {
      const reqMin = Number(r.daily_minutes || 60);
      const reqDays = Number(r.target_days || 10);
      const doneDays = Number(r.completed_days || 0);
      const remDays = Math.max(0, reqDays - doneDays);
      const remMinToday = Math.max(0, reqMin - todayMin);
      const minPct = Math.min(100, Math.round((todayMin / reqMin) * 100));

      let ticks = '';
      for (let i = 1; i <= reqDays; i++) {
        if (i <= doneDays) ticks += '✅ ';
        else if (i === doneDays + 1 && r.status === 'active') ticks += '⏳ ';
        else ticks += '⬜ ';
      }

      progressHtml = `
        <div style="margin-top:8px;font-size:13px">
          <b>आज का समय:</b> ${todayMin} / ${reqMin} मिनट · <span style="color:var(--accent)">${remMinToday > 0 ? remMinToday + ' मिनट बाकी' : 'आज का लक्ष्य पूरा ✓'}</span>
          <div class="vfx-rw-bar"><i style="width:${minPct}%"></i></div>
          <b>लगातार दिन:</b> ${doneDays} / ${reqDays} दिन पूरे · <span style="color:var(--accent)">${remDays} दिन बाकी</span>
          <div class="vfx-rw-ticks">${ticks}</div>
        </div>
      `;
    } else {
      const parts = [];
      if (r.target_chapters) parts.push(r.target_chapters + ' नए भाग');
      if (r.target_min_words) parts.push('हर भाग में कम-से-कम ' + r.target_min_words + ' शब्द');
      if (r.target_views) parts.push(r.target_views + ' व्यूज़ (सिर्फ़ इसी कहानी पर)');
      if (r.target_followers) parts.push(r.target_followers + ' नए फ़ॉलोअर्स');

      let storyBox = '';
      if (!r.story_id && r.status === 'active') {
        const assignedTs = r.created_at ? new Date(r.created_at).getTime() : 0;
        const eligibleStories = (myStories || []).filter((s) => {
          const sTs = new Date(s.created_at || s.updated_at || 0).getTime();
          return !assignedTs || sTs >= assignedTs;
        });
        storyBox = `
          <div class="vfx-rw-stat-box">
            <b>📌 अपनी नई कहानी चुनें (केवल टारगेट मिलने के बाद बनी कहानियाँ):</b>
            ${eligibleStories.length ? `
              <select class="vfx-rw-input" id="storySel_${r.id}">
                <option value="">-- नई कहानी चुनें --</option>
                ${eligibleStories.map((s) => `<option value="${esc(s.id)}">${esc(s.title)} (${s.status === 'published' ? 'प्रकाशित' : 'ड्राफ्ट'})</option>`).join('')}
              </select>
              <button class="vfx-rw-btn primary" data-link-story-btn="${r.id}">इस कहानी को चैलेंज से जोड़ें ✓</button>
            ` : `<div class="muted" style="margin-top:6px">अभी टारगेट मिलने के बाद बनाई गई कोई नई कहानी नहीं मिली। पहले <b>+ Write</b> में जाकर नई कहानी बनाएँ, फिर यहाँ से चुनें।</div>`}
          </div>
        `;
      } else if (r.story_id) {
        const ev = liveEval;
        const chaps = ev ? ev.totalPublishedChapters : (r.final_chapters ?? 0);
        const shortC = ev ? ev.shortChapters : (r.final_short_chapters ?? 0);
        const views = ev ? ev.views : (r.final_views ?? 0);
        const newF = ev ? ev.newFollowers : (r.final_new_followers ?? 0);
        storyBox = `
          <div class="vfx-rw-stat-box">
            <b>📖 जुड़ी हुई कहानी:</b> ${esc(r.story_title || ev?.storyTitle || 'कहानी')}<br>
            <b>प्रकाशित भाग:</b> ${chaps} / ${r.target_chapters || 0} ${shortC > 0 ? `<span style="color:#f87171">(⚠️ ${shortC} भाग में ${r.target_min_words} से कम शब्द हैं — रिवॉर्ड के लिए हर भाग पूरा होना ज़रूरी है)</span>` : '✓'}<br>
            <b>कहानी के व्यूज़:</b> ${views} / ${r.target_views || 0}<br>
            <b>नए फ़ॉलोअर्स:</b> +${newF} / ${r.target_followers || 0}
          </div>
        `;
      }

      progressHtml = `
        <div style="margin-top:8px;font-size:13px">
          <b>नियम / टारगेट:</b> ${parts.length ? parts.join(' · ') : 'एडमिन टारगेट'}
          <div class="muted" style="font-size:11px;margin-top:4px">⚠️ सख़्त नियम: अगर किसी एक भी भाग में तय शब्द सीमा से कम शब्द हुए तो रिवॉर्ड नहीं मिलेगा। यह कहानी हमेशा के लिए VFX NOVEL पर लाइव रहेगी।</div>
          ${storyBox}
        </div>
      `;
    }

    let actionHtml = '';
    if (r.status === 'completed') {
      actionHtml = `
        <div style="margin-top:10px;border-top:1px solid var(--line);padding-top:10px">
          <input class="vfx-rw-input" id="upi_${r.id}" placeholder="अपनी UPI ID डालें (जैसे: name@okaxis)">
          <button class="vfx-rw-btn primary" data-claim-id="${r.id}">🎁 रिवॉर्ड क्लेम करें (${esc(r.reward_amount)})</button>
        </div>
      `;
    } else if (r.status === 'claimed') {
      actionHtml = `<div class="muted" style="font-size:12px;margin-top:8px">UPI: <b>${esc(r.upi_id)}</b> — एडमिन द्वारा पेमेंट की प्रतीक्षा है।</div>`;
    } else if (r.status === 'paid') {
      actionHtml = `<div style="font-size:12px;margin-top:8px;color:#34d399">✅ भुगतान सफल! UPI: <b>${esc(r.upi_id)}</b><br>UTR / Transaction ID: <b>${esc(r.utr_number || 'N/A')}</b></div>`;
    } else if (r.status === 'failed') {
      actionHtml = `<div style="font-size:12px;margin-top:8px;color:#f87171">❌ टारगेट पूरा न होने के कारण यह रिवॉर्ड बंद हो गया।</div>`;
    } else if (r.status === 'expired') {
      actionHtml = `<div style="font-size:12px;margin-top:8px;color:#cbd5e1">⏱️ निर्धारित समय (${esc(formatDateTime(r.expires_at))}) समाप्त होने पर यह चैलेंज बंद हो गया है। एडमिन अंतिम रिपोर्ट देखकर आगे की प्रक्रिया करेंगे।</div>`;
    }

    return `
      <div class="vfx-rw-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <b>${esc(r.title)} (${esc(r.reward_amount)})</b>
          <span class="vfx-rw-badge ${esc(r.status)}">${statusMap[r.status] || r.status}</span>
        </div>
        ${progressHtml}
        ${String(r.admin_advice || '').trim() ? `<div style="margin-top:10px;padding:10px 12px;border:1px solid #f59e0b;border-radius:10px;background:rgba(245,158,11,.1);font-size:13px"><b>💡 एडमिन एडवाइस</b><div style="white-space:pre-wrap;margin-top:4px">${esc(String(r.admin_advice).trim())}</div></div>` : ''}
        ${r.expires_at ? `<div class="muted" style="font-size:11px;margin-top:6px">आखिरी तारीख और समय: <b>${esc(formatDateTime(r.expires_at))}</b></div>` : ''}
        ${actionHtml}
      </div>
    `;
  }

  function bindClaimButtons() {
    document.querySelectorAll('[data-claim-id]').forEach((btn) => {
      btn.onclick = async () => {
        const id = btn.dataset.claimId;
        const upi = (document.getElementById('upi_' + id)?.value || '').trim();
        if (!upi || !upi.includes('@')) return toast('कृपया सही UPI ID डालें (जैसे: mobile@ybl)');
        const sb = getSB();
        const { error } = await sb.from('vfx_rewards').update({ status: 'claimed', upi_id: upi }).eq('id', id).eq('user_id', currentUser.id);
        if (error) return toast('त्रुटि: ' + error.message);
        toast('क्लेम भेज दिया गया! जल्द ही पेमेंट होगा।');
        closeRewardModal();
      };
    });
  }

  /* ---------------- 5. ADMIN PANEL ---------------- */
  async function openAdminPanel(tab = 'users') {
    if (!isAdmin()) return;
    const header = `
      <div class="vfx-rw-head"><h3>👑 एडमिन रिवॉर्ड पैनल</h3><button class="vfx-rw-btn" onclick="closeVfxRewardModal()">✕</button></div>
      <div class="vfx-rw-tabs">
        <button class="vfx-rw-tab ${tab === 'users' ? 'active' : ''}" id="admTabUsers">📊 पाठक / लेखक</button>
        <button class="vfx-rw-tab ${tab === 'assign' ? 'active' : ''}" id="admTabAssign">➕ नया रिवॉर्ड दें</button>
        <button class="vfx-rw-tab ${tab === 'claims' ? 'active' : ''}" id="admTabClaims">💸 रिपोर्ट, क्लेम और UTR</button>
      </div>
      <div id="admContent"><p class="muted">लोड हो रहा है…</p></div>
    `;
    openRewardModal(header);

    document.getElementById('admTabUsers').onclick = () => openAdminPanel('users');
    document.getElementById('admTabAssign').onclick = () => openAdminPanel('assign');
    document.getElementById('admTabClaims').onclick = () => openAdminPanel('claims');

    const sb = getSB();
    const box = document.getElementById('admContent');

    if (tab === 'users') {
      const [{ data: logs }, { data: authors }] = await Promise.all([
        sb.from('user_reading_logs').select('user_id, minutes_read, log_date').order('log_date', { ascending: false }).limit(200),
        sb.from('authors').select('user_id, pen_name, full_name, username, monetization_status')
      ]);
      const totals = {};
      (logs || []).forEach((l) => { totals[l.user_id] = (totals[l.user_id] || 0) + Number(l.minutes_read || 0); });
      const list = (authors || []).map((a) => ({ ...a, totalMin: totals[a.user_id] || 0 })).sort((a, b) => b.totalMin - a.totalMin);

      box.innerHTML = list.length ? list.map((u) => `
        <div class="vfx-rw-card" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <div>
            <b>${esc(u.pen_name || u.full_name || 'यूज़र')}</b> <small class="muted">@${esc(u.username || '')}</small>
            <div class="muted" style="font-size:12px">कुल रीडिंग: <b>${u.totalMin} मिनट</b> · मोनेटाइज़: <b>${esc(u.monetization_status || 'no')}</b></div>
          </div>
          <button class="vfx-rw-btn primary" data-pick-user="${esc(u.user_id)}" data-pick-name="${esc(u.pen_name || u.full_name || 'यूज़र')}">रिवॉर्ड दें</button>
        </div>
      `).join('') : '<div class="vfx-rw-card">अभी कोई यूज़र डेटा नहीं।</div>';

      box.querySelectorAll('[data-pick-user]').forEach((b) => {
        b.onclick = () => {
          window._admPickedUser = { id: b.dataset.pickUser, name: b.dataset.pickName };
          openAdminPanel('assign');
        };
      });
    } else if (tab === 'assign') {
      const picked = window._admPickedUser || { id: '', name: '' };
      box.innerHTML = `
        <div class="vfx-rw-card">
          <label style="font-size:12px">यूज़र ID (रिपोर्ट टैब से चुनें या पेस्ट करें)</label>
          <input class="vfx-rw-input" id="admUid" value="${esc(picked.id)}" placeholder="User UUID">
          <label style="font-size:12px">यूज़र नाम</label>
          <input class="vfx-rw-input" id="admUname" value="${esc(picked.name)}" placeholder="यूज़र का नाम">
          <label style="font-size:12px">रिवॉर्ड का प्रकार</label>
          <select class="vfx-rw-input" id="admType">
            <option value="writing">✍️ राइटिंग रिवॉर्ड (नई कहानी चैलेंज)</option>
            <option value="reading">🎁 रीडिंग रिवॉर्ड (सभी यूज़र)</option>
          </select>
          <label style="font-size:12px">रिवॉर्ड का नाम (Title)</label>
          <input class="vfx-rw-input" id="admTitle" value="30 दिन नई कहानी चैलेंज">
          <label style="font-size:12px">इनाम की रकम (Amount)</label>
          <input class="vfx-rw-input" id="admAmount" value="₹100">

          <div id="admReadingFields" style="display:none">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              <div><label style="font-size:12px">लगातार दिन (Reading)</label><input class="vfx-rw-input" type="number" id="admDays" value="10"></div>
              <div><label style="font-size:12px">रोज़ाना मिनट (Reading)</label><input class="vfx-rw-input" type="number" id="admMins" value="60"></div>
            </div>
          </div>

          <div id="admWritingFields">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              <div><label style="font-size:12px">नए भाग (Writing)</label><input class="vfx-rw-input" type="number" id="admChaps" value="10"></div>
              <div><label style="font-size:12px">प्रति भाग न्यूनतम शब्द</label><input class="vfx-rw-input" type="number" id="admMinWords" value="500"></div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              <div><label style="font-size:12px">नई कहानी के व्यूज़ टारगेट</label><input class="vfx-rw-input" type="number" id="admViews" value="500"></div>
              <div><label style="font-size:12px">नए फ़ॉलोअर्स टारगेट</label><input class="vfx-rw-input" type="number" id="admFollowers" value="10"></div>
            </div>
          </div>

          <label style="font-size:12px">आखिरी तारीख और समय (Auto-Close)</label>
          <input class="vfx-rw-input" type="datetime-local" id="admExpiresAt" value="${esc(defaultEndLocalISO(30))}">
          <div class="muted" style="font-size:11px">शुरू होते ही लेखक के मौजूदा फ़ॉलोअर्स लॉक हो जाएँगे। समय पूरा होते ही सिस्टम अपने आप रिपोर्ट फ़्रीज़ कर देगा।</div>
          <label style="font-size:12px">💡 एडमिन एडवाइस / टारगेट कैसे पूरा करें (वैकल्पिक)</label>
          <textarea class="vfx-rw-input" id="admAdvice" rows="4" placeholder="क्या-क्या और कैसे करना है…"></textarea>
          <button class="vfx-rw-btn primary" id="admAssignSubmit" style="width:100%;margin-top:8px">रिवॉर्ड चालू करें ✓</button>
        </div>
      `;

      const typeSel = document.getElementById('admType');
      const syncFields = () => {
        const isW = typeSel.value === 'writing';
        document.getElementById('admWritingFields').style.display = isW ? 'block' : 'none';
        document.getElementById('admReadingFields').style.display = isW ? 'none' : 'block';
      };
      typeSel.onchange = syncFields;
      syncFields();

      document.getElementById('admAssignSubmit').onclick = async () => {
        const uid = document.getElementById('admUid').value.trim();
        if (!uid) return toast('पहले यूज़र ID चुनें।');

        // Capture current follower count at assignment time
        let currentFollowers = 0;
        try {
          const { count } = await sb.from('follows').select('id', { count: 'exact', head: true }).eq('following_id', uid);
          currentFollowers = Number(count || 0);
        } catch (_) {}

        const payload = {
          user_id: uid,
          user_name: document.getElementById('admUname').value.trim() || 'यूज़र',
          reward_type: typeSel.value,
          title: document.getElementById('admTitle').value.trim() || 'विशेष रिवॉर्ड',
          reward_amount: document.getElementById('admAmount').value.trim() || '₹50',
          target_days: Number(document.getElementById('admDays').value || 10),
          daily_minutes: Number(document.getElementById('admMins').value || 60),
          target_chapters: Number(document.getElementById('admChaps').value || 0),
          target_min_words: Number(document.getElementById('admMinWords').value || 0),
          target_views: Number(document.getElementById('admViews').value || 0),
          target_followers: Number(document.getElementById('admFollowers').value || 0),
          start_followers: currentFollowers,
          admin_advice: document.getElementById('admAdvice').value.trim() || null,
          status: 'active',
          start_date: todayISO(),
          expires_at: document.getElementById('admExpiresAt')?.value ? new Date(document.getElementById('admExpiresAt').value).toISOString() : null
        };

        const { error } = await sb.from('vfx_rewards').insert(payload);
        if (error) return toast('त्रुटि: ' + error.message);
        toast(`रिवॉर्ड चालू हो गया! (शुरुआती फ़ॉलोअर्स: ${currentFollowers})`);
        openAdminPanel('claims');
      };
    } else if (tab === 'claims') {
      const { data: rawRw } = await sb.from('vfx_rewards').select('*').order('created_at', { ascending: false }).limit(50);
      const allRw = await autoExpireRewards(sb, rawRw || []);

      // Live evaluate active writing rewards for Admin view
      const liveMap = {};
      for (const r of allRw) {
        if (r.reward_type === 'writing' && r.status === 'active') {
          liveMap[r.id] = await evaluateWritingReward(sb, r);
        }
      }

      box.innerHTML = allRw.length ? allRw.map((r) => {
        const isW = r.reward_type === 'writing';
        const ev = liveMap[r.id];
        let reportHtml = '';
        if (isW) {
          const chaps = ev ? ev.totalPublishedChapters : (r.final_chapters ?? 0);
          const shortC = ev ? ev.shortChapters : (r.final_short_chapters ?? 0);
          const views = ev ? ev.views : (r.final_views ?? 0);
          const newF = ev ? ev.newFollowers : (r.final_new_followers ?? 0);
          const met = ev ? ev.targetMet : Boolean(r.target_met);
          const note = ev ? ev.resultNote : (r.result_note || (r.story_id ? '—' : 'कहानी लिंक नहीं हुई'));
          reportHtml = `
            <div class="vfx-rw-stat-box">
              <b>📖 कहानी:</b> ${r.story_id ? esc(r.story_title || ev?.storyTitle || 'लिंक की गई कहानी') : '<span style="color:#fbbf24">अभी लिंक नहीं हुई</span>'}<br>
              <b>भाग:</b> ${chaps}/${r.target_chapters || 0} · <b>कम शब्द वाले भाग:</b> ${shortC > 0 ? `<span style="color:#f87171">${shortC} (अयोग्य)</span>` : '0 ✓'} (नियम: ${r.target_min_words || 0}+ शब्द)<br>
              <b>कहानी व्यूज़:</b> ${views}/${r.target_views || 0} · <b>नए फ़ॉलोअर्स:</b> +${newF}/${r.target_followers || 0} (शुरू में: ${r.start_followers || 0})<br>
              <b>परिणाम:</b> <span style="color:${met ? '#4ade80' : '#f87171'};font-weight:700">${met ? '✅ टारगेट पूरा' : '❌ ' + esc(note)}</span>
            </div>
          `;
        } else {
          reportHtml = `<div class="muted" style="font-size:12px;margin-top:4px">रीडिंग प्रगति: ${r.completed_days || 0}/${r.target_days || 0} दिन</div>`;
        }

        return `
          <div class="vfx-rw-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">
              <b>${esc(r.user_name)} — ${esc(r.title)} (${esc(r.reward_amount)})</b>
              <span class="vfx-rw-badge ${esc(r.status)}">${esc(r.status)}</span>
            </div>
            <div class="muted" style="font-size:11px;margin-top:4px">
              शुरू: ${esc(r.start_date || '—')} · आखिरी समय: <b>${esc(formatDateTime(r.expires_at))}</b>
              ${r.upi_id ? `<br>UPI ID: <b>${esc(r.upi_id)}</b>` : ''}
              ${r.utr_number ? `<br>UTR: <b>${esc(r.utr_number)}</b>` : ''}
            </div>
            ${reportHtml}
            <label style="font-size:12px;display:block;margin-top:8px">💡 एडमिन एडवाइस</label>
            <textarea class="vfx-rw-input" id="adv_${r.id}" rows="3">${esc(r.admin_advice || '')}</textarea>
            <button class="vfx-rw-btn" data-adm-advice="${r.id}">एडवाइस सेव करें</button>
            ${(r.status === 'active' || r.status === 'expired') ? `
              <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">
                <button class="vfx-rw-btn primary" data-adm-unlock="${r.id}">क्लेम खोलें (UPI मँगवाएँ)</button>
                <button class="vfx-rw-btn" style="color:#f87171" data-adm-fail="${r.id}">अयोग्य / बंद मार्क करें</button>
              </div>
            ` : ''}
            ${(r.status === 'claimed' || r.status === 'completed' || r.status === 'expired') ? `
              <div style="margin-top:8px">
                <input class="vfx-rw-input" id="utr_${r.id}" value="${esc(r.utr_number || '')}" placeholder="UTR / Transaction Number डालें">
                <button class="vfx-rw-btn primary" data-adm-pay="${r.id}">Mark as Paid ✓ (UTR सेव करें)</button>
              </div>
            ` : ''}
          </div>
        `;
      }).join('') : '<div class="vfx-rw-card">अभी कोई रिवॉर्ड रिकॉर्ड नहीं।</div>';

      box.querySelectorAll('[data-adm-advice]').forEach((b) => {
        b.onclick = async () => {
          const advice = document.getElementById('adv_' + b.dataset.admAdvice).value.trim() || null;
          const { error } = await sb.from('vfx_rewards').update({ admin_advice: advice }).eq('id', b.dataset.admAdvice);
          toast(error ? 'त्रुटि: ' + error.message : 'एडवाइस सेव हो गई ✓');
        };
      });

      box.querySelectorAll('[data-adm-unlock]').forEach((b) => {
        b.onclick = async () => {
          await sb.from('vfx_rewards').update({ status: 'completed' }).eq('id', b.dataset.admUnlock);
          toast('क्लेम अनलॉक हो गया!');
          openAdminPanel('claims');
        };
      });
      box.querySelectorAll('[data-adm-fail]').forEach((b) => {
        b.onclick = async () => {
          await sb.from('vfx_rewards').update({ status: 'failed' }).eq('id', b.dataset.admFail);
          toast('रिवॉर्ड बंद (Failed) मार्क हो गया।');
          openAdminPanel('claims');
        };
      });
      box.querySelectorAll('[data-adm-pay]').forEach((b) => {
        b.onclick = async () => {
          const id = b.dataset.admPay;
          const utr = (document.getElementById('utr_' + id)?.value || '').trim();
          if (!utr) return toast('कृपया UTR नंबर डालें।');
          const { error } = await sb.from('vfx_rewards').update({ status: 'paid', utr_number: utr, paid_at: new Date().toISOString() }).eq('id', id);
          if (error) return toast('त्रुटि: ' + error.message);
          toast('पेमेंट और UTR सेव हो गया ✓');
          openAdminPanel('claims');
        };
      });
    }
  }

  /* ---------------- INIT ---------------- */
  async function boot() {
    injectStyles();
    injectUIButtons();
    startReadingTimer();

    const waitSB = setInterval(async () => {
      const sb = getSB();
      if (!sb) return;
      clearInterval(waitSB);
      const { data } = await sb.auth.getUser();
      currentUser = data?.user || null;
      injectUIButtons();
      sb.auth.onAuthStateChange((_ev, session) => {
        currentUser = session?.user || null;
        injectUIButtons();
      });
    }, 400);

    setTimeout(injectUIButtons, 1500);
  }

  window.addEventListener('DOMContentLoaded', boot);
})();
