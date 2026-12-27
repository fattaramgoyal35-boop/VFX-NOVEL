/* =====================================================================
   VFX NOVEL — INSTAGRAM-STYLE TEXT BUBBLE REELS (vfx-reels.js)
   Features:
   - Text-only Bubble Reels (No photo/video upload)
   - Instagram UI: Trending/Latest/Saved tabs, Right-side thumb actions,
     Double-tap ❤️ animation, Tap-to-mute, Comments drawer, Save/Bookmark,
     Download Quote Card (PNG), Rotating Music Disc
   - 10 Free Built-in Background Music Tracks (Hybrid MP3 + Web Audio Synth)
   - Admin Global Pin (heeraramgoyal54@gmail.com) for official announcements
   - Auto-sizing mobile-safe bubble text & 14 ornate mood bubble themes with live preview & floating particles
   - Preserves Profile Reels, Chat Reel Cards, Studio Button & Views Badge
   ===================================================================== */
(() => {
  'use strict';

  const SUPABASE_URL = 'https://tdexmxocxygkghygtfct.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_4yRGNKQUwwoM5XXICv9CVw_PqUxhWpD';
  const ADMIN_EMAIL = 'heeraramgoyal54@gmail.com';
  const SAVED_STORAGE_KEY = 'vfx_saved_reels_v1';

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

  function getSavedIds() {
    try {
      const raw = localStorage.getItem(SAVED_STORAGE_KEY);
      const arr = JSON.parse(raw || '[]');
      return new Set(Array.isArray(arr) ? arr.map(String) : []);
    } catch (_) {
      return new Set();
    }
  }

  function setSavedIds(set) {
    try {
      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify([...set]));
    } catch (_) {}
  }

  function getBubbleFontSize(text) {
    const len = String(text || '').length;
    if (len <= 90) return '22px';
    if (len <= 180) return '19px';
    if (len <= 320) return '16.5px';
    return '15px';
  }

  // -------------------- 14 MOOD BUBBLE DESIGNS --------------------
  const BUBBLE_MOODS = {
    gold:       { label: '✨ शाही गोल्ड',         fx: ['✨','✦','✧','✨'], deco: '✦', palettes: ['#3c2810','#b88635','#fff8e7','#f6d483'] },
    love:       { label: '💘 इश्क़ और मोहब्बत',   fx: ['❤️','💕','✨','💖'], deco: '♥', palettes: ['#4a1c2b','#b86b77','#fff5f7','#ffb6c1'] },
    sad:        { label: '🌧️ दर्द और तन्हाई',     fx: ['💧','🌧️','✦','💧'], deco: '💧', palettes: ['#11182c','#334155','#e2e8f0','#94a3b8'] },
    fire:       { label: '🔥 जोश और जुनून',      fx: ['🔥','✨','⚡','🔥'], deco: '🔥', palettes: ['#3b0d0c','#b93815','#fff7ed','#fdba74'] },
    midnight:   { label: '🌙 आधी रात की शायरी',   fx: ['🌙','✦','⭐','✧'], deco: '☽', palettes: ['#090f26','#273363','#f1f5f9','#93c5fd'] },
    royal:      { label: '👑 राजसी / ऐतिहासिक',   fx: ['👑','✨','✦','✨'], deco: '♛', palettes: ['#230c3a','#6d28a8','#faf5ff','#e9d5ff'] },
    devotional: { label: '🕉️ भक्ति और शांति',    fx: ['🪷','✨','🕉️','✨'], deco: '🪷', palettes: ['#4a1f06','#c26a19','#fffbeb','#fde68a'] },
    mystery:    { label: '🕵️ रहस्य और थ्रिलर',   fx: ['✦','👁️','✧','✦'], deco: '◈', palettes: ['#041416','#0f3d3e','#e6fffa','#5eead4'] },
    funny:      { label: '😂 हँसी-मज़ाक',         fx: ['😄','⭐','✨','😂'], deco: '★', palettes: ['#3d1345','#c84b6b','#fffbeb','#fde047'] },
    paper:      { label: '📜 पुरानी डायरी',       fx: ['✒️','✦','✧','✒️'], deco: '❦', palettes: ['#f5e6cc','#cbb086','#3b2a17','#78542a'] },
    emerald:    { label: '🌿 सुकून और प्रकृति',    fx: ['🍃','✨','🌿','✧'], deco: '❧', palettes: ['#06261f','#1d6f5a','#ecfdf5','#6ee7b7'] },
    sunset:     { label: '🌅 शाम-ए-इश्क़',        fx: ['✨','🌅','✦','✨'], deco: '☀', palettes: ['#3d1330','#c75c4a','#fff7ed','#fed7aa'] },
    neon:       { label: '⚡ साइबर नियॉन',        fx: ['⚡','✦','✧','⚡'], deco: '⚡', palettes: ['#090914','#1b1038','#f0f9ff','#38bdf8'] },
    rose:       { label: '🌹 गुलाबी एहसास',       fx: ['🌸','✨','🌹','✧'], deco: '✿', palettes: ['#4d1a31','#b85478','#fff1f2','#fbcfe8'] }
  };

  function renderBubbleParticles(themeKey) {
    const m = BUBBLE_MOODS[themeKey] || BUBBLE_MOODS.gold;
    const [p1, p2, p3, p4] = m.fx;
    return `
      <span class="reel-corner tl"></span>
      <span class="reel-corner tr"></span>
      <span class="reel-corner bl"></span>
      <span class="reel-corner br"></span>
      <span class="reel-fx fx1">${p1}</span>
      <span class="reel-fx fx2">${p2}</span>
      <span class="reel-fx fx3">${p3}</span>
      <span class="reel-fx fx4">${p4}</span>
    `;
  }


  // -------------------- 1. CSS --------------------
  const style = document.createElement('style');
  style.id = 'vfx-reels-ig-style';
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

    /* 14 Mood Bubble Themes */
    .themegold{background:radial-gradient(circle at 20% 15%,rgba(253,224,138,.28),transparent 52%),linear-gradient(145deg,#2e1e0d,#7c5722 52%,#cfa14d);color:#fff9ec;box-shadow:0 22px 60px rgba(216,180,106,.28)!important}
    .themelove{background:radial-gradient(circle at 80% 20%,rgba(255,182,193,.36),transparent 50%),linear-gradient(145deg,#3e1624,#8a3b4e 52%,#cf838d);color:#fff6f8;box-shadow:0 22px 60px rgba(244,114,182,.32)!important}
    .themesad{background:radial-gradient(circle at 50% 0%,rgba(148,163,184,.22),transparent 55%),linear-gradient(160deg,#0c1222,#1e293b 58%,#334155);color:#e2e8f0;box-shadow:0 22px 60px rgba(100,116,139,.25)!important}
    .themefire{background:radial-gradient(circle at 50% 85%,rgba(251,146,60,.36),transparent 55%),linear-gradient(145deg,#2a0808,#8c1d18 52%,#d95f18);color:#fff7ed;box-shadow:0 22px 60px rgba(234,88,12,.34)!important}
    .thememidnight{background:radial-gradient(circle at 80% 15%,rgba(147,197,253,.24),transparent 50%),linear-gradient(145deg,#070c1f,#17244d 56%,#2d3e78);color:#f1f5f9;box-shadow:0 22px 60px rgba(59,130,246,.28)!important}
    .themeroyal{background:radial-gradient(circle at 25% 15%,rgba(233,213,255,.26),transparent 50%),linear-gradient(145deg,#1d0a33,#531d87 55%,#9344b8);color:#faf5ff;box-shadow:0 22px 60px rgba(168,85,247,.32)!important}
    .themedevotional{background:radial-gradient(circle at 50% 20%,rgba(253,230,138,.34),transparent 52%),linear-gradient(145deg,#3b1704,#9a440c 55%,#d98324);color:#fffbeb;box-shadow:0 22px 60px rgba(245,158,11,.32)!important}
    .thememystery{background:radial-gradient(circle at 50% 50%,rgba(45,212,191,.18),transparent 60%),linear-gradient(145deg,#030e10,#0b2e30 56%,#134e4a);color:#e6fffa;box-shadow:0 22px 60px rgba(20,184,166,.26)!important}
    .themefunny{background:radial-gradient(circle at 18% 18%,rgba(253,224,71,.28),transparent 48%),linear-gradient(135deg,#3b1247,#9f2b68 52%,#e06d53);color:#fffdf5;box-shadow:0 22px 60px rgba(236,72,153,.3)!important}
    .themepaper{background:radial-gradient(circle at 50% 30%,rgba(255,255,255,.45),transparent 65%),linear-gradient(145deg,#f6ebd6,#e2cba4 60%,#c9aa7c);color:#382612!important;box-shadow:0 22px 55px rgba(201,170,124,.28)!important}
    .themeemerald{background:radial-gradient(circle at 80% 20%,rgba(110,231,183,.24),transparent 52%),linear-gradient(145deg,#05211a,#105242 56%,#27856b);color:#ecfdf5;box-shadow:0 22px 60px rgba(16,185,129,.28)!important}
    .themesunset{background:radial-gradient(circle at 50% 85%,rgba(254,215,170,.32),transparent 55%),linear-gradient(145deg,#38112d,#9c3542 52%,#df8956);color:#fff8f1;box-shadow:0 22px 60px rgba(249,115,22,.3)!important}
    .themeneon{background:radial-gradient(circle at 20% 20%,rgba(56,189,248,.22),transparent 45%),radial-gradient(circle at 85% 80%,rgba(232,121,249,.22),transparent 45%),linear-gradient(145deg,#070712,#121029 55%,#1f1138);color:#f0f9ff;border-color:rgba(56,189,248,.55)!important;box-shadow:0 0 38px rgba(56,189,248,.26),0 22px 55px rgba(192,38,211,.22)!important}
    .themerose{background:radial-gradient(circle at 25% 20%,rgba(251,207,232,.3),transparent 50%),linear-gradient(145deg,#45172c,#91385b 55%,#cf7292);color:#fff1f2;box-shadow:0 22px 60px rgba(244,63,94,.28)!important}
    .themeink{background:linear-gradient(145deg,#090b12,#1c2135 60%,#2c2745);color:#f0eef8}

    /* Fullscreen Instagram Reels View */
    .reelsview{
      position:fixed;inset:0;background:#07080d;z-index:45;display:none;flex-direction:column;
    }
    .reelsview.open{display:flex}
    .reels-top{
      position:absolute;top:0;left:0;right:0;z-index:8;display:flex;
      justify-content:space-between;align-items:center;gap:8px;
      padding:calc(10px + env(safe-area-inset-top)) 12px 12px;
      background:linear-gradient(to bottom,rgba(0,0,0,.82),rgba(0,0,0,.25) 75%,transparent);
    }
    .reels-feed-tabs{
      display:flex;align-items:center;gap:4px;background:rgba(255,255,255,.08);
      border:1px solid rgba(255,255,255,.12);border-radius:999px;padding:3px;
      backdrop-filter:blur(10px);
    }
    .reels-feed-tab{
      border:0;background:transparent;color:rgba(255,255,255,.72);
      padding:5px 10px;border-radius:999px;font-size:11.5px;font-weight:700;cursor:pointer;
      transition:.2s;white-space:nowrap;
    }
    .reels-feed-tab.active{
      background:var(--accent,#d8b46a);color:#1a140a;
    }
    .reels-track{
      flex:1;overflow-y:auto;scroll-snap-type:y mandatory;overscroll-behavior:contain;
      scrollbar-width:none;
    }
    .reels-track::-webkit-scrollbar{display:none}
    .reel-slide{
      height:100dvh;width:100%;scroll-snap-align:start;scroll-snap-stop:always;
      display:flex;align-items:center;justify-content:center;
      padding:72px 72px 136px 18px;position:relative;user-select:none;
      -webkit-tap-highlight-color:transparent;
    }
    .reel-bubble{
      width:min(480px,100%);min-height:270px;max-height:calc(100dvh - 220px);
      overflow-y:auto;border-radius:28px;padding:42px 26px 32px;
      display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;
      font-family:Georgia,"Noto Serif Devanagari",serif;line-height:1.78;
      white-space:pre-wrap;box-shadow:0 24px 65px rgba(0,0,0,.55);
      border:1.5px solid rgba(255,255,255,.26);word-break:break-word;position:relative;
      backdrop-filter:blur(12px);
    }
    .reel-bubble::before{
      content:"";position:absolute;inset:10px;border-radius:20px;
      border:1px solid rgba(255,255,255,.24);pointer-events:none;z-index:0;
    }
    .themepaper.reel-bubble::before{border-color:rgba(90,62,27,.28)}
    .reel-corner{
      position:absolute;width:18px;height:18px;pointer-events:none;z-index:1;
      border-color:rgba(255,244,214,.62);border-style:solid;border-width:0;
    }
    .themepaper .reel-corner{border-color:rgba(90,62,27,.55)}
    .reel-corner.tl{top:10px;left:10px;border-top-width:2.5px;border-left-width:2.5px;border-top-left-radius:12px}
    .reel-corner.tr{top:10px;right:10px;border-top-width:2.5px;border-right-width:2.5px;border-top-right-radius:12px}
    .reel-corner.bl{bottom:10px;left:10px;border-bottom-width:2.5px;border-left-width:2.5px;border-bottom-left-radius:12px}
    .reel-corner.br{bottom:10px;right:10px;border-bottom-width:2.5px;border-right-width:2.5px;border-bottom-right-radius:12px}

    .reel-fx{
      position:absolute;pointer-events:none;z-index:1;opacity:.68;
      filter:drop-shadow(0 2px 8px rgba(0,0,0,.35));
      animation:vfxFloatMood 4.6s ease-in-out infinite;
    }
    .reel-fx.fx1{top:18px;right:22px;font-size:18px;animation-delay:0s}
    .reel-fx.fx2{top:34%;left:16px;font-size:13px;opacity:.5;animation-delay:1.1s}
    .reel-fx.fx3{bottom:20px;left:22px;font-size:17px;animation-delay:2.2s}
    .reel-fx.fx4{bottom:26%;right:18px;font-size:14px;opacity:.52;animation-delay:3.1s}
    @keyframes vfxFloatMood{
      0%,100%{transform:translateY(0) scale(1)}
      50%{transform:translateY(-7px) scale(1.1)}
    }

    .reel-qmark{
      font-family:Georgia,serif;font-size:40px;line-height:.7;opacity:.5;
      pointer-events:none;user-select:none;position:relative;z-index:2;
    }
    .reel-qmark.open{margin-bottom:8px}
    .reel-qmark.close{margin-top:10px;font-size:32px}
    .reel-bubble-quote{
      width:100%;position:relative;z-index:2;text-shadow:0 2px 12px rgba(0,0,0,.22);
    }
    .themepaper .reel-bubble-quote{text-shadow:none}
    .reel-bubble-divider{
      display:flex;align-items:center;justify-content:center;gap:8px;
      width:110px;margin:14px auto 6px;opacity:.7;position:relative;z-index:2;font-size:11px;
    }
    .reel-bubble-divider::before,.reel-bubble-divider::after{
      content:"";flex:1;height:1px;background:currentColor;opacity:.45;
    }
    .reel-bubble-sign{
      font-family:Inter,sans-serif;font-size:11.5px;letter-spacing:.7px;
      opacity:.88;font-weight:700;position:relative;z-index:2;
    }

    /* Live Mood Picker & Preview inside Create Modal */
    .vfx-mood-preview{
      min-height:115px;border-radius:20px;padding:18px 16px;margin-bottom:10px;
      display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;
      font-family:Georgia,"Noto Serif Devanagari",serif;font-size:14px;line-height:1.55;
      border:1px solid rgba(255,255,255,.22);position:relative;overflow:hidden;
    }
    .vfx-mood-grid{
      display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;
      max-height:165px;overflow-y:auto;padding:2px;
    }
    .vfx-mood-chip{
      border:1.5px solid rgba(255,255,255,.16);border-radius:12px;padding:8px 10px;
      font-size:12px;font-weight:700;cursor:pointer;text-align:left;
      display:flex;align-items:center;gap:6px;transition:transform .12s,border-color .15s;
    }
    .vfx-mood-chip:active{transform:scale(.97)}
    .vfx-mood-chip.active{border-color:#fde68a!important;box-shadow:0 0 0 2px rgba(253,230,138,.45)}
    .reel-pin-tag{
      position:absolute;top:11px;left:13px;font-size:10.5px;font-weight:800;
      background:rgba(0,0,0,.42);color:#fde68a;padding:3px 9px;border-radius:99px;
      font-family:Inter,sans-serif;border:1px solid rgba(253,230,138,.35);
    }
    .reel-pin-tag.admin{
      background:linear-gradient(135deg,#b45309,#d97706);color:#fff;border-color:#fde68a;
    }

    /* Double-Tap Heart & Tap Indicator */
    .reel-heart-burst{
      position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(.4);
      font-size:84px;pointer-events:none;z-index:9;opacity:0;
      filter:drop-shadow(0 8px 25px rgba(239,68,68,.65));
      animation:igHeartPop .75s ease forwards;
    }
    @keyframes igHeartPop{
      0%{opacity:0;transform:translate(-50%,-50%) scale(.35)}
      25%{opacity:1;transform:translate(-50%,-50%) scale(1.18)}
      55%{opacity:1;transform:translate(-50%,-50%) scale(.96)}
      100%{opacity:0;transform:translate(-50%,-62%) scale(1.3)}
    }
    .reel-center-pill{
      position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);
      background:rgba(0,0,0,.68);color:#fff;padding:12px 18px;border-radius:999px;
      font-size:18px;pointer-events:none;z-index:9;animation:fadeCenterPill .7s ease forwards;
    }
    @keyframes fadeCenterPill{
      0%{opacity:0;transform:translate(-50%,-50%) scale(.85)}
      25%{opacity:1;transform:translate(-50%,-50%) scale(1)}
      100%{opacity:0;transform:translate(-50%,-50%) scale(1.05)}
    }

    /* Right-side Instagram Action Rail */
    .reel-rail{
      position:absolute;right:10px;bottom:calc(24px + env(safe-area-inset-bottom));z-index:6;
      display:flex;flex-direction:column;align-items:center;gap:14px;
    }
    .reel-rail-btn{
      background:transparent;border:0;color:#fff;display:flex;flex-direction:column;
      align-items:center;gap:3px;padding:0;cursor:pointer;text-shadow:0 2px 8px rgba(0,0,0,.7);
    }
    .reel-rail-ico{
      width:44px;height:44px;border-radius:50%;display:grid;place-items:center;
      background:rgba(20,22,34,.58);border:1px solid rgba(255,255,255,.16);
      backdrop-filter:blur(8px);font-size:20px;transition:transform .15s ease,background .15s ease;
    }
    .reel-rail-btn:active .reel-rail-ico{transform:scale(.88)}
    .reel-rail-btn.liked .reel-rail-ico{background:rgba(225,29,72,.28);border-color:#fb7185;color:#fb7185}
    .reel-rail-btn.saved .reel-rail-ico{background:rgba(216,180,106,.28);border-color:#d8b46a;color:#f0d69a}
    .reel-rail-btn span{font-size:11px;font-weight:700;color:rgba(255,255,255,.92)}

    /* Rotating Music Disc */
    .reel-disc{
      width:38px;height:38px;border-radius:50%;
      background:radial-gradient(circle at center,#111 22%,#d8b46a 24%,#2a2418 55%,#111 100%);
      border:2px solid rgba(255,255,255,.35);display:grid;place-items:center;
      font-size:14px;animation:spinDisc 5s linear infinite;cursor:pointer;
    }
    .reel-disc.paused{animation-play-state:paused;opacity:.6}
    @keyframes spinDisc{to{transform:rotate(360deg)}}

    /* Bottom-left Instagram Meta */
    .reel-meta-bottom{
      position:absolute;left:16px;right:74px;bottom:calc(20px + env(safe-area-inset-bottom));z-index:6;
      display:flex;flex-direction:column;gap:8px;pointer-events:none;
    }
    .reel-meta-bottom > *{pointer-events:auto}
    .reel-author{display:flex;align-items:center;gap:9px;min-width:0}
    .reel-author img{width:38px;height:38px;border-radius:50%;object-fit:cover;border:1.5px solid var(--accent,#d8b46a);flex-shrink:0}
    .reel-author-name{
      font-size:14px;font-weight:800;color:#fff;text-shadow:0 1px 6px rgba(0,0,0,.8);
      white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer;
    }
    .reel-follow-chip{
      border:1px solid rgba(255,255,255,.55);background:rgba(0,0,0,.32);color:#fff;
      border-radius:8px;padding:3px 10px;font-size:11px;font-weight:700;cursor:pointer;flex-shrink:0;
    }
    .reel-follow-chip.following{border-color:var(--accent,#d8b46a);color:var(--accent2,#f0d69a)}
    .reel-bottom-pills{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
    .reel-audio-pill{
      display:inline-flex;align-items:center;gap:6px;max-width:210px;
      background:rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.15);
      border-radius:999px;padding:4px 10px;font-size:11px;color:rgba(255,255,255,.9);
      backdrop-filter:blur(6px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
    }
    .reel-story-pill{
      display:inline-flex;align-items:center;gap:5px;
      background:var(--accent,#d8b46a);color:#1b150b;border:0;
      border-radius:999px;padding:4px 11px;font-size:11px;font-weight:800;cursor:pointer;
    }
    .reel-view-mini{
      font-size:11px;color:rgba(255,255,255,.78);text-shadow:0 1px 4px rgba(0,0,0,.8);
    }

    /* Modals & Comments Drawer */
    .reel-modalback{
      position:fixed;inset:0;background:#000a;z-index:60;display:none;
      align-items:flex-end;justify-content:center;padding:12px;
    }
    .reel-modalback.open{display:flex}
    .reel-cmt-list{max-height:46vh;overflow-y:auto;margin:10px 0;display:flex;flex-direction:column;gap:8px}
    .reel-cmt-item{
      background:var(--panel2,#1b1e2d);border:1px solid var(--line,#292c3d);
      border-radius:12px;padding:10px 12px;font-size:13px;
    }
    .reel-cmt-form{display:flex;gap:8px;margin-top:8px}
    .reel-cmt-form input{
      flex:1;min-width:0;border:1px solid var(--line,#292c3d);border-radius:12px;
      background:var(--bg,#0d0e17);color:var(--text,#f3f2f7);padding:10px 12px;outline:none;
    }

    /* Profile & Chat Cards (Preserved) */
    .vfx-avatar-col{display:flex;flex-direction:column;align-items:center;gap:6px;flex-shrink:0}
    .vfx-avatar-views{
      font-size:11px;color:var(--accent2,#f0d69a);background:var(--panel2,#1b1e2d);
      border:1px solid var(--line,#292c3d);border-radius:99px;padding:2px 9px;
      white-space:nowrap;font-weight:700;
    }
    .vfx-profile-tabs{display:flex;gap:8px;margin:10px 0 14px}
    .vfx-profile-tab{
      flex:1;display:inline-flex;align-items:center;justify-content:center;gap:6px;
      padding:9px 12px;border-radius:12px;border:1px solid var(--line,#292c3d);
      background:var(--panel,#151724);color:var(--muted,#a5a6b5);font-size:13px;font-weight:700;cursor:pointer;
    }
    .vfx-profile-tab.active{background:var(--accent,#d8b46a);color:#1c170e;border-color:var(--accent,#d8b46a)}
    .vfx-profile-reels-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(145px,1fr));gap:10px}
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
    .vfx-mini-pinbtn{border:0;background:rgba(0,0,0,.35);color:#fff;border-radius:8px;padding:3px 7px;font-size:10px;cursor:pointer}
    .vfx-chat-reel-card{
      display:flex;flex-direction:column;gap:8px;width:min(240px,100%);
      padding:12px 13px;border-radius:16px;
      background:linear-gradient(145deg,#1d1810,#141624 70%);
      border:1px solid rgba(216,180,106,.55);box-shadow:0 8px 22px rgba(0,0,0,.35);
      cursor:pointer;text-align:left;color:#f5f3ef;transition:transform .15s ease;
    }
    .vfx-chat-reel-card:active{transform:scale(.98)}
    .vfx-chat-reel-head{
      display:flex;align-items:center;justify-content:space-between;gap:6px;
      font-size:11px;color:var(--accent2,#f0d69a);font-weight:700;
      border-bottom:1px solid rgba(255,255,255,.1);padding-bottom:6px;
    }
    .vfx-chat-reel-body{
      font-family:Georgia,"Noto Serif Devanagari",serif;font-size:14px;line-height:1.55;
      text-align:center;padding:10px 8px;border-radius:12px;background:rgba(255,255,255,.05);
      white-space:pre-wrap;word-break:break-word;
      display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden;
    }
    .vfx-chat-reel-cta{
      display:flex;align-items:center;justify-content:center;gap:6px;
      padding:7px 10px;border-radius:10px;background:linear-gradient(135deg,#d8b46a,#b88c3e);
      color:#1a140a;font-size:12px;font-weight:800;
    }
    @media(max-width:520px){
      .vfx-profile-reels-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
      .reel-slide{padding:68px 64px 132px 14px}
    }
  `;
  document.head.appendChild(style);

  // -------------------- 2. FREE HYBRID MUSIC ENGINE (MP3 + BUILT-IN AMBIENT SYNTH) --------------------
  const SOUND_LABELS = {
    none: 'कोई साउंड नहीं',
    lofi: '🎧 लो-फ़ाई सुकून',
    flute: '🪈 बांसुरी राग',
    romantic: '💘 रोमांटिक पियानो',
    sad: '🌧️ इमोशनल / उदास',
    motivational: '🔥 मोटिवेशनल बीट',
    funny: '😄 फनी ट्यून',
    serious: '🎭 सीरियस / रहस्य',
    devotional: '🕉️ भक्ति / आध्यात्मिक',
    royal: '👑 राजसी / ऐतिहासिक',
    rain: '🌙 रात और बारिश'
  };

  const SOUND_FILES = {
    lofi: './lofi.mp3',
    flute: './flute.mp3',
    romantic: './romantic.mp3',
    sad: './sad.mp3',
    motivational: './motivational.mp3',
    funny: './funny.mp3',
    serious: './serious.mp3',
    devotional: './devotional.mp3',
    royal: './royal.mp3',
    rain: './rain.mp3'
  };

  // Musical patterns (frequencies in Hz) for instant, 100% free, copyright-free playback
  const SYNTH_TRACKS = {
    lofi: { tempo: 720, wave: 'triangle', vol: 0.08, notes: [261.63, 329.63, 392.00, 493.88, 220.00, 261.63, 329.63, 392.00, 174.61, 220.00, 261.63, 329.63, 196.00, 246.94, 293.66, 392.00] },
    flute: { tempo: 560, wave: 'sine', vol: 0.09, notes: [293.66, 329.63, 392.00, 440.00, 523.25, 440.00, 392.00, 329.63, 293.66, 392.00, 440.00, 587.33, 523.25, 440.00, 392.00, 329.63] },
    romantic: { tempo: 650, wave: 'sine', vol: 0.085, notes: [261.63, 329.63, 392.00, 523.25, 493.88, 392.00, 329.63, 293.66, 220.00, 261.63, 329.63, 440.00, 392.00, 329.63, 261.63, 246.94] },
    sad: { tempo: 840, wave: 'sine', vol: 0.08, notes: [220.00, 261.63, 329.63, 293.66, 261.63, 246.94, 220.00, 196.00, 174.61, 220.00, 261.63, 246.94, 220.00, 196.00, 164.81, 196.00] },
    motivational: { tempo: 380, wave: 'triangle', vol: 0.075, notes: [261.63, 329.63, 392.00, 523.25, 293.66, 349.23, 440.00, 587.33, 329.63, 392.00, 493.88, 659.25, 392.00, 493.88, 587.33, 783.99] },
    funny: { tempo: 300, wave: 'triangle', vol: 0.07, notes: [392.00, 440.00, 523.25, 392.00, 587.33, 523.25, 440.00, 329.63, 349.23, 392.00, 440.00, 523.25, 659.25, 587.33, 523.25, 392.00] },
    serious: { tempo: 920, wave: 'sine', vol: 0.09, notes: [130.81, 155.56, 196.00, 155.56, 123.47, 146.83, 185.00, 146.83, 116.54, 138.59, 174.61, 138.59, 110.00, 130.81, 164.81, 130.81] },
    devotional: { tempo: 780, wave: 'sine', vol: 0.085, notes: [261.63, 293.66, 329.63, 392.00, 440.00, 392.00, 329.63, 293.66, 261.63, 220.00, 261.63, 329.63, 392.00, 329.63, 293.66, 261.63] },
    royal: { tempo: 520, wave: 'triangle', vol: 0.085, notes: [196.00, 246.94, 293.66, 392.00, 369.99, 293.66, 246.94, 196.00, 220.00, 261.63, 329.63, 440.00, 392.00, 329.63, 293.66, 246.94] },
    rain: { tempo: 880, wave: 'sine', vol: 0.075, notes: [246.94, 293.66, 369.99, 440.00, 369.99, 293.66, 220.00, 246.94, 196.00, 246.94, 293.66, 369.99, 329.63, 293.66, 246.94, 196.00] }
  };

  const audioEngine = {
    player: null,
    ctx: null,
    synthTimer: null,
    muted: false,
    currentType: 'none',
    previewTimer: null,
    missingMp3Set: new Set(),

    ensurePlayer() {
      if (!this.player) {
        this.player = new Audio();
        this.player.loop = true;
        this.player.volume = 0.55;
        this.player.preload = 'auto';
      }
      return this.player;
    },

    ensureCtx() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    },

    stopSynth() {
      clearInterval(this.synthTimer);
      this.synthTimer = null;
    },

    playSynth(type) {
      this.stopSynth();
      const cfg = SYNTH_TRACKS[type];
      if (!cfg) return;
      const ctx = this.ensureCtx();
      if (!ctx) return;

      let step = 0;
      const playNote = () => {
        if (this.muted || this.currentType !== type) return;
        try {
          const now = ctx.currentTime;
          const freq = cfg.notes[step % cfg.notes.length];
          step++;

          const osc = ctx.createOscillator();
          const sub = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const gain = ctx.createGain();

          osc.type = cfg.wave;
          osc.frequency.setValueAtTime(freq, now);
          sub.type = 'sine';
          sub.frequency.setValueAtTime(freq * 0.5, now);

          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(type === 'serious' ? 520 : 1200, now);

          const dur = (cfg.tempo / 1000) * 1.15;
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.exponentialRampToValueAtTime(cfg.vol, now + 0.08);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

          osc.connect(filter);
          sub.connect(filter);
          filter.connect(gain);
          gain.connect(ctx.destination);

          osc.start(now);
          sub.start(now);
          osc.stop(now + dur + 0.04);
          sub.stop(now + dur + 0.04);
        } catch (_) {}
      };

      playNote();
      this.synthTimer = setInterval(playNote, cfg.tempo);
    },

    stop() {
      clearTimeout(this.previewTimer);
      this.stopSynth();
      if (this.player) {
        try {
          this.player.pause();
          this.player.currentTime = 0;
        } catch (_) {}
      }
      this.currentType = 'none';
      document.querySelectorAll('.reel-disc').forEach(d => d.classList.add('paused'));
    },

    play(type) {
      const target = type || 'none';
      if (this.muted || target === 'none' || !SOUND_LABELS[target]) {
        this.stop();
        return;
      }
      if (this.currentType === target && (this.synthTimer || (this.player && !this.player.paused))) {
        return;
      }
      this.stop();
      this.currentType = target;
      document.querySelectorAll('.reel-disc').forEach(d => d.classList.remove('paused'));

      // Try custom MP3 first if not known missing; otherwise seamlessly play built-in ambient synth
      if (SOUND_FILES[target] && !this.missingMp3Set.has(target)) {
        const p = this.ensurePlayer();
        p.loop = true;
        p.src = SOUND_FILES[target];
        p.currentTime = 0;
        p.play().catch(() => {
          this.missingMp3Set.add(target);
          if (!this.muted && this.currentType === target) {
            this.playSynth(target);
          }
        });
      } else {
        this.playSynth(target);
      }
    },

    preview(type) {
      if (!type || type === 'none') {
        return showToast('पहले कोई बैकग्राउंड सॉन्ग चुनें।');
      }
      this.muted = false;
      this.play(type);
      this.previewTimer = setTimeout(() => this.stop(), 6000);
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
    savedSet: getSavedIds(),
    feedMode: 'trending', // 'trending' | 'latest' | 'saved'
    observer: null,
    activeSlideSound: 'none',
    lastTapTime: 0,
    singleTapTimer: null
  };

  function isAdminUser() {
    return !!(rState.user?.email && rState.user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase());
  }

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
    if (document.getElementById('reelsView')?.classList.contains('open') && !audioEngine.muted) {
      audioEngine.play(rState.activeSlideSound);
    }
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
    } catch (_) {}
  }

  // -------------------- 4. DOWNLOAD QUOTE CARD AS PNG --------------------
  function downloadReelAsImage(reel) {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d');

    const moodCfg = BUBBLE_MOODS[reel.theme] || BUBBLE_MOODS.gold;
    const [c1, c2, fg, borderCol] = moodCfg.palettes;

    // Background
    const bg = ctx.createLinearGradient(0, 0, 1080, 1920);
    bg.addColorStop(0, '#090a10');
    bg.addColorStop(1, '#141726');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1080, 1920);

    // Bubble Card
    const x = 90, y = 340, w = 900, h = 1140, r = 60;
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, c1);
    grad.addColorStop(1, c2);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
    // Ornate Inner Frame
    ctx.strokeStyle = borderCol || 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.roundRect(x + 28, y + 28, w - 56, h - 56, 40);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Text wrapping
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    const rawText = String(reel.dialogue_text || '');
    const fontSize = rawText.length > 260 ? 38 : rawText.length > 140 ? 46 : 54;
    ctx.font = `600 ${fontSize}px Georgia, "Noto Serif Devanagari", serif`;

    const paragraphs = rawText.split('\n');
    const lines = [];
    const maxW = w - 120;
    paragraphs.forEach(p => {
      const words = p.split(/\s+/);
      let line = '';
      words.forEach(word => {
        const test = line ? line + ' ' + word : word;
        if (ctx.measureText(test).width > maxW && line) {
          lines.push(line);
          line = word;
        } else {
          line = test;
        }
      });
      if (line) lines.push(line);
    });

    const lineH = fontSize * 1.65;
    const startY = y + (h - lines.length * lineH) / 2 + fontSize * 0.4;
    lines.slice(0, 15).forEach((ln, idx) => {
      ctx.fillText(ln, 540, startY + idx * lineH);
    });

    // Author & Watermark
    ctx.font = '700 34px Inter, sans-serif';
    ctx.globalAlpha = 0.88;
    ctx.fillText(`— ${reel.author_name || 'लेखक'}`, 540, y + h - 70);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#d8b46a';
    ctx.font = '800 36px Inter, sans-serif';
    ctx.fillText('VFX NOVEL · vfxnovel.in', 540, 1660);

    const a = document.createElement('a');
    a.download = `vfx-reel-${String(reel.id).slice(0, 8)}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
    showToast('रील कार्ड फ़ोटो डाउनलोड हो गई ✓');
  }

  // -------------------- 5. COMMENTS DRAWER --------------------
  async function openCommentsDrawer(reelId) {
    openReelModal(`
      <h2>💬 टिप्पणियाँ</h2>
      <div class="reel-cmt-list" id="reelCmtList"><div class="muted" style="text-align:center;padding:18px">लोड हो रही हैं…</div></div>
      <form class="reel-cmt-form" id="reelCmtForm" data-reel-id="${esc(reelId)}">
        <input id="reelCmtInput" maxlength="300" placeholder="अपनी टिप्पणी लिखें…" autocomplete="off">
        <button type="submit" class="btn primary sm">भेजें</button>
      </form>
      <div class="actions" style="margin-top:10px">
        <button type="button" class="btn" id="vfxCloseReelModal">बंद करें</button>
      </div>
    `);

    const listEl = document.getElementById('reelCmtList');
    const formEl = document.getElementById('reelCmtForm');

    async function loadCmts() {
      try {
        const { data, error } = await rState.sb
          .from('reel_comments')
          .select('*')
          .eq('reel_id', reelId)
          .order('created_at', { ascending: true })
          .limit(100);
        if (error) throw error;
        const rows = data || [];
        listEl.innerHTML = rows.length
          ? rows.map(c => `
            <div class="reel-cmt-item">
              <div class="row between">
                <b style="font-size:12.5px;color:var(--accent2)">${esc(c.author_name || 'पाठक')}</b>
                <small class="muted" style="font-size:10px">${new Date(c.created_at).toLocaleDateString('hi-IN')}</small>
              </div>
              <div style="margin-top:4px;white-space:pre-wrap">${esc(c.content)}</div>
            </div>
          `).join('')
          : '<div class="muted" style="text-align:center;padding:18px">अभी कोई टिप्पणी नहीं। पहली टिप्पणी आप लिखें!</div>';
        const cBtnSpan = document.querySelector(`[data-reel-comment="${reelId}"] span`);
        if (cBtnSpan) cBtnSpan.textContent = formatNum(rows.length);
      } catch (e) {
        listEl.innerHTML = '<div class="muted" style="text-align:center;padding:16px">कमेंट्स चालू करने के लिए Supabase में <code>reel_comments</code> टेबल का SQL चलाएँ।</div>';
      }
    }

    await loadCmts();

    formEl.onsubmit = async e => {
      e.preventDefault();
      if (!rState.user) return showToast('टिप्पणी करने के लिए पहले Google Login करें।');
      const input = document.getElementById('reelCmtInput');
      const text = (input.value || '').trim();
      if (!text) return;
      const authorName = rState.profile?.pen_name || rState.profile?.full_name || rState.user.user_metadata?.full_name || 'पाठक';
      const { error } = await rState.sb.from('reel_comments').insert({
        reel_id: reelId,
        user_id: rState.user.id,
        author_name: authorName,
        content: text
      });
      if (error) return showToast('टिप्पणी नहीं भेजी गई: ' + error.message);
      input.value = '';
      await loadCmts();
    };
  }

  // -------------------- 6. CLICKABLE REEL CARDS IN CHAT (PRESERVED) --------------------
  const REEL_TAG_RE = /\[REEL:([0-9a-fA-F-]{8,64})\]/;
  const REEL_PARTIAL_RE = /\[REEL:[^\]]*\]?/g;

  function buildChatReelCard(reelId, rawText) {
    const clean = String(rawText || '').replace(REEL_PARTIAL_RE, '').trim();
    const authorMatch = clean.match(/रील\s*\(([^)]+)\)/);
    const authorName = authorMatch ? authorMatch[1].trim() : 'VFX NOVEL';
    const quoteMatch = clean.match(/[""“]([\s\S]+)[""”]/);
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
      if (parent.closest('.thread, .threadmain, .threads, #chatThreads, #dmThreads')) {
        textNode.nodeValue = textNode.nodeValue.replace(REEL_PARTIAL_RE, '').trimEnd();
        return;
      }
      const match = textNode.nodeValue.match(REEL_TAG_RE);
      if (!match) return;
      const reelId = match[1];
      const msgEl = parent.closest('.msg, .bubble, .chat-msg, .dm-msg, .message') || parent;
      if (msgEl.dataset.vfxReelCardDone === reelId) return;

      const fullText = msgEl.textContent || textNode.nodeValue;
      const card = buildChatReelCard(reelId, fullText);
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

  // -------------------- 7. PROFILE HELPERS (PRESERVED) --------------------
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
      if (fDrawer) fDrawer.innerHTML = (fRows && fRows.length) ? fRows.map(r => rowHtml(r.follower_id)).join('') : '<span class="muted">अभी कोई फ़ॉलोअर नहीं।</span>';
      if (fgDrawer) fgDrawer.innerHTML = (fgRows && fgRows.length) ? fgRows.map(r => rowHtml(r.following_id)).join('') : '<span class="muted">आपने अभी किसी को फ़ॉलो नहीं किया।</span>';
    } catch (_) {}
  }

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
    if (!authorId) { badge.textContent = '👁 0 व्यूज़'; return; }
    try {
      const { data, error } = await rState.sb.from('stories').select('views').eq('author_id', authorId);
      if (error) throw error;
      const total = (data || []).reduce((sum, row) => sum + Number(row.views || 0), 0);
      badge.textContent = `👁 ${formatNum(total)} व्यूज़`;
    } catch (_) {}
  }

  function ensureOwnProfileReelsUI() {
    const worksGrid = document.getElementById('profileWorksGrid');
    if (!worksGrid || document.getElementById('myProfReelsGrid')) return;
    const prevHead = worksGrid.previousElementSibling;
    if (prevHead && prevHead.classList.contains('sectionhead')) prevHead.classList.add('hidden');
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
        await togglePinReel(pinBtn.dataset.miniPin, pinBtn.dataset.pinned === '1');
        if (rState.user) loadProfileReels(rState.user.id, 'myProf', true);
        return;
      }
      const card = e.target.closest('[data-open-profile-reel]');
      if (card) openReels({ authorId: card.dataset.authorId, startReelId: card.dataset.openProfileReel });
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
      if (card) openReels({ authorId: card.dataset.authorId, startReelId: card.dataset.openProfileReel });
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
    } catch (_) {}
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
      showToast(currentlyPinned ? 'रील अनपिन हो गई।' : (isAdminUser() ? '📢 ऑफ़िशियल संदेश सबसे ऊपर पिन हो गया!' : 'रील प्रोफ़ाइल में सबसे ऊपर पिन हो गई।'));
      return true;
    } catch (e) {
      showToast('पिन अपडेट नहीं हुआ: ' + e.message);
      return false;
    }
  }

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

  // -------------------- 8. INSTAGRAM-STYLE REELS VIEWER --------------------
  function updateFeedTabsUI() {
    document.querySelectorAll('.reels-feed-tab').forEach(b => {
      b.classList.toggle('active', b.dataset.feedMode === rState.feedMode);
    });
  }

  async function openReels(opts = {}) {
    document.getElementById('reelsView').classList.add('open');
    const nav = document.getElementById('bottomNav');
    if (nav) nav.classList.add('hidden');
    updateFeedTabsUI();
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
        query = query.order('created_at', { ascending: false }).limit(80);
      }

      const [{ data: reels, error }, { data: myFollows }, { data: allLikes }, cmtRes] = await Promise.all([
        query,
        uid ? rState.sb.from('follows').select('following_id').eq('follower_id', uid) : Promise.resolve({ data: [] }),
        rState.sb.from('reel_likes').select('reel_id,user_id'),
        rState.sb.from('reel_comments').select('reel_id').then(r => r).catch(() => ({ data: [] }))
      ]);
      if (error) throw error;

      let list = reels || [];
      if (opts.startReelId && !list.some(r => String(r.id) === String(opts.startReelId))) {
        const { data: singleReel } = await rState.sb.from('story_reels').select('*').eq('id', opts.startReelId).maybeSingle();
        if (singleReel) list.unshift(singleReel);
      }

      const followSet = new Set((myFollows || []).map(f => String(f.following_id)));
      const likeCountMap = {};
      const myLikedSet = new Set();
      (allLikes || []).forEach(l => {
        const rid = String(l.reel_id);
        likeCountMap[rid] = (likeCountMap[rid] || 0) + 1;
        if (uid && String(l.user_id) === String(uid)) myLikedSet.add(rid);
      });

      const cmtCountMap = {};
      (cmtRes?.data || []).forEach(c => {
        const rid = String(c.reel_id);
        cmtCountMap[rid] = (cmtCountMap[rid] || 0) + 1;
      });

      // Find Admin author ID if present for Global Official Pin
      const adminIds = new Set();
      if (isAdminUser() && rState.user?.id) adminIds.add(String(rState.user.id));

      // Apply Feed Mode Filtering & Ranking (only when not opening a specific author's reels)
      if (!opts.authorId && !opts.startReelId) {
        if (rState.feedMode === 'saved') {
          list = list.filter(r => rState.savedSet.has(String(r.id)));
        } else if (rState.feedMode === 'trending') {
          const now = Date.now();
          list = [...list].sort((a, b) => {
            // Pinned reels get top priority in trending
            if (a.is_pinned && !b.is_pinned) return -1;
            if (!a.is_pinned && b.is_pinned) return 1;
            const ageHoursA = Math.max(1, (now - new Date(a.created_at).getTime()) / 3600000);
            const ageHoursB = Math.max(1, (now - new Date(b.created_at).getTime()) / 3600000);
            const scoreA = (Number(a.views_count || 0) + (likeCountMap[a.id] || 0) * 5 + (cmtCountMap[a.id] || 0) * 6 + 10) / Math.pow(ageHoursA + 6, 0.75);
            const scoreB = (Number(b.views_count || 0) + (likeCountMap[b.id] || 0) * 5 + (cmtCountMap[b.id] || 0) * 6 + 10) / Math.pow(ageHoursB + 6, 0.75);
            return scoreB - scoreA;
          });
        } else {
          // Latest: pinned first, then newest
          list = [...list].sort((a, b) => {
            if (a.is_pinned && !b.is_pinned) return -1;
            if (!a.is_pinned && b.is_pinned) return 1;
            return new Date(b.created_at) - new Date(a.created_at);
          });
        }
      }

      rState.reels = list;

      if (!rState.reels.length) {
        track.innerHTML = `<div class="reel-slide"><div class="empty">${rState.feedMode === 'saved' ? 'आपने अभी कोई रील सेव (Bookmark) नहीं की है।' : 'अभी कोई रील नहीं है।'}</div></div>`;
        return;
      }

      track.innerHTML = rState.reels.map(r => {
        const rid = String(r.id);
        const isMe = uid && String(r.author_id) === String(uid);
        const isFol = followSet.has(String(r.author_id));
        const isLiked = myLikedSet.has(rid);
        const isSaved = rState.savedSet.has(rid);
        const lCount = likeCountMap[rid] || 0;
        const cCount = cmtCountMap[rid] || 0;
        const vCount = Number(r.views_count || 0);
        const sound = r.sound_effect || 'none';
        const av = avatarFor(r.author_id, r.author_name);
        const fSize = getBubbleFontSize(r.dialogue_text);
        const isAdminPin = r.is_pinned && (adminIds.has(String(r.author_id)) || /vfx|गoyal|गोयल|बेबाक|अल्फाज/i.test(r.author_name || ''));

        return `<div class="reel-slide" data-reel-id="${esc(rid)}" data-reel-author="${esc(r.author_id)}" data-reel-sound="${esc(sound)}">
          <div class="reel-bubble theme${esc(r.theme || 'gold')}" data-reel-tap-area="${esc(rid)}" style="font-size:${fSize}">
            ${renderBubbleParticles(r.theme || 'gold')}
            ${r.is_pinned ? `<span class="reel-pin-tag ${isAdminPin ? 'admin' : ''}">${isAdminPin ? '📢 एडमिन संदेश' : '📌 पिन'}</span>` : ''}
            <div class="reel-qmark open">“</div>
            <div class="reel-bubble-quote">${esc(r.dialogue_text)}</div>
            <div class="reel-bubble-divider">${(BUBBLE_MOODS[r.theme || 'gold'] || BUBBLE_MOODS.gold).deco}</div>
            <div class="reel-bubble-sign">— ${esc(r.author_name || 'लेखक')}</div>
            <div class="reel-qmark close">”</div>
          </div>

          <div class="reel-rail">
            <button type="button" class="reel-rail-btn ${isLiked ? 'liked' : ''}" data-reel-like="${esc(rid)}" aria-label="Like">
              <div class="reel-rail-ico">${isLiked ? '❤️' : '🤍'}</div>
              <span>${formatNum(lCount)}</span>
            </button>
            <button type="button" class="reel-rail-btn" data-reel-comment="${esc(rid)}" aria-label="Comments">
              <div class="reel-rail-ico">💬</div>
              <span>${formatNum(cCount)}</span>
            </button>
            <button type="button" class="reel-rail-btn" data-reel-share="${esc(rid)}" aria-label="Share">
              <div class="reel-rail-ico">✈️</div>
              <span>शेयर</span>
            </button>
            <button type="button" class="reel-rail-btn ${isSaved ? 'saved' : ''}" data-reel-save="${esc(rid)}" aria-label="Save">
              <div class="reel-rail-ico">${isSaved ? '🔖' : '📑'}</div>
              <span>${isSaved ? 'सेव्ड' : 'सेव'}</span>
            </button>
            <button type="button" class="reel-rail-btn" data-reel-download="${esc(rid)}" aria-label="Download Card">
              <div class="reel-rail-ico">⬇️</div>
              <span>कार्ड</span>
            </button>
            ${isMe ? `<button type="button" class="reel-rail-btn" data-reel-pin="${esc(rid)}" data-pinned="${r.is_pinned ? '1' : '0'}" aria-label="Pin"><div class="reel-rail-ico">📌</div><span>${r.is_pinned ? 'अनपिन' : 'पिन'}</span></button>` : ''}
            ${isMe ? `<button type="button" class="reel-rail-btn" data-reel-delete="${esc(rid)}" aria-label="Delete"><div class="reel-rail-ico" style="color:#f87171">🗑</div><span>हटाएँ</span></button>` : ''}
            <div class="reel-disc ${audioEngine.muted || sound === 'none' ? 'paused' : ''}" data-reel-mute-toggle title="साउंड चालू/बंद">🎵</div>
          </div>

          <div class="reel-meta-bottom">
            <div class="reel-author">
              <img src="${esc(av)}" alt="" data-open-author="${esc(r.author_id)}" style="cursor:pointer">
              <span class="reel-author-name" data-open-author="${esc(r.author_id)}">${esc(r.author_name || 'लेखक')}</span>
              ${!isMe ? `<button type="button" class="reel-follow-chip ${isFol ? 'following' : ''}" data-reel-follow="${esc(r.author_id)}">${isFol ? 'Following' : 'Follow'}</button>` : ''}
            </div>
            <div class="reel-bottom-pills">
              ${r.story_id ? `<button type="button" class="reel-story-pill" data-reel-story="${esc(r.story_id)}">📖 कहानी पढ़ें</button>` : ''}
              <span class="reel-audio-pill">♫ ${esc(SOUND_LABELS[sound] || 'VFX Audio')}</span>
              <span class="reel-view-mini">👁 <span data-reel-view-count data-raw-views="${vCount}">${formatNum(vCount)}</span></span>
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

  // -------------------- 9. ADD REEL (TEXT-ONLY) & SHARE MODALS --------------------
  function showAddReelModal(fromStudio = false) {
    if (!rState.user) return showToast('रील डालने के लिए पहले Google Login करें।');
    audioEngine.stop();
    const storyOpts = rState.myStories.map(s => `<option value="${esc(s.id)}">${esc(s.title)}</option>`).join('');
    const moodChipsHtml = Object.entries(BUBBLE_MOODS).map(([key, cfg]) =>
      `<button type="button" class="vfx-mood-chip theme${esc(key)} ${key === 'love' ? 'active' : ''}" data-pick-mood="${esc(key)}">${esc(cfg.label)}</button>`
    ).join('');

    openReelModal(`
      <h2>✨ नई बबल रील लिखें</h2>
      <div id="vfxMoodPreview" class="vfx-mood-preview themelove">
        ${renderBubbleParticles('love')}
        <div id="vfxMoodPreviewText" style="position:relative;z-index:2">आपकी पंक्तियाँ यहाँ लाइव दिखेंगी…</div>
      </div>
      <div class="field">
        <label>डायलॉग, शायरी या संदेश *</label>
        <textarea id="vfxReelText" maxlength="500" placeholder="अपनी कहानी की कोई दमदार पंक्ति या संदेश लिखें…"></textarea>
        <div class="muted" style="font-size:11px;text-align:right" id="vfxReelCharCount">0 / 500</div>
      </div>
      <div class="field">
        <label>रील का मूड बबल चुनें (14 डिज़ाइन)</label>
        <input type="hidden" id="vfxReelTheme" value="love">
        <div class="vfx-mood-grid" id="vfxMoodGrid">${moodChipsHtml}</div>
      </div>
      <div class="field">
        <label>बैकग्राउंड सॉन्ग (100% फ्री)</label>
        <div class="row" style="gap:8px">
          <select id="vfxReelSound" style="flex:1">
            <option value="lofi">🎧 लो-फ़ाई सुकून (Lo-Fi)</option>
            <option value="flute">🪈 बांसुरी राग (Flute)</option>
            <option value="romantic">💘 रोमांटिक पियानो (Romantic)</option>
            <option value="sad">🌧️ इमोशनल / उदास (Emotional)</option>
            <option value="motivational">🔥 मोटिवेशनल बीट (Motivational)</option>
            <option value="funny">😄 फनी ट्यून (Funny)</option>
            <option value="serious">🎭 सीरियस / रहस्य (Serious)</option>
            <option value="devotional">🕉️ भक्ति / आध्यात्मिक (Devotional)</option>
            <option value="royal">👑 राजसी / ऐतिहासिक (Royal)</option>
            <option value="rain">🌙 रात और बारिश (Night Rain)</option>
            <option value="none">🔇 कोई साउंड नहीं</option>
          </select>
          <button type="button" class="btn sm" id="vfxPreviewSoundBtn">▶ सुनें</button>
        </div>
      </div>
      <div class="field"><label>अपनी कहानी से जोड़ें (वैकल्पिक)</label><select id="vfxReelStoryId"><option value="">कोई नहीं</option>${storyOpts}</select></div>
      <div class="actions">
        <button type="button" class="btn primary" id="vfxSaveReelBtn" data-from-studio="${fromStudio ? '1' : '0'}">पब्लिश करें ✓</button>
        <button type="button" class="btn" id="vfxCloseReelModal">रद्द करें</button>
      </div>
    `);

    const ta = document.getElementById('vfxReelText');
    const cc = document.getElementById('vfxReelCharCount');
    const prevBox = document.getElementById('vfxMoodPreview');
    const themeInput = document.getElementById('vfxReelTheme');
    const moodGrid = document.getElementById('vfxMoodGrid');

    function updatePreview() {
      const tKey = themeInput.value || 'love';
      const txt = (ta.value || '').trim() || 'आपकी पंक्तियाँ यहाँ लाइव दिखेंगी…';
      prevBox.className = `vfx-mood-preview theme${tKey}`;
      prevBox.innerHTML = `${renderBubbleParticles(tKey)}<div id="vfxMoodPreviewText" style="position:relative;z-index:2;white-space:pre-wrap">${esc(txt.slice(0, 140))}${txt.length > 140 ? '…' : ''}</div>`;
    }

    if (ta && cc) {
      ta.oninput = () => {
        cc.textContent = `${ta.value.length} / 500`;
        updatePreview();
      };
    }

    if (moodGrid) {
      moodGrid.onclick = e => {
        const chip = e.target.closest('[data-pick-mood]');
        if (!chip) return;
        const moodKey = chip.dataset.pickMood;
        themeInput.value = moodKey;
        moodGrid.querySelectorAll('.vfx-mood-chip').forEach(c => c.classList.toggle('active', c === chip));
        updatePreview();
      };
    }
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
      if (rState.user) loadProfileReels(rState.user.id, 'myProf', true);
      if (fromStudio) openReels();
    } catch (e) {
      showToast('रील सेव नहीं हुई: ' + e.message);
      if (btn) btn.disabled = false;
    }
  }

  async function openShareModal(reelId) {
    const reel = rState.reels.find(r => String(r.id) === String(reelId));
    if (!reel) return;
    if (!rState.authors.length) await loadAuthorsList();
    const others = rState.user ? rState.authors.filter(a => String(a.user_id) !== String(rState.user.id)) : [];

    const listHtml = !rState.user
      ? '<div class="empty">चैट में भेजने के लिए Google Login करें, या नीचे से टेक्स्ट कॉपी करें।</div>'
      : (others.length
        ? others.map(a => {
            const name = a.pen_name || a.full_name || 'लेखक';
            return `<div class="thread" data-send-reel-to="${esc(a.user_id)}" data-send-reel-name="${esc(name)}" data-send-reel-id="${esc(reelId)}">
              <img class="avatar" src="${esc(a.avatar_url || fallbackAvatar(name))}" alt="">
              <div class="threadmain"><strong>${esc(name)}</strong><small>@${esc(a.username || 'author')}</small></div>
              <button type="button" class="btn sm primary">भेजें</button>
            </div>`;
          }).join('')
        : '<div class="empty">चैट में भेजने के लिए अभी कोई अन्य लेखक नहीं मिला।</div>');

    openReelModal(`
      <h2>✈️ रील शेयर करें</h2>
      <div class="card muted" style="font-size:13px;white-space:pre-wrap">"${esc(reel.dialogue_text.slice(0, 120))}${reel.dialogue_text.length > 120 ? '…' : ''}"</div>
      <div style="max-height:42vh;overflow:auto">${listHtml}</div>
      <div class="actions">
        <button type="button" class="btn primary" id="vfxCopyReelBtn" data-reel-id="${esc(reelId)}">📋 टेक्स्ट कॉपी</button>
        <button type="button" class="btn" id="vfxNativeShareBtn" data-reel-id="${esc(reelId)}">↗ बाहर शेयर</button>
        <button type="button" class="btn" id="vfxCloseReelModal">बंद करें</button>
      </div>
    `);
  }

  // -------------------- 10. LIKE HELPER (FOR BUTTON + DOUBLE TAP) --------------------
  async function handleLikeReel(rid, forceLikeOnly = false) {
    const uid = rState.user?.id;
    if (!uid) return showToast('लाइक करने के लिए पहले लॉगिन करें।');
    const lBtn = document.querySelector(`.reel-rail-btn[data-reel-like="${rid}"]`);
    if (!lBtn) return;
    const isCurrentlyLiked = lBtn.classList.contains('liked');
    if (forceLikeOnly && isCurrentlyLiked) return;

    const ico = lBtn.querySelector('.reel-rail-ico');
    const countSpan = lBtn.querySelector('span');
    const curr = Number(countSpan.textContent || 0);

    const { data } = await rState.sb.from('reel_likes').select('id').eq('reel_id', rid).eq('user_id', uid).maybeSingle();
    if (data && !forceLikeOnly) {
      await rState.sb.from('reel_likes').delete().eq('id', data.id);
      lBtn.classList.remove('liked');
      ico.textContent = '🤍';
      countSpan.textContent = String(Math.max(0, curr - 1));
    } else if (!data) {
      await rState.sb.from('reel_likes').insert({ reel_id: rid, user_id: uid });
      lBtn.classList.add('liked');
      ico.textContent = '❤️';
      countSpan.textContent = String(curr + 1);
    }
  }

  function showCenterIndicator(slide, emoji) {
    const el = document.createElement('div');
    el.className = emoji === '❤️' ? 'reel-heart-burst' : 'reel-center-pill';
    el.textContent = emoji;
    slide.appendChild(el);
    setTimeout(() => el.remove(), 780);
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
        if (studioPage.classList.contains('active')) await refreshUserData();
      }).observe(studioPage, { attributes: true, attributeFilter: ['class'] });
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) audioEngine.stop();
    });
  }

  async function initReels() {
    if (!window.supabase?.createClient && !window.sb) return;
    rState.sb = window.sb || window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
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
            <div class="reels-feed-tabs" id="reelsFeedTabs">
              <button type="button" class="reels-feed-tab active" data-feed-mode="trending">🔥 ट्रेंडिंग</button>
              <button type="button" class="reels-feed-tab" data-feed-mode="latest">✨ नए</button>
              <button type="button" class="reels-feed-tab" data-feed-mode="saved">🔖 सेव्ड</button>
            </div>
            <button type="button" class="btn primary sm" id="addReelBtn">＋ लिखें</button>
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

    document.getElementById('reelsFeedTabs').onclick = e => {
      const btn = e.target.closest('[data-feed-mode]');
      if (!btn) return;
      rState.feedMode = btn.dataset.feedMode;
      updateFeedTabsUI();
      loadReels();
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
      if (e.target.id === 'vfxNativeShareBtn') {
        const reel = rState.reels.find(r => String(r.id) === String(e.target.dataset.reelId));
        if (reel && navigator.share) {
          navigator.share({
            title: `${reel.author_name || 'लेखक'} — VFX NOVEL`,
            text: `"${reel.dialogue_text}"\n— ${reel.author_name || 'लेखक'} (VFX NOVEL)`,
            url: location.origin
          }).catch(() => {});
        } else {
          showToast('टेक्स्ट कॉपी करके शेयर करें।');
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
        fBtn.textContent = data ? 'Follow' : 'Following';
        fBtn.classList.toggle('following', !data);
        return;
      }

      const lBtn = e.target.closest('[data-reel-like]');
      if (lBtn) return handleLikeReel(lBtn.dataset.reelLike, false);

      const cBtn = e.target.closest('[data-reel-comment]');
      if (cBtn) return openCommentsDrawer(cBtn.dataset.reelComment);

      const shBtn = e.target.closest('[data-reel-share]');
      if (shBtn) return openShareModal(shBtn.dataset.reelShare);

      const svBtn = e.target.closest('[data-reel-save]');
      if (svBtn) {
        const rid = String(svBtn.dataset.reelSave);
        const isSaved = rState.savedSet.has(rid);
        if (isSaved) rState.savedSet.delete(rid);
        else rState.savedSet.add(rid);
        setSavedIds(rState.savedSet);
        svBtn.classList.toggle('saved', !isSaved);
        svBtn.querySelector('.reel-rail-ico').textContent = !isSaved ? '🔖' : '📑';
        svBtn.querySelector('span').textContent = !isSaved ? 'सेव्ड' : 'सेव';
        showToast(!isSaved ? 'रील सेव हो गई 🔖' : 'सेव्ड लिस्ट से हटाई गई।');
        return;
      }

      const dlBtn = e.target.closest('[data-reel-download]');
      if (dlBtn) {
        const reel = rState.reels.find(r => String(r.id) === String(dlBtn.dataset.reelDownload));
        if (reel) downloadReelAsImage(reel);
        return;
      }

      const muteBtn = e.target.closest('[data-reel-mute-toggle]');
      if (muteBtn) {
        audioEngine.muted = !audioEngine.muted;
        if (audioEngine.muted) audioEngine.stop();
        else audioEngine.play(rState.activeSlideSound);
        const slide = muteBtn.closest('.reel-slide');
        if (slide) showCenterIndicator(slide, audioEngine.muted ? '🔇 म्यूट' : '🔊 साउंड ऑन');
        return;
      }

      const sBtn = e.target.closest('[data-reel-story]');
      if (sBtn) {
        const sid = sBtn.dataset.reelStory;
        closeReels();
        const card = document.querySelector(`[data-story="${sid}"]`);
        if (card) {
          card.click();
        } else {
          // Fallback: clear search/genre filter so story appears on home page
          const sInput = document.getElementById('searchInput');
          const gFilter = document.getElementById('genreFilter');
          if (sInput) { sInput.value = ''; sInput.dispatchEvent(new Event('input')); }
          if (gFilter) { gFilter.value = ''; gFilter.dispatchEvent(new Event('change')); }
          setTimeout(() => {
            const c2 = document.querySelector(`[data-story="${sid}"]`);
            if (c2) c2.click();
            else showToast('कहानी होम पेज पर खोलें।');
          }, 120);
        }
        return;
      }

      const pBtn = e.target.closest('[data-reel-pin]');
      if (pBtn) {
        const rid = pBtn.dataset.reelPin;
        const currPinned = pBtn.dataset.pinned === '1';
        const ok = await togglePinReel(rid, currPinned);
        if (ok) {
          pBtn.dataset.pinned = currPinned ? '0' : '1';
          pBtn.querySelector('span').textContent = currPinned ? 'पिन' : 'अनपिन';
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

      // Tap on Bubble: Double-Tap = Like ❤️ | Single-Tap = Toggle Mute 🔊/🔇
      const tapArea = e.target.closest('[data-reel-tap-area]');
      if (tapArea) {
        const rid = tapArea.dataset.reelTapArea;
        const slide = tapArea.closest('.reel-slide');
        const now = Date.now();
        if (now - rState.lastTapTime < 280) {
          clearTimeout(rState.singleTapTimer);
          rState.lastTapTime = 0;
          if (slide) showCenterIndicator(slide, '❤️');
          handleLikeReel(rid, true);
        } else {
          rState.lastTapTime = now;
          clearTimeout(rState.singleTapTimer);
          rState.singleTapTimer = setTimeout(() => {
            audioEngine.muted = !audioEngine.muted;
            if (audioEngine.muted) audioEngine.stop();
            else audioEngine.play(rState.activeSlideSound);
            if (slide) showCenterIndicator(slide, audioEngine.muted ? '🔇 म्यूट' : '🔊 साउंड ऑन');
          }, 290);
        }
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
