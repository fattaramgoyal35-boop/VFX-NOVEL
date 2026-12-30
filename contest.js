(() => {
  'use strict';
  if (window.__VFX_CONTEST_INIT__) return;
  window.__VFX_CONTEST_INIT__ = true;

  const SUPABASE_URL = 'https://tdexmxocxygkghygtfct.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_4yRGNKQUwwoM5XXICv9CVw_PqUxhWpD';

  const TRACKS = {
    story: {
      key: 'story',
      label: 'कहानी',
      fullLabel: 'कहानी (सभी विधाएँ)',
      icon: '📖',
      desc: 'सभी कहानी विधाएँ',
      genres: ['रोमांस', 'सस्पेंस / थ्रिलर', 'रहस्य', 'ड्रामा', 'हॉरर', 'हास्य / व्यंग्य', 'सामाजिक', 'ऐतिहासिक', 'प्रेरणादायक', 'अन्य कहानी विधा']
    },
    novel: {
      key: 'novel',
      label: 'नोवल',
      fullLabel: 'नोवल (सभी विधाएँ)',
      icon: '📚',
      desc: 'धारावाहिक व सभी विधाएँ',
      genres: ['धारावाहिक रोमांस', 'सस्पेंस / थ्रिलर', 'फैंटेसी / एडवेंचर', 'ऐतिहासिक / रहस्य', 'सामाजिक', 'पारिवारिक', 'अपराध / थ्रिलर', 'अन्य नोवल विधा']
    },
    poetry: {
      key: 'poetry',
      label: 'काव्य',
      fullLabel: 'काव्य (सभी विधाएँ)',
      icon: '🪶',
      desc: 'कविता, ग़ज़ल, मुक्तक आदि',
      genres: ['कविता', 'ग़ज़ल', 'मुक्तक', 'दोहा / छंद', 'राजस्थानी काव्य', 'प्रेम काव्य', 'व्यंग्य / हास्य काव्य', 'अन्य काव्य विधा']
    }
  };

  const cs = {
    sb: null,
    user: null,
    authorProfile: null,
    isAdmin: false,
    contest: null,
    registration: null,
    myEntry: null,
    myStory: null,
    myChapters: [],
    feedEntries: [],
    badgeMap: new Map(),
    selectedTrack: 'story',
    feedFilter: 'all',
    shellOpen: false,
    editorOpen: false,
    editorTab: 'info',
    editorTheme: localStorage.getItem('vfx-contest-ed-theme') || 'paper',
    editorFont: Number(localStorage.getItem('vfx-contest-ed-font') || 18),
    focusMode: false,
    edChapters: [],
    activeChIdx: 0,
    coverObjectUrl: null,
    autoSaveTimer: null,
    toastTimer: null,
    badgeRaf: null
  };

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  const wordsOf = (s) => (String(s || '').trim().match(/\S+/g) || []).length;

  function readingMins(wc) {
    if (!wc) return 0;
    return Math.max(1, Math.ceil(wc / 180));
  }

  function fallbackCover(title = 'VFX NOVEL') {
    return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#1b1e2d"/><stop offset="1" stop-color="#6c5228"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><text x="50%" y="44%" fill="#d8b46a" text-anchor="middle" font-size="26" font-family="Arial">VFX NOVEL</text><text x="50%" y="54%" fill="#fff" text-anchor="middle" font-size="28">${esc(title).slice(0, 22)}</text></svg>`
    );
  }

  function vcToast(msg) {
    const mainToast = document.getElementById('toast');
    if (mainToast) {
      mainToast.textContent = msg;
      mainToast.classList.add('show');
      clearTimeout(cs.toastTimer);
      cs.toastTimer = setTimeout(() => mainToast.classList.remove('show'), 2800);
      return;
    }
    alert(msg);
  }

  function formatDateIN(iso) {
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

  function toDatetimeLocalValue(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function maskMobile(num) {
    const clean = String(num || '').replace(/\s+/g, '');
    if (clean.length < 4) return '••••••';
    return clean.slice(0, 3) + '•••••' + clean.slice(-2);
  }

  function isAtLeast18(dobStr) {
    if (!dobStr || !/^\d{4}-\d{2}-\d{2}$/.test(dobStr)) return false;
    const [y, m, d] = dobStr.split('-').map(Number);
    const nowIST = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
    let age = nowIST.getFullYear() - y;
    const mDiff = (nowIST.getMonth() + 1) - m;
    if (mDiff < 0 || (mDiff === 0 && nowIST.getDate() < d)) age--;
    return age >= 18;
  }

  function getContestWindowState() {
    const c = cs.contest;
    if (!c) return { open: false, reason: 'upcoming', label: 'जल्द आ रही है' };
    if (!c.is_active) return { open: false, reason: 'inactive', label: 'जल्द आ रही है' };
    const now = Date.now();
    if (c.starts_at && now < new Date(c.starts_at).getTime()) {
      return { open: false, reason: 'not_started', label: 'शीघ्र प्रारंभ' };
    }
    if (c.ends_at && now > new Date(c.ends_at).getTime()) {
      return { open: false, reason: 'ended', label: 'अंतिम तिथि समाप्त · लॉक' };
    }
    return { open: true, reason: 'live', label: 'लाइव' };
  }

  function canAuthorEdit() {
    if (cs.isAdmin) return true;
    const st = getContestWindowState();
    if (!st.open) return false;
    if (cs.myEntry && cs.myEntry.status === 'disqualified') return false;
    return true;
  }

  function getDefaultPenName() {
    return (
      cs.authorProfile?.pen_name ||
      cs.authorProfile?.full_name ||
      cs.user?.user_metadata?.full_name ||
      'लेखक'
    ).trim();
  }

  // -------------------- STYLES --------------------
  function injectStyles() {
    if (document.getElementById('vfx-contest-styles')) return;
    const style = document.createElement('style');
    style.id = 'vfx-contest-styles';
    style.textContent = `
/* Studio Banner (Compact, Clean, No Category Clutter) */
.vc-studio-banner{
  width:100%;margin:10px 0 14px;padding:14px 16px;border-radius:18px;
  border:1px solid color-mix(in srgb,var(--accent) 45%,var(--line));
  background:linear-gradient(135deg,var(--panel),var(--panel2));
  color:var(--text);display:flex;align-items:center;gap:12px;text-align:left;
  cursor:pointer;box-shadow:var(--shadow);transition:transform .16s ease,border-color .16s ease;
}
.vc-studio-banner:active{transform:scale(.99)}
.vc-studio-icon{
  width:42px;height:42px;border-radius:13px;flex-shrink:0;
  display:grid;place-items:center;font-size:20px;
  background:color-mix(in srgb,var(--accent) 18%,var(--panel));
  border:1px solid color-mix(in srgb,var(--accent) 40%,transparent);
}
.vc-studio-body{flex:1;min-width:0}
.vc-studio-top{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.vc-studio-title{font-size:15px;font-weight:800;color:var(--text)}
.vc-studio-pill{
  font-size:10px;font-weight:800;padding:2px 8px;border-radius:99px;
  background:var(--accent);color:#1c170e;letter-spacing:.3px;
}
.vc-studio-pill.off{background:var(--panel2);color:var(--muted);border:1px solid var(--line)}
.vc-studio-sub{font-size:12px;color:var(--muted);margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vc-studio-arrow{font-size:18px;color:var(--accent);font-weight:900;flex-shrink:0}

/* Permanent Contest Tag on Read Feed, Profile & Studio */
.book{position:relative}
.vc-card-badge{
  position:absolute;top:7px;left:7px;z-index:3;
  background:rgba(16,17,27,.86);color:#f0d69a;
  border:1px solid rgba(216,180,106,.65);backdrop-filter:blur(6px);
  font-size:9.5px;font-weight:800;padding:3px 7px;border-radius:99px;
  pointer-events:none;line-height:1.1;max-width:calc(100% - 14px);
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
}
.vc-inline-tag{
  display:inline-flex;align-items:center;gap:3px;
  font-size:10px;font-weight:800;padding:2px 7px;border-radius:99px;
  background:color-mix(in srgb,var(--accent) 18%,transparent);
  color:var(--accent);border:1px solid color-mix(in srgb,var(--accent) 45%,transparent);
  margin-left:6px;vertical-align:middle;
}

/* Contest Center Mini-App Shell */
.vc-shell{
  position:fixed;inset:0;z-index:60;background:var(--bg);color:var(--text);
  display:none;flex-direction:column;padding-top:env(safe-area-inset-top);
}
.vc-shell.open{display:flex}
.vc-topbar{
  height:60px;flex-shrink:0;display:flex;align-items:center;justify-content:space-between;
  gap:8px;padding:0 12px;border-bottom:1px solid var(--line);background:var(--bg);
}
.vc-topbar-left{display:flex;align-items:center;gap:10px;min-width:0}
.vc-topbar-title{font-size:16px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vc-topbar-sub{font-size:10px;color:var(--muted);display:block}
.vc-topbar-icons{display:flex;align-items:center;gap:6px;flex-shrink:0}
.vc-iconbtn{
  width:38px;height:38px;border-radius:11px;border:1px solid var(--line);
  background:var(--panel);color:var(--text);display:grid;place-items:center;
  font-size:16px;position:relative;cursor:pointer;padding:0;
}
.vc-iconbtn:hover{border-color:var(--accent)}
.vc-iconbtn.accent{border-color:var(--accent);color:var(--accent)}
.vc-dot{
  position:absolute;top:5px;right:5px;width:7px;height:7px;border-radius:50%;
  background:var(--good);
}
.vc-scroll{
  flex:1;overflow:auto;padding:16px 14px calc(28px + env(safe-area-inset-bottom));
  max-width:860px;width:100%;margin:0 auto;
}

/* Center Status Card & 3 Track Cards */
.vc-hero{
  border:1px solid color-mix(in srgb,var(--accent) 35%,var(--line));
  background:linear-gradient(140deg,var(--panel),var(--panel2));
  border-radius:20px;padding:18px;margin-bottom:16px;
}
.vc-hero-row{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px}
.vc-hero h2{margin:4px 0 6px;font-size:20px}
.vc-hero p{margin:0;font-size:13px;color:var(--muted);line-height:1.55}
.vc-meta-line{
  display:flex;gap:10px;flex-wrap:wrap;margin-top:12px;font-size:11.5px;color:var(--muted);
}
.vc-tracks{
  display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:14px 0 16px;
}
.vc-track-card{
  border:1px solid var(--line);background:var(--panel);color:var(--text);
  border-radius:16px;padding:13px 10px;text-align:center;cursor:pointer;
  transition:border-color .16s ease,background .16s ease,transform .14s ease;
}
.vc-track-card.active{
  border-color:var(--accent);
  background:color-mix(in srgb,var(--accent) 14%,var(--panel));
}
.vc-track-ico{font-size:22px;display:block;margin-bottom:5px}
.vc-track-card strong{display:block;font-size:14px}
.vc-track-card small{display:block;font-size:10.5px;color:var(--muted);margin-top:3px;line-height:1.25}

.vc-cta-box{
  border:1px solid var(--line);background:var(--panel);border-radius:16px;
  padding:14px;margin-bottom:18px;display:flex;align-items:center;
  justify-content:space-between;gap:12px;flex-wrap:wrap;
}
.vc-cta-info{flex:1;min-width:180px}
.vc-cta-info b{font-size:14px;display:block}
.vc-cta-info small{font-size:12px;color:var(--muted);display:block;margin-top:3px}

/* Entries Grid inside Contest Center */
.vc-sec-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:18px 0 10px;flex-wrap:wrap}
.vc-sec-head h3{margin:0;font-size:16px}
.vc-filter-row{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}
.vc-chip{
  border:1px solid var(--line);background:var(--panel);color:var(--muted);
  border-radius:99px;padding:6px 12px;font-size:11.5px;cursor:pointer;
}
.vc-chip.active{background:var(--accent);color:#1c170e;border-color:var(--accent);font-weight:800}
.vc-entries-grid{
  display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;
}
@media(max-width:480px){
  .vc-entries-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
}
.vc-entry-card{
  border:1px solid var(--line);background:var(--panel);border-radius:15px;
  overflow:hidden;cursor:pointer;position:relative;display:flex;flex-direction:column;
}
.vc-entry-cover{width:100%;aspect-ratio:3/4;object-fit:cover;background:var(--panel2);display:block}
.vc-entry-body{padding:10px;display:flex;flex-direction:column;gap:4px;flex:1}
.vc-entry-title{
  font-size:13px;font-weight:800;line-height:1.3;
  display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;
}
.vc-entry-author{font-size:11px;color:var(--accent2);font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vc-entry-meta{
  margin-top:auto;padding-top:6px;border-top:1px solid var(--line);
  display:flex;align-items:center;justify-content:space-between;font-size:10.5px;color:var(--muted);
}

/* Modal Sheets inside Contest System */
.vc-sheet-back{
  position:fixed;inset:0;z-index:85;background:rgba(0,0,0,.62);
  display:none;align-items:flex-end;justify-content:center;padding:12px;
}
.vc-sheet-back.open{display:flex}
.vc-sheet{
  width:min(580px,100%);max-height:86vh;overflow:auto;background:var(--panel);
  border:1px solid var(--line);border-radius:20px;padding:18px;box-shadow:var(--shadow);
}
.vc-sheet-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}
.vc-sheet-head h3{margin:0;font-size:17px}
.vc-policy-box{
  border:1px solid var(--line);background:var(--panel2);border-radius:14px;
  padding:13px;font-size:13px;line-height:1.7;white-space:pre-wrap;
}
.vc-rule-card{
  border:1px solid var(--line);background:var(--panel2);border-radius:14px;
  padding:12px;margin:9px 0;font-size:12.5px;line-height:1.55;
}
.vc-check-row{
  display:flex;align-items:flex-start;gap:9px;margin:12px 0;font-size:12.5px;line-height:1.5;cursor:pointer;
}
.vc-check-row input{margin-top:3px;width:17px;height:17px;flex-shrink:0}
.vc-admin-table{width:100%;border-collapse:collapse;font-size:11.5px;margin-top:8px}
.vc-admin-table th,.vc-admin-table td{border-bottom:1px solid var(--line);padding:7px 5px;text-align:left;vertical-align:top}

/* Premium Distraction-Free Contest Editor */
.vc-editor{
  position:fixed;inset:0;z-index:72;display:none;flex-direction:column;
  padding-top:env(safe-area-inset-top);transition:background .2s ease,color .2s ease;
}
.vc-editor.open{display:flex}
.vc-editor[data-ed-theme="paper"]{
  --ed-bg:#faf6ee;--ed-bar:#f2eadb;--ed-text:#262019;--ed-muted:#74695b;--ed-line:#e2d7c5;--ed-accent:#8f6528;
}
.vc-editor[data-ed-theme="sepia"]{
  --ed-bg:#efe2c5;--ed-bar:#e5d4b0;--ed-text:#3b2d1f;--ed-muted:#6e5a44;--ed-line:#d4bf95;--ed-accent:#7a5018;
}
.vc-editor[data-ed-theme="dark"]{
  --ed-bg:#10121b;--ed-bar:#171a27;--ed-text:#eceaf2;--ed-muted:#9b9dad;--ed-line:#282c3f;--ed-accent:#d8b46a;
}
.vc-editor{background:var(--ed-bg);color:var(--ed-text)}
.vc-ed-head{
  min-height:56px;flex-shrink:0;display:flex;align-items:center;justify-content:space-between;
  gap:8px;padding:6px 12px;border-bottom:1px solid var(--ed-line);background:var(--ed-bar);
}
.vc-ed-tabs{
  display:flex;gap:6px;padding:8px 12px;border-bottom:1px solid var(--ed-line);
  background:var(--ed-bar);overflow-x:auto;flex-shrink:0;
}
.vc-ed-tab{
  border:1px solid var(--ed-line);background:transparent;color:var(--ed-muted);
  border-radius:99px;padding:6px 13px;font-size:12px;cursor:pointer;white-space:nowrap;
}
.vc-ed-tab.active{background:var(--ed-accent);color:#fff;border-color:var(--ed-accent);font-weight:700}
.vc-ed-toolbar{
  display:flex;align-items:center;gap:6px;padding:7px 12px;border-bottom:1px solid var(--ed-line);
  background:var(--ed-bar);overflow-x:auto;flex-shrink:0;
}
.vc-tbtn{
  border:1px solid var(--ed-line);background:transparent;color:var(--ed-text);
  border-radius:9px;padding:5px 10px;font-size:12px;cursor:pointer;white-space:nowrap;
}
.vc-tbtn.active{background:var(--ed-accent);color:#fff;border-color:var(--ed-accent)}
.vc-ed-body{
  flex:1;overflow:auto;padding:16px;max-width:780px;width:100%;margin:0 auto;display:flex;flex-direction:column;
}
.vc-ed-field{display:flex;flex-direction:column;gap:6px;margin:10px 0}
.vc-ed-field label{font-size:12px;font-weight:700;color:var(--ed-muted)}
.vc-ed-field input,.vc-ed-field select,.vc-ed-field textarea{
  width:100%;border:1px solid var(--ed-line);border-radius:12px;
  background:var(--ed-bar);color:var(--ed-text);padding:11px 12px;outline:none;
}
.vc-ed-field input:focus,.vc-ed-field select:focus,.vc-ed-field textarea:focus{border-color:var(--ed-accent)}
.vc-ep-strip{
  display:flex;gap:7px;overflow-x:auto;padding:0 0 12px;margin-bottom:8px;border-bottom:1px solid var(--ed-line);
}
.vc-ep-pill{
  border:1px solid var(--ed-line);background:var(--ed-bar);color:var(--ed-text);
  border-radius:10px;padding:6px 11px;font-size:12px;cursor:pointer;white-space:nowrap;
}
.vc-ep-pill.active{background:var(--ed-accent);color:#fff;border-color:var(--ed-accent);font-weight:700}
.vc-ed-ch-title{
  width:100%;border:0;border-bottom:1px solid var(--ed-line);background:transparent;
  color:var(--ed-text);font-size:21px;font-weight:800;padding:8px 2px 10px;
  outline:none;margin-bottom:12px;
}
.vc-ed-ch-title:focus{border-bottom-color:var(--ed-accent)}
.vc-ed-textarea{
  flex:1;width:100%;min-height:54vh;border:0;background:transparent;color:var(--ed-text);
  font-family:Georgia,"Noto Serif Devanagari",serif;line-height:1.95;outline:none;resize:none;
}

.vc-ed-foot{
  flex-shrink:0;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;
  padding:9px 12px calc(9px + env(safe-area-inset-bottom));
  border-top:1px solid var(--ed-line);background:var(--ed-bar);
}
.vc-ed-stats{font-size:11.5px;color:var(--ed-muted)}
.vc-ed-lock{
  padding:10px 14px;background:color-mix(in srgb,var(--danger) 15%,transparent);
  border-bottom:1px solid var(--danger);color:var(--danger);font-size:12px;font-weight:700;text-align:center;
}
.vc-editor.focus-mode .vc-ed-head,
.vc-editor.focus-mode .vc-ed-tabs,
.vc-editor.focus-mode .vc-ed-toolbar,
.vc-editor.focus-mode .vc-ed-foot{display:none}
.vc-focus-exit{
  position:fixed;top:calc(12px + env(safe-area-inset-top));right:12px;z-index:80;
  display:none;border:1px solid var(--ed-line);background:var(--ed-bar);color:var(--ed-text);
  border-radius:99px;padding:6px 12px;font-size:11.5px;font-weight:700;cursor:pointer;opacity:.85;
}
.vc-editor.focus-mode .vc-focus-exit{display:inline-flex;align-items:center;gap:5px}
.vc-cover-row{display:flex;gap:12px;align-items:center;flex-wrap:wrap}
.vc-cover-preview{width:88px;aspect-ratio:3/4;object-fit:cover;border-radius:10px;border:1px solid var(--ed-line);background:var(--ed-bar)}
`;
    document.head.appendChild(style);
  }

  // -------------------- DOM MOUNT --------------------
  function mountRoot() {
    let root = document.getElementById('vfx-contest-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'vfx-contest-root';
      document.body.appendChild(root);
    }
    root.innerHTML = `
      <!-- Full-Screen Contest Center Mini-App -->
      <div class="vc-shell" id="vcShell" aria-hidden="true">
        <header class="vc-topbar">
          <div class="vc-topbar-left">
            <button type="button" class="vc-iconbtn" id="vcBackBtn" aria-label="स्टूडियो पर वापस">←</button>
            <div style="min-width:0">
              <div class="vc-topbar-title">प्रतियोगिता केंद्र</div>
              <span class="vc-topbar-sub" id="vcTopSub">VFX NOVEL</span>
            </div>
          </div>
          <div class="vc-topbar-icons">
            <button type="button" class="vc-iconbtn" id="vcPolicyIcon" title="प्रतियोगिता पॉलिसी" aria-label="पॉलिसी">🛡️</button>
            <button type="button" class="vc-iconbtn" id="vcRulesIcon" title="प्रतियोगिता नियम" aria-label="नियम">📋</button>
            <button type="button" class="vc-iconbtn" id="vcProfileIcon" title="पंजीकरण प्रोफ़ाइल" aria-label="पंजीकरण">👤<span class="vc-dot hidden" id="vcRegDot"></span></button>
            <button type="button" class="vc-iconbtn accent hidden" id="vcAdminIcon" title="एडमिन कंट्रोल" aria-label="एडमिन">⚙️</button>
          </div>
        </header>
        <div class="vc-scroll" id="vcCenterScroll"></div>
      </div>

      <!-- Premium Contest Writer -->
      <div class="vc-editor" id="vcEditor" data-ed-theme="${esc(cs.editorTheme)}" aria-hidden="true">
        <button type="button" class="vc-focus-exit" id="vcExitFocus">✕ फोकस मोड बंद करें</button>
        <div class="vc-ed-lock hidden" id="vcEdLockBar">🔒 अंतिम तिथि समाप्त या प्रतियोगिता बंद होने के कारण अब बदलाव लॉक है।</div>
        <header class="vc-ed-head">
          <div class="row" style="gap:8px;min-width:0">
            <button type="button" class="vc-iconbtn" id="vcEdBack" aria-label="वापस">←</button>
            <div style="min-width:0">
              <b id="vcEdHeadTitle" style="font-size:14px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">प्रतियोगिता लेखन कक्ष</b>
              <small id="vcEdAutoSave" style="font-size:10.5px;color:var(--ed-muted)">ऑटो-सेव तैयार</small>
            </div>
          </div>
          <span class="vc-studio-pill" id="vcEdTrackBadge">कहानी</span>
        </header>

        <div class="vc-ed-tabs">
          <button type="button" class="vc-ed-tab active" data-ed-tab="info">1. रचना विवरण व कवर</button>
          <button type="button" class="vc-ed-tab" data-ed-tab="write">2. प्रीमियम लेखन कक्ष</button>
        </div>

        <div class="vc-ed-toolbar hidden" id="vcEdToolbar">
          <button type="button" class="vc-tbtn" data-fmt="bold" title="बोल्ड"><b>B</b></button>
          <button type="button" class="vc-tbtn" data-fmt="italic" title="इटैलिक"><i>I</i></button>
          <button type="button" class="vc-tbtn" data-fmt="quote" title="संवाद">“ ”</button>
          <button type="button" class="vc-tbtn" data-fmt="break" title="सीन ब्रेक">***</button>
          <button type="button" class="vc-tbtn" id="vcFontDown">A−</button>
          <button type="button" class="vc-tbtn" id="vcFontUp">A+</button>
          <button type="button" class="vc-tbtn" data-ed-theme-btn="paper">पेपर</button>
          <button type="button" class="vc-tbtn" data-ed-theme-btn="sepia">सेपिया</button>
          <button type="button" class="vc-tbtn" data-ed-theme-btn="dark">डार्क</button>
          <button type="button" class="vc-tbtn" id="vcFocusBtn" title="फोकस मोड">⛶ फोकस</button>
        </div>

        <div class="vc-ed-body" id="vcEdInfoPane">
          <div class="vc-ed-field">
            <label>प्रतियोगिता श्रेणी (एक लेखक = एक रचना)</label>
            <select id="vcEdTrack">
              <option value="story">कहानी (सभी विधाएँ)</option>
              <option value="novel">नोवल (सभी विधाएँ — अनेक भाग)</option>
              <option value="poetry">काव्य (सभी विधाएँ)</option>
            </select>
          </div>
          <div class="vc-ed-field">
            <label>विधा चुनें *</label>
            <select id="vcEdGenre"></select>
          </div>
          <div class="vc-ed-field">
            <label>रचना का शीर्षक *</label>
            <input id="vcEdTitle" maxlength="120" placeholder="अपनी प्रतियोगिता रचना का शीर्षक लिखें">
          </div>
          <div class="vc-ed-field">
            <label>लेखक नाम (Pen Name)</label>
            <input id="vcEdPenName" maxlength="60" placeholder="लेखक नाम">
          </div>
          <div class="vc-ed-field">
            <label>कवर इमेज (Read फ़ीड, प्रोफ़ाइल व प्रतियोगिता पेज पर दिखेगी)</label>
            <div class="vc-cover-row">
              <img id="vcEdCoverPrev" class="vc-cover-preview hidden" alt="कवर प्रीव्यू">
              <div style="flex:1;min-width:190px;display:flex;flex-direction:column;gap:8px">
                <input id="vcEdCoverFile" type="file" accept="image/jpeg,image/png,image/webp">
                <input id="vcEdCoverUrl" type="url" placeholder="या कवर इमेज URL डालें">
              </div>
            </div>
          </div>
          <div class="vc-ed-field">
            <label>संक्षिप्त परिचय / सिनॉप्सिस</label>
            <textarea id="vcEdSynopsis" rows="3" maxlength="1500" placeholder="अपनी रचना के बारे में 2–3 पंक्तियाँ लिखें…"></textarea>
          </div>
          <div style="margin-top:8px">
            <button type="button" class="btn primary" id="vcGoWriteBtn" style="width:100%">प्रीमियम लेखन कक्ष में लिखें →</button>
          </div>
        </div>

        <div class="vc-ed-body hidden" id="vcEdWritePane">
          <div class="vc-ep-strip hidden" id="vcEpStrip"></div>
          <div class="row between" id="vcEpHeadRow" style="margin-bottom:6px">
            <small id="vcEpLabel" style="color:var(--ed-muted);font-weight:700">रचना सामग्री</small>
            <button type="button" class="vc-tbtn hidden" id="vcDelEpBtn" style="color:var(--danger)">भाग हटाएँ</button>
          </div>
          <input id="vcEdChTitle" class="vc-ed-ch-title" maxlength="120" placeholder="शीर्षक / भाग का नाम">
          <textarea id="vcEdContent" class="vc-ed-textarea" placeholder="शांत मन से अपनी प्रतियोगिता रचना यहाँ लिखें…"></textarea>
        </div>

        <footer class="vc-ed-foot">
          <div class="vc-ed-stats" id="vcEdStats">0 शब्द · 0 मिनट पठन</div>
          <div class="row" style="gap:8px">
            <button type="button" class="btn sm" id="vcEdDraftBtn">ड्राफ्ट सेव</button>
            <button type="button" class="btn sm primary" id="vcEdPublishBtn">प्रकाशित करें</button>
          </div>
        </footer>
      </div>

      <!-- Modal Sheet (Policy / Rules / Registration / Admin) -->
      <div class="vc-sheet-back" id="vcSheetBack">
        <div class="vc-sheet" id="vcSheetBody"></div>
      </div>
    `;
  }

  // -------------------- STUDIO BANNER INJECTION --------------------
  function mountStudioBanner() {
    const studioPage = document.getElementById('page-studio');
    if (!studioPage) return;
    let banner = document.getElementById('vcStudioBanner');
    if (!banner) {
      banner = document.createElement('button');
      banner.type = 'button';
      banner.id = 'vcStudioBanner';
      banner.className = 'vc-studio-banner';
      banner.setAttribute('aria-label', 'लेखन प्रतियोगिता केंद्र खोलें');
      const secHead = studioPage.querySelector('.sectionhead');
      if (secHead && secHead.nextSibling) {
        studioPage.insertBefore(banner, secHead.nextSibling);
      } else {
        studioPage.prepend(banner);
      }
      banner.addEventListener('click', openContestCenter);
    }
    renderStudioBanner();
  }

  function renderStudioBanner() {
    const banner = document.getElementById('vcStudioBanner');
    if (!banner) return;
    const win = getContestWindowState();
    const title = cs.contest?.title || 'लेखन प्रतियोगिता केंद्र';
    const sub = win.open
      ? 'टैप करके प्रतियोगिता केंद्र खोलें'
      : (win.reason === 'ended' ? 'अंतिम तिथि समाप्त · रचनाएँ देखें' : 'नई प्रतियोगिता जल्द आ रही है · केंद्र देखें');
    banner.innerHTML = `
      <span class="vc-studio-icon">🏆</span>
      <span class="vc-studio-body">
        <span class="vc-studio-top">
          <span class="vc-studio-title">${esc(title)}</span>
          <span class="vc-studio-pill ${win.open ? '' : 'off'}">${esc(win.label)}</span>
        </span>
        <div class="vc-studio-sub">${esc(sub)}</div>
      </span>
      <span class="vc-studio-arrow">→</span>
    `;
  }

  // -------------------- PERMANENT CONTEST BADGE ON MAIN APP CARDS --------------------
  async function loadContestBadgeMap() {
    if (!cs.sb) return;
    try {
      const { data, error } = await cs.sb
        .from('stories')
        .select('id, contest_badge, contest_track')
        .eq('is_contest', true)
        .limit(500);
      if (error) return;
      cs.badgeMap.clear();
      (data || []).forEach((r) => {
        cs.badgeMap.set(String(r.id), r.contest_badge || 'प्रतियोगिता रचना');
      });
      scheduleApplyBadges();
    } catch (e) {
      console.warn('contest badges', e);
    }
  }

  function scheduleApplyBadges() {
    if (cs.badgeRaf) return;
    cs.badgeRaf = requestAnimationFrame(() => {
      cs.badgeRaf = null;
      applyBadgesToDom();
    });
  }

  function applyBadgesToDom() {
    if (!cs.badgeMap.size) return;
    ['storyGrid', 'profileWorksGrid', 'pubAuthorWorksGrid'].forEach((gridId) => {
      const grid = document.getElementById(gridId);
      if (!grid) return;
      grid.querySelectorAll('.book[data-story]').forEach((card) => {
        const sid = String(card.dataset.story || '');
        const label = cs.badgeMap.get(sid);
        if (!label) return;
        if (card.querySelector('.vc-card-badge')) return;
        const tag = document.createElement('span');
        tag.className = 'vc-card-badge';
        tag.textContent = '🏆 ' + label;
        card.appendChild(tag);
      });
    });

    const myStories = document.getElementById('myStories');
    if (myStories) {
      myStories.querySelectorAll('.card').forEach((card) => {
        const btn = card.querySelector('[data-edit-story]');
        if (!btn) return;
        const sid = String(btn.dataset.editStory || '');
        const label = cs.badgeMap.get(sid);
        if (!label) return;
        const titleEl = card.querySelector('b');
        if (titleEl && !card.querySelector('.vc-inline-tag')) {
          const span = document.createElement('span');
          span.className = 'vc-inline-tag';
          span.textContent = '🏆 ' + label;
          titleEl.insertAdjacentElement('afterend', span);
        }
      });
    }
  }

  function observeMainAppCards() {
    const targets = ['storyGrid', 'profileWorksGrid', 'pubAuthorWorksGrid', 'myStories'];
    const obs = new MutationObserver(() => scheduleApplyBadges());
    targets.forEach((id) => {
      const el = document.getElementById(id);
      if (el) obs.observe(el, { childList: true, subtree: true });
    });
  }

  // -------------------- DATA LOADING --------------------
  async function loadContestData() {
    if (!cs.sb) return;
    try {
      const { data: contests, error } = await cs.sb
        .from('contests')
        .select('*')
        .order('is_active', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(1);
      if (error) throw error;
      cs.contest = (contests && contests[0]) || null;
      renderStudioBanner();

      if (cs.user) {
        const [adminRes, authorRes, profileRes] = await Promise.all([
          cs.sb.from('contest_admins').select('user_id').eq('user_id', cs.user.id).maybeSingle(),
          cs.sb.from('authors').select('*').eq('user_id', cs.user.id).maybeSingle(),
          cs.sb.from('profiles').select('*').eq('id', cs.user.id).maybeSingle()
        ]);
        cs.isAdmin = !!adminRes.data;
        cs.authorProfile = { ...(profileRes.data || {}), ...(authorRes.data || {}) };
      } else {
        cs.isAdmin = false;
        cs.authorProfile = null;
      }

      if (cs.contest && cs.user) {
        const [regRes, entryRes] = await Promise.all([
          cs.sb.from('contest_registrations').select('*').eq('contest_id', cs.contest.id).eq('user_id', cs.user.id).maybeSingle(),
          cs.sb.from('contest_entries').select('*').eq('contest_id', cs.contest.id).eq('user_id', cs.user.id).maybeSingle()
        ]);
        cs.registration = regRes.data || null;
        cs.myEntry = entryRes.data || null;

        if (cs.myEntry && cs.myEntry.story_id) {
          const [stRes, chRes] = await Promise.all([
            cs.sb.from('stories').select('*').eq('id', cs.myEntry.story_id).maybeSingle(),
            cs.sb.from('chapters').select('*').eq('story_id', cs.myEntry.story_id).order('chapter_number', { ascending: true })
          ]);
          cs.myStory = stRes.data || null;
          cs.myChapters = chRes.data || [];
        } else {
          cs.myStory = null;
          cs.myChapters = [];
        }
      } else {
        cs.registration = null;
        cs.myEntry = null;
        cs.myStory = null;
        cs.myChapters = [];
      }

      if (cs.contest) {
        const { data: feed, error: fErr } = await cs.sb
          .from('contest_public_feed')
          .select('*')
          .eq('contest_id', cs.contest.id)
          .order('published_at', { ascending: false })
          .limit(120);
        if (!fErr) cs.feedEntries = feed || [];
      } else {
        cs.feedEntries = [];
      }

      updateTopIcons();
      if (cs.shellOpen) renderContestCenter();
    } catch (e) {
      console.warn('loadContestData', e);
    }
  }

  function updateTopIcons() {
    const adminIcon = document.getElementById('vcAdminIcon');
    const regDot = document.getElementById('vcRegDot');
    const topSub = document.getElementById('vcTopSub');
    if (adminIcon) adminIcon.classList.toggle('hidden', !cs.isAdmin);
    if (regDot) regDot.classList.toggle('hidden', !cs.registration);
    if (topSub) topSub.textContent = cs.contest?.title || 'VFX NOVEL';
  }

  // -------------------- CONTEST CENTER UI --------------------
  async function openContestCenter() {
    const shell = document.getElementById('vcShell');
    if (!shell) return;
    cs.shellOpen = true;
    shell.classList.add('open');
    shell.setAttribute('aria-hidden', 'false');
    const bottomNav = document.getElementById('bottomNav');
    if (bottomNav) bottomNav.classList.add('hidden');
    renderContestCenter(true);
    await loadContestData();
    renderContestCenter(false);
  }

  function closeContestCenter() {
    const shell = document.getElementById('vcShell');
    if (!shell) return;
    cs.shellOpen = false;
    shell.classList.remove('open');
    shell.setAttribute('aria-hidden', 'true');
    const activeReader = document.getElementById('page-reader')?.classList.contains('active');
    const activeAuthor = document.getElementById('page-author')?.classList.contains('active');
    const bottomNav = document.getElementById('bottomNav');
    if (bottomNav && !activeReader && !activeAuthor) bottomNav.classList.remove('hidden');
  }

  function renderContestCenter(loading = false) {
    const wrap = document.getElementById('vcCenterScroll');
    if (!wrap) return;
    if (loading && !cs.contest) {
      wrap.innerHTML = '<div class="empty">प्रतियोगिता केंद्र लोड हो रहा है…</div>';
      return;
    }

    const c = cs.contest;
    const win = getContestWindowState();
    const selTrack = TRACKS[cs.selectedTrack] || TRACKS.story;
    const trackRules = c?.track_rules || {};
    const curRule = trackRules[selTrack.key] || {};

    let heroHtml = '';
    if (!c || (!c.is_active && !cs.isAdmin)) {
      heroHtml = `
        <div class="vc-hero">
          <div class="vc-hero-row">
            <span class="vc-studio-pill off">आगामी प्रतियोगिता</span>
          </div>
          <h2>नई प्रतियोगिता जल्द आ रही है</h2>
          <p>इस समय कोई लेखन प्रतियोगिता सक्रिय नहीं है। प्रतियोगिता शुरू होते ही कहानी, नोवल और काव्य तीनों श्रेणियों में लेखन यहाँ खुल जाएगा। ऊपर दिए गए आइकन से सामान्य पॉलिसी देख सकते हैं।</p>

        </div>
      `;
    } else {
      heroHtml = `
        <div class="vc-hero">
          <div class="vc-hero-row">
            <span class="vc-studio-pill ${win.open ? '' : 'off'}">${esc(win.label)}</span>
            ${!c.is_active && cs.isAdmin ? '<span class="pill draft">एडमिन प्रीव्यू (अभी बंद)</span>' : ''}
          </div>
          <h2>${esc(c.title)}</h2>
          ${c.description ? `<p>${esc(c.description)}</p>` : '<p>कहानी, नोवल और काव्य — अपनी विधा चुनें और प्रीमियम लेखन कक्ष में रचना लिखें।</p>'}
          <div class="vc-meta-line">
            <span>📅 अंतिम तिथि: <b>${esc(formatDateIN(c.ends_at))}</b></span>
            <span>✍️ सीमा: <b>1 लेखक = 1 रचना</b></span>
          </div>
        </div>
      `;
    }

    // 3 Tracks Selector
    const tracksHtml = `
      <div class="vc-tracks">
        ${Object.values(TRACKS).map((t) => `
          <button type="button" class="vc-track-card ${cs.selectedTrack === t.key ? 'active' : ''}" data-vc-track="${t.key}">
            <span class="vc-track-ico">${t.icon}</span>
            <strong>${esc(t.label)}</strong>
            <small>${esc(t.desc)}</small>
          </button>
        `).join('')}
      </div>
    `;

    // Action CTA Box
    let ctaTitle = '';
    let ctaSub = '';
    let ctaBtnHtml = '';

    if (!win.open && !cs.isAdmin) {
      if (win.reason === 'ended') {
        ctaTitle = cs.myEntry ? `आपकी प्रविष्टि: ${cs.myEntry.title}` : 'प्रतियोगिता की अंतिम तिथि समाप्त';
        ctaSub = 'अंतिम तिथि के बाद नई प्रविष्टि या संपादन लॉक है। प्रकाशित रचनाएँ नीचे पढ़ सकते हैं।';
        ctaBtnHtml = cs.myEntry
          ? `<button type="button" class="btn sm" id="vcMainWriteBtn">रचना देखें (लॉक)</button>`
          : '';
      } else {
        ctaTitle = 'प्रतियोगिता शुरू होने की प्रतीक्षा';
        ctaSub = 'एडमिन द्वारा प्रतियोगिता चालू करते ही लिखने का विकल्प सक्रिय हो जाएगा।';
      }
    } else if (!cs.user) {
      ctaTitle = 'भाग लेने के लिए लॉगिन आवश्यक है';
      ctaSub = 'अपनी मुख्य VFX NOVEL प्रोफ़ाइल से Google Login करें।';
      ctaBtnHtml = `<button type="button" class="btn primary" id="vcGoLoginBtn">Google Login करें</button>`;
    } else if (cs.myEntry) {
      const tr = TRACKS[cs.myEntry.track] || TRACKS.story;
      const stTxt = cs.myEntry.status === 'published'
        ? 'प्रकाशित'
        : (cs.myEntry.status === 'disqualified' ? 'अयोग्य घोषित' : 'ड्राफ्ट');
      ctaTitle = `आपकी प्रविष्टि (${tr.label}): ${cs.myEntry.title}`;
      ctaSub = `स्थिति: ${stTxt} · ${Number(cs.myEntry.word_count || 0)} शब्द · ${canAuthorEdit() ? 'अंतिम तिथि तक संपादन खुला है' : 'संपादन लॉक है'}`;
      ctaBtnHtml = `<button type="button" class="btn primary" id="vcMainWriteBtn">${canAuthorEdit() ? '✍️ रचना संपादित करें' : 'रचना देखें'}</button>`;
    } else if (!cs.registration) {
      ctaTitle = `${selTrack.fullLabel} में भाग लें`;
      ctaSub = 'लिखने से पहले एक बार 18+ आयु व संपर्क पंजीकरण पूरा करें।';
      ctaBtnHtml = `<button type="button" class="btn primary" id="vcMainWriteBtn">पंजीकरण करें और लिखें</button>`;
    } else {
      ctaTitle = `${selTrack.fullLabel} के लिए तैयार`;
      ctaSub = curRule.ai_rule ? `AI नियम: ${curRule.ai_rule}` : 'प्रीमियम लेखन कक्ष में अपनी प्रतियोगिता रचना लिखें।';
      ctaBtnHtml = `<button type="button" class="btn primary" id="vcMainWriteBtn">✍️ प्रतियोगिता के लिए लिखें</button>`;
    }

    const ctaHtml = `
      <div class="vc-cta-box">
        <div class="vc-cta-info">
          <b>${esc(ctaTitle)}</b>
          <small>${esc(ctaSub)}</small>
        </div>
        ${ctaBtnHtml}
      </div>
    `;

    // Published Contest Entries Feed
    const filtered = cs.feedEntries.filter((e) => cs.feedFilter === 'all' || e.track === cs.feedFilter);
    const entriesHtml = filtered.length
      ? `<div class="vc-entries-grid">
          ${filtered.map((e) => `
            <article class="vc-entry-card" data-vc-open-story="${esc(e.story_id)}">
              <span class="vc-card-badge">🏆 ${esc(e.badge_label || 'प्रतियोगिता रचना')}</span>
              <img class="vc-entry-cover" src="${esc(e.cover_url || fallbackCover(e.title))}" alt="${esc(e.title)}">
              <div class="vc-entry-body">
                <div class="vc-entry-title">${esc(e.title)}</div>
                <div class="vc-entry-author" data-vc-open-author="${esc(e.author_id)}">${esc(e.pen_name || 'लेखक')}</div>
                <div style="font-size:10.5px;color:var(--muted)">${esc((TRACKS[e.track]?.label || '') + (e.genre ? ' · ' + e.genre : ''))}</div>
                <div class="vc-entry-meta">
                  <span>👁 ${Number(e.views || 0)}</span>
                  <span>♥ ${Number(e.likes || 0)}</span>
                </div>
              </div>
            </article>
          `).join('')}
        </div>`
      : `<div class="empty">इस श्रेणी में अभी कोई प्रकाशित प्रतियोगिता रचना नहीं है।</div>`;

    wrap.innerHTML = `
      ${heroHtml}
      ${tracksHtml}
      ${ctaHtml}
      <div class="vc-sec-head">
        <h3>प्रतियोगिता की रचनाएँ</h3>
        <span class="pill">${filtered.length} रचनाएँ</span>
      </div>
      <div class="vc-filter-row">
        <button type="button" class="vc-chip ${cs.feedFilter === 'all' ? 'active' : ''}" data-vc-filter="all">सभी</button>
        <button type="button" class="vc-chip ${cs.feedFilter === 'story' ? 'active' : ''}" data-vc-filter="story">कहानी</button>
        <button type="button" class="vc-chip ${cs.feedFilter === 'novel' ? 'active' : ''}" data-vc-filter="novel">नोवल</button>
        <button type="button" class="vc-chip ${cs.feedFilter === 'poetry' ? 'active' : ''}" data-vc-filter="poetry">काव्य</button>
      </div>
      ${entriesHtml}
    `;

    wrap.querySelectorAll('[data-vc-track]').forEach((btn) => {
      btn.addEventListener('click', () => {
        cs.selectedTrack = btn.dataset.vcTrack;
        renderContestCenter();
      });
    });
    wrap.querySelectorAll('[data-vc-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        cs.feedFilter = btn.dataset.vcFilter;
        renderContestCenter();
      });
    });
    const loginBtn = document.getElementById('vcGoLoginBtn');
    if (loginBtn) {
      loginBtn.addEventListener('click', () => {
        closeContestCenter();
        document.getElementById('settingsBtn')?.click();
      });
    }
    const writeBtn = document.getElementById('vcMainWriteBtn');
    if (writeBtn) {
      writeBtn.addEventListener('click', handleStartContestWriting);
    }
    wrap.querySelectorAll('[data-vc-open-author]').forEach((el) => {
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const aid = el.dataset.vcOpenAuthor;
        if (!aid) return;
        closeContestCenter();
        triggerMainAuthorOpen(aid);
      });
    });
    wrap.querySelectorAll('[data-vc-open-story]').forEach((card) => {
      card.addEventListener('click', () => {
        const sid = card.dataset.vcOpenStory;
        if (!sid) return;
        closeContestCenter();
        triggerMainStoryOpen(sid);
      });
    });
  }

  // Bridge to open story/author in main index.html without editing index.html
  function triggerMainStoryOpen(storyId) {
    const grid = document.getElementById('storyGrid');
    if (!grid) return;
    const existing = grid.querySelector(`[data-story="${CSS.escape(String(storyId))}"]`);
    if (existing) {
      existing.click();
      return;
    }
    const temp = document.createElement('span');
    temp.dataset.story = String(storyId);
    temp.style.display = 'none';
    grid.appendChild(temp);
    temp.click();
    temp.remove();
  }

  function triggerMainAuthorOpen(authorId) {
    const temp = document.createElement('span');
    temp.dataset.openAuthor = String(authorId);
    temp.style.display = 'none';
    document.body.appendChild(temp);
    temp.click();
    temp.remove();
  }

  // -------------------- SHEETS (POLICY / RULES / REGISTRATION / ADMIN) --------------------
  function openSheet(html) {
    const back = document.getElementById('vcSheetBack');
    const body = document.getElementById('vcSheetBody');
    if (!back || !body) return;
    body.innerHTML = html;
    back.classList.add('open');
  }

  function closeSheet() {
    const back = document.getElementById('vcSheetBack');
    const body = document.getElementById('vcSheetBody');
    if (!back || !body) return;
    back.classList.remove('open');
    body.innerHTML = '';
  }

  function openPolicySheet() {
    const text = cs.contest?.general_policy_text ||
      'इस प्रतियोगिता में भाग लेने के लिए प्रतिभागी की उम्र कम से कम 18 वर्ष होनी अनिवार्य है। यदि कोई प्रतिभागी 18 वर्ष से कम उम्र का पाया जाता है या गलत जानकारी देता है, तो उसकी प्रविष्टि तुरंत रद्द (disqualify) कर दी जाएगी और लागू भारतीय कानून के अनुसार आवश्यक कानूनी कार्यवाही की जा सकती है। पंजीकरण में दिया गया मोबाइल नंबर पूर्णतः गोपनीय रहेगा और केवल एडमिन द्वारा संपर्क हेतु उपयोग किया जाएगा।';
    openSheet(`
      <div class="vc-sheet-head">
        <h3>🛡️ प्रतियोगिता पॉलिसी</h3>
        <button type="button" class="btn sm" id="vcCloseSheet">बंद करें</button>
      </div>
      <div class="vc-policy-box">${esc(text)}</div>
      <div class="vc-rule-card">
        <b>मुख्य स्थायी बिंदु:</b><br>
        • आयु सीमा: कम से कम <b>18 वर्ष</b> अनिवार्य (जन्म तिथि सत्यापन)।<br>
        • गोपनीयता: मोबाइल नंबर पब्लिक प्रोफ़ाइल या Read फ़ीड पर नहीं दिखेगा।<br>
        • प्रविष्टि सीमा: एक प्रतियोगिता में एक लेखक केवल <b>1 रचना</b> भेज सकता है (नोवल में अनेक भाग जुड़ सकते हैं)।<br>
        • रचना पर Read फ़ीड, मुख्य प्रोफ़ाइल व प्रतियोगिता पेज पर हमेशा <b>प्रतियोगिता टैग</b> रहेगा।
      </div>
    `);
    document.getElementById('vcCloseSheet')?.addEventListener('click', closeSheet);
  }

  function openRulesSheet() {
    const c = cs.contest;
    const tr = c?.track_rules || {};
    const fmtWordRange = (r) => {
      if (r?.min_words && r?.max_words) return `${r.min_words} से ${r.max_words} शब्द`;
      if (r?.min_words) return `न्यूनतम ${r.min_words} शब्द`;
      if (r?.max_words) return `अधिकतम ${r.max_words} शब्द`;
      return 'प्रतियोगिता चालू होते समय तय';
    };
    openSheet(`
      <div class="vc-sheet-head">
        <h3>📋 प्रतियोगिता नियम</h3>
        <button type="button" class="btn sm" id="vcCloseSheet">बंद करें</button>
      </div>
      <div class="vc-rule-card">
        <b>${esc(c?.title || 'लेखन प्रतियोगिता')}</b><br>
        • प्रारंभ तिथि: ${esc(formatDateIN(c?.starts_at))}<br>
        • अंतिम तिथि: <b>${esc(formatDateIN(c?.ends_at))}</b> (इसके बाद बदलाव अपने-आप लॉक)<br>
        • व्यू काउंट: Read फ़ीड, मुख्य प्रोफ़ाइल और प्रतियोगिता पेज के सभी व्यू एक साथ जुड़ेंगे।
      </div>
      ${Object.values(TRACKS).map((t) => {
        const r = tr[t.key] || {};
        return `
          <div class="vc-rule-card">
            <b>${t.icon} ${esc(t.fullLabel)}</b><br>
            • AI नियम: ${esc(r.ai_rule || 'प्रतियोगिता चालू होते समय बताया जाएगा')}<br>
            • शब्द सीमा: ${esc(fmtWordRange(r))}
          </div>
        `;
      }).join('')}
    `);
    document.getElementById('vcCloseSheet')?.addEventListener('click', closeSheet);
  }

  function openRegistrationSheet(afterSuccessCb = null) {
    if (!cs.user) {
      openSheet(`
        <div class="vc-sheet-head">
          <h3>👤 प्रतियोगिता पंजीकरण</h3>
          <button type="button" class="btn sm" id="vcCloseSheet">बंद करें</button>
        </div>
        <p class="muted" style="font-size:13px">पंजीकरण करने के लिए पहले अपने VFX NOVEL अकाउंट से Google Login करें।</p>
        <button type="button" class="btn primary" id="vcRegGoLogin" style="width:100%">Google Login पर जाएँ</button>
      `);
      document.getElementById('vcCloseSheet')?.addEventListener('click', closeSheet);
      document.getElementById('vcRegGoLogin')?.addEventListener('click', () => {
        closeSheet();
        closeContestCenter();
        document.getElementById('settingsBtn')?.click();
      });
      return;
    }

    const reg = cs.registration;
    if (reg) {
      openSheet(`
        <div class="vc-sheet-head">
          <h3>👤 आपका प्रतियोगिता पंजीकरण</h3>
          <button type="button" class="btn sm" id="vcCloseSheet">बंद करें</button>
        </div>
        <div class="vc-rule-card">
          <span class="pill good" style="margin-bottom:8px">✓ पंजीकृत · 18+ सत्यापित</span><br>
          <b>पूरा नाम:</b> ${esc(reg.full_name)}<br>
          <b>मोबाइल नंबर:</b> ${esc(maskMobile(reg.mobile_number))} <small class="muted">(गोपनीय · केवल एडमिन संपर्क हेतु)</small><br>
          <b>जन्म तिथि:</b> ${esc(reg.date_of_birth)}<br>
          <b>पॉलिसी सहमति:</b> स्वीकृत ✓
        </div>
        <p class="muted" style="font-size:11.5px">यह पंजीकरण आपकी मुख्य VFX NOVEL प्रोफ़ाइल से जुड़ा है।</p>
      `);
      document.getElementById('vcCloseSheet')?.addEventListener('click', closeSheet);
      return;
    }

    const win = getContestWindowState();
    const locked = !win.open && !cs.isAdmin;
    const defaultName = cs.authorProfile?.full_name || cs.authorProfile?.pen_name || cs.user.user_metadata?.full_name || '';

    openSheet(`
      <div class="vc-sheet-head">
        <h3>👤 प्रतियोगिता पंजीकरण (18+ अनिवार्य)</h3>
        <button type="button" class="btn sm" id="vcCloseSheet">बंद करें</button>
      </div>
      ${locked ? '<p class="muted" style="font-size:13px">प्रतियोगिता चालू होने पर पंजीकरण खुलेगा।</p>' : `
        <p class="muted" style="font-size:12px;margin-top:0">यह फॉर्म आपकी मुख्य प्रोफ़ाइल से जुड़ेगा। मोबाइल नंबर पब्लिक नहीं दिखेगा।</p>
        <div class="field">
          <label>पूरा नाम (आधिकारिक नाम) *</label>
          <input id="vcRegName" maxlength="80" value="${esc(defaultName)}" placeholder="आपका पूरा नाम">
        </div>
        <div class="field">
          <label>मोबाइल नंबर (संपर्क के लिए — गोपनीय) *</label>
          <input id="vcRegMobile" type="tel" maxlength="15" placeholder="10 अंकों का मोबाइल नंबर (जैसे 9876543210)">
        </div>
        <div class="field">
          <label>जन्म तिथि (कम से कम 18 वर्ष अनिवार्य) *</label>
          <input id="vcRegDob" type="date">
        </div>
        <label class="vc-check-row">
          <input type="checkbox" id="vcRegAgree">
          <span>मैं पुष्टि करता/करती हूँ कि मेरी उम्र <b>18 वर्ष या उससे अधिक</b> है, मेरे द्वारा दी गई जानकारी सत्य है, और मैं प्रतियोगिता पॉलिसी व लागू भारतीय कानून की शर्तों से सहमत हूँ।</span>
        </label>
        <button type="button" class="btn primary" id="vcRegSubmitBtn" style="width:100%">पंजीकरण सुरक्षित करें</button>
      `}
    `);

    document.getElementById('vcCloseSheet')?.addEventListener('click', closeSheet);
    document.getElementById('vcRegSubmitBtn')?.addEventListener('click', async () => {
      const btn = document.getElementById('vcRegSubmitBtn');
      const full_name = (document.getElementById('vcRegName')?.value || '').trim();
      const rawMobile = (document.getElementById('vcRegMobile')?.value || '').replace(/[\s-]/g, '');
      const date_of_birth = (document.getElementById('vcRegDob')?.value || '').trim();
      const agreed = !!document.getElementById('vcRegAgree')?.checked;

      if (full_name.length < 2) return vcToast('कृपया अपना सही पूरा नाम लिखें।');
      if (!/^(\+91|91)?[6-9][0-9]{9}$/.test(rawMobile)) return vcToast('कृपया मान्य 10 अंकों का भारतीय मोबाइल नंबर डालें।');
      if (!date_of_birth) return vcToast('कृपया अपनी जन्म तिथि चुनें।');
      if (!isAtLeast18(date_of_birth)) return vcToast('प्रतियोगिता में भाग लेने के लिए उम्र कम से कम 18 वर्ष होनी अनिवार्य है।');
      if (!agreed) return vcToast('आगे बढ़ने के लिए पॉलिसी व 18+ घोषणा पर टिक करें।');

      btn.disabled = true;
      try {
        const { data, error } = await cs.sb
          .from('contest_registrations')
          .insert({
            contest_id: cs.contest.id,
            user_id: cs.user.id,
            full_name,
            mobile_number: rawMobile,
            date_of_birth,
            policy_accepted: true,
            policy_version: cs.contest.policy_version || 'v1'
          })
          .select('*')
          .single();
        if (error) throw error;
        cs.registration = data;
        updateTopIcons();
        renderContestCenter();
        closeSheet();
        vcToast('पंजीकरण सफल हो गया।');
        if (typeof afterSuccessCb === 'function') afterSuccessCb();
      } catch (e) {
        vcToast(e.message || 'पंजीकरण सेव नहीं हो सका।');
      } finally {
        btn.disabled = false;
      }
    });
  }

  // -------------------- ADMIN PANEL (ON/OFF, TIMING, AI RULES, PARTICIPANTS) --------------------
  async function openAdminSheet() {
    if (!cs.isAdmin || !cs.contest) return;
    const c = cs.contest;
    const tr = c.track_rules || {};

    openSheet(`
      <div class="vc-sheet-head">
        <h3>⚙️ प्रतियोगिता एडमिन कंट्रोल</h3>
        <button type="button" class="btn sm" id="vcCloseSheet">बंद करें</button>
      </div>
      <label class="vc-check-row" style="padding:10px;border:1px solid var(--line);border-radius:12px;background:var(--panel2)">
        <input type="checkbox" id="vcAdmActive" ${c.is_active ? 'checked' : ''}>
        <span><b>प्रतियोगिता चालू (LIVE) रखें</b><br><small class="muted">बंद रखने पर लेखकों को "नई प्रतियोगिता जल्द आ रही है" दिखेगा।</small></span>
      </label>
      <div class="field"><label>प्रतियोगिता शीर्षक</label><input id="vcAdmTitle" value="${esc(c.title)}"></div>
      <div class="field"><label>संक्षिप्त विवरण (वैकल्पिक)</label><textarea id="vcAdmDesc" rows="2">${esc(c.description || '')}</textarea></div>
      <div class="row wrap">
        <div class="field" style="flex:1;min-width:160px"><label>प्रारंभ तिथि व समय</label><input id="vcAdmStart" type="datetime-local" value="${esc(toDatetimeLocalValue(c.starts_at))}"></div>
        <div class="field" style="flex:1;min-width:160px"><label>अंतिम तिथि व समय (एडिट लॉक)</label><input id="vcAdmEnd" type="datetime-local" value="${esc(toDatetimeLocalValue(c.ends_at))}"></div>
      </div>

      ${Object.values(TRACKS).map((t) => {
        const r = tr[t.key] || {};
        return `
          <div class="vc-rule-card">
            <b>${t.icon} ${esc(t.label)} नियम</b>
            <div class="field" style="margin:6px 0"><label>AI नियम</label><input id="vcAdmAi_${t.key}" value="${esc(r.ai_rule || '')}" placeholder="AI उपयोग का नियम लिखें"></div>

            <div class="row">
              <div class="field" style="flex:1;margin:4px 0"><label>न्यूनतम शब्द</label><input id="vcAdmMin_${t.key}" type="number" min="0" value="${r.min_words ?? ''}"></div>
              <div class="field" style="flex:1;margin:4px 0"><label>अधिकतम शब्द</label><input id="vcAdmMax_${t.key}" type="number" min="0" value="${r.max_words ?? ''}"></div>
            </div>
          </div>
        `;
      }).join('')}

      <button type="button" class="btn primary" id="vcAdmSaveBtn" style="width:100%;margin-bottom:16px">सेटिंग्स सेव करें</button>
      <h4 style="margin:8px 0">पंजीकृत प्रतिभागी व प्रविष्टियाँ (गोपनीय)</h4>
      <div id="vcAdmParticipants"><div class="muted" style="font-size:12px">लोड हो रहा है…</div></div>
    `);

    document.getElementById('vcCloseSheet')?.addEventListener('click', closeSheet);
    document.getElementById('vcAdmSaveBtn')?.addEventListener('click', async () => {
      const btn = document.getElementById('vcAdmSaveBtn');
      const toIso = (id) => {
        const v = document.getElementById(id)?.value;
        return v ? new Date(v).toISOString() : null;
      };
      const toNum = (id) => {
        const v = document.getElementById(id)?.value;
        return v !== '' && v !== null ? Number(v) : null;
      };
      const nextTrackRules = {};
      ['story', 'novel', 'poetry'].forEach((k) => {
        nextTrackRules[k] = {
          enabled: true,
          min_words: toNum('vcAdmMin_' + k),
          max_words: toNum('vcAdmMax_' + k),
          ai_rule: (document.getElementById('vcAdmAi_' + k)?.value || '').trim()
        };
      });

      btn.disabled = true;
      try {
        const { data, error } = await cs.sb
          .from('contests')
          .update({
            is_active: !!document.getElementById('vcAdmActive')?.checked,
            title: (document.getElementById('vcAdmTitle')?.value || '').trim() || c.title,
            description: (document.getElementById('vcAdmDesc')?.value || '').trim(),
            starts_at: toIso('vcAdmStart'),
            ends_at: toIso('vcAdmEnd'),
            track_rules: nextTrackRules,
            updated_at: new Date().toISOString()
          })
          .eq('id', c.id)
          .select('*')
          .single();
        if (error) throw error;
        cs.contest = data;
        renderStudioBanner();
        renderContestCenter();
        vcToast('प्रतियोगिता सेटिंग्स अपडेट हो गईं।');
      } catch (e) {
        vcToast('अपडेट विफल: ' + (e.message || ''));
      } finally {
        btn.disabled = false;
      }
    });

    // Load registered participants (Admin RLS allows reading mobile_number & DOB)
    try {
      const [{ data: regs }, { data: entries }] = await Promise.all([
        cs.sb.from('contest_registrations').select('*').eq('contest_id', c.id).order('created_at', { ascending: false }),
        cs.sb.from('contest_entries').select('*').eq('contest_id', c.id)
      ]);
      const entryByUser = new Map((entries || []).map((e) => [String(e.user_id), e]));
      const box = document.getElementById('vcAdmParticipants');
      if (!box) return;
      if (!regs || !regs.length) {
        box.innerHTML = '<div class="muted" style="font-size:12px">अभी कोई पंजीकरण नहीं है।</div>';
        return;
      }
      box.innerHTML = `
        <div style="overflow:auto">
          <table class="vc-admin-table">
            <thead><tr><th>नाम / मोबाइल</th><th>DOB</th><th>प्रविष्टि</th><th>एक्शन</th></tr></thead>
            <tbody>
              ${regs.map((r) => {
                const en = entryByUser.get(String(r.user_id));
                return `
                  <tr>
                    <td><b>${esc(r.full_name)}</b><br><small>${esc(r.mobile_number)}</small></td>
                    <td>${esc(r.date_of_birth)}</td>
                    <td>${en ? `${esc(en.title)}<br><small class="muted">${esc(TRACKS[en.track]?.label || en.track)} · ${esc(en.status)}</small>` : '<small class="muted">अभी नहीं लिखी</small>'}</td>
                    <td>${en ? `<button type="button" class="btn sm ${en.status === 'disqualified' ? '' : 'danger'}" data-adm-dq="${esc(en.id)}" data-adm-st="${esc(en.status)}">${en.status === 'disqualified' ? 'बहाल करें' : 'अयोग्य'}</button>` : '—'}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;
      box.querySelectorAll('[data-adm-dq]').forEach((b) => {
        b.addEventListener('click', async () => {
          const eid = b.dataset.admDq;
          const nextStatus = b.dataset.admSt === 'disqualified' ? 'published' : 'disqualified';
          const { error } = await cs.sb.from('contest_entries').update({ status: nextStatus }).eq('id', eid);
          if (error) return vcToast(error.message);
          vcToast(nextStatus === 'disqualified' ? 'प्रविष्टि अयोग्य घोषित की गई।' : 'प्रविष्टि बहाल की गई।');
          await loadContestData();
          openAdminSheet();
        });
      });
    } catch (e) {
      const box = document.getElementById('vcAdmParticipants');
      if (box) box.innerHTML = `<div class="muted">डेटा लोड नहीं हुआ: ${esc(e.message)}</div>`;
    }
  }

  // -------------------- PREMIUM CONTEST EDITOR --------------------
  function handleStartContestWriting() {
    if (!cs.user) {
      closeContestCenter();
      document.getElementById('settingsBtn')?.click();
      return;
    }
    if (!cs.registration && !cs.myEntry) {
      openRegistrationSheet(() => openPremiumEditor());
      return;
    }
    openPremiumEditor();
  }

  function fillEditorGenres(track, selectedGenre = '') {
    const sel = document.getElementById('vcEdGenre');
    if (!sel) return;
    const list = (TRACKS[track] || TRACKS.story).genres;
    sel.innerHTML = list.map((g) => `<option value="${esc(g)}">${esc(g)}</option>`).join('');
    if (selectedGenre && list.includes(selectedGenre)) {
      sel.value = selectedGenre;
    }
  }

  function edAutoSaveKey() {
    return `vfx_contest_draft_${cs.contest?.id || 'c'}_${cs.user?.id || 'u'}`;
  }

  function saveEditorAutoBackup() {
    if (!cs.editorOpen || !canAuthorEdit()) return;
    syncActiveChapterFromInputs();
    try {
      localStorage.setItem(edAutoSaveKey(), JSON.stringify({
        track: document.getElementById('vcEdTrack')?.value || 'story',
        genre: document.getElementById('vcEdGenre')?.value || '',
        title: document.getElementById('vcEdTitle')?.value || '',
        pen_name: document.getElementById('vcEdPenName')?.value || '',
        synopsis: document.getElementById('vcEdSynopsis')?.value || '',
        cover_url: document.getElementById('vcEdCoverUrl')?.value || '',
        chapters: cs.edChapters,
        ts: Date.now()
      }));
      const t = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const el = document.getElementById('vcEdAutoSave');
      if (el) el.textContent = `ऑटो-सेव · ${t}`;
    } catch {}
  }

  function clearEditorAutoBackup() {
    try { localStorage.removeItem(edAutoSaveKey()); } catch {}
  }

  function openPremiumEditor() {
    const ed = document.getElementById('vcEditor');
    if (!ed) return;
    cs.editorOpen = true;
    cs.focusMode = false;
    ed.classList.remove('focus-mode');
    ed.classList.add('open');
    ed.setAttribute('aria-hidden', 'false');
    applyEditorTheme(cs.editorTheme);

    const editable = canAuthorEdit();
    document.getElementById('vcEdLockBar')?.classList.toggle('hidden', editable);

    const track = cs.myEntry?.track || cs.selectedTrack || 'story';
    const genre = cs.myEntry?.genre || cs.myStory?.genre || '';
    const title = cs.myStory?.title || cs.myEntry?.title || '';
    const penName = cs.myStory?.pen_name || getDefaultPenName();
    const synopsis = cs.myStory?.synopsis || '';
    const coverUrl = cs.myStory?.cover_url || cs.myEntry?.cover_url || '';

    document.getElementById('vcEdTrack').value = track;
    fillEditorGenres(track, genre);
    document.getElementById('vcEdTitle').value = title;
    document.getElementById('vcEdPenName').value = penName;
    document.getElementById('vcEdSynopsis').value = synopsis;
    document.getElementById('vcEdCoverUrl').value = coverUrl;
    document.getElementById('vcEdCoverFile').value = '';

    const prev = document.getElementById('vcEdCoverPrev');
    if (coverUrl) {
      prev.src = coverUrl;
      prev.classList.remove('hidden');
    } else {
      prev.classList.add('hidden');
    }

    if (cs.myChapters && cs.myChapters.length) {
      cs.edChapters = cs.myChapters.map((ch) => ({
        id: ch.id,
        title: ch.title || '',
        content: ch.content || '',
        status: ch.status || 'draft'
      }));
    } else {
      cs.edChapters = [{
        id: null,
        title: track === 'novel' ? 'भाग 1' : (title || 'मुख्य रचना'),
        content: '',
        status: 'draft'
      }];
    }

    // Restore newer unsaved local backup if available and editable
    if (editable) {
      try {
        const raw = localStorage.getItem(edAutoSaveKey());
        if (raw) {
          const saved = JSON.parse(raw);
          const dbWords = cs.edChapters.reduce((sum, c) => sum + wordsOf(c.content), 0);
          const localWords = (saved.chapters || []).reduce((sum, c) => sum + wordsOf(c.content), 0);
          if (saved && localWords > dbWords && localWords > 0) {
            if (saved.title && !title) document.getElementById('vcEdTitle').value = saved.title;
            if (saved.synopsis && !synopsis) document.getElementById('vcEdSynopsis').value = saved.synopsis;
            if (Array.isArray(saved.chapters) && saved.chapters.length) {
              cs.edChapters = saved.chapters;
              vcToast('पिछला अधूरा लिखा हुआ ऑटो-सेव से वापस आ गया।');
            }
          }
        }
      } catch {}
    }

    cs.activeChIdx = 0;
    updateEditorTrackUI();
    renderEpisodeStrip();
    loadActiveChapterIntoInputs();
    setEditorReadOnly(!editable);
    setEditorTab(cs.myEntry ? 'write' : 'info');

    clearInterval(cs.autoSaveTimer);
    if (editable) {
      cs.autoSaveTimer = setInterval(saveEditorAutoBackup, 5000);
    }
  }

  function closePremiumEditor() {
    if (canAuthorEdit()) saveEditorAutoBackup();
    clearInterval(cs.autoSaveTimer);
    cs.autoSaveTimer = null;
    cs.editorOpen = false;
    cs.focusMode = false;
    const ed = document.getElementById('vcEditor');
    if (ed) {
      ed.classList.remove('open', 'focus-mode');
      ed.setAttribute('aria-hidden', 'true');
    }
  }

  function setEditorReadOnly(locked) {
    ['vcEdTrack', 'vcEdGenre', 'vcEdTitle', 'vcEdPenName', 'vcEdCoverFile', 'vcEdCoverUrl', 'vcEdSynopsis', 'vcEdChTitle', 'vcEdContent'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.disabled = locked;
    });
    const draftBtn = document.getElementById('vcEdDraftBtn');
    const pubBtn = document.getElementById('vcEdPublishBtn');
    if (draftBtn) draftBtn.classList.toggle('hidden', locked);
    if (pubBtn) pubBtn.classList.toggle('hidden', locked);
  }

  function setEditorTab(tab) {
    cs.editorTab = tab === 'write' ? 'write' : 'info';
    document.querySelectorAll('[data-ed-tab]').forEach((b) => {
      b.classList.toggle('active', b.dataset.edTab === cs.editorTab);
    });
    document.getElementById('vcEdInfoPane')?.classList.toggle('hidden', cs.editorTab !== 'info');
    document.getElementById('vcEdWritePane')?.classList.toggle('hidden', cs.editorTab !== 'write');
    document.getElementById('vcEdToolbar')?.classList.toggle('hidden', cs.editorTab !== 'write');
    if (cs.editorTab === 'write') {
      const track = document.getElementById('vcEdTrack')?.value || 'story';
      const mainTitle = (document.getElementById('vcEdTitle')?.value || '').trim();
      if (track !== 'novel' && mainTitle && cs.edChapters[0] && (!cs.edChapters[0].title || cs.edChapters[0].title === 'मुख्य रचना')) {
        cs.edChapters[0].title = mainTitle;
        document.getElementById('vcEdChTitle').value = mainTitle;
      }
      updateEditorStats();
    }
  }

  function applyEditorTheme(theme) {
    cs.editorTheme = ['paper', 'sepia', 'dark'].includes(theme) ? theme : 'paper';
    localStorage.setItem('vfx-contest-ed-theme', cs.editorTheme);
    const ed = document.getElementById('vcEditor');
    if (ed) ed.setAttribute('data-ed-theme', cs.editorTheme);
    document.querySelectorAll('[data-ed-theme-btn]').forEach((b) => {
      b.classList.toggle('active', b.dataset.edThemeBtn === cs.editorTheme);
    });
    const ta = document.getElementById('vcEdContent');
    if (ta) ta.style.fontSize = cs.editorFont + 'px';
  }

  function updateEditorTrackUI() {
    const track = document.getElementById('vcEdTrack')?.value || 'story';
    const tObj = TRACKS[track] || TRACKS.story;
    const badge = document.getElementById('vcEdTrackBadge');
    if (badge) badge.textContent = `${tObj.icon} ${tObj.label}`;
    const isNovel = track === 'novel';
    document.getElementById('vcEpStrip')?.classList.toggle('hidden', !isNovel);
    const epLabel = document.getElementById('vcEpLabel');
    if (epLabel) epLabel.textContent = isNovel ? `नोवल · भाग ${cs.activeChIdx + 1}` : `${tObj.label} लेखन`;
    const delBtn = document.getElementById('vcDelEpBtn');
    if (delBtn) delBtn.classList.toggle('hidden', !isNovel || cs.edChapters.length <= 1 || !canAuthorEdit());
  }

  function syncActiveChapterFromInputs() {
    const ch = cs.edChapters[cs.activeChIdx];
    if (!ch) return;
    ch.title = document.getElementById('vcEdChTitle')?.value || '';
    ch.content = document.getElementById('vcEdContent')?.value || '';
  }

  function loadActiveChapterIntoInputs() {
    const ch = cs.edChapters[cs.activeChIdx] || { title: '', content: '' };
    const titleEl = document.getElementById('vcEdChTitle');
    const bodyEl = document.getElementById('vcEdContent');
    if (titleEl) titleEl.value = ch.title || '';
    if (bodyEl) {
      bodyEl.value = ch.content || '';
      bodyEl.style.fontSize = cs.editorFont + 'px';
    }
    updateEditorTrackUI();
    updateEditorStats();
  }

  function renderEpisodeStrip() {
    const strip = document.getElementById('vcEpStrip');
    if (!strip) return;
    const editable = canAuthorEdit();
    strip.innerHTML = cs.edChapters.map((c, idx) => `
      <button type="button" class="vc-ep-pill ${idx === cs.activeChIdx ? 'active' : ''}" data-ep-idx="${idx}">
        भाग ${idx + 1}
      </button>
    `).join('') + (editable ? `<button type="button" class="vc-ep-pill" id="vcAddEpBtn">＋ नया भाग</button>` : '');

    strip.querySelectorAll('[data-ep-idx]').forEach((b) => {
      b.addEventListener('click', () => {
        syncActiveChapterFromInputs();
        cs.activeChIdx = Number(b.dataset.epIdx);
        renderEpisodeStrip();
        loadActiveChapterIntoInputs();
      });
    });
    document.getElementById('vcAddEpBtn')?.addEventListener('click', () => {
      syncActiveChapterFromInputs();
      cs.edChapters.push({ id: null, title: `भाग ${cs.edChapters.length + 1}`, content: '', status: 'draft' });
      cs.activeChIdx = cs.edChapters.length - 1;
      renderEpisodeStrip();
      loadActiveChapterIntoInputs();
    });
  }

  function updateEditorStats() {
    syncActiveChapterFromInputs();
    const totalWords = cs.edChapters.reduce((sum, c) => sum + wordsOf(c.content), 0);
    const activeWords = wordsOf(cs.edChapters[cs.activeChIdx]?.content || '');
    const mins = readingMins(totalWords);
    const track = document.getElementById('vcEdTrack')?.value || 'story';
    const el = document.getElementById('vcEdStats');
    if (!el) return;
    el.textContent = track === 'novel' && cs.edChapters.length > 1
      ? `यह भाग: ${activeWords} शब्द · कुल: ${totalWords} शब्द · ~${mins} मिनट पठन`
      : `${totalWords} शब्द · ~${mins} मिनट पठन`;
  }

  function applyFormatting(type) {
    const ta = document.getElementById('vcEdContent');
    if (!ta || ta.disabled) return;
    const start = ta.selectionStart || 0;
    const end = ta.selectionEnd || 0;
    const sel = ta.value.slice(start, end);
    let insert = '';
    if (type === 'bold') insert = `**${sel || 'शब्द'}**`;
    else if (type === 'italic') insert = `*${sel || 'शब्द'}*`;
    else if (type === 'quote') insert = `“${sel || 'संवाद'}”`;
    else if (type === 'break') insert = `\n\n***\n\n`;
    ta.setRangeText(insert, start, end, 'end');
    ta.focus();
    updateEditorStats();
  }

  async function uploadContestCover(file) {
    if (!file) return (document.getElementById('vcEdCoverUrl')?.value || '').trim();
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      throw new Error('केवल JPG, PNG या WebP कवर इमेज स्वीकार है।');
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new Error('कवर इमेज 5 MB से छोटी रखें।');

         }
    const path = `${cs.user.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    let bucket = 'book-covers';
    const up1 = await cs.sb.storage.from(bucket).upload(path, file, { upsert: true, contentType: file.type });
    if (up1.error) {
      bucket = 'story-covers';
      const up2 = await cs.sb.storage.from(bucket).upload(path, file, { upsert: true, contentType: file.type });
      if (up2.error) throw up1.error;
    }
    const { data } = cs.sb.storage.from(bucket).getPublicUrl(path);
    return data.publicUrl;
  }

  async function saveContestWork(publish) {
    if (!cs.user || !cs.contest) return vcToast('पहले लॉगिन करें।');
    if (!canAuthorEdit()) return vcToast('अंतिम तिथि समाप्त होने के कारण बदलाव लॉक है।');
    if (!cs.registration) {
      openRegistrationSheet(() => saveContestWork(publish));
      return;
    }

    syncActiveChapterFromInputs();
    const track = document.getElementById('vcEdTrack').value;
    const genre = document.getElementById('vcEdGenre').value;
    const title = (document.getElementById('vcEdTitle').value || '').trim();
    const penName = (document.getElementById('vcEdPenName').value || '').trim() || getDefaultPenName();
    const synopsis = (document.getElementById('vcEdSynopsis').value || '').trim();
    const coverFile = document.getElementById('vcEdCoverFile').files?.[0];

    if (!title) {
      setEditorTab('info');
      document.getElementById('vcEdTitle').focus();
      return vcToast('कृपया रचना का शीर्षक लिखें।');
    }

    const activeChapters = track === 'novel' ? cs.edChapters : [cs.edChapters[0]];
    const nonEmptyChapters = activeChapters.filter((c) => (c.content || '').trim().length > 0);
    if (publish && !nonEmptyChapters.length) {
      setEditorTab('write');
      return vcToast('प्रकाशित करने से पहले रचना की सामग्री लिखें।');
    }

    const totalWords = nonEmptyChapters.reduce((sum, c) => sum + wordsOf(c.content), 0);

    // Check optional word limits when publishing
    if (publish && !cs.isAdmin) {
      const rule = cs.contest.track_rules?.[track] || {};
      if (rule.min_words && totalWords < Number(rule.min_words)) {
        return vcToast(`इस श्रेणी के लिए कम से कम ${rule.min_words} शब्द ज़रूरी हैं (अभी ${totalWords} शब्द)।`);
      }
      if (rule.max_words && totalWords > Number(rule.max_words)) {
        return vcToast(`इस श्रेणी की अधिकतम सीमा ${rule.max_words} शब्द है (अभी ${totalWords} शब्द)।`);
      }
    }

    const draftBtn = document.getElementById('vcEdDraftBtn');
    const pubBtn = document.getElementById('vcEdPublishBtn');
    draftBtn.disabled = true;
    pubBtn.disabled = true;

    try {
      const coverUrl = await uploadContestCover(coverFile);
      if (coverUrl) {
        document.getElementById('vcEdCoverUrl').value = coverUrl;
        document.getElementById('vcEdCoverFile').value = '';
      }

      const targetStatus = publish ? 'published' : (cs.myEntry?.status === 'published' ? 'published' : 'draft');
      const nowIso = new Date().toISOString();

      // 1) Save Story row (WITHOUT contest_* columns — DB trigger sets them safely!)
      const storyPayload = {
        author_id: cs.user.id,
        title,
        pen_name: penName,
        genre: genre || TRACKS[track].label,
        language: 'हिंदी',
        synopsis,
        cover_url: coverUrl || null,
        status: targetStatus,
        is_free: true,
        is_premium: false,
        price_paise: 0,
        updated_at: nowIso
      };
      if (targetStatus === 'published' && !cs.myStory?.published_at) {
        storyPayload.published_at = nowIso;
      }

      let storyId = cs.myEntry?.story_id || cs.myStory?.id || null;
      if (storyId) {
        const upStory = await cs.sb
          .from('stories')
          .update(storyPayload)
          .eq('id', storyId)
          .eq('author_id', cs.user.id)
          .select('*')
          .single();
        if (upStory.error) throw upStory.error;
        cs.myStory = upStory.data;
      } else {
        const insStory = await cs.sb
          .from('stories')
          .insert(storyPayload)
          .select('*')
          .single();
        if (insStory.error) throw insStory.error;
        cs.myStory = insStory.data;
        storyId = insStory.data.id;
      }

      // 2) Save Chapters
      const toSave = nonEmptyChapters.length ? nonEmptyChapters : [activeChapters[0]];
      for (let i = 0; i < toSave.length; i++) {
        const ch = toSave[i];
        const chPayload = {
          story_id: storyId,
          user_id: cs.user.id,
          chapter_number: i + 1,
          title: (ch.title || '').trim() || (track === 'novel' ? `भाग ${i + 1}` : title),
          content: ch.content || '',
          word_count: wordsOf(ch.content),
          status: targetStatus,
          is_free_preview: true,
          updated_at: nowIso
        };
        if (ch.id) {
          const r = await cs.sb.from('chapters').update(chPayload).eq('id', ch.id).eq('user_id', cs.user.id).select('id').single();
          if (r.error) throw r.error;
        } else {
          const r = await cs.sb.from('chapters').insert(chPayload).select('id').single();
          if (r.error) throw r.error;
          ch.id = r.data.id;
        }
        ch.status = targetStatus;
      }

      // 3) Save Contest Entry (triggers automatic permanent tag sync to stories!)
      const entryPayload = {
        contest_id: cs.contest.id,
        user_id: cs.user.id,
        registration_id: cs.registration.id,
        story_id: storyId,
        track,
        genre,
        title,
        cover_url: coverUrl || null,
        word_count: totalWords,
        status: targetStatus
      };

      if (cs.myEntry?.id) {
        const upEn = await cs.sb
          .from('contest_entries')
          .update(entryPayload)
          .eq('id', cs.myEntry.id)
          .eq('user_id', cs.user.id)
          .select('*')
          .single();
        if (upEn.error) throw upEn.error;
        cs.myEntry = upEn.data;
      } else {
        const insEn = await cs.sb
          .from('contest_entries')
          .insert(entryPayload)
          .select('*')
          .single();
        if (insEn.error) throw insEn.error;
        cs.myEntry = insEn.data;
      }

      clearEditorAutoBackup();
      cs.badgeMap.set(String(storyId), cs.myEntry.badge_label || 'प्रतियोगिता रचना');
      scheduleApplyBadges();
      await loadContestData();

      vcToast(publish
        ? 'प्रतियोगिता रचना प्रकाशित हो गई! यह Read फ़ीड, मुख्य प्रोफ़ाइल व प्रतियोगिता पेज पर दिखेगी।'
        : 'प्रतियोगिता ड्राफ्ट सुरक्षित सेव हो गया।');

      if (publish) {
        closePremiumEditor();
      } else {
        const el = document.getElementById('vcEdAutoSave');
        if (el) el.textContent = 'ड्राफ्ट सेव हो गया ✓';
      }
    } catch (e) {
      console.error('saveContestWork', e);
      vcToast(e.message || 'रचना सेव करने में समस्या आई।');
    } finally {
      draftBtn.disabled = false;
      pubBtn.disabled = false;
    }
  }

  // -------------------- EVENT BINDINGS --------------------
  function bindEvents() {
    document.getElementById('vcBackBtn')?.addEventListener('click', closeContestCenter);
    document.getElementById('vcPolicyIcon')?.addEventListener('click', openPolicySheet);
    document.getElementById('vcRulesIcon')?.addEventListener('click', openRulesSheet);
    document.getElementById('vcProfileIcon')?.addEventListener('click', () => openRegistrationSheet());
    document.getElementById('vcAdminIcon')?.addEventListener('click', openAdminSheet);

    document.getElementById('vcSheetBack')?.addEventListener('click', (e) => {
      if (e.target.id === 'vcSheetBack') closeSheet();
    });

    // Premium Editor Controls
    document.getElementById('vcEdBack')?.addEventListener('click', closePremiumEditor);
    document.querySelectorAll('[data-ed-tab]').forEach((b) => {
      b.addEventListener('click', () => setEditorTab(b.dataset.edTab));
    });
    document.getElementById('vcGoWriteBtn')?.addEventListener('click', () => {
      if (!(document.getElementById('vcEdTitle')?.value || '').trim()) {
        document.getElementById('vcEdTitle')?.focus();
        return vcToast('पहले रचना का शीर्षक लिखें।');
      }
      setEditorTab('write');
    });
    document.getElementById('vcEdTrack')?.addEventListener('change', (e) => {
      fillEditorGenres(e.target.value);
      updateEditorTrackUI();
      renderEpisodeStrip();
    });
    document.getElementById('vcEdCoverFile')?.addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      if (cs.coverObjectUrl) URL.revokeObjectURL(cs.coverObjectUrl);
      cs.coverObjectUrl = URL.createObjectURL(f);
      const prev = document.getElementById('vcEdCoverPrev');
      if (prev) {
        prev.src = cs.coverObjectUrl;
        prev.classList.remove('hidden');
      }
    });
    document.getElementById('vcEdContent')?.addEventListener('input', updateEditorStats);
    document.getElementById('vcEdChTitle')?.addEventListener('input', () => syncActiveChapterFromInputs());

    document.querySelectorAll('[data-fmt]').forEach((b) => {
      b.addEventListener('click', () => applyFormatting(b.dataset.fmt));
    });
    document.querySelectorAll('[data-ed-theme-btn]').forEach((b) => {
      b.addEventListener('click', () => applyEditorTheme(b.dataset.edThemeBtn));
    });
    document.getElementById('vcFontDown')?.addEventListener('click', () => {
      cs.editorFont = Math.max(14, cs.editorFont - 1);
      localStorage.setItem('vfx-contest-ed-font', String(cs.editorFont));
      const ta = document.getElementById('vcEdContent');
      if (ta) ta.style.fontSize = cs.editorFont + 'px';
    });
    document.getElementById('vcFontUp')?.addEventListener('click', () => {
      cs.editorFont = Math.min(28, cs.editorFont + 1);
      localStorage.setItem('vfx-contest-ed-font', String(cs.editorFont));
      const ta = document.getElementById('vcEdContent');
      if (ta) ta.style.fontSize = cs.editorFont + 'px';
    });
    document.getElementById('vcFocusBtn')?.addEventListener('click', () => {
      cs.focusMode = true;
      document.getElementById('vcEditor')?.classList.add('focus-mode');
    });
    document.getElementById('vcExitFocus')?.addEventListener('click', () => {
      cs.focusMode = false;
      document.getElementById('vcEditor')?.classList.remove('focus-mode');
    });
    document.getElementById('vcDelEpBtn')?.addEventListener('click', async () => {
      if (cs.edChapters.length <= 1 || !canAuthorEdit()) return;
      const ch = cs.edChapters[cs.activeChIdx];
      if (!confirm(`क्या भाग ${cs.activeChIdx + 1} हटाना है?`)) return;
      if (ch?.id && cs.user) {
        const { error } = await cs.sb.from('chapters').delete().eq('id', ch.id).eq('user_id', cs.user.id);
        if (error) return vcToast(error.message || 'भाग नहीं हट सका।');
      }
      cs.edChapters.splice(cs.activeChIdx, 1);
      cs.activeChIdx = Math.max(0, cs.activeChIdx - 1);
      renderEpisodeStrip();
      loadActiveChapterIntoInputs();
      vcToast('भाग हटा दिया गया।');
    });

    document.getElementById('vcEdDraftBtn')?.addEventListener('click', () => saveContestWork(false));
    document.getElementById('vcEdPublishBtn')?.addEventListener('click', () => saveContestWork(true));

    if (window.visualViewport) {
      const fit = () => {
        const v = window.visualViewport;
        const ed = document.getElementById('vcEditor');
        if (ed && ed.classList.contains('open')) {
          ed.style.height = v.height + 'px';
          ed.style.top = v.offsetTop + 'px';
        }
      };
      window.visualViewport.addEventListener('resize', fit);
      window.visualViewport.addEventListener('scroll', fit);
    }
  }

  // -------------------- INIT --------------------
  async function initContestModule() {
    injectStyles();
    mountRoot();
    mountStudioBanner();
    bindEvents();
    observeMainAppCards();

    if (!window.supabase?.createClient) return;
    cs.sb = (window.sb && typeof window.sb.from === 'function') ? window.sb : window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
      global: { headers: { 'x-client-info': 'vfx-novel-contest' } }
    });

    const { data: { session } } = await cs.sb.auth.getSession();
    cs.user = session?.user || null;

    await Promise.all([loadContestData(), loadContestBadgeMap()]);

    cs.sb.auth.onAuthStateChange((_ev, s) => {
      cs.user = s?.user || null;
      setTimeout(() => {
        loadContestData();
        loadContestBadgeMap();
      }, 0);
    });
  }

  // -------------------- इनाम, टाइमर, विजेता, प्रमाण पत्र, शेयर --------------------
  const RANKS = ['🥇 प्रथम', '🥈 द्वितीय', '🥉 तृतीय'];
  let countdownTimer = null;

  async function shareStory(storyId, title) {
    const url = `${location.origin}${location.pathname}?story=${encodeURIComponent(storyId)}`;
    try {
      if (navigator.share) await navigator.share({ title, text: `VFX NOVEL पर पढ़ें: ${title}`, url });
      else window.open(`https://wa.me/?text=${encodeURIComponent(title + ' ' + url)}`, '_blank');
    } catch (_) {}
  }

  function downloadCertificate(w, contestTitle) {
    const cv = document.createElement('canvas');
    cv.width = 1600; cv.height = 1130;
    const g = cv.getContext('2d');
    g.fillStyle = '#fffaf0'; g.fillRect(0, 0, 1600, 1130);
    g.strokeStyle = '#b8860b'; g.lineWidth = 18; g.strokeRect(40, 40, 1520, 1050);
    g.lineWidth = 3; g.strokeRect(70, 70, 1460, 990);
    g.textAlign = 'center';
    const line = (text, y, size, color, bold) => {
      g.fillStyle = color || '#2b1b4d';
      g.font = `${bold ? 'bold ' : ''}${size}px "Noto Serif Devanagari", serif`;
      g.fillText(text, 800, y, 1350);
    };
    line('VFX NOVEL', 190, 54, '#b8860b', true);
    line('प्रमाण पत्र', 320, 90, '#2b1b4d', true);
    line('यह प्रमाणित किया जाता है कि', 430, 36);
    line(w.pen_name || 'लेखक', 540, 76, '#7a1f5c', true);
    line(`की रचना "${w.title}" ने`, 640, 40);
    line(contestTitle, 715, 44, '#2b1b4d', true);
    line(`में ${RANKS[w.rank - 1].slice(3)} स्थान प्राप्त किया।`, 800, 40);
    line(new Date(w.declared_at).toLocaleDateString('hi-IN', { day: 'numeric', month: 'long', year: 'numeric' }), 960, 32);
    const a = document.createElement('a');
    a.download = `vfx-novel-certificate-${w.rank}.png`;
    a.href = cv.toDataURL('image/png');
    a.click();
  }

  function startCountdown(el, endsAt) {
    clearInterval(countdownTimer);
    const tick = () => {
      const left = new Date(endsAt).getTime() - Date.now();
      if (!el.isConnected || left <= 0) {
        clearInterval(countdownTimer);
        el.textContent = '⏰ प्रविष्टि का समय समाप्त';
        return;
      }
      const m = Math.floor(left / 60000);
      el.textContent = `⏳ ${Math.floor(m / 1440)} दिन ${Math.floor(m / 60) % 24} घंटे ${m % 60} मिनट बाकी`;
    };
    countdownTimer = setInterval(tick, 30000);
    tick();
  }

  async function addContestExtras() {
    const wrap = document.getElementById('vcCenterScroll');
    const c = cs.contest;
    if (!wrap || !c || (!c.is_active && !cs.isAdmin && !(c.ends_at && Date.now() > new Date(c.ends_at).getTime()))) return;
    const box = document.createElement('div');
    box.className = 'card';
    box.style.margin = '12px 0';
    (wrap.querySelector('.vc-hero') || wrap.firstElementChild)?.after(box);
    const [p, w] = await Promise.all([
      cs.sb.from('vfx_contest_prizes').select('info').eq('contest_id', String(c.id)).maybeSingle(),
      cs.sb.from('vfx_contest_winners').select('*').eq('contest_id', String(c.id)).order('rank')
    ]);
    if (!box.isConnected) return;
    const winners = w.data || [];
    box.innerHTML = `<div id="vcCountdown" style="font-weight:700"></div>
      <h3>🎁 इनाम: नकद + प्रमाण पत्र + बैज</h3>
      <div style="white-space:pre-wrap">${esc(p.data?.info || 'इनाम राशि जल्द घोषित होगी।')}</div>
      ${winners.length ? '<h3>🏆 विजेता</h3>' : ''}
      ${winners.map((x, i) => `<div class="card" style="margin-top:8px">
        <b>${RANKS[x.rank - 1]} · ${esc(x.pen_name)}</b> <span>🏆 विजेता बैज</span><br>${esc(x.title)}${x.cash ? `<br>💰 ${esc(x.cash)}` : ''}
        <div class="row wrap" style="margin-top:8px">

           <button type="button" class="btn sm" data-win-read="${i}">पढ़ें</button>
          <button type="button" class="btn sm" data-win-share="${i}">📤 शेयर</button>
          ${cs.isAdmin || cs.user?.id === x.author_id ? `<button type="button" class="btn sm primary" data-win-cert="${i}">📜 प्रमाण पत्र</button>` : ''}
        </div></div>`).join('')}
      ${cs.myEntry?.status === 'published' ? '<button type="button" class="btn" id="vcShareMine" style="margin-top:8px">📤 अपनी प्रविष्टि शेयर करें</button>' : ''}`;
    if (c.ends_at) startCountdown(box.querySelector('#vcCountdown'), c.ends_at);
    box.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const d = b.dataset;
      if (b.id === 'vcShareMine') shareStory(cs.myEntry.story_id, cs.myEntry.title);
      else if (d.winRead) { closeContestCenter(); triggerMainStoryOpen(winners[d.winRead].story_id); }
      else if (d.winShare) shareStory(winners[d.winShare].story_id, winners[d.winShare].title);
      else if (d.winCert) downloadCertificate(winners[d.winCert], c.title);
    };
  }

  async function addAdminExtras() {
    const body = document.getElementById('vcSheetBody');
    const c = cs.contest;
    if (!body || !c || !cs.isAdmin) return;
    const [p, w] = await Promise.all([
      cs.sb.from('vfx_contest_prizes').select('info').eq('contest_id', String(c.id)).maybeSingle(),
      cs.sb.from('vfx_contest_winners').select('*').eq('contest_id', String(c.id))
    ]);
    const old = w.data || [];
    const box = document.createElement('div');
    box.className = 'vc-rule-card';
    box.innerHTML = `<h3>🎁 इनाम और विजेता</h3>
      <div class="field"><label>इनाम की जानकारी (हर स्थान की नकद राशि)</label><textarea id="vcPrizeInfo" rows="4">${esc(p.data?.info || '')}</textarea></div>
      ${[1, 2, 3].map((rank) => {
        const cur = old.find((x) => x.rank === rank);
        return `<div class="field"><label>${RANKS[rank - 1]} विजेता</label>
          <select id="vcWin${rank}"><option value="">— अभी घोषित नहीं —</option>${cs.feedEntries.map((e) => `<option value="${esc(e.story_id)}" ${String(cur?.story_id) === String(e.story_id) ? 'selected' : ''}>${esc(e.title)} — ${esc(e.pen_name || e.author_name || '')}</option>`).join('')}</select>
          <input id="vcCash${rank}" placeholder="नकद राशि, जैसे ₹500" value="${esc(cur?.cash || '')}"></div>`;
      }).join('')}
      <button type="button" class="btn primary" id="vcSaveWinners">इनाम और विजेता सेव करें</button>`;
    body.appendChild(box);
    box.querySelector('#vcSaveWinners').onclick = async () => {
      const picks = [1, 2, 3].map((rank) => ({ rank, story: box.querySelector('#vcWin' + rank).value, cash: box.querySelector('#vcCash' + rank).value.trim() })).filter((x) => x.story);
      if (new Set(picks.map((x) => x.story)).size !== picks.length) return vcToast('एक रचना को दो स्थान नहीं दे सकते।');
      try {
        const cid = String(c.id);
        const rows = [];
        for (const x of picks) {
          const { data: st, error } = await cs.sb.from('stories').select('author_id,title,pen_name').eq('id', x.story).single();
          if (error) throw error;
          rows.push({ contest_id: cid, rank: x.rank, story_id: x.story, author_id: st.author_id, title: st.title, pen_name: st.pen_name || 'लेखक', cash: x.cash });
        }
        const { error } = await cs.sb.rpc('vfx_save_contest_result', { p_contest_id: cid, p_info: box.querySelector('#vcPrizeInfo').value.trim(), p_winners: rows });
        if (error) throw error;
        vcToast('सेव हो गया ✓');
        renderContestCenter();
      } catch (err) {
        console.warn(err);
        vcToast('सेव नहीं हुआ: ' + err.message);
      }
    };
  }

  const baseRender = renderContestCenter;
  renderContestCenter = function (loading) {
    baseRender(loading);
    addContestExtras().catch(console.warn);
  };
  const baseAdmin = openAdminSheet;
  openAdminSheet = async function () {
    await baseAdmin();
    await addAdminExtras();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initContestModule);
  } else {
    initContestModule();
  }
})();
