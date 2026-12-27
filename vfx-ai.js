/* VFX NOVEL — Real Gemini AI Assistant (vfx-ai.js)
 * Connects securely to Supabase Edge Function: /functions/v1/vfx-ai
 * API Key stays safely inside Supabase Secrets (NOT in this file).
 * Live-synced with: Popular Stories, Latest Uploads, Contest Center & Contest Rules.
 */
(() => {
  'use strict';

  if (window.__vfxAiBotLoaded) return;
  window.__vfxAiBotLoaded = true;

  const SUPABASE_URL = 'https://tdexmxocxygkghygtfct.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_4yRGNKQUwwoM5XXICv9CVw_PqUxhWpD';
  const AI_ENDPOINT = `${SUPABASE_URL}/functions/v1/vfx-ai`;
  const MAX_HISTORY = 12;
  const CONTEXT_CACHE_MS = 120000; // हर 2 मिनट में Supabase से ताज़ा डेटा

  const TRACK_LABELS = {
    story: 'कहानी',
    novel: 'नोवल',
    poetry: 'काव्य'
  };

  const botState = {
    sb: null,
    cachedContext: '',
    contextLoadedAt: 0,
    history: [], // { role: 'user' | 'model', text: string }
    open: false,
    busy: false
  };

  const QUICK_CHIPS = [
    { label: '🏆 प्रतियोगिता जानकारी', prompt: 'VFX NOVEL के प्रतियोगिता केंद्र, उसके नियमों और इसमें भाग लेने के तरीके के बारे में बताओ।' },
    { label: '💡 कहानी आइडिया', prompt: 'मुझे एक नया दिलचस्प हिंदी कहानी आइडिया दो।' },
    { label: '✍️ डायलॉग सुधारो', prompt: 'मैं एक सीन या डायलॉग भेज रहा हूँ, उसे बेहतर हिंदी में सुधारने में मदद करो।' },
    { label: '📖 कहानी सुझाओ', prompt: 'VFX NOVEL की मौजूदा और नई कहानियों में से मेरे लिए कोई अच्छी कहानी सुझाओ।' },
    { label: '✨ टाइटल बताओ', prompt: 'एक रहस्य और रोमांच वाली कहानी के लिए 5 दमदार शीर्षक बताओ।' }
  ];

  function injectStyles() {
    if (document.getElementById('vfx-ai-style')) return;
    const style = document.createElement('style');
    style.id = 'vfx-ai-style';
    style.textContent = `
      .vfx-ai-pin{
        display:flex;align-items:center;gap:12px;
        padding:12px;margin:0 0 10px;
        border:1px solid var(--accent);border-radius:14px;
        background:var(--panel);cursor:pointer;
      }
      .vfx-ai-badge-ico{
        width:42px;height:42px;border-radius:50%;flex-shrink:0;
        display:grid;place-items:center;font-weight:900;font-size:18px;
        background:var(--accent);color:#1c170e;
      }
      .vfx-ai-pin-meta{min-width:0;flex:1}
      .vfx-ai-pin-meta strong{display:flex;align-items:center;gap:6px;font-size:14px;color:var(--text)}
      .vfx-ai-pin-meta small{display:block;color:var(--muted);font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .vfx-ai-tag{font-size:9px;padding:2px 6px;border-radius:99px;border:1px solid var(--accent);color:var(--accent);font-weight:800}

      .vfx-ai-overlay{
        position:fixed;inset:0;z-index:65;display:none;flex-direction:column;
        background:var(--bg);padding-top:env(safe-area-inset-top);
      }
      .vfx-ai-overlay.open{display:flex}
      .vfx-ai-head{
        height:58px;flex-shrink:0;display:flex;align-items:center;gap:10px;
        padding:8px 12px;border-bottom:1px solid var(--line);background:var(--bg);
      }
      .vfx-ai-head-info{min-width:0;flex:1}
      .vfx-ai-head-info b{display:block;font-size:14px;color:var(--text)}
      .vfx-ai-head-info small{display:block;font-size:11px;color:var(--muted)}
      .vfx-ai-log{
        flex:1;min-height:0;overflow-y:auto;padding:12px 14px;
        display:flex;flex-direction:column;gap:9px;overscroll-behavior:contain;
      }
      .vfx-ai-msg{
        max-width:86%;width:fit-content;padding:9px 12px;
        border-radius:10px;font-size:13.5px;line-height:1.58;
        white-space:pre-wrap;overflow-wrap:anywhere;
        border:1px solid var(--line);background:var(--panel);color:var(--text);
      }
      .vfx-ai-msg.user{
        align-self:flex-end;background:var(--panel2);
        border-color:var(--accent);color:var(--accent2);
      }
      .vfx-ai-msg.bot{align-self:flex-start}
      .vfx-ai-msg.err{border-color:var(--danger);color:var(--danger)}
      .vfx-ai-typing{opacity:.8;font-style:italic}
      .vfx-ai-chips{
        flex-shrink:0;display:flex;gap:6px;overflow-x:auto;
        padding:6px 10px;border-top:1px solid var(--line);
        background:var(--bg);scrollbar-width:none;
      }
      .vfx-ai-chips::-webkit-scrollbar{display:none}
      .vfx-ai-chip{
        flex-shrink:0;white-space:nowrap;border:1px solid var(--line);
        background:var(--panel);color:var(--text);border-radius:99px;
        padding:5px 10px;font-size:11.5px;cursor:pointer;
      }
      .vfx-ai-form{
        flex-shrink:0;display:flex;gap:8px;align-items:center;
        padding:8px 10px calc(8px + env(safe-area-inset-bottom));
        border-top:1px solid var(--line);background:var(--bg);
      }
      .vfx-ai-form input{
        flex:1;min-width:0;border:1px solid var(--line);background:var(--panel);
        color:var(--text);border-radius:10px;padding:10px 12px;font-size:14px;outline:none;
      }
      .vfx-ai-form input:focus{border-color:var(--accent)}
      .vfx-ai-send{
        border:1px solid var(--accent);background:var(--accent);color:#1c170e;
        border-radius:10px;padding:10px 14px;font-weight:800;font-size:13px;flex-shrink:0;
      }
      .vfx-ai-send:disabled{opacity:.5;cursor:not-allowed}
    `;
    document.head.appendChild(style);
  }

  function ensureSb() {
    if (botState.sb) return botState.sb;
    if (window.sb && typeof window.sb.from === 'function') {
      botState.sb = window.sb;
      return botState.sb;
    }
    if (window.supabase && typeof window.supabase.createClient === 'function') {
      try {
        botState.sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
          auth: { persistSession: false, autoRefreshToken: false }
        });
      } catch (e) {
        console.warn('vfx-ai supabase init skipped:', e);
      }
    }
    return botState.sb;
  }

  function formatDateShort(iso) {
    if (!iso) return 'घोषणा बाकी';
    try {
      return new Date(iso).toLocaleString('hi-IN', {
        day: 'numeric', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
      });
    } catch {
      return String(iso);
    }
  }

  function formatStoryLine(s, idx) {
    const contestNote = s.is_contest ? ' [🏆 प्रतियोगिता रचना]' : '';
    return `${idx + 1}. "${s.title}" — ${s.pen_name || 'लेखक'} (${s.genre || 'अन्य'}, ${Number(s.views || 0)} views)${contestNote}`;
  }

  function buildContestFeatureGuide(contest, contestEntries) {
    const lines = [
      '=== VFX NOVEL नया फ़ीचर: प्रतियोगिता केंद्र (Contest Center) ===',
      '• कहाँ से खोलें: ऐप के नीचे "Studio (लेखक स्टूडियो)" टैब में सबसे ऊपर प्रतियोगिता बैनर पर टैप करके प्रतियोगिता केंद्र खुलता है।',
      '• श्रेणियाँ: 3 श्रेणियाँ हैं — कहानी, नोवल और काव्य (तीनों में सभी विधाएँ शामिल हैं)।',
      '• नियम व सीमा: एक प्रतियोगिता में 1 लेखक केवल 1 रचना भेज सकता है (नोवल श्रेणी में उसी एक नोवल के अंदर अनेक भाग/एपिसोड जोड़े जा सकते हैं)।',
      '• 18+ पंजीकरण व पॉलिसी: भाग लेने के लिए कम से कम 18 वर्ष उम्र अनिवार्य है (जन्म तिथि सत्यापन)। संपर्क के लिए मोबाइल नंबर लिया जाता है जो पूरी तरह गोपनीय रहता है। गलत जानकारी या 18 से कम उम्र पर प्रविष्टि रद्द की जा सकती है और लागू भारतीय कानून के तहत कार्यवाही हो सकती है। पॉलिसी, नियम और पंजीकरण ऊपर के आइकन (🛡️, 📋, 👤) से खुलते हैं।',
      '• प्रीमियम लेखन कक्ष: प्रतियोगिता के लिए अलग प्रीमियम एडिटर है (पेपर/सेपिया/डार्क थीम, फोकस मोड, लाइव शब्द व पठन समय, 5 सेकंड ऑटो-सेव, कवर इमेज अपलोड)। अंतिम तिथि के बाद बदलाव अपने-आप लॉक हो जाता है।',
      '• टैग व व्यूज़: प्रतियोगिता रचना पर Read फ़ीड, मुख्य प्रोफ़ाइल और प्रतियोगिता पेज तीनों जगह हमेशा "🏆 प्रतियोगिता रचना" टैग दिखता है और सभी जगह के व्यूज़ एक ही टोटल में जुड़ते हैं। इनाम या ई-प्रमाणपत्र की घोषणा प्रतियोगिता चालू होने पर एडमिन द्वारा की जाती है (अपनी तरफ़ से कोई नकद/ट्रॉफी वादा न करें)।'
    ];

    if (contest) {
      const now = Date.now();
      let liveStatus = 'बंद (नई प्रतियोगिता जल्द आ रही है)';
      if (contest.is_active) {
        if (contest.starts_at && now < new Date(contest.starts_at).getTime()) {
          liveStatus = `शीघ्र प्रारंभ (${formatDateShort(contest.starts_at)})`;
        } else if (contest.ends_at && now > new Date(contest.ends_at).getTime()) {
          liveStatus = 'अंतिम तिथि समाप्त (संपादन लॉक)';
        } else {
          liveStatus = 'चालू (LIVE)';
        }
      }
      lines.push(`• वर्तमान प्रतियोगिता: "${contest.title}" | स्थिति: ${liveStatus} | अंतिम तिथि: ${formatDateShort(contest.ends_at)}`);

      const tr = contest.track_rules || {};
      const ruleParts = ['story', 'novel', 'poetry'].map((k) => {
        const r = tr[k] || {};
        const words = r.min_words || r.max_words
          ? ` (शब्द: ${r.min_words || 0}–${r.max_words || 'सीमा नहीं'})`
          : '';
        return `${TRACK_LABELS[k]}: ${r.ai_rule || 'चालू होने पर तय'}${words}`;
      });
      lines.push(`• विधा-अनुसार AI नियम: ${ruleParts.join(' | ')}`);
    } else {
      lines.push('• वर्तमान प्रतियोगिता स्थिति: अभी कोई प्रतियोगिता सक्रिय नहीं है (नई प्रतियोगिता जल्द आ रही है)।');
    }

    if (Array.isArray(contestEntries) && contestEntries.length) {
      lines.push('• प्रतियोगिता में प्रकाशित रचनाएँ:');
      contestEntries.slice(0, 10).forEach((e, i) => {
        const tLabel = TRACK_LABELS[e.track] || e.track || '';
        lines.push(`  ${i + 1}. "${e.title}" — ${e.pen_name || 'लेखक'} (${tLabel}${e.genre ? ' · ' + e.genre : ''}, ${Number(e.views || 0)} views)`);
      });
    }

    return lines.join('\n');
  }

  async function buildStoryContext() {
    const now = Date.now();
    if (botState.cachedContext && (now - botState.contextLoadedAt) < CONTEXT_CACHE_MS) {
      return botState.cachedContext;
    }

    const client = ensureSb();
    let popularStories = [];
    let latestStories = [];
    let contest = null;
    let contestEntries = [];

    if (client) {
      const [popRes, newRes, contestRes] = await Promise.all([
        client
          .from('stories')
          .select('id, title, pen_name, genre, views, is_contest')
          .eq('status', 'published')
          .or('is_hidden.is.null,is_hidden.eq.false')
          .order('views', { ascending: false })
          .limit(12)
          .catch(() => ({ data: [] })),
        client
          .from('stories')
          .select('id, title, pen_name, genre, views, is_contest, published_at')
          .eq('status', 'published')
          .or('is_hidden.is.null,is_hidden.eq.false')
          .order('published_at', { ascending: false })
          .limit(12)
          .catch(() => ({ data: [] })),
        client
          .from('contests')
          .select('id, title, is_active, starts_at, ends_at, track_rules')
          .order('is_active', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(1)
          .catch(() => ({ data: [] }))
      ]);

      if (!popRes.error && Array.isArray(popRes.data)) popularStories = popRes.data;
      if (!newRes.error && Array.isArray(newRes.data)) latestStories = newRes.data;
      if (!contestRes.error && Array.isArray(contestRes.data) && contestRes.data[0]) {
        contest = contestRes.data[0];
        try {
          const feedRes = await client
            .from('contest_public_feed')
            .select('title, pen_name, track, genre, views')
            .eq('contest_id', contest.id)
            .order('published_at', { ascending: false })
            .limit(10);
          if (!feedRes.error && Array.isArray(feedRes.data)) {
            contestEntries = feedRes.data;
          }
        } catch (e) {
          console.warn('vfx-ai contest feed skipped:', e);
        }
      }
    }

    const sections = [];

    if (latestStories.length) {
      sections.push(
        '=== VFX NOVEL की बिल्कुल नई प्रकाशित रचनाएँ ===\n' +
        latestStories.map((s, i) => formatStoryLine(s, i)).join('\n')
      );
    }

    if (popularStories.length) {
      const seenIds = new Set(latestStories.map((s) => String(s.id)));
      const uniquePopular = popularStories.filter((s) => !seenIds.has(String(s.id)));
      const listToShow = uniquePopular.length ? uniquePopular : popularStories;
      sections.push(
        '=== VFX NOVEL की लोकप्रिय रचनाएँ ===\n' +
        listToShow.slice(0, 10).map((s, i) => formatStoryLine(s, i)).join('\n')
      );
    }

    sections.push(buildContestFeatureGuide(contest, contestEntries));

    botState.cachedContext = sections.join('\n\n');
    botState.contextLoadedAt = now;
    return botState.cachedContext;
  }

  function appendBubble(role, text, extraClass) {
    const log = document.getElementById('vfxAiLog');
    if (!log) return null;
    const div = document.createElement('div');
    div.className = 'vfx-ai-msg ' + role + (extraClass ? ' ' + extraClass : '');
    div.textContent = text;
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
    return div;
  }

  function setBusy(flag) {
    botState.busy = flag;
    const sendBtn = document.getElementById('vfxAiSendBtn');
    const input = document.getElementById('vfxAiInput');
    if (sendBtn) sendBtn.disabled = flag;
    if (input) input.disabled = flag;
  }

  async function submitQuery(raw) {
    const text = String(raw || '').trim();
    if (!text || botState.busy) return;
    if (text.length > 1500) {
      appendBubble('bot', 'संदेश थोड़ा छोटा लिखें (अधिकतम 1,500 अक्षर)।', 'err');
      return;
    }

    const inp = document.getElementById('vfxAiInput');
    if (inp) inp.value = '';
    appendBubble('user', text);

    const chips = document.getElementById('vfxAiChips');
    if (chips) chips.style.display = 'none';

    const typingEl = appendBubble('bot', 'सोच रहा है…', 'vfx-ai-typing');
    setBusy(true);

    try {
      const storyContext = await buildStoryContext();
      const historyToSend = botState.history.slice(-MAX_HISTORY);

      const res = await fetch(AI_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': SUPABASE_KEY,
          'Authorization': `Bearer ${SUPABASE_KEY}`
        },
        body: JSON.stringify({
          message: text,
          history: historyToSend,
          storyContext
        })
      });

      const data = await res.json().catch(() => ({}));
      if (typingEl) typingEl.remove();

      if (!res.ok) {
        if (res.status === 429) {
          appendBubble('bot', 'अभी बहुत से सवाल आ गए हैं — कृपया कुछ सेकंड रुककर फिर पूछें।', 'err');
        } else {
          appendBubble('bot', data.error || 'AI सर्वर से जवाब नहीं मिल सका। कृपया Supabase Edge Function और Secret जाँचें।', 'err');
        }
        return;
      }

      const replyText = String(data.reply || '').trim();
      if (!replyText) {
        appendBubble('bot', data.error || 'जवाब खाली मिला। कृपया सवाल थोड़ा अलग तरह से पूछें।', 'err');
        return;
      }

      botState.history.push({ role: 'user', text });
      botState.history.push({ role: 'model', text: replyText });
      if (botState.history.length > MAX_HISTORY * 2) {
        botState.history = botState.history.slice(-MAX_HISTORY * 2);
      }

      appendBubble('bot', replyText);
    } catch (err) {
      if (typingEl) typingEl.remove();
      appendBubble('bot', 'नेटवर्क या सर्वर कनेक्शन में समस्या आई। इंटरनेट जाँचकर दोबारा कोशिश करें।', 'err');
      console.warn('vfx-ai fetch error:', err);
    } finally {
      setBusy(false);
    }
  }

  function openBot() {
    ensureOverlay();
    const ov = document.getElementById('vfxAiOverlay');
    if (!ov) return;
    ov.classList.add('open');
    botState.open = true;
    const bnav = document.getElementById('bottomNav');
    if (bnav) bnav.classList.add('hidden');
    const log = document.getElementById('vfxAiLog');
    if (log && !log.children.length) {
      appendBubble('bot', 'नमस्ते! मैं VFX सहायक हूँ। आप मुझसे कहानी के आइडिया, डायलॉग सुधार, शीर्षक, नई कहानियों या प्रतियोगिता केंद्र के नियमों के बारे में कुछ भी पूछ सकते हैं।');
    }
    syncViewport();
  }

  function closeBot() {
    const ov = document.getElementById('vfxAiOverlay');
    if (ov) ov.classList.remove('open');
    botState.open = false;
    const activePage = document.querySelector('.page.active');
    const hideNav = activePage && (activePage.id === 'page-reader' || activePage.id === 'page-author');
    const bnav = document.getElementById('bottomNav');
    if (bnav && !hideNav) bnav.classList.remove('hidden');
  }

  function clearBotChat() {
    botState.history = [];
    botState.contextLoadedAt = 0; // नई चैट पर ताज़ा कहानियाँ और प्रतियोगिता स्थिति दोबारा लोड हो
    const log = document.getElementById('vfxAiLog');
    if (log) log.innerHTML = '';
    const chips = document.getElementById('vfxAiChips');
    if (chips) chips.style.display = 'flex';
    appendBubble('bot', 'नई चैट शुरू हो गई। बताइए, क्या बात करें?');
  }

  function syncViewport() {
    if (!botState.open || !window.visualViewport) return;
    const ov = document.getElementById('vfxAiOverlay');
    if (!ov) return;
    ov.style.height = window.visualViewport.height + 'px';
    ov.style.top = window.visualViewport.offsetTop + 'px';
    const log = document.getElementById('vfxAiLog');
    if (log) log.scrollTop = log.scrollHeight;
  }

  function ensureOverlay() {
    if (document.getElementById('vfxAiOverlay')) return;
    const ov = document.createElement('div');
    ov.id = 'vfxAiOverlay';
    ov.className = 'vfx-ai-overlay';
    ov.innerHTML = `
      <header class="vfx-ai-head">
        <button type="button" class="iconbtn" id="vfxAiBack" aria-label="वापस">←</button>
        <div class="vfx-ai-badge-ico" style="width:36px;height:36px;font-size:15px">✦</div>
        <div class="vfx-ai-head-info">
          <b>VFX सहायक <span class="vfx-ai-tag">AI</span></b>
          <small>लेखक व पाठक सहायक</small>
        </div>
        <button type="button" class="btn sm" id="vfxAiClear" title="नई चैट">नई चैट</button>
      </header>
      <div class="vfx-ai-log" id="vfxAiLog"></div>
      <div class="vfx-ai-chips" id="vfxAiChips"></div>
      <form class="vfx-ai-form" id="vfxAiForm">
        <input id="vfxAiInput" placeholder="कुछ भी पूछें या चैट करें…" autocomplete="off">
        <button type="submit" class="vfx-ai-send" id="vfxAiSendBtn">भेजें</button>
      </form>
    `;
    document.body.appendChild(ov);

    const chipsBox = document.getElementById('vfxAiChips');
    QUICK_CHIPS.forEach(c => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'vfx-ai-chip';
      b.textContent = c.label;
      b.onclick = () => submitQuery(c.prompt);
      chipsBox.appendChild(b);
    });

    document.getElementById('vfxAiBack').onclick = closeBot;
    document.getElementById('vfxAiClear').onclick = clearBotChat;
    document.getElementById('vfxAiForm').onsubmit = e => {
      e.preventDefault();
      submitQuery(document.getElementById('vfxAiInput')?.value || '');
    };
  }

  function mountEntryPoints() {
    const topActions = document.querySelector('.top-actions');
    if (topActions && !document.getElementById('vfxAiTopBtn')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'vfxAiTopBtn';
      btn.className = 'iconbtn';
      btn.setAttribute('aria-label', 'VFX सहायक');
      btn.title = 'VFX सहायक (AI)';
      btn.textContent = '✦';
      btn.style.color = 'var(--accent)';
      btn.onclick = openBot;
      topActions.insertBefore(btn, topActions.firstChild);
    }

    const threadList = document.getElementById('threadList');
    if (threadList && !document.getElementById('vfxAiPinnedRow')) {
      const pin = document.createElement('div');
      pin.id = 'vfxAiPinnedRow';
      pin.className = 'vfx-ai-pin';
      pin.innerHTML = `
        <div class="vfx-ai-badge-ico">✦</div>
        <div class="vfx-ai-pin-meta">
          <strong>VFX सहायक <span class="vfx-ai-tag">AI</span></strong>
          <small>कहानी आइडिया, डायलॉग सुधार, प्रतियोगिता जानकारी या चैट</small>
        </div>
        <span style="color:var(--accent);font-weight:800">→</span>
      `;
      pin.onclick = openBot;
      threadList.parentNode.insertBefore(pin, threadList);
    }
  }

  function boot() {
    try {
      injectStyles();
      mountEntryPoints();
      if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', syncViewport);
        window.visualViewport.addEventListener('scroll', syncViewport);
      }
      window.openVfxAi = openBot;
    } catch (e) {
      console.warn('vfx-ai boot error:', e);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
