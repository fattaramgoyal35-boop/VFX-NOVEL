/* =====================================================================
   VFX NOVEL — READING & WRITING REWARDS + ADMIN PANEL (vfx-rewards.js)
   Admin: heeraramgoyal54@gmail.com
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

  function toast(msg) {
    const t = document.createElement('div');
    t.textContent = msg;
    t.style.cssText = 'position:fixed;left:50%;bottom:92px;transform:translateX(-50%);background:#0f172a;color:#fff;padding:10px 16px;border-radius:999px;font-size:13px;z-index:99999;box-shadow:0 4px 14px rgba(0,0,0,0.3);max-width:90%;text-align:center;';
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2800);
  }

  function todayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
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
        width:min(580px,100%);max-height:88vh;overflow:auto;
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

  /* ---------------- 1. INJECT BUTTONS IN EXACT PLACES ---------------- */
  function injectUIButtons() {
    // A. Read होम पेज के .hero बॉक्स में ("लिखना शुरू करें" और "रील देखें" के साथ)
    const hero = document.querySelector('#page-read .hero');
    if (hero && !document.getElementById('vfxReadingRewardBtn')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'vfxReadingRewardBtn';
      btn.className = 'vfx-rw-pill';
      btn.innerHTML = '🎁 रीडिंग रिवॉर्ड';
      btn.onclick = openReadingRewardModal;

      // अगर vfx-reels.js ने कोई बटन रो बनाई है तो उसी में जोड़ें, वरना hero के नीचे
      const existingActionRow = hero.querySelector('.actions, .row, div:last-child');
      if (existingActionRow && existingActionRow.querySelector('button')) {
        existingActionRow.appendChild(btn);
      } else {
        hero.appendChild(btn);
      }
    }

    // B. एडमिन बटन (सिर्फ heeraramgoyal54@gmail.com के लिए)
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

    // C. मोनेटाइजेशन पेज (#page-earnings) में लेखक राइटिंग रिवॉर्ड सेक्शन
    const earnPage = document.getElementById('page-earnings');
    if (earnPage && !document.getElementById('vfxWritingRewardCard')) {
      const card = document.createElement('div');
      card.id = 'vfxWritingRewardCard';
      card.className = 'card';
      card.innerHTML = `
        <div class="row between wrap">
          <div>
            <b>✍️ लेखक राइटिंग रिवॉर्ड</b>
            <div class="muted" style="font-size:12px;margin-top:3px">केवल मोनेटाइज़ लेखकों के लिए — एडमिन द्वारा दिए गए विशेष बोनस टारगेट</div>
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
      if (Date.now() - lastActivityAt > 60000) return; // 60 सेकंड से कोई हलचल नहीं -> टाइमर रुका रहेगा
      if (!currentUser) return;

      activeSeconds += 5;
      if (activeSeconds >= 60) {
        activeSeconds = 0;
        const sb = getSB();
        if (sb) {
          try {
            await sb.rpc('add_reading_minute');
          } catch (e) {
            console.warn('reading minute rpc:', e);
          }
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
      // ऑटो-फ़ेल चेक चलाएँ
      try { await sb.rpc('check_my_rewards_status'); } catch (_) {}

      const [{ data: rewards }, { data: todayLog }] = await Promise.all([
        sb.from('vfx_rewards').select('*').eq('user_id', currentUser.id).eq('reward_type', 'reading').order('created_at', { ascending: false }).limit(5),
        sb.from('user_reading_logs').select('minutes_read').eq('user_id', currentUser.id).eq('log_date', todayISO()).maybeSingle()
      ]);

      const todayMin = todayLog?.minutes_read || 0;

      if (!rewards || !rewards.length) {
        return openRewardModal(`
          <div class="vfx-rw-head"><h3>🎁 रीडिंग रिवॉर्ड</h3><button class="vfx-rw-btn" onclick="closeVfxRewardModal()">✕</button></div>
          <div class="vfx-rw-card">
            <b>आज का आपका रीडिंग टाइम: ${todayMin} मिनट</b>
            <p class="muted" style="font-size:13px;margin-top:8px">अभी आपको कोई रीडिंग रिवॉर्ड टारगेट नहीं मिला है। रोज़ाना कहानियाँ पढ़ते रहें—एडमिन सबसे सक्रिय पाठकों को विशेष रिवॉर्ड टारगेट देते हैं!</p>
          </div>
        `);
      }

      const cardsHtml = rewards.map((r) => renderRewardProgressCard(r, todayMin)).join('');
      openRewardModal(`
        <div class="vfx-rw-head"><h3>🎁 मेरा रीडिंग रिवॉर्ड</h3><button class="vfx-rw-btn" onclick="closeVfxRewardModal()">✕</button></div>
        ${cardsHtml}
      `);
      bindClaimButtons();
    } catch (e) {
      openRewardModal(`<div class="vfx-rw-head"><h3>🎁 रीडिंग रिवॉर्ड</h3><button class="vfx-rw-btn" onclick="closeVfxRewardModal()">✕</button></div><div class="vfx-rw-card">डेटा लोड नहीं हुआ: ${esc(e.message)}</div>`);
    }
  }

  /* ---------------- 4. WRITING REWARD MODAL ---------------- */
  async function openWritingRewardModal() {
    if (!currentUser) {
      return toast('पहले Google Login करें।');
    }
    openRewardModal(`<div class="vfx-rw-head"><h3>✍️ लेखक राइटिंग रिवॉर्ड</h3><button class="vfx-rw-btn" onclick="closeVfxRewardModal()">✕</button></div><p class="muted">लोड हो रहा है…</p>`);
    const sb = getSB();
    try {
      const [{ data: author }, { data: rewards }] = await Promise.all([
        sb.from('authors').select('monetization_status').eq('user_id', currentUser.id).maybeSingle(),
        sb.from('vfx_rewards').select('*').eq('user_id', currentUser.id).eq('reward_type', 'writing').order('created_at', { ascending: false }).limit(5)
      ]);

      const isMonetized = ['approved', 'active'].includes(author?.monetization_status || '');
      if (!rewards || !rewards.length) {
        return openRewardModal(`
          <div class="vfx-rw-head"><h3>✍️ लेखक राइटिंग रिवॉर्ड</h3><button class="vfx-rw-btn" onclick="closeVfxRewardModal()">✕</button></div>
          <div class="vfx-rw-card">
            <b>${isMonetized ? 'आप मोनेटाइज़ लेखक हैं।' : 'अभी कोई राइटिंग रिवॉर्ड नहीं मिला है।'}</b>
            <p class="muted" style="font-size:13px;margin-top:8px">जैसे ही एडमिन आपको नया राइटिंग रिवॉर्ड टारगेट देंगे, वह यहाँ दिखाई देगा।</p>
          </div>
        `);
      }

      const cardsHtml = rewards.map((r) => renderRewardProgressCard(r, 0)).join('');
      openRewardModal(`
        <div class="vfx-rw-head"><h3>✍️ लेखक राइटिंग रिवॉर्ड</h3><button class="vfx-rw-btn" onclick="closeVfxRewardModal()">✕</button></div>
        ${cardsHtml}
      `);
      bindClaimButtons();
    } catch (e) {
      openRewardModal(`<div class="vfx-rw-head"><h3>✍️ लेखक राइटिंग रिवॉर्ड</h3><button class="vfx-rw-btn" onclick="closeVfxRewardModal()">✕</button></div><div class="vfx-rw-card">त्रुटि: ${esc(e.message)}</div>`);
    }
  }

  function renderRewardProgressCard(r, todayMin) {
    const statusMap = {
      active: 'चल रहा है (Active)',
      completed: 'टारगेट पूरा! क्लेम करें',
      claimed: 'पेमेंट पेंडिंग (Claimed)',
      paid: 'भुगतान सफल ✓ (Paid)',
      failed: 'बंद हो गया ❌ (Failed)'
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
          ${r.status === 'active' ? `<div class="muted" style="font-size:11px">⚠️ नियम: रोज़ाना ${reqMin} मिनट पढ़ना अनिवार्य है। एक भी दिन छूटने पर यह रिवॉर्ड अपने आप बंद हो जाएगा।</div>` : ''}
        </div>
      `;
    } else {
      const parts = [];
      if (r.target_chapters) parts.push(r.target_chapters + ' नए भाग');
      if (r.target_min_words) parts.push('प्रति भाग कम-से-कम ' + r.target_min_words + ' शब्द');
      if (r.target_views) parts.push(r.target_views + ' व्यूज़');
      if (r.target_followers) parts.push(r.target_followers + ' नए फ़ॉलोअर्स');
      progressHtml = `
        <div style="margin-top:8px;font-size:13px">
          <b>नियम / टारगेट:</b> ${parts.length ? parts.join(' · ') : 'एडमिन टारगेट'}
          <div class="muted" style="font-size:12px;margin-top:4px">टारगेट पूरा होने पर एडमिन इसे वेरिफ़ाई करके क्लेम के लिए अनलॉक करेंगे।</div>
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
      actionHtml = `<div style="font-size:12px;margin-top:8px;color:#f87171">❌ एक दिन का रीडिंग टारगेट पूरा न होने के कारण यह रिवॉर्ड अपने आप बंद हो गया।</div>`;
    }

    return `
      <div class="vfx-rw-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <b>${esc(r.title)} (${esc(r.reward_amount)})</b>
          <span class="vfx-rw-badge ${esc(r.status)}">${statusMap[r.status] || r.status}</span>
        </div>
        ${progressHtml}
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

  /* ---------------- 5. ADMIN PANEL (heeraramgoyal54@gmail.com) ---------------- */
  async function openAdminPanel(tab = 'users') {
    if (!isAdmin()) return;
    const header = `
      <div class="vfx-rw-head"><h3>👑 एडमिन रिवॉर्ड पैनल</h3><button class="vfx-rw-btn" onclick="closeVfxRewardModal()">✕</button></div>
      <div class="vfx-rw-tabs">
        <button class="vfx-rw-tab ${tab === 'users' ? 'active' : ''}" id="admTabUsers">📊 पाठक टाइम रिपोर्ट</button>
        <button class="vfx-rw-tab ${tab === 'assign' ? 'active' : ''}" id="admTabAssign">➕ नया रिवॉर्ड दें</button>
        <button class="vfx-rw-tab ${tab === 'claims' ? 'active' : ''}" id="admTabClaims">💸 क्लेम और UTR</button>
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
            <option value="reading">🎁 रीडिंग रिवॉर्ड (सभी यूज़र)</option>
            <option value="writing">✍️ राइटिंग रिवॉर्ड (मोनेटाइज़ लेखक)</option>
          </select>
          <label style="font-size:12px">रिवॉर्ड का नाम (Title)</label>
          <input class="vfx-rw-input" id="admTitle" value="10 दिन रीडिंग चैलेंज">
          <label style="font-size:12px">इनाम की रकम (Amount)</label>
          <input class="vfx-rw-input" id="admAmount" value="₹100">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            <div><label style="font-size:12px">लगातार दिन (Reading)</label><input class="vfx-rw-input" type="number" id="admDays" value="10"></div>
            <div><label style="font-size:12px">रोज़ाना मिनट (Reading)</label><input class="vfx-rw-input" type="number" id="admMins" value="60"></div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            <div><label style="font-size:12px">नए भाग (Writing)</label><input class="vfx-rw-input" type="number" id="admChaps" value="5"></div>
            <div><label style="font-size:12px">प्रति भाग शब्द (Min Words)</label><input class="vfx-rw-input" type="number" id="admMinWords" value="500"></div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            <div><label style="font-size:12px">व्यूज़ टारगेट</label><input class="vfx-rw-input" type="number" id="admViews" value="500"></div>
            <div><label style="font-size:12px">फ़ॉलोअर्स टारगेट</label><input class="vfx-rw-input" type="number" id="admFollowers" value="0"></div>
          </div>
          <button class="vfx-rw-btn primary" id="admAssignSubmit" style="width:100%;margin-top:8px">रिवॉर्ड चालू करें ✓</button>
        </div>
      `;
      document.getElementById('admAssignSubmit').onclick = async () => {
        const uid = document.getElementById('admUid').value.trim();
        if (!uid) return toast('पहले यूज़र ID चुनें।');
        const payload = {
          user_id: uid,
          user_name: document.getElementById('admUname').value.trim() || 'यूज़र',
          reward_type: document.getElementById('admType').value,
          title: document.getElementById('admTitle').value.trim() || 'विशेष रिवॉर्ड',
          reward_amount: document.getElementById('admAmount').value.trim() || '₹50',
          target_days: Number(document.getElementById('admDays').value || 10),
          daily_minutes: Number(document.getElementById('admMins').value || 60),
          target_chapters: Number(document.getElementById('admChaps').value || 0),
          target_min_words: Number(document.getElementById('admMinWords').value || 0),
          target_views: Number(document.getElementById('admViews').value || 0),
          target_followers: Number(document.getElementById('admFollowers').value || 0),
          status: 'active',
          start_date: todayISO()
        };
        const { error } = await sb.from('vfx_rewards').insert(payload);
        if (error) return toast('त्रुटि: ' + error.message);
        toast('रिवॉर्ड सफलतापूर्वक असाइन हो गया!');
        openAdminPanel('claims');
      };
    } else if (tab === 'claims') {
      const { data: allRw } = await sb.from('vfx_rewards').select('*').order('created_at', { ascending: false }).limit(50);
      box.innerHTML = (allRw || []).length ? allRw.map((r) => `
        <div class="vfx-rw-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">
            <b>${esc(r.user_name)} — ${esc(r.title)} (${esc(r.reward_amount)})</b>
            <span class="vfx-rw-badge ${esc(r.status)}">${esc(r.status)}</span>
          </div>
          <div class="muted" style="font-size:12px;margin-top:4px">
            प्रकार: ${r.reward_type} · पूरे दिन: ${r.completed_days || 0}/${r.target_days || 0}${r.target_min_words ? ' · शब्द/भाग: ' + r.target_min_words : ''}${r.target_followers ? ' · फ़ॉलोअर्स: ' + r.target_followers : ''}
            ${r.upi_id ? `<br>UPI ID: <b>${esc(r.upi_id)}</b>` : ''}
            ${r.utr_number ? `<br>UTR: <b>${esc(r.utr_number)}</b>` : ''}
          </div>
          ${r.status === 'active' && r.reward_type === 'writing' ? `<button class="vfx-rw-btn primary" style="margin-top:8px" data-adm-unlock="${r.id}">टारगेट पूरा मार्क करें (क्लेम खोलें)</button>` : ''}
          ${r.status === 'claimed' ? `
            <div style="margin-top:8px">
              <input class="vfx-rw-input" id="utr_${r.id}" placeholder="UTR / Transaction Number डालें">
              <button class="vfx-rw-btn primary" data-adm-pay="${r.id}">Mark as Paid ✓ (UTR सेव करें)</button>
            </div>
          ` : ''}
        </div>
      `).join('') : '<div class="vfx-rw-card">अभी कोई रिवॉर्ड रिकॉर्ड नहीं।</div>';

      box.querySelectorAll('[data-adm-unlock]').forEach((b) => {
        b.onclick = async () => {
          await sb.from('vfx_rewards').update({ status: 'completed' }).eq('id', b.dataset.admUnlock);
          toast('क्लेम अनलॉक हो गया!');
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

    // अगर vfx-reels.js बाद में बटन जोड़े तो 1.5s पर दोबारा चेक करें
    setTimeout(injectUIButtons, 1500);
  }

  window.addEventListener('DOMContentLoaded', boot);
})();
