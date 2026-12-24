/* VFX NOVEL — Safety, Anti-Spam, Report/Block & Admin Moderation (vfx-safety.js)
 * Plug-and-play module: add <script src="./vfx-safety.js"></script> in index.html
 * Uses Supabase tables created by vfx-safety.sql and admin list in public.contest_admins.
 */
(() => {
  'use strict';

  if (window.__vfxSafetyLoaded) return;
  window.__vfxSafetyLoaded = true;

  const SUPABASE_URL = 'https://tdexmxocxygkghygtfct.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_4yRGNKQUwwoM5XXICv9CVw_PqUxhWpD';

  const DEFAULT_ABUSE_WORDS = [
    'madarchod', 'bhenchod', 'behenchod', 'bhosdike', 'bhosdi', 'chutiya', 'chutiye',
    'harami', 'kamina', 'randi', 'gaand', 'gandu', 'lodu', 'mc ', 'bc ',
    'मादरचोद', 'बहनचोद', 'भोसड़ी', 'चूतिया', 'हरामी', 'रंडी', 'गांडू'
  ];

  const POACHING_PATTERNS = [
    /\b(pratilipi|pocket\s*fm|kuku\s*fm|wattpad|matrubharti|storymirror|stck|kahanikosh)\b/i,
    /(दूसरे|dusre|doosre|mere|my|naya|new)\s+(app|ऐप|प्लेटफार्म|platform)\s+(par|पर|pe|पे)\s+(aao|आओ|aajao|आजाओ|likho|लिखो|shift|join|review)/i,
    /(download|डाउनलोड)\s+(my|mera|हमारा|मेरा)\s+(app|ऐप)/i,
    /(whatsapp|व्हाट्सऐप|telegram|टेलीग्राम|insta|instagram)\s*(group|ग्रुप|channel|चैनल|par\s*aao|पर\s*आओ|number|नंबर|dm\s*karo)/i
  ];

  const LINK_PATTERN = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|in|org|net|app|io|co|me|xyz|site|online|ly)\b|wa\.me\/|t\.me\/|bit\.ly\/|tinyurl\.com\/)/i;
  const ALLOWED_DOMAIN_PATTERN = /vfxnovel/i;
  const PHONE_PATTERN = /(?:\+91[\s-]?)?[6-9]\d{2}[\s-]?\d{3}[\s-]?\d{4}\b/;

  const CONTENT_TYPE_LABELS = {
    chat: 'चैट / मैसेज',
    comment: 'कमेंट',
    story: 'कहानी / रचना',
    profile: 'प्रोफ़ाइल'
  };

  const STATUS_LABELS = {
    open: 'नई रिपोर्ट',
    warned: 'चेतावनी भेजी',
    resolved: 'हल हुआ',
    dismissed: 'ख़ारिज'
  };

  const state = {
    sb: null,
    user: null,
    isAdmin: false,
    isMuted: false,
    warnings: [],
    blocks: [],
    reports: [],
    settings: {
      block_links: true,
      block_phones: true,
      block_poaching: true,
      block_abuse: true,
      custom_blocked_words: []
    },
    activeTab: 'guidelines',
    open: false
  };

  function injectStyles() {
    if (document.getElementById('vfx-safety-style')) return;
    const style = document.createElement('style');
    style.id = 'vfx-safety-style';
    style.textContent = `
      .vfx-sf-overlay{
        position:fixed;inset:0;z-index:72;display:none;flex-direction:column;
        background:var(--bg,#0e0f14);color:var(--text,#f3efe6);
        padding-top:env(safe-area-inset-top);
      }
      .vfx-sf-overlay.open{display:flex}
      .vfx-sf-head{
        height:58px;flex-shrink:0;display:flex;align-items:center;gap:10px;
        padding:8px 12px;border-bottom:1px solid var(--line,#272936);
        background:var(--bg,#0e0f14);
      }
      .vfx-sf-head-info{min-width:0;flex:1}
      .vfx-sf-head-info b{display:block;font-size:15px;color:var(--text,#f3efe6)}
      .vfx-sf-head-info small{display:block;font-size:11px;color:var(--muted,#9ca3af)}
      .vfx-sf-tabs{
        flex-shrink:0;display:flex;gap:6px;overflow-x:auto;padding:8px 12px;
        border-bottom:1px solid var(--line,#272936);background:var(--bg,#0e0f14);
        scrollbar-width:none;
      }
      .vfx-sf-tabs::-webkit-scrollbar{display:none}
      .vfx-sf-tab{
        flex-shrink:0;border:1px solid var(--line,#272936);background:var(--panel,#161822);
        color:var(--text,#f3efe6);border-radius:99px;padding:6px 12px;
        font-size:12px;font-weight:700;cursor:pointer;
      }
      .vfx-sf-tab.active{
        border-color:var(--accent,#d8b46a);background:var(--accent,#d8b46a);color:#1a150c;
      }
      .vfx-sf-body{
        flex:1;min-height:0;overflow-y:auto;padding:14px;
        display:flex;flex-direction:column;gap:12px;
        padding-bottom:calc(24px + env(safe-area-inset-bottom));
      }
      .vfx-sf-card{
        background:var(--panel,#161822);border:1px solid var(--line,#272936);
        border-radius:14px;padding:14px;
      }
      .vfx-sf-card h3{margin:0 0 8px;font-size:14.5px;color:var(--accent,#d8b46a)}
      .vfx-sf-card p,.vfx-sf-card li{font-size:13px;line-height:1.6;color:var(--text,#f3efe6)}
      .vfx-sf-card ul{margin:6px 0 0;padding-left:18px;display:flex;flex-direction:column;gap:6px}
      .vfx-sf-field{display:flex;flex-direction:column;gap:5px;margin-bottom:10px}
      .vfx-sf-field label{font-size:12px;color:var(--muted,#9ca3af);font-weight:700}
      .vfx-sf-field input,.vfx-sf-field select,.vfx-sf-field textarea{
        width:100%;box-sizing:border-box;border:1px solid var(--line,#272936);
        background:var(--bg,#0e0f14);color:var(--text,#f3efe6);
        border-radius:10px;padding:9px 11px;font-size:13.5px;font-family:inherit;outline:none;
      }
      .vfx-sf-field input:focus,.vfx-sf-field select:focus,.vfx-sf-field textarea:focus{
        border-color:var(--accent,#d8b46a);
      }
      .vfx-sf-btn{
        border:1px solid var(--accent,#d8b46a);background:var(--accent,#d8b46a);color:#1a150c;
        border-radius:10px;padding:9px 14px;font-weight:800;font-size:13px;cursor:pointer;
      }
      .vfx-sf-btn.ghost{
        background:transparent;color:var(--text,#f3efe6);border-color:var(--line,#272936);
      }
      .vfx-sf-btn.danger{
        background:transparent;color:var(--danger,#ef4444);border-color:var(--danger,#ef4444);
      }
      .vfx-sf-btn.sm{padding:6px 10px;font-size:11.5px}
      .vfx-sf-row{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
      .vfx-sf-switch{
        display:flex;align-items:center;justify-content:space-between;gap:10px;
        padding:8px 0;border-bottom:1px solid var(--line,#272936);font-size:13px;
      }
      .vfx-sf-switch:last-of-type{border-bottom:none}
      .vfx-sf-badge{
        display:inline-block;padding:2px 8px;border-radius:99px;font-size:10.5px;font-weight:800;
        border:1px solid var(--accent,#d8b46a);color:var(--accent,#d8b46a);
      }
      .vfx-sf-badge.open{border-color:#f59e0b;color:#f59e0b}
      .vfx-sf-badge.warned{border-color:#ef4444;color:#ef4444}
      .vfx-sf-badge.resolved{border-color:#22c55e;color:#22c55e}
      .vfx-sf-badge.dismissed{border-color:#9ca3af;color:#9ca3af}
      .vfx-sf-toast{
        position:fixed;left:50%;bottom:calc(74px + env(safe-area-inset-bottom));
        transform:translateX(-50%);z-index:999;max-width:92vw;
        background:#1e1616;color:#fff7e8;border:1px solid #ef4444;
        border-radius:12px;padding:10px 14px;font-size:13px;line-height:1.45;
        box-shadow:0 8px 24px rgba(0,0,0,.45);display:none;
      }
      .vfx-sf-toast.ok{background:#122019;border-color:#22c55e}
      .vfx-sf-toast.show{display:block}
      .vfx-sf-warn-modal{
        position:fixed;inset:0;z-index:990;background:rgba(0,0,0,.72);
        display:flex;align-items:center;justify-content:center;padding:18px;
      }
      .vfx-sf-warn-box{
        width:100%;max-width:410px;background:var(--panel,#161822);
        border:1px solid #ef4444;border-radius:16px;padding:18px;
        color:var(--text,#f3efe6);box-shadow:0 12px 32px rgba(0,0,0,.5);
      }
      .vfx-sf-warn-box h3{margin:0 0 8px;color:#f87171;font-size:16px}
      .vfx-sf-warn-box p{margin:0 0 12px;font-size:13.5px;line-height:1.6;white-space:pre-wrap}
    `;
    document.head.appendChild(style);
  }

  function showToast(msg, isOk) {
    let el = document.getElementById('vfxSfToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'vfxSfToast';
      el.className = 'vfx-sf-toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.className = 'vfx-sf-toast show' + (isOk ? ' ok' : '');
    clearTimeout(el.__t);
    el.__t = setTimeout(() => { el.classList.remove('show'); }, 4200);
  }

  function escHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\x22/g, '&quot;');
  }

  function ensureSb() {
    if (state.sb) return state.sb;
    if (window.sb && typeof window.sb.from === 'function') {
      state.sb = window.sb;
      return state.sb;
    }
    if (window.supabase && typeof window.supabase.createClient === 'function') {
      try {
        state.sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
          auth: { persistSession: true, autoRefreshToken: true }
        });
      } catch (e) {
        console.warn('vfx-safety supabase init error:', e);
      }
    }
    return state.sb;
  }

  async function refreshSessionAndData() {
    const sb = ensureSb();
    if (!sb) return;

    try {
      const { data: setRow } = await sb
        .from('safety_settings')
        .select('*')
        .eq('id', 1)
        .maybeSingle();
      if (setRow) {
        state.settings = {
          block_links: Boolean(setRow.block_links),
          block_phones: Boolean(setRow.block_phones),
          block_poaching: Boolean(setRow.block_poaching),
          block_abuse: Boolean(setRow.block_abuse),
          custom_blocked_words: Array.isArray(setRow.custom_blocked_words) ? setRow.custom_blocked_words : []
        };
      }
    } catch (e) {
      console.warn('vfx-safety settings load skipped:', e);
    }

    try {
      const { data: authData } = await sb.auth.getUser();
      state.user = authData && authData.user ? authData.user : null;
    } catch {
      state.user = null;
    }

    state.isAdmin = false;
    state.isMuted = false;
    state.warnings = [];
    state.blocks = [];

    if (!state.user) return;

    try {
      const { data: rpcAdmin, error: rpcErr } = await sb.rpc('is_vfx_admin');
      if (!rpcErr && typeof rpcAdmin === 'boolean') {
        state.isAdmin = rpcAdmin;
      } else {
        const { data: adminRows } = await sb
          .from('contest_admins')
          .select('user_id')
          .eq('user_id', state.user.id)
          .limit(1);
        if (Array.isArray(adminRows) && adminRows.length > 0) {
          state.isAdmin = true;
        }
      }
    } catch (e) {
      console.warn('vfx-safety admin check skipped:', e);
    }

    try {
      const { data: blockRows } = await sb
        .from('user_blocks')
        .select('id, blocked_target, created_at')
        .eq('blocker_id', state.user.id)
        .order('created_at', { ascending: false });
      if (Array.isArray(blockRows)) state.blocks = blockRows;
    } catch (e) {
      console.warn('vfx-safety blocks load skipped:', e);
    }

    try {
      const { data: warnRows } = await sb
        .from('user_warnings')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(20);
      if (Array.isArray(warnRows)) {
        const myEmail = String(state.user.email || '').toLowerCase();
        const mine = warnRows.filter((w) =>
          (w.target_user_id && w.target_user_id === state.user.id) ||
          (w.target_email && String(w.target_email).toLowerCase() === myEmail)
        );
        state.warnings = mine;
        state.isMuted = mine.some((w) => w.is_muted);
        const unread = mine.find((w) => !w.acknowledged);
        if (unread && !state.isAdmin) showWarningPopup(unread);
      }
    } catch (e) {
      console.warn('vfx-safety warnings load skipped:', e);
    }
  }

  function showWarningPopup(warning) {
    if (document.getElementById('vfxSfWarnModal')) return;
    const wrap = document.createElement('div');
    wrap.id = 'vfxSfWarnModal';
    wrap.className = 'vfx-sf-warn-modal';
    wrap.innerHTML = `
      <div class="vfx-sf-warn-box">
        <h3>⚠️ VFX NOVEL सुरक्षा चेतावनी</h3>
        <p>${escHtml(warning.message)}</p>
        ${warning.is_muted ? '<p style="color:#fbbf24;font-size:12.5px">नोट: आपके अकाउंट पर फिलहाल चैट व कमेंट की सुविधा अस्थायी रूप से सीमित की गई है।</p>' : ''}
        <button type="button" class="vfx-sf-btn" id="vfxSfAckWarnBtn" style="width:100%">मैं समझ गया / नियम मानूँगा</button>
      </div>
    `;
    document.body.appendChild(wrap);
    document.getElementById('vfxSfAckWarnBtn').onclick = async () => {
      wrap.remove();
      const sb = ensureSb();
      if (sb) {
        try {
          await sb.rpc('acknowledge_vfx_warning', { p_warning_id: warning.id });
        } catch (e) {
          console.warn('ack warning error:', e);
        }
      }
    };
  }

  // Core message/comment validation engine
  function checkText(rawText) {
    const text = String(rawText || '').trim();
    if (!text) return { ok: true };
    if (state.isAdmin) return { ok: true };

    if (state.isMuted) {
      return {
        ok: false,
        code: 'muted',
        reason: 'नियम उल्लंघन के कारण आपके अकाउंट से चैट और कमेंट अस्थायी रूप से बंद हैं।'
      };
    }

    const s = state.settings;
    const lower = text.toLowerCase();

    if (s.block_links && LINK_PATTERN.test(text) && !ALLOWED_DOMAIN_PATTERN.test(text)) {
      return {
        ok: false,
        code: 'link',
        reason: 'सुरक्षा कारणों से चैट या कमेंट में बाहरी वेबसाइट या ऐप का लिंक भेजना मना है।'
      };
    }

    if (s.block_phones && PHONE_PATTERN.test(text)) {
      return {
        ok: false,
        code: 'phone',
        reason: 'गोपनीयता के लिए चैट या कमेंट में मोबाइल या व्हाट्सऐप नंबर साझा न करें।'
      };
    }

    if (s.block_poaching) {
      for (const rx of POACHING_PATTERNS) {
        if (rx.test(text)) {
          return {
            ok: false,
            code: 'poaching',
            reason: 'VFX NOVEL के नियमों के अनुसार दूसरे ऐप या प्लेटफ़ॉर्म का प्रचार करना मना है।'
          };
        }
      }
    }

    if (s.block_abuse) {
      const words = DEFAULT_ABUSE_WORDS.concat(s.custom_blocked_words || []);
      for (const rawWord of words) {
        const w = String(rawWord || '').trim().toLowerCase();
        if (w && lower.includes(w)) {
          return {
            ok: false,
            code: 'abuse',
            reason: 'कृपया सभ्य भाषा का उपयोग करें — इस संदेश में प्रतिबंधित शब्द शामिल है।'
          };
        }
      }
    }

    return { ok: true };
  }

  // Smartly detect chat/comment fields while NEVER blocking novel writing studio, AI chat, or safety modal
  function isProtectedWritingArea(el) {
    if (!el || !el.closest) return true;
    if (el.closest('#vfxAiOverlay, #vfx-contest-root, #vfxSafetyOverlay, #vfxSfWarnModal')) return true;
    const page = el.closest('.page');
    if (page && /studio|author|write|editor|profile|settings/i.test(page.id || '')) return true;
    const idName = ((el.id || '') + ' ' + (el.name || '') + ' ' + (el.className || '')).toLowerCase();
    if (/story|chapter|episode|novel|bio|title|summary|synopsis|password|email/.test(idName)) return true;
    return false;
  }

  function isChatOrCommentInput(el) {
    if (!el || isProtectedWritingArea(el)) return false;
    const tag = (el.tagName || '').toLowerCase();
    if (tag !== 'input' && tag !== 'textarea') return false;
    if (tag === 'input' && !['text', 'search', ''].includes((el.type || '').toLowerCase())) return false;
    const hint = (
      (el.id || '') + ' ' +
      (el.name || '') + ' ' +
      (el.placeholder || '') + ' ' +
      (el.getAttribute('aria-label') || '')
    ).toLowerCase();
    if (/(chat|msg|message|comment|reply|dm|thread|संदेश|मैसेज|कमेंट|टिप्पणी|चैट|जवाब)/.test(hint)) {
      return true;
    }
    const container = el.closest('[id*="chat" i], [id*="msg" i], [id*="comment" i], [id*="thread" i], [class*="chat" i], [class*="comment" i]');
    return Boolean(container);
  }

  function installAutoGuard() {
    document.addEventListener('submit', (e) => {
      const form = e.target;
      if (!form || isProtectedWritingArea(form)) return;
      const fields = form.querySelectorAll('input, textarea');
      for (const field of fields) {
        if (!isChatOrCommentInput(field)) continue;
        const res = checkText(field.value);
        if (!res.ok) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          showToast('🛡️ ' + res.reason, false);
          return;
        }
      }
    }, true);

    document.addEventListener('click', (e) => {
      const btn = e.target && e.target.closest ? e.target.closest('button, [role="button"]') : null;
      if (!btn || isProtectedWritingArea(btn)) return;
      const label = ((btn.textContent || '') + ' ' + (btn.id || '') + ' ' + (btn.getAttribute('aria-label') || '')).toLowerCase();
      if (!/(send|post|reply|comment|भेजें|कमेंट|जवाब)/.test(label)) return;
      const scope = btn.closest('form, .chat-form, .comment-form, [id*="chat" i], [id*="comment" i]') || btn.parentElement;
      if (!scope) return;
      const fields = scope.querySelectorAll('input, textarea');
      for (const field of fields) {
        if (!isChatOrCommentInput(field)) continue;
        const res = checkText(field.value);
        if (!res.ok) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          showToast('🛡️ ' + res.reason, false);
          return;
        }
      }
    }, true);
  }

  function ensureOverlay() {
    if (document.getElementById('vfxSafetyOverlay')) return;
    const ov = document.createElement('div');
    ov.id = 'vfxSafetyOverlay';
    ov.className = 'vfx-sf-overlay';
    ov.innerHTML = `
      <header class="vfx-sf-head">
        <button type="button" class="iconbtn" id="vfxSfBack" aria-label="वापस">←</button>
        <div class="vfx-sf-head-info">
          <b>🛡️ सुरक्षा व नियम केंद्र</b>
          <small>VFX NOVEL कम्युनिटी सुरक्षा</small>
        </div>
      </header>
      <div class="vfx-sf-tabs" id="vfxSfTabs"></div>
      <div class="vfx-sf-body" id="vfxSfBody"></div>
    `;
    document.body.appendChild(ov);
    document.getElementById('vfxSfBack').onclick = closeSafety;
  }

  function renderTabs() {
    const box = document.getElementById('vfxSfTabs');
    if (!box) return;
    const tabs = [
      { id: 'guidelines', label: '📜 नियम' },
      { id: 'report', label: '🚩 रिपोर्ट करें' },
      { id: 'blocks', label: `🚫 ब्लॉक (${state.blocks.length})` }
    ];
    if (state.isAdmin) {
      tabs.push({ id: 'admin', label: '⚙️ एडमिन सुरक्षा' });
    }
    box.innerHTML = tabs.map((t) =>
      `<button type="button" class="vfx-sf-tab ${state.activeTab === t.id ? 'active' : ''}" data-tab="${t.id}">${t.label}</button>`
    ).join('');
    box.querySelectorAll('.vfx-sf-tab').forEach((b) => {
      b.onclick = () => {
        state.activeTab = b.getAttribute('data-tab');
        renderTabs();
        renderBody();
      };
    });
  }

  async function renderBody() {
    const body = document.getElementById('vfxSfBody');
    if (!body) return;

    if (state.activeTab === 'guidelines') {
      body.innerHTML = `
        <div class="vfx-sf-card">
          <h3>VFX NOVEL कम्युनिटी गाइडलाइंस</h3>
          <p>सभी लेखकों और पाठकों के लिए एक सुरक्षित, सम्मानजनक और रचनात्मक माहौल बनाए रखने हेतु इन नियमों का पालन आवश्यक है:</p>
          <ul>
            <li><strong>बाहरी प्रचार व स्पैम मना है:</strong> चैट या कमेंट में किसी दूसरे ऐप/वेबसाइट का लिंक देना या लेखकों को दूसरे प्लेटफ़ॉर्म पर बुलाना (Poaching) प्रतिबंधित है।</li>
            <li><strong>निजी जानकारी सुरक्षित रखें:</strong> पब्लिक कमेंट या अनजान चैट में फ़ोन नंबर, व्हाट्सऐप नंबर या बैंक विवरण साझा न करें।</li>
            <li><strong>सभ्य भाषा और सम्मान:</strong> किसी भी लेखक या पाठक के प्रति अभद्र भाषा, गाली-गलौज या उत्पीड़न बर्दाश्त नहीं किया जाएगा।</li>
            <li><strong>मौलिक रचनाएँ:</strong> केवल अपनी लिखी मौलिक कहानियाँ, उपन्यास व कविताएँ प्रकाशित करें। किसी अन्य लेखक की रचना कॉपी करने पर हटाई जा सकती है।</li>
            <li><strong>कार्रवाई:</strong> नियम उल्लंघन पर चेतावनी, चैट/कमेंट म्यूट या अकाउंट निलंबन किया जा सकता है।</li>
          </ul>
        </div>
        ${state.warnings.length ? `
          <div class="vfx-sf-card" style="border-color:#ef4444">
            <h3 style="color:#f87171">आपके अकाउंट की चेतावनियाँ</h3>
            ${state.warnings.map((w) => `<p style="margin:6px 0;font-size:12.5px">• ${escHtml(w.message)}</p>`).join('')}
          </div>
        ` : ''}
      `;
      return;
    }

    if (state.activeTab === 'report') {
      if (!state.user) {
        body.innerHTML = `<div class="vfx-sf-card"><h3>लॉगिन आवश्यक</h3><p>किसी यूज़र, चैट या कमेंट की रिपोर्ट दर्ज करने के लिए कृपया पहले अपने अकाउंट से लॉगिन करें।</p></div>`;
        return;
      }
      body.innerHTML = `
        <div class="vfx-sf-card">
          <h3>🚩 शिकायत / रिपोर्ट दर्ज करें</h3>
          <form id="vfxSfReportForm">
            <div class="vfx-sf-field">
              <label>किस यूज़र या रचना की रिपोर्ट कर रहे हैं? (नाम / पेन नेम)</label>
              <input id="vfxSfTarget" required placeholder="उदा. यूज़र का नाम या कहानी का शीर्षक">
            </div>
            <div class="vfx-sf-field">
              <label>यह किस जगह से जुड़ा है?</label>
              <select id="vfxSfType">
                <option value="chat">चैट / मैसेज</option>
                <option value="comment">कमेंट</option>
                <option value="story">कहानी / रचना</option>
                <option value="profile">प्रोफ़ाइल</option>
              </select>
            </div>
            <div class="vfx-sf-field">
              <label>रिपोर्ट का कारण</label>
              <select id="vfxSfReason">
                <option value="दूसरे ऐप का प्रचार या स्पैम लिंक">दूसरे ऐप का प्रचार या स्पैम लिंक</option>
                <option value="अभद्र भाषा, गाली या उत्पीड़न">अभद्र भाषा, गाली या उत्पीड़न</option>
                <option value="फ़ोन नंबर या अनचाहा स्पैम">फ़ोन नंबर या अनचाहा स्पैम</option>
                <option value="कॉपी की गई रचना (कॉपीराइट)">कॉपी की गई रचना (कॉपीराइट)</option>
                <option value="अन्य नियम उल्लंघन">अन्य नियम उल्लंघन</option>
              </select>
            </div>
            <div class="vfx-sf-field">
              <label>अतिरिक्त विवरण (वैकल्पिक)</label>
              <textarea id="vfxSfDetails" rows="3" placeholder="संक्षेप में बताएँ कि क्या हुआ..."></textarea>
            </div>
            <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;margin-bottom:12px;cursor:pointer">
              <input type="checkbox" id="vfxSfAlsoBlock"> इस यूज़र को मेरी ब्लॉक लिस्ट में भी जोड़ दें
            </label>
            <button type="submit" class="vfx-sf-btn" id="vfxSfSubmitRep" style="width:100%">रिपोर्ट भेजें</button>
          </form>
        </div>
      `;

      document.getElementById('vfxSfReportForm').onsubmit = async (e) => {
        e.preventDefault();
        const target = document.getElementById('vfxSfTarget').value.trim();
        const type = document.getElementById('vfxSfType').value;
        const reason = document.getElementById('vfxSfReason').value;
        const details = document.getElementById('vfxSfDetails').value.trim();
        const alsoBlock = document.getElementById('vfxSfAlsoBlock').checked;
        if (!target) return;

        const btn = document.getElementById('vfxSfSubmitRep');
        btn.disabled = true;
        btn.textContent = 'भेजा जा रहा है…';
        const sb = ensureSb();
        try {
          const { error } = await sb.from('safety_reports').insert({
            reporter_id: state.user.id,
            reporter_email: state.user.email || '',
            target_name: target,
            content_type: type,
            reason,
            details
          });
          if (error) throw error;
          if (alsoBlock) {
            try {
              await sb.from('user_blocks').insert({
                blocker_id: state.user.id,
                blocked_target: target
              });
            } catch {}
          }
          await refreshSessionAndData();
          renderTabs();
          showToast('✅ आपकी रिपोर्ट दर्ज कर ली गई है। टीम जल्द जाँच करेगी।', true);
          document.getElementById('vfxSfReportForm').reset();
        } catch (err) {
          showToast('रिपोर्ट भेजने में दिक्कत आई: ' + (err.message || 'कृपया दोबारा कोशिश करें'), false);
        } finally {
          btn.disabled = false;
          btn.textContent = 'रिपोर्ट भेजें';
        }
      };
      return;
    }

    if (state.activeTab === 'blocks') {
      if (!state.user) {
        body.innerHTML = `<div class="vfx-sf-card"><h3>लॉगिन आवश्यक</h3><p>ब्लॉक लिस्ट देखने के लिए कृपया पहले लॉगिन करें।</p></div>`;
        return;
      }
      body.innerHTML = `
        <div class="vfx-sf-card">
          <h3>🚫 किसी यूज़र को ब्लॉक करें</h3>
          <form id="vfxSfBlockForm" style="display:flex;gap:8px">
            <input id="vfxSfBlockInput" required placeholder="यूज़र का नाम या पेन नेम लिखें" style="flex:1;border:1px solid var(--line,#272936);background:var(--bg,#0e0f14);color:var(--text,#f3efe6);border-radius:10px;padding:9px 11px;font-size:13px">
            <button type="submit" class="vfx-sf-btn sm">ब्लॉक</button>
          </form>
        </div>
        <div class="vfx-sf-card">
          <h3>ब्लॉक किए गए यूज़र (${state.blocks.length})</h3>
          ${!state.blocks.length ? '<p style="color:var(--muted,#9ca3af)">अभी आपने किसी को ब्लॉक नहीं किया है।</p>' : state.blocks.map((b) => `
            <div class="vfx-sf-switch">
              <span>${escHtml(b.blocked_target)}</span>
              <button type="button" class="vfx-sf-btn ghost sm" data-unblock="${escHtml(b.id)}">अनब्लॉक</button>
            </div>
          `).join('')}
        </div>
      `;

      document.getElementById('vfxSfBlockForm').onsubmit = async (e) => {
        e.preventDefault();
        const name = document.getElementById('vfxSfBlockInput').value.trim();
        if (!name) return;
        const sb = ensureSb();
        const { error } = await sb.from('user_blocks').insert({
          blocker_id: state.user.id,
          blocked_target: name
        });
        if (error) {
          showToast('ब्लॉक करने में दिक्कत आई (शायद पहले से ब्लॉक है)।', false);
          return;
        }
        await refreshSessionAndData();
        renderTabs();
        renderBody();
        showToast('यूज़र को ब्लॉक लिस्ट में जोड़ दिया गया।', true);
      };

      body.querySelectorAll('[data-unblock]').forEach((btn) => {
        btn.onclick = async () => {
          const id = btn.getAttribute('data-unblock');
          const sb = ensureSb();
          await sb.from('user_blocks').delete().eq('id', id);
          await refreshSessionAndData();
          renderTabs();
          renderBody();
          showToast('यूज़र को अनब्लॉक कर दिया गया।', true);
        };
      });
      return;
    }

    if (state.activeTab === 'admin' && state.isAdmin) {
      body.innerHTML = '<div class="vfx-sf-card"><p>एडमिन डेटा लोड हो रहा है…</p></div>';
      const sb = ensureSb();
      let reports = [];
      try {
        const { data } = await sb
          .from('safety_reports')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(40);
        if (Array.isArray(data)) reports = data;
      } catch (e) {
        console.warn('admin reports load error:', e);
      }
      state.reports = reports;

      const s = state.settings;
      body.innerHTML = `
        <div class="vfx-sf-card">
          <h3>⚙️ ऑटो-सुरक्षा फ़िल्टर कंट्रोल</h3>
          <label class="vfx-sf-switch">
            <span>बाहरी वेबसाइट / ऐप लिंक रोकें</span>
            <input type="checkbox" id="sfSetLinks" ${s.block_links ? 'checked' : ''}>
          </label>
          <label class="vfx-sf-switch">
            <span>मोबाइल / व्हाट्सऐप नंबर रोकें</span>
            <input type="checkbox" id="sfSetPhones" ${s.block_phones ? 'checked' : ''}>
          </label>
          <label class="vfx-sf-switch">
            <span>दूसरे ऐप का प्रचार (Poaching) रोकें</span>
            <input type="checkbox" id="sfSetPoach" ${s.block_poaching ? 'checked' : ''}>
          </label>
          <label class="vfx-sf-switch">
            <span>अभद्र व स्पैम शब्द फ़िल्टर</span>
            <input type="checkbox" id="sfSetAbuse" ${s.block_abuse ? 'checked' : ''}>
          </label>
          <div class="vfx-sf-field" style="margin-top:10px">
            <label>अतिरिक्त प्रतिबंधित शब्द (कॉमा से अलग लिखें)</label>
            <input id="sfSetCustomWords" value="${escHtml((s.custom_blocked_words || []).join(', '))}" placeholder="उदा. spamword, free money">
          </div>
          <button type="button" class="vfx-sf-btn" id="sfSaveSettingsBtn" style="width:100%">सेटिंग सेव करें</button>
        </div>

        <div class="vfx-sf-card">
          <h3>⚠️ किसी यूज़र को सीधी चेतावनी / म्यूट भेजें</h3>
          <form id="sfDirectWarnForm">
            <div class="vfx-sf-field">
              <label>यूज़र का ईमेल (लॉगिन पर चेतावनी दिखाने के लिए)</label>
              <input id="sfWarnEmail" type="email" required placeholder="user@example.com">
            </div>
            <div class="vfx-sf-field">
              <label>चेतावनी संदेश</label>
              <textarea id="sfWarnMsg" rows="2" required>VFX NOVEL के नियमों का उल्लंघन पाया गया है। कृपया चैट/कमेंट में बाहरी प्रचार या अनुचित भाषा का प्रयोग न करें।</textarea>
            </div>
            <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;margin-bottom:10px;cursor:pointer">
              <input type="checkbox" id="sfWarnMute"> इस यूज़र के चैट और कमेंट भी म्यूट करें
            </label>
            <button type="submit" class="vfx-sf-btn danger" style="width:100%">चेतावनी भेजें</button>
          </form>
        </div>

        <div class="vfx-sf-card">
          <h3>📋 आई हुई रिपोर्ट्स (${reports.length})</h3>
          ${!reports.length ? '<p style="color:var(--muted,#9ca3af)">अभी कोई रिपोर्ट नहीं आई है।</p>' : reports.map((r) => `
            <div style="border-top:1px solid var(--line,#272936);padding:10px 0">
              <div class="vfx-sf-row">
                <strong>${escHtml(r.target_name)} <small style="color:var(--muted,#9ca3af)">(${CONTENT_TYPE_LABELS[r.content_type] || r.content_type})</small></strong>
                <span class="vfx-sf-badge ${escHtml(r.status)}">${STATUS_LABELS[r.status] || r.status}</span>
              </div>
              <p style="margin:5px 0;font-size:12.5px"><b>कारण:</b> ${escHtml(r.reason)}</p>
              ${r.details ? `<p style="margin:3px 0;font-size:12px;color:var(--muted,#9ca3af)">${escHtml(r.details)}</p>` : ''}
              <p style="margin:3px 0 8px;font-size:11px;color:var(--muted,#9ca3af)">रिपोर्टर: ${escHtml(r.reporter_email || 'अज्ञात')}</p>
              <div class="vfx-sf-row" style="justify-content:flex-start">
                <button type="button" class="vfx-sf-btn sm ghost" data-rep-status="resolved" data-rep-id="${escHtml(r.id)}">✅ हल हुआ</button>
                <button type="button" class="vfx-sf-btn sm ghost" data-rep-status="warned" data-rep-id="${escHtml(r.id)}">⚠️ चेतावनी मार्क</button>
                <button type="button" class="vfx-sf-btn sm danger" data-rep-status="dismissed" data-rep-id="${escHtml(r.id)}">✖️ ख़ारिज</button>
              </div>
            </div>
          `).join('')}
        </div>
      `;

      document.getElementById('sfSaveSettingsBtn').onclick = async () => {
        const customRaw = document.getElementById('sfSetCustomWords').value || '';
        const words = customRaw.split(',').map((w) => w.trim()).filter(Boolean);
        const payload = {
          id: 1,
          block_links: document.getElementById('sfSetLinks').checked,
          block_phones: document.getElementById('sfSetPhones').checked,
          block_poaching: document.getElementById('sfSetPoach').checked,
          block_abuse: document.getElementById('sfSetAbuse').checked,
          custom_blocked_words: words,
          updated_at: new Date().toISOString()
        };
        const { error } = await sb.from('safety_settings').upsert(payload);
        if (error) {
          showToast('सेटिंग सेव नहीं हो सकी: ' + error.message, false);
          return;
        }
        state.settings = payload;
        showToast('✅ सुरक्षा फ़िल्टर सेटिंग सेव हो गई।', true);
      };

      document.getElementById('sfDirectWarnForm').onsubmit = async (e) => {
        e.preventDefault();
        const email = document.getElementById('sfWarnEmail').value.trim();
        const msg = document.getElementById('sfWarnMsg').value.trim();
        const mute = document.getElementById('sfWarnMute').checked;
        if (!email || !msg) return;
        const { error } = await sb.from('user_warnings').insert({
          target_email: email.toLowerCase(),
          message: msg,
          is_muted: mute,
          issued_by: state.user.id
        });
        if (error) {
          showToast('चेतावनी भेजने में त्रुटि: ' + error.message, false);
          return;
        }
        document.getElementById('sfWarnEmail').value = '';
        document.getElementById('sfWarnMute').checked = false;
        showToast('⚠️ यूज़र को आधिकारिक चेतावनी भेज दी गई।', true);
      };

      body.querySelectorAll('[data-rep-id]').forEach((btn) => {
        btn.onclick = async () => {
          const id = btn.getAttribute('data-rep-id');
          const status = btn.getAttribute('data-rep-status');
          const { error } = await sb.from('safety_reports').update({ status }).eq('id', id);
          if (error) {
            showToast('स्टेटस अपडेट नहीं हुआ।', false);
            return;
          }
          showToast('रिपोर्ट स्टेटस अपडेट हो गया।', true);
          renderBody();
        };
      });
    }
  }

  async function openSafety(initialTab) {
    ensureOverlay();
    if (initialTab) state.activeTab = initialTab;
    const ov = document.getElementById('vfxSafetyOverlay');
    ov.classList.add('open');
    state.open = true;
    const bnav = document.getElementById('bottomNav');
    if (bnav) bnav.classList.add('hidden');
    await refreshSessionAndData();
    renderTabs();
    renderBody();
  }

  function closeSafety() {
    const ov = document.getElementById('vfxSafetyOverlay');
    if (ov) ov.classList.remove('open');
    state.open = false;
    const activePage = document.querySelector('.page.active');
    const hideNav = activePage && (activePage.id === 'page-reader' || activePage.id === 'page-author');
    const bnav = document.getElementById('bottomNav');
    if (bnav && !hideNav) bnav.classList.remove('hidden');
  }

  function mountTopButton() {
    const topActions = document.querySelector('.top-actions');
    if (!topActions || document.getElementById('vfxSafetyTopBtn')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'vfxSafetyTopBtn';
    btn.className = 'iconbtn';
    btn.setAttribute('aria-label', 'सुरक्षा व रिपोर्ट');
    btn.title = 'सुरक्षा व नियम केंद्र';
    btn.textContent = '🛡️';
    btn.onclick = () => openSafety('guidelines');
    topActions.insertBefore(btn, topActions.firstChild);
  }

  function boot() {
    try {
      injectStyles();
      mountTopButton();
      installAutoGuard();
      refreshSessionAndData();

      window.VfxSafety = {
        open: openSafety,
        checkText,
        isBlockedUser: (name) => {
          const n = String(name || '').trim().toLowerCase();
          return state.blocks.some((b) => String(b.blocked_target || '').trim().toLowerCase() === n);
        },
        getBlockedList: () => state.blocks.map((b) => b.blocked_target)
      };
    } catch (e) {
      console.warn('vfx-safety boot error:', e);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
