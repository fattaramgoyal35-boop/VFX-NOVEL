/* VFX NOVEL — Free Built-in AI Helper Bot (vfx-ai.js)
 * 100% Free | No API Key | No Billing | Zero Conflict with index.html
 * Matches Midnight & Paper themes + Android visualViewport keyboard-safe chat
 */
(() => {
  'use strict';

  if (window.__vfxAiBotLoaded) return;
  window.__vfxAiBotLoaded = true;

  const SUPABASE_URL = 'https://tdexmxocxygkghygtfct.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_4yRGNKQUwwoM5XXICv9CVw_PqUxhWpD';

  const botState = {
    sb: null,
    stories: [],
    storiesLoadedAt: 0,
    messages: [],
    open: false,
    ideaIdx: 0,
    titleIdx: 0,
    shayariIdx: 0
  };

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  // ---------- Built-in Creative Banks (Hindi) ----------
  const STORY_IDEAS = [
    { genre: 'रहस्य', text: 'एक पुरानी लाइब्रेरी में हर अमावस्या को एक नई किताब अपने-आप जुड़ जाती है, जिसमें शहर के किसी व्यक्ति के अगले दिन का सच लिखा होता है।' },
    { genre: 'प्रेम', text: 'रेलवे स्टेशन के एक खोए हुए फोन की आखिरी अनसुलझी कॉल दो अनजान लेखकों को एक ही अधूरी कहानी से जोड़ देती है।' },
    { genre: 'रोमांच', text: 'समुद्र के नीचे डूबे एक प्राचीन शहर का नक्शा एक नाविक के बेटे को मिलता है, लेकिन वही नक्शा तीन अलग-अलग दुश्मन जहाज़ों के पास भी है।' },
    { genre: 'फैंटेसी', text: 'एक ऐसा गाँव जहाँ लोग अपनी यादें मिट्टी के दीपों में भरकर रखते हैं—एक दिन किसी ने सारे दीप चुरा लिए।' },
    { genre: 'हास्य', text: 'एक सीधा-सादा टीचर गलती से शहर के सबसे बड़े सोशल मीडिया ट्रेंड का गुमनाम मीम क्रिएटर बन जाता है और घरवालों से सच छुपाते-छुपाते फँस जाता है।' },
    { genre: 'रहस्य', text: 'एक बंद हवेली के CCTV कैमरे में हर रात 2 बजे एक आदमी दिखता है, लेकिन पुलिस रिपोर्ट के मुताबिक वह कैमरा तीन साल से खराब था।' },
    { genre: 'उपन्यास', text: 'छोटे कस्बे की एक लड़की अपनी माँ की पुरानी डायरी के सहारे 25 साल पुराने एक परिवारिक राज़ की तह तक जाती है।' },
    { genre: 'प्रेम', text: 'दोनों एक ही किताब के पन्नों के बीच अपनी चिट्ठियाँ छोड़ते थे—दिक्कत बस इतनी थी कि वे दोनों एक-दूसरे को कभी सामने से नहीं मिले थे।' }
  ];

  const TITLE_TEMPLATES = {
    'रहस्य': ['अंतिम गवाह की डायरी', 'खामोश हवेली का सच', 'बंद कमरे की दस्तक', 'वह रात 2 बजे', 'छुपा हुआ नक्शा'],
    'प्रेम': ['अधूरी मुलाक़ात का सच', 'तुम्हारे नाम की बारिश', 'दो पन्नों के बीच', 'वो आखिरी चिट्ठी', 'चाँद और खामोशी'],
    'रोमांच': ['डूबे शहर का खज़ाना', 'तूफ़ान के उस पार', 'आखिरी सफ़र की ओर', 'रेगिस्तान का पहरेदार', 'खतरनाक मोड़'],
    'हास्य': ['पड़ोसी और मेरा प्लान', 'गजब का घोटाला', 'शादी में बवाल', 'ऑफिस वाला जासूस', 'कन्फ्यूज़न नंबर वन'],
    'फैंटेसी': ['यादों का द्वीप', 'चाँदी की तलवार', 'सितारों वाला जंगल', 'अमर दीप का रहस्य', 'समय के पार'],
    'कविता': ['खामोश अल्फ़ाज़', 'रात की स्याही', 'धूप और तन्हाई', 'मन के किनारे', 'टूटे ख्वाबों की किताब'],
    'उपन्यास': ['एक नई सुबह', 'मिट्टी की खुशबू', 'अपनी ही परछाईं', 'लकीरों से आगे', 'सफ़र जारी है']
  };

  const SHAYARI_BANK = [
    'कागज़ पर उतार दिए जो एहसास चुप थे,\nपढ़ने वाले ने कहा—ये कहानी मेरी जैसी क्यों है?',
    'भीड़ में रहकर भी लिखने वाले तन्हा होते हैं,\nइनकी दोस्ती अक्षरों और रातों से होती है।',
    'हर अधूरी कहानी में एक पूरा सच छुपा होता है,\nबस सही पाठक के मिलने का इंतज़ार होता है।',
    'खामोशी भी बोलती है जब कलम साथ देती है,\nएक अच्छी पंक्ति पूरी रात बदल देती है।'
  ];

  const QUICK_CHIPS = [
    { label: '📖 कहानी सुझाओ', prompt: 'कोई अच्छी कहानी सुझाओ' },
    { label: '💡 कहानी आइडिया', prompt: 'नया कहानी आइडिया दो' },
    { label: '✨ टाइटल बताओ', prompt: 'कहानी के लिए टाइटल बताओ' },
    { label: '✍️ कैसे लिखें?', prompt: 'कहानी कैसे लिखें और पब्लिश करें?' },
    { label: '💰 मोनेटाइजेशन', prompt: 'मोनेटाइजेशन के नियम क्या हैं?' },
    { label: '🌙 शायरी स्टेटस', prompt: 'स्टेटस के लिए शायरी दो' }
  ];

  // ---------- Inject Clean Theme-Matched CSS ----------
  function injectStyles() {
    if (document.getElementById('vfx-ai-style')) return;
    const style = document.createElement('style');
    style.id = 'vfx-ai-style';
    style.textContent = `
      .vfx-ai-pin{
        display:flex;align-items:center;gap:12px;
        padding:12px 12px;margin:0 0 10px;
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
        position:fixed;inset:0;z-index:60;display:none;flex-direction:column;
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
        display:flex;flex-direction:column;gap:10px;overscroll-behavior:contain;
      }
      .vfx-ai-msg{
        max-width:86%;width:fit-content;padding:9px 12px;
        border-radius:10px;font-size:13.5px;line-height:1.55;
        white-space:pre-wrap;overflow-wrap:anywhere;
        border:1px solid var(--line);background:var(--panel);color:var(--text);
      }
      .vfx-ai-msg.user{
        align-self:flex-end;background:var(--panel2);
        border-color:var(--accent);color:var(--accent2);
      }
      .vfx-ai-msg.bot{align-self:flex-start}
      .vfx-ai-msg .vfx-ai-actions{
        display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;
      }
      .vfx-ai-act-btn{
        border:1px solid var(--accent);background:transparent;color:var(--accent2);
        border-radius:8px;padding:5px 9px;font-size:11.5px;font-weight:600;cursor:pointer;
      }
      .vfx-ai-act-btn:hover{background:var(--panel2)}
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
    `;
    document.head.appendChild(style);
  }

  // ---------- Safe Supabase Public Reader ----------
  function ensureSb() {
    if (botState.sb) return botState.sb;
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

  async function fetchPublishedStories() {
    const now = Date.now();
    if (botState.stories.length && (now - botState.storiesLoadedAt) < 120000) {
      return botState.stories;
    }
    const client = ensureSb();
    if (!client) return botState.stories;
    try {
      const { data, error } = await client
        .from('stories')
        .select('id, title, pen_name, genre, synopsis, views')
        .eq('status', 'published')
        .or('is_hidden.is.null,is_hidden.eq.false')
        .order('views', { ascending: false })
        .limit(40);
      if (!error && Array.isArray(data)) {
        botState.stories = data;
        botState.storiesLoadedAt = now;
      }
    } catch (e) {
      console.warn('vfx-ai stories load skipped:', e);
    }
    return botState.stories;
  }

  // ---------- App Navigation Bridge ----------
  function triggerPage(pageName) {
    closeBot();
    const btn = document.querySelector(`.navitem[data-page="${pageName}"]`);
    if (btn) btn.click();
  }

  function triggerSelector(sel) {
    closeBot();
    const el = document.querySelector(sel);
    if (el) el.click();
  }

  function openStoryById(id, title) {
    closeBot();
    const readNav = document.querySelector('.navitem[data-page="read"]');
    if (readNav) readNav.click();
    setTimeout(() => {
      const safeId = (window.CSS && typeof CSS.escape === 'function')
        ? CSS.escape(String(id))
        : String(id).replace(/"/g, '\\"');
      const card = document.querySelector(`#storyGrid [data-story="${safeId}"]`);
      if (card) {
        card.click();
      } else {
        const search = document.getElementById('searchInput');
        if (search && title) {
          search.value = title;
          search.dispatchEvent(new Event('input', { bubbles: true }));
          const filtered = document.querySelector(`#storyGrid [data-story="${safeId}"]`);
          if (filtered) filtered.click();
        }
      }
    }, 150);
  }

  // ---------- Smart Free Reply Engine ----------
  function pick(arr, key) {
    const idx = botState[key] % arr.length;
    botState[key] = idx + 1;
    return arr[idx];
  }

  function detectGenre(q) {
    const genres = ['रहस्य', 'प्रेम', 'रोमांच', 'हास्य', 'कविता', 'फैंटेसी', 'उपन्यास'];
    for (const g of genres) {
      if (q.includes(g)) return g;
    }
    if (/love|romance|रोमांटिक|प्यार|इश्क/.test(q)) return 'प्रेम';
    if (/mystery|thriller|सस्पेंस|थ्रिलर|मर्डर|जासूस/.test(q)) return 'रहस्य';
    if (/comedy|funny|रोस्ट|मज़ाक|मजाक|व्यंग्य/.test(q)) return 'हास्य';
    if (/fantasy|magic|जादू|कल्पना/.test(q)) return 'फैंटेसी';
    if (/poem|shayari|गज़ल|गजल|शायरी/.test(q)) return 'कविता';
    if (/adventure|युद्ध|खज़ाना|खजाना/.test(q)) return 'रोमांच';
    if (/novel|नोवेल|धारावाहिक/.test(q)) return 'उपन्यास';
    return null;
  }

  async function buildBotReply(rawQuery) {
    const q = String(rawQuery || '').trim().toLowerCase();

    // 1. Greeting
    if (/^(hi|hello|hey|namaste|नमस्ते|हाय|हेलो|सलाम|राम राम|pranam)/i.test(q)) {
      return {
        text: 'नमस्ते! मैं VFX सहायक हूँ — आपके VFX NOVEL का 24×7 मुफ़्त सहायक।\nआप मुझसे पूछ सकते हैं:\n• किसी भी विधा की कहानी खोजने के लिए\n• नई कहानी का आइडिया, टाइटल या सिनॉप्सिस\n• लिखने, फ़ोटो अपलोड या मोनेटाइजेशन के नियम'
      };
    }

    // 2. Monetization / Earnings / Views / Followers
    if (/monetiz|मोनेटाइज|कमाई|earn|पैस|व्यूज|व्यूज़|view|follower|फ़ॉलोअर|फॉलोवर/.test(q)) {
      return {
        text: 'VFX NOVEL मोनेटाइजेशन नियम:\n• पिछले 28 दिनों में 2,000 व्यूज़ पूरे हों\n• कम-से-कम 100 फ़ॉलोअर्स हों\n• Profile → मोनेटाइजेशन बटन दबाकर आप अपनी लाइव प्रोग्रेस देख सकते हैं और पात्र होने पर आवेदन भेज सकते हैं।',
        actions: [{ label: 'मोनेटाइजेशन खोलें', run: () => triggerSelector('[data-goto="earnings"]') }]
      };
    }

    // 3. Writing / Studio / Draft / Publish / Chapter
    if (/लिख|write|studio|स्टूडियो|ड्राफ्ट|draft|पब्लिश|publish|भाग|chapter|ऑटो/.test(q)) {
      return {
        text: 'कहानी लिखने और पब्लिश करने का आसान तरीका:\n1. नीचे "+ Write" बटन दबाएँ।\n2. पहले स्टेप में शीर्षक, विधा, कवर फ़ोटो और सिनॉप्सिस भरें (लेखक नाम अपने-आप आ जाएगा)।\n3. दूसरे स्टेप में "＋ नया भाग लिखें" दबाएँ—फुल-स्क्रीन पेज पर हर 5 सेकंड में ऑटो-सेव होगा।\n4. हर भाग को अलग-अलग ड्राफ्ट या पब्लिश कर सकते हैं।',
        actions: [
          { label: '＋ Write खोलें', run: () => triggerPage('write') },
          { label: 'Studio देखें', run: () => triggerPage('studio') }
        ]
      };
    }

    // 4. Profile Photo / Avatar / Cover Photo
    if (/photo|फ़ोटो|फोटो|avatar|अवतार|dp|डीपी|cover|कवर/.test(q)) {
      return {
        text: 'फ़ोटो कैसे लगाएँ:\n• प्रोफ़ाइल फ़ोटो: ऊपर ⚙ Settings में जाएँ → प्रोफ़ाइल फ़ोटो (JPG, PNG, WebP, अधिकतम 3 MB) चुनकर "फ़ोटो अपलोड करें" दबाएँ।\n• कहानी का कवर फ़ोटो: "+ Write" के पहले स्टेप में "कवर फ़ोटो" से चुनें (अधिकतम 5 MB)।',
        actions: [{ label: '⚙ Settings खोलें', run: () => triggerSelector('#settingsBtn') }]
      };
    }

    // 5. Status / Shayari
    if (/status|स्टेटस|shayari|शायरी|कोट्स|quote|दोहा/.test(q)) {
      const sh = pick(SHAYARI_BANK, 'shayariIdx');
      return {
        text: `आपके 24-घंटे के स्टेटस के लिए एक पंक्ति:\n\n"${sh}"\n\n(इसे कॉपी करके Chat → ＋ स्टेटस में लगा सकते हैं!)`,
        actions: [{ label: '＋ स्टेटस लगाएँ', run: () => { triggerPage('chat'); setTimeout(() => document.getElementById('addStatusBtn')?.click(), 180); } }]
      };
    }

    // 6. Push Notifications / Theme / Login
    if (/push|notification|नोटिफिकेशन|सूचना|theme|थीम|paper|midnight|dark|login|लॉगिन|logout/.test(q)) {
      return {
        text: 'Settings से जुड़ी मुख्य सुविधाएँ:\n• Google Login / Logout\n• दिखावट थीम: Midnight (डार्क) और Paper (लाइट)\n• Push Notifications: नए संदेश व गतिविधियों की सूचनाएँ पाने के लिए अनुमति चालू करें।',
        actions: [{ label: '⚙ Settings खोलें', run: () => triggerSelector('#settingsBtn') }]
      };
    }

    // 7. Story Idea Generator
    if (/idea|आइडिया|कथा|प्लॉट|plot|topic|टॉपिक|सुझाव लिखने/.test(q)) {
      const g = detectGenre(q);
      const filtered = g ? STORY_IDEAS.filter(i => i.genre === g) : STORY_IDEAS;
      const item = filtered.length ? filtered[botState.ideaIdx++ % filtered.length] : pick(STORY_IDEAS, 'ideaIdx');
      return {
        text: `💡 नई कहानी का आइडिया (${item.genre}):\n\n${item.text}\n\nदूसरा आइडिया चाहिए तो फिर से "आइडिया" लिखें।`,
        actions: [
          { label: '💡 दूसरा आइडिया', run: () => submitQuery('नया कहानी आइडिया दो') },
          { label: '＋ लिखना शुरू करें', run: () => triggerPage('write') }
        ]
      };
    }

    // 8. Title & Synopsis Helper
    if (/title|टाइटल|शीर्षक|synopsis|सिनॉप्सिस|नाम सुझा/.test(q)) {
      const g = detectGenre(q) || 'उपन्यास';
      const list = TITLE_TEMPLATES[g] || TITLE_TEMPLATES['उपन्यास'];
      const start = botState.titleIdx % list.length;
      botState.titleIdx += 3;
      const picked = [0, 1, 2].map(i => `${i + 1}. ${list[(start + i) % list.length]}`).join('\n');
      return {
        text: `✨ ${g} के लिए कुछ शीर्षक सुझाव:\n${picked}\n\nसिनॉप्सिस फ़ॉर्मूला:\n"एक [मुख्य पात्र] की ज़िंदगी तब बदल जाती है जब [बड़ा मोड़] आता है। क्या वह [लक्ष्य/सच] तक पहुँच पाएगा?"`,
        actions: [{ label: '＋ Write खोलें', run: () => triggerPage('write') }]
      };
    }

    // 9. Story Recommendation / Search from live Supabase stories
    if (/कहानी|पढ़|सुझा|recommend|story|novel|उपन्यास|खोज|बेस्ट|अच्छी|लोकप्रिय/.test(q) || detectGenre(q)) {
      const all = await fetchPublishedStories();
      const g = detectGenre(q);
      let hits = all;
      if (g) {
        hits = all.filter(s => (s.genre || '').includes(g));
      }
      const words = q.replace(/कहानी|सुझाओ|बताओ|कोई|अच्छी|पढ़नी|पढ़ना|मुझे|दिखाओ|story|recommend/g, '').trim();
      if (!g && words.length >= 2) {
        const kwHits = all.filter(s => (`${s.title || ''} ${s.pen_name || ''} ${s.synopsis || ''}`).toLowerCase().includes(words));
        if (kwHits.length) hits = kwHits;
      }
      const top = hits.slice(0, 4);
      if (!top.length) {
        return {
          text: g
            ? `अभी "${g}" विधा में कोई प्रकाशित कहानी नहीं मिली। आप Read सेक्शन में सभी कहानियाँ देख सकते हैं या खुद इस विषय पर पहली कहानी लिख सकते हैं!`
            : 'अभी कोई प्रकाशित कहानी लोड नहीं हुई है। Read सेक्शन पर जाकर देखें।',
          actions: [
            { label: 'Read खोलें', run: () => triggerPage('read') },
            { label: '＋ कहानी लिखें', run: () => triggerPage('write') }
          ]
        };
      }
      const lines = top.map((s, i) => `${i + 1}. ${s.title} — ${s.pen_name || 'लेखक'} (${s.genre || 'अन्य'})`).join('\n');
      return {
        text: `${g ? `"${g}" विधा की ` : ''}कुछ बेहतरीन कहानियाँ:\n\n${lines}`,
        actions: top.map(s => ({
          label: `📖 ${String(s.title).slice(0, 18)}`,
          run: () => openStoryById(s.id, s.title)
        }))
      };
    }

    // 9.5 Follow / Comment / Chat / Author Profile
    if (/follow|फ़ॉलो|फॉलो|comment|कमेंट|टिप्पणी|chat|चैट|संदेश|share|शेयर|प्रोफ़ाइल|profile/.test(q)) {
      return {
        text: 'समुदाय और प्रोफ़ाइल फ़ीचर्स:\n• किसी भी कहानी में लेखक के नाम पर टैप करके उनकी पब्लिक प्रोफ़ाइल और सारी रचनाएँ देख सकते हैं।\n• रीडर में Like, Follow, Share और Comments/Reply के बटन हैं।\n• Chat में लाइव संदेश भेज सकते हैं और ऊपर 24-घंटे का शायरी स्टेटस लगा सकते हैं।',
        actions: [
          { label: 'Chat खोलें', run: () => triggerPage('chat') },
          { label: 'Profile देखें', run: () => triggerPage('profile') }
        ]
      };
    }

    // 10. Help / Thanks
    if (/thank|धन्यवाद|शुक्रिया|ok|ठीक|बढ़िया|मस्त/.test(q)) {
      return { text: 'आपका स्वागत है! लेखन या पढ़ने से जुड़ी कोई भी मदद चाहिए तो बेझिझक पूछें।' };
    }

    return {
      text: 'मैं यह सब तुरंत कर सकता हूँ:\n• किसी भी विधा की कहानी सुझाना (जैसे "रहस्य कहानी सुझाओ")\n• नए लेखन आइडिया व शीर्षक देना\n• ड्राफ्ट, पब्लिश, कवर/प्रोफ़ाइल फ़ोटो और मोनेटाइजेशन के नियम बताना\n• स्टेटस के लिए शायरी देना\n\nनीचे किसी भी शॉर्टकट बटन पर टैप करें या अपना सवाल सीधे लिखें।'
    };
  }

  // ---------- UI Rendering ----------
  function appendMessage(role, text, actions) {
    botState.messages.push({ role, text, actions: actions || [] });
    const log = document.getElementById('vfxAiLog');
    if (!log) return;
    const div = document.createElement('div');
    div.className = 'vfx-ai-msg ' + role;
    div.textContent = text;
    if (actions && actions.length) {
      const bar = document.createElement('div');
      bar.className = 'vfx-ai-actions';
      actions.forEach(a => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'vfx-ai-act-btn';
        b.textContent = a.label;
        b.onclick = () => { try { a.run(); } catch (e) { console.warn(e); } };
        bar.appendChild(b);
      });
      div.appendChild(bar);
    }
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
  }

  async function submitQuery(raw) {
    const text = String(raw || '').trim();
    if (!text) return;
    const inp = document.getElementById('vfxAiInput');
    if (inp) inp.value = '';
    appendMessage('user', text);
    const reply = await buildBotReply(text);
    appendMessage('bot', reply.text, reply.actions);
  }

  function openBot() {
    ensureOverlay();
    const ov = document.getElementById('vfxAiOverlay');
    if (!ov) return;
    ov.classList.add('open');
    botState.open = true;
    const bnav = document.getElementById('bottomNav');
    if (bnav) bnav.classList.add('hidden');
    if (!botState.messages.length) {
      appendMessage('bot', 'नमस्ते! मैं VFX सहायक हूँ (100% मुफ़्त)।\nमैं लेखकों और पाठकों दोनों की मदद करता हूँ — कहानी खोजना, आइडिया/टाइटल देना, और ऐप की हर जानकारी।\nबताइए, क्या मदद करूँ?');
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
    botState.messages = [];
    const log = document.getElementById('vfxAiLog');
    if (log) log.innerHTML = '';
    appendMessage('bot', 'चैट साफ़ हो गई। अब क्या पूछना चाहते हैं?');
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
          <b>VFX सहायक <span class="vfx-ai-tag">FREE</span></b>
          <small>24×7 लेखक व पाठक सहायता</small>
        </div>
        <button type="button" class="btn sm" id="vfxAiClear" title="साफ़ करें">साफ़</button>
      </header>
      <div class="vfx-ai-log" id="vfxAiLog"></div>
      <div class="vfx-ai-chips" id="vfxAiChips"></div>
      <form class="vfx-ai-form" id="vfxAiForm">
        <input id="vfxAiInput" placeholder="कहानी, आइडिया या ऐप से जुड़ा सवाल पूछें…" autocomplete="off">
        <button type="submit" class="vfx-ai-send">भेजें</button>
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
    // 1. Subtle icon button in Top Header (accessible from every page, zero overlap)
    const topActions = document.querySelector('.top-actions');
    if (topActions && !document.getElementById('vfxAiTopBtn')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'vfxAiTopBtn';
      btn.className = 'iconbtn';
      btn.setAttribute('aria-label', 'VFX सहायक');
      btn.title = 'VFX सहायक (मुफ़्त AI बोट)';
      btn.textContent = '✦';
      btn.style.color = 'var(--accent)';
      btn.onclick = openBot;
      topActions.insertBefore(btn, topActions.firstChild);
    }

    // 2. Pinned row at top of Chat page (outside #threadList so reloads never wipe it)
    const threadList = document.getElementById('threadList');
    if (threadList && !document.getElementById('vfxAiPinnedRow')) {
      const pin = document.createElement('div');
      pin.id = 'vfxAiPinnedRow';
      pin.className = 'vfx-ai-pin';
      pin.innerHTML = `
        <div class="vfx-ai-badge-ico">✦</div>
        <div class="vfx-ai-pin-meta">
          <strong>VFX सहायक <span class="vfx-ai-tag">24×7 FREE</span></strong>
          <small>कहानी खोजें, आइडिया लें या ऐप की मदद पूछें</small>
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
