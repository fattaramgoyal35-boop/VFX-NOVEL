/* VFX NOVEL — vfx-part1.js (Styles & Book Cover Helpers) */
(function () {
  "use strict";
  const U = (window.VFX_UPG = window.VFX_UPG || {});
  U.coverColumnSupported = true;
  U.chapterViewsColumnSupported = true;

  const css = `
#reviewSynopsis{color:var(--text-soft)!important}
html[data-theme="paper"] .msg-unread-pill,html[data-theme="paper"] .mob-badge{color:#fffdf8!important}
.vfx-shelf-wrap{margin-bottom:24px}
.vfx-shelf-head{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:12px;gap:10px}
.vfx-shelf-head h2{font-family:var(--font-display);font-size:18px;margin:0;color:var(--text)}
.vfx-shelf-head span{font-size:11px;color:var(--muted);font-weight:600;letter-spacing:.6px}
.vfx-shelf-row{display:flex;gap:14px;overflow-x:auto;padding:4px 2px 12px;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch;scrollbar-width:thin}
.vfx-shelf-row .vfx-book-item{flex:0 0 148px;scroll-snap-align:start}
.vfx-book-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));gap:20px 16px}
.vfx-book-item{display:flex;flex-direction:column;gap:8px;cursor:pointer;transition:transform .2s ease}
.vfx-book-item:hover{transform:translateY(-4px)}
.vfx-cover{position:relative;width:100%;aspect-ratio:2/3;border-radius:6px 12px 12px 6px;overflow:hidden;background:linear-gradient(155deg,#0d1d35,#091322 60%,#1d180e);border:1px solid var(--gold-border);box-shadow:0 10px 22px rgba(0,0,0,.38),-2px 0 0 rgba(255,255,255,.06) inset;color:#f6e7c2}
html[data-theme="paper"] .vfx-cover{box-shadow:0 10px 22px rgba(40,30,14,.22)}
.vfx-cover::before{content:"";position:absolute;inset:0 auto 0 0;width:12px;z-index:3;pointer-events:none;background:linear-gradient(90deg,rgba(255,255,255,.18),rgba(0,0,0,.28) 45%,rgba(255,255,255,.08) 70%,transparent)}
.vfx-cover img.vfx-cover-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:2}
.vfx-cover-scrim{position:absolute;inset:0;z-index:2;pointer-events:none;background:linear-gradient(180deg,rgba(0,0,0,.46),rgba(0,0,0,.05) 38%,rgba(0,0,0,.18) 65%,rgba(0,0,0,.78))}
.vfx-cover-fallback{position:relative;z-index:1;height:100%;padding:14px 12px 12px 18px;display:flex;flex-direction:column;justify-content:space-between;background-image:radial-gradient(circle at 82% 16%,rgba(216,181,106,.22),transparent 45%)}
.vfx-cover-frame{position:absolute;inset:8px 8px 8px 14px;border:1px solid rgba(216,181,106,.35);border-radius:3px 7px 7px 3px;pointer-events:none;z-index:1}
.vfx-cover-top{position:absolute;top:0;left:0;right:0;z-index:4;display:flex;justify-content:space-between;padding:8px 8px 0 12px}
.vfx-cover-badge{font-size:9px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;padding:3px 7px;border-radius:99px;background:rgba(9,13,20,.78);color:#f2d590;border:1px solid rgba(216,181,106,.5);backdrop-filter:blur(4px)}
.vfx-cover-badge.pin{background:#d8b56a;color:#17140d;border-color:#f1d99b}
.vfx-cover-bottom{position:absolute;bottom:0;left:0;right:0;z-index:4;display:flex;justify-content:space-between;padding:0 8px 8px 12px}
.vfx-cover-views{font-size:10px;font-weight:700;color:#fff6e5;padding:2px 7px;border-radius:99px;background:rgba(9,13,20,.76);border:1px solid rgba(255,255,255,.16);backdrop-filter:blur(4px)}
.vfx-fb-title{font-family:var(--font-display);font-size:15px;line-height:1.32;font-weight:700;color:#f5dfb0;margin:auto 0 6px;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden;text-shadow:0 2px 8px rgba(0,0,0,.55)}
.vfx-fb-author{font-size:10.5px;color:#dfd6c3;letter-spacing:.4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vfx-book-title{font-size:13.5px;font-weight:700;color:var(--text);line-height:1.35;margin:0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.vfx-book-author-link{background:transparent;border:0;padding:0;text-align:left;font-size:11.5px;color:var(--gold2);font-weight:600;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.vfx-book-author-link:hover{text-decoration:underline}
.vfx-book-submeta{display:flex;justify-content:space-between;font-size:10.5px;color:var(--muted)}
.vfx-mini-cover{position:relative;width:44px;height:66px;border-radius:4px 7px 7px 4px;flex-shrink:0;overflow:hidden;border:1px solid var(--gold-border);background:linear-gradient(155deg,#0d1d35,#1b1710);display:grid;place-items:center;color:#f1d99b;font-size:14px;font-weight:700;font-family:var(--font-display)}
.vfx-mini-cover img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.vfx-reader-hero{display:flex;gap:20px;align-items:flex-start}
.vfx-reader-cover-box{width:118px;flex-shrink:0}
.vfx-reader-hero-info{flex:1;min-width:0}
.vfx-toc-panel{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:12px;margin-bottom:16px;display:none;box-shadow:var(--shadow-sm)}
.vfx-toc-panel.open{display:block}
.vfx-toc-item{width:100%;display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 12px;border-radius:10px;border:1px solid transparent;background:transparent;color:var(--text);text-align:left;font-size:13px}
.vfx-toc-item:hover{background:var(--panel2);border-color:var(--line)}
.vfx-toc-item.active{background:var(--gold-bg);border-color:var(--gold-border);color:var(--gold2);font-weight:650}
.vfx-toc-views{font-size:11px;color:var(--muted);white-space:nowrap;flex-shrink:0;background:var(--surface-subtle);padding:2px 8px;border-radius:99px;border:1px solid var(--line)}
.vfx-author-hero{background:linear-gradient(135deg,var(--gold-bg),var(--panel));border:1px solid var(--gold-border);border-radius:var(--radius);padding:26px;margin-bottom:22px;box-shadow:var(--shadow-sm);display:flex;gap:22px;align-items:flex-start;flex-wrap:wrap}
.vfx-author-avatar-lg{width:82px;height:82px;border-radius:50%;flex-shrink:0;background:var(--panel2);border:2px solid var(--gold);color:var(--gold2);display:grid;place-items:center;font-family:var(--font-display);font-size:32px;font-weight:800;box-shadow:0 8px 20px rgba(0,0,0,.25)}
.vfx-author-meta{flex:1;min-width:220px}
.vfx-author-meta h1{font-family:var(--font-display);margin:2px 0 4px;font-size:26px;color:var(--text)}
.vfx-author-handle{font-size:12.5px;color:var(--gold2);font-weight:600;margin-bottom:10px}
.vfx-author-bio{font-size:13.5px;color:var(--text-soft);margin:10px 0 14px;line-height:1.65;white-space:pre-wrap}
.vfx-author-stats{display:flex;gap:18px;flex-wrap:wrap;margin:12px 0 16px}
.vfx-author-stat strong{display:block;font-size:19px;color:var(--gold2);line-height:1.2}
.vfx-author-stat span{font-size:11px;color:var(--muted)}
.vfx-author-actions{display:flex;gap:9px;flex-wrap:wrap;align-items:center}
.vfx-cover-uploader{display:flex;gap:18px;align-items:flex-start;flex-wrap:wrap;background:var(--surface-subtle);border:1px dashed var(--line-strong);border-radius:14px;padding:14px}
.vfx-cover-preview-wrap{width:104px;flex-shrink:0}
.vfx-cover-upload-controls{flex:1;min-width:200px;display:flex;flex-direction:column;gap:8px}
.vfx-comp-status{font-size:11.5px;color:var(--green);font-weight:600;display:none}
.vfx-comp-status.warn{color:var(--gold2)}
.vfx-ambience-bar{background:var(--surface-subtle);border:1px solid var(--gold-border);border-radius:14px;padding:11px 14px;margin-bottom:16px;display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px}
.vfx-amb-label{font-size:11.5px;font-weight:700;color:var(--gold2);display:inline-flex;align-items:center;gap:6px;margin-right:4px}
.vfx-amb-btn{background:var(--panel);border:1px solid var(--line);color:var(--text-soft);padding:6px 11px;border-radius:99px;font-size:11.5px;font-weight:600;transition:.15s}
.vfx-amb-btn:hover{border-color:var(--gold-border);color:var(--gold2)}
.vfx-amb-btn.active{background:var(--gold);border-color:var(--gold);color:#17140d}
html[data-theme="paper"] .vfx-amb-btn.active{color:#fffdf8}
.vfx-amb-vol{display:inline-flex;align-items:center;gap:6px;margin-left:auto;font-size:11px;color:var(--muted)}
.vfx-amb-vol input[type="range"]{width:88px;accent-color:var(--gold)}
.vfx-reader-amb-drawer{background:var(--panel);border:1px solid var(--gold-border);border-radius:12px;padding:10px 12px;margin-bottom:12px;display:none}
.vfx-reader-amb-drawer.open{display:block}
@media(max-width:680px){
  .vfx-book-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 12px}
  .vfx-shelf-row .vfx-book-item{flex:0 0 132px}
  .vfx-reader-hero{flex-direction:column;align-items:center;text-align:center}
  .vfx-reader-cover-box{width:124px}
  .vfx-reader-hero .author-row,.vfx-reader-hero .reader-actions-bar{justify-content:center}
  .vfx-author-hero{padding:18px;flex-direction:column;align-items:center;text-align:center}
  .vfx-author-stats,.vfx-author-actions{justify-content:center}
  .vfx-amb-vol{margin-left:0;width:100%;justify-content:flex-end}
}`;
  const st = document.createElement("style");
  st.id = "vfx-upgrades-style";
  st.textContent = css;
  document.head.appendChild(st);

  const GRADS = {
    Drama: "linear-gradient(155deg,#241521,#0f1320 65%,#1e170e)",
    Romance: "linear-gradient(155deg,#351423,#1a0f18 65%,#2b1815)",
    Thriller: "linear-gradient(155deg,#0f1d2a,#080d14 65%,#182026)",
    Mystery: "linear-gradient(155deg,#18172d,#0b0d19 65%,#1c1610)",
    Fantasy: "linear-gradient(155deg,#12292d,#0a1620 65%,#251e10)",
    Horror: "linear-gradient(155deg,#281111,#0d0809 65%,#191416)",
    Historical: "linear-gradient(155deg,#2f2112,#17110a 65%,#221b11)",
    "Satire / Comedy": "linear-gradient(155deg,#232411,#12150e 65%,#261d0f)",
    "Science Fiction": "linear-gradient(155deg,#0e2235,#08111c 65%,#161229)",
    Poetry: "linear-gradient(155deg,#221a2d,#101321 65%,#241d11)"
  };

  function isPinned(s) {
    return (s && s.published_at && s.published_at >= "2090-01-01") || /📌/.test(s?.title || "");
  }
  U.safeAttr = (str) => escapeHtml(String(str || ""));
  U.getGenreGradient = (g) => GRADS[g] || "linear-gradient(155deg,#0d1d35,#091322 60%,#1d180e)";

  U.buildCoverMarkup = function (story, opts) {
    opts = opts || {};
    const title = story?.title || "Untitled";
    const pen = story?.pen_name || "VFX Author";
    const genre = story?.genre || "Story";
    const pin = isPinned(story);
    const hasUrl = !!(story?.cover_url && /^https?:|^data:image\//.test(story.cover_url));
    const views = Number(story?.views || 0).toLocaleString("en-IN");
    const fb = `<div class="vfx-cover-frame"></div><div class="vfx-cover-fallback"><div class="vfx-fb-title">${escapeHtml(title)}</div><div class="vfx-fb-author">${escapeHtml(pen)}</div></div>`;
    const img = hasUrl
      ? `<img class="vfx-cover-img" src="${U.safeAttr(story.cover_url)}" alt="${U.safeAttr(title)}" loading="lazy" onerror="this.nextElementSibling?.remove();this.remove();"><div class="vfx-cover-scrim"></div>`
      : "";
    const badges = opts.badges === false
      ? ""
      : `<div class="vfx-cover-top"><span class="vfx-cover-badge ${pin ? "pin" : ""}">${pin ? "📌 गाइड" : escapeHtml(genre)}</span></div><div class="vfx-cover-bottom"><span class="vfx-cover-views">👁 ${views}</span></div>`;
    return `<div class="vfx-cover" style="background:${U.getGenreGradient(genre)}">${fb}${img}${badges}</div>`;
  };

  U.buildBookCardHTML = function (story) {
    const chCount = Array.isArray(story.chapters) ? story.chapters.length : null;
    const views = Number(story.views || 0).toLocaleString("en-IN");
    return `<article class="vfx-book-item" data-story-id="${U.safeAttr(story.id)}">` +
      U.buildCoverMarkup(story, { badges: true }) +
      `<h3 class="vfx-book-title">${escapeHtml(story.title)}</h3>` +
      `<button type="button" class="vfx-book-author-link" data-author-id="${U.safeAttr(story.author_id || "")}" data-author-name="${U.safeAttr(story.pen_name || "VFX Author")}" title="लेखक की प्रोफाइल देखें">${escapeHtml(story.pen_name || "VFX Author")}</button>` +
      `<div class="vfx-book-submeta"><span>${chCount !== null ? chCount + " भाग" : escapeHtml(story.language || "Hindi")}</span><span>👁 ${views}</span></div></article>`;
  };

  U.bindBookGridClicks = function (rootEl) {
    if (!rootEl) return;
    rootEl.querySelectorAll(".vfx-book-item").forEach((card) => {
      card.addEventListener("click", (e) => {
        const ab = e.target.closest(".vfx-book-author-link");
        if (ab) {
          e.stopPropagation();
          if (ab.dataset.authorId && window.openAuthorProfile) {
            window.openAuthorProfile(ab.dataset.authorId, ab.dataset.authorName);
          }
          return;
        }
        if (card.dataset.storyId && typeof openStoryReader === "function") {
          openStoryReader(card.dataset.storyId);
        }
      });
    });
  };

  U.buildMiniCoverHTML = function (story) {
    const hasUrl = !!(story?.cover_url && /^https?:|^data:image\//.test(story.cover_url));
    const letter = ((story?.title || "V")[0] || "V").toUpperCase();
    return `<div class="vfx-mini-cover" style="background:${U.getGenreGradient(story?.genre)}">${escapeHtml(letter)}${hasUrl ? `<img src="${U.safeAttr(story.cover_url)}" alt="" loading="lazy" onerror="this.remove();">` : ""}</div>`;
  };
})();
/* VFX NOVEL — vfx-part2.js (Public Author Profile & Pratilipi Library) */
(function () {
  "use strict";
  const U = (window.VFX_UPG = window.VFX_UPG || {});
  let lastPage = "library";
  let activeId = null;
  let followers = 0;
  let isFollowing = false;

  if (typeof PAGE_LABELS === "object" && PAGE_LABELS) {
    PAGE_LABELS.authorProfile = "Author Profile";
  }

  U.ensureAuthorProfileSection = function () {
    if (document.getElementById("authorProfile")) return;
    const content = document.querySelector(".content");
    if (!content) return;
    const sec = document.createElement("section");
    sec.className = "page";
    sec.id = "authorProfile";
    sec.innerHTML = `
      <div class="reader-topbar-row">
        <button type="button" class="secondary btn-sm" id="apBackBtn">← वापस जाएँ</button>
        <button type="button" class="secondary btn-sm" onclick="window.shareAuthorProfile()">↗ प्रोफाइल शेयर करें</button>
      </div>
      <div class="vfx-author-hero">
        <div class="vfx-author-avatar-lg" id="apAvatar">A</div>
        <div class="vfx-author-meta">
          <span class="badge published" id="apBadge">Registered Author</span>
          <h1 id="apPenName">Loading...</h1>
          <div class="vfx-author-handle" id="apHandle"></div>
          <p class="vfx-author-bio" id="apBio">लेखक का परिचय लोड हो रहा है...</p>
          <div class="vfx-author-stats">
            <div class="vfx-author-stat"><strong id="apBooksCount">0</strong><span>प्रकाशित किताबें</span></div>
            <div class="vfx-author-stat"><strong id="apTotalViews">0</strong><span>कुल व्यूज़</span></div>
            <div class="vfx-author-stat"><strong id="apFollowersCount">0</strong><span>फॉलोअर्स</span></div>
          </div>
          <div class="vfx-author-actions">
            <button type="button" class="follow-btn" id="apFollowBtn" onclick="window.toggleProfileAuthorFollow()">＋ Follow</button>
            <button type="button" class="secondary btn-sm" id="apMessageBtn" onclick="window.messageProfileAuthor()">✉ Message</button>
            <button type="button" class="primary btn-sm" id="apEditSelfBtn" style="display:none" onclick="go('profile')">✎ प्रोफाइल एडिट करें</button>
          </div>
        </div>
      </div>
      <div class="vfx-shelf-head"><h2 id="apBooksHeading">प्रकाशित कहानियाँ और उपन्यास</h2><span id="apBooksBadge">0 BOOKS</span></div>
      <div id="apBooksGrid"></div>`;
    content.appendChild(sec);
    sec.querySelector("#apBackBtn").addEventListener("click", () => {
      go(lastPage && lastPage !== "authorProfile" ? lastPage : "library");
    });

    const profBtn = document.getElementById("saveAuthorBtn");
    if (profBtn && !document.getElementById("viewMyPublicProfileBtn")) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.id = "viewMyPublicProfileBtn";
      btn.className = "secondary btn-sm";
      btn.style.marginRight = "8px";
      btn.textContent = "👁 मेरी पब्लिक प्रोफाइल देखें";
      btn.onclick = () => {
        if (currentUser && currentAuthor) window.openAuthorProfile(currentUser.id, currentAuthor.pen_name);
        else toast("पहले Author Registration पूरा करें।");
      };
      profBtn.parentElement.insertBefore(btn, profBtn);
    }
  };

  function paintAuthorBooks(books) {
    const grid = document.getElementById("apBooksGrid");
    if (!grid) return;
    grid.innerHTML = books.length
      ? `<div class="vfx-book-grid">${books.map(U.buildBookCardHTML).join("")}</div>`
      : `<div class="draft-empty"><div style="font-size:26px">📚</div><b>अभी कोई प्रकाशित कहानी नहीं है</b><span>लेखक की पहली कहानी आते ही यहाँ दिखेगी।</span></div>`;
    U.bindBookGridClicks(grid);
  }

  window.openAuthorProfile = async function (authorId, fallbackName) {
    if (!authorId) return;
    U.ensureAuthorProfileSection();
    const activePage = document.querySelector(".page.active");
    if (activePage && activePage.id !== "authorProfile") lastPage = activePage.id;

    activeId = authorId;
    const isSelf = !!(currentUser && currentUser.id === authorId);
    let books = (typeof publicStories !== "undefined" ? publicStories : []).filter((s) => s.author_id === authorId);
    const dirMatch = (typeof publicAuthorsDirectory !== "undefined" ? publicAuthorsDirectory : []).find((a) => a.user_id === authorId);
    const name = fallbackName || dirMatch?.pen_name || books[0]?.pen_name || "VFX Author";

    document.getElementById("apAvatar").textContent = (name[0] || "A").toUpperCase();
    document.getElementById("apPenName").textContent = name;
    document.getElementById("apHandle").textContent = dirMatch?.username ? "@" + dirMatch.username : "VFX NOVEL Author";
    document.getElementById("apBio").textContent = dirMatch?.bio || "VFX NOVEL पर कहानियाँ लिखते हैं।";
    document.getElementById("apBooksCount").textContent = String(books.length);
    const totalV = books.reduce((sum, s) => sum + (Number(s.views) || 0), 0);
    document.getElementById("apTotalViews").textContent = totalV.toLocaleString("en-IN");
    document.getElementById("apFollowersCount").textContent = "...";
    document.getElementById("apFollowBtn").style.display = isSelf ? "none" : "inline-block";
    document.getElementById("apMessageBtn").style.display = isSelf ? "none" : "inline-block";
    document.getElementById("apEditSelfBtn").style.display = isSelf ? "inline-block" : "none";
    document.getElementById("apBooksHeading").textContent = `${name} की प्रकाशित किताबें`;
    document.getElementById("apBooksBadge").textContent = `${books.length} BOOKS`;
    paintAuthorBooks(books);
    go("authorProfile");

    if (!sb) return;
    try {
      const [rpcRes, follRes] = await Promise.all([
        sb.rpc("get_public_author_profile", { p_author_id: authorId }),
        sb.from("follows").select("id, follower_id").eq("following_id", authorId)
      ]);
      if (!books.length) {
        const cols = U.coverColumnSupported
          ? "id, author_id, title, pen_name, genre, language, synopsis, views, cover_url, published_at, updated_at"
          : "id, author_id, title, pen_name, genre, language, synopsis, views, published_at, updated_at";
        const bRes = await sb.from("stories").select(cols).eq("author_id", authorId).eq("status", "published").order("published_at", { ascending: false });
        if (!bRes.error && bRes.data?.length) {
          books = bRes.data;
          paintAuthorBooks(books);
          document.getElementById("apBooksBadge").textContent = `${books.length} BOOKS`;
        }
      }
      if (!rpcRes.error && rpcRes.data) {
        const p = rpcRes.data;
        document.getElementById("apAvatar").textContent = ((p.pen_name || name)[0] || "A").toUpperCase();
        document.getElementById("apPenName").textContent = p.pen_name || name;
        document.getElementById("apHandle").textContent = `${p.username ? "@" + p.username + " · " : ""}${p.primary_language || "Hindi"} Author`;
        document.getElementById("apBio").textContent = p.bio || "VFX NOVEL के मौलिक लेखक।";
        document.getElementById("apBooksCount").textContent = String(p.published_stories_count ?? books.length);
        document.getElementById("apTotalViews").textContent = Number(p.total_views ?? totalV).toLocaleString("en-IN");
        document.getElementById("apBooksHeading").textContent = `${p.pen_name || name} की प्रकाशित किताबें`;
      }
      const list = follRes?.data || [];
      followers = list.length;
      isFollowing = !!(currentUser && list.some((f) => f.follower_id === currentUser.id));
      document.getElementById("apFollowersCount").textContent = Number(followers).toLocaleString("en-IN");
      const fb = document.getElementById("apFollowBtn");
      fb.classList.toggle("following", isFollowing);
      fb.textContent = isFollowing ? "✓ Following" : "＋ Follow";
    } catch (err) {
      console.warn("Author profile fetch:", err.message);
      document.getElementById("apFollowersCount").textContent = "0";
    }
  };

  window.toggleProfileAuthorFollow = async function () {
    if (!currentUser) { toast("फॉलो करने के लिए कृपया पहले Google से लॉगिन करें।"); return; }
    if (!activeId || activeId === currentUser.id) return;
    try {
      if (isFollowing) {
        const { error } = await sb.from("follows").delete().eq("follower_id", currentUser.id).eq("following_id", activeId);
        if (error) throw error;
        isFollowing = false;
        followers = Math.max(0, followers - 1);
      } else {
        const { error } = await sb.from("follows").insert({ follower_id: currentUser.id, following_id: activeId });
        if (error) throw error;
        isFollowing = true;
        followers += 1;
        if (typeof sendNotification === "function") {
          sendNotification(activeId, "follow", `${getCurrentCommenterName()} ने आपको फॉलो किया है।`, null);
        }
      }
      document.getElementById("apFollowersCount").textContent = Number(followers).toLocaleString("en-IN");
      const fb = document.getElementById("apFollowBtn");
      fb.classList.toggle("following", isFollowing);
      fb.textContent = isFollowing ? "✓ Following" : "＋ Follow";
    } catch (err) { toast("Follow Error: " + err.message); }
  };

  window.messageProfileAuthor = function () {
    if (!currentUser) { toast("मैसेज भेजने के लिए कृपया पहले Google से लॉगिन करें।"); return; }
    if (!activeId || activeId === currentUser.id) return;
    openChatWithAuthor(activeId, document.getElementById("apPenName")?.textContent || "Author");
  };

  window.shareAuthorProfile = async function () {
    if (!activeId) return;
    const name = document.getElementById("apPenName")?.textContent || "VFX Author";
    const url = `${window.location.origin}${window.location.pathname}?author=${encodeURIComponent(activeId)}`;
    const text = `VFX NOVEL पर लेखक ${name} की कहानियाँ पढ़ें:`;
    if (navigator.share) {
      try { await navigator.share({ title: name + " — VFX NOVEL", text, url }); return; }
      catch (e) { if (e.name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(`${text} ${url}`); toast("प्रोफाइल लिंक कॉपी हो गया!"); }
    catch { prompt("इस प्रोफाइल लिंक को कॉपी करें:", url); }
  };

  window.loadPublicLibrary = async function (showToast = false) {
    if (!sb) return;
    const grid = document.getElementById("publicLibraryGrid");
    try {
      const colsCover = "id, author_id, title, pen_name, genre, language, synopsis, views, cover_url, published_at, updated_at";
      const colsBase = "id, author_id, title, pen_name, genre, language, synopsis, views, published_at, updated_at";
      let res = await sb.from("stories").select(U.coverColumnSupported ? colsCover : colsBase).eq("status", "published").order("published_at", { ascending: false, nullsFirst: false });
      if (res.error && U.coverColumnSupported && /cover_url/i.test(res.error.message || "")) {
        U.coverColumnSupported = false;
        res = await sb.from("stories").select(colsBase).eq("status", "published").order("published_at", { ascending: false, nullsFirst: false });
      }
      if (res.error) throw res.error;
      publicStories = res.data || [];
      if (!publicAuthorsDirectory || !publicAuthorsDirectory.length) {
        const pubRes = await sb.rpc("list_public_authors");
        if (!pubRes.error && pubRes.data) publicAuthorsDirectory = pubRes.data;
      }
      window.renderPublicLibrary();
      if (showToast) toast("लाइब्रेरी अपडेट हो गई।");
    } catch (err) {
      if (grid) grid.innerHTML = `<div class="draft-empty"><b>कहानियाँ लोड नहीं हो सकीं</b><span>${escapeHtml(err.message)}</span></div>`;
    }
  };

  window.renderPublicLibrary = function () {
    const grid = document.getElementById("publicLibraryGrid");
    if (!grid) return;
    const q = (document.getElementById("librarySearch")?.value || "").trim().toLowerCase();
    const genre = document.getElementById("libraryGenreFilter")?.value || "";
    const filtered = (publicStories || []).filter((s) =>
      (!genre || s.genre === genre) &&
      (!q || (s.title || "").toLowerCase().includes(q) || (s.pen_name || "").toLowerCase().includes(q))
    );
    if (!filtered.length) {
      grid.innerHTML = `<div class="draft-empty"><div style="font-size:28px">📖</div><b>अभी कोई प्रकाशित कहानी नहीं मिली</b><span>${publicStories.length ? "अपना सर्च या Genre बदलकर देखें।" : "पहली कहानी प्रकाशित होते ही यहाँ सभी पाठकों के लिए दिखाई देगी।"}</span><p><button class="text-btn" onclick="startNewStoryAndGo()">कहानी लिखें और प्रकाशित करें &nbsp;→</button></p></div>`;
      return;
    }
    let html = "";
    if (!q && !genre && filtered.length >= 2) {
      const top = filtered.slice().sort((a, b) => (Number(b.views) || 0) - (Number(a.views) || 0)).slice(0, 8);
      html += `<div class="vfx-shelf-wrap"><div class="vfx-shelf-head"><h2>लोकप्रिय किताबें</h2><span>TOP READS</span></div><div class="vfx-shelf-row">${top.map(U.buildBookCardHTML).join("")}</div></div>`;
    }
    html += `<div class="vfx-shelf-head"><h2>${q || genre ? "खोज परिणाम" : "सभी कहानियाँ और उपन्यास"}</h2><span>${filtered.length} BOOKS</span></div><div class="vfx-book-grid">${filtered.map(U.buildBookCardHTML).join("")}</div>`;
    grid.innerHTML = html;
    U.bindBookGridClicks(grid);
  };
})();
/* VFX NOVEL — vfx-part3.js (Reader, Chapter Views & Cover Auto-Compressor) */
(function () {
  "use strict";
  const U = (window.VFX_UPG = window.VFX_UPG || {});
  let coverBlob = null;
  let coverDataUrl = null;
  let coverRemoved = false;

  U.enhanceReaderDOM = function () {
    const header = document.querySelector("#reader .reader-header");
    if (header && !header.querySelector(".vfx-reader-hero")) {
      const inner = document.createElement("div");
      inner.className = "vfx-reader-hero";
      const coverBox = document.createElement("div");
      coverBox.className = "vfx-reader-cover-box";
      coverBox.id = "readerBookCoverBox";
      const info = document.createElement("div");
      info.className = "vfx-reader-hero-info";
      while (header.firstChild) info.appendChild(header.firstChild);
      inner.append(coverBox, info);
      header.appendChild(inner);
      const authorEl = document.getElementById("readerStoryAuthor");
      if (authorEl) {
        authorEl.style.cursor = "pointer";
        authorEl.title = "लेखक की पूरी प्रोफाइल देखें";
        authorEl.addEventListener("click", () => {
          if (activeReaderStory?.author_id && window.openAuthorProfile) {
            window.openAuthorProfile(activeReaderStory.author_id, activeReaderStory.pen_name);
          }
        });
      }
    }
    const controls = document.querySelector("#reader .reader-controls");
    if (controls && !document.getElementById("readerTocToggleBtn")) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.id = "readerTocToggleBtn";
      btn.className = "secondary btn-sm";
      btn.textContent = "📑 सभी भाग";
      btn.onclick = () => document.getElementById("readerTocPanel")?.classList.toggle("open");
      controls.appendChild(btn);
      const toc = document.createElement("div");
      toc.id = "readerTocPanel";
      toc.className = "vfx-toc-panel";
      controls.parentElement.insertBefore(toc, controls.nextSibling);
    }
    const tools = document.querySelector("#reader .reader-tools");
    if (tools && !document.getElementById("readerAmbBtn") && U.buildAmbienceBarHTML) {
      const ab = document.createElement("button");
      ab.type = "button";
      ab.id = "readerAmbBtn";
      ab.className = "secondary btn-sm";
      ab.title = "बारिश / बांसुरी आवाज़";
      ab.textContent = "🎧";
      ab.onclick = () => document.getElementById("readerAmbDrawer")?.classList.toggle("open");
      tools.insertBefore(ab, tools.firstChild);
      const rh = document.querySelector("#reader .reader-header");
      if (rh && !document.getElementById("readerAmbDrawer")) {
        const d = document.createElement("div");
        d.id = "readerAmbDrawer";
        d.className = "vfx-reader-amb-drawer";
        d.innerHTML = U.buildAmbienceBarHTML("reader");
        rh.parentElement.insertBefore(d, rh);
        U.bindAmbienceControls(d);
      }
    }
  };

  window.vfxRefreshChapterViewsUI = function () {
    const sel = document.getElementById("readerChapterSelect");
    const toc = document.getElementById("readerTocPanel");
    if (!activeReaderChapters?.length) return;
    if (sel) {
      sel.innerHTML = activeReaderChapters.map((ch, i) =>
        `<option value="${i}">भाग ${ch.chapter_number}: ${escapeHtml(ch.title)} (👁 ${Number(ch.views || 0).toLocaleString("en-IN")})</option>`
      ).join("");
      sel.value = String(activeReaderIndex);
    }
    const ch = activeReaderChapters[activeReaderIndex];
    const meta = document.getElementById("readerChapterMeta");
    if (ch && meta) {
      meta.textContent = `भाग ${activeReaderIndex + 1} / ${activeReaderChapters.length} · ${ch.word_count || countWords(ch.content)} शब्द · 👁 ${Number(ch.views || 0).toLocaleString("en-IN")} व्यूज़`;
    }
    if (toc) {
      toc.innerHTML = activeReaderChapters.map((c, i) =>
        `<button type="button" class="vfx-toc-item ${i === activeReaderIndex ? "active" : ""}" onclick="selectReaderChapter(${i});document.getElementById('readerTocPanel')?.classList.remove('open')">` +
        `<span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">भाग ${c.chapter_number}: ${escapeHtml(c.title)}</span>` +
        `<span class="vfx-toc-views">👁 ${Number(c.views || 0).toLocaleString("en-IN")}</span></button>`
      ).join("");
    }
  };

  window.openStoryReader = async function (storyId) {
    if (!sb) return;
    U.enhanceReaderDOM();
    const story = (publicStories || []).find((s) => s.id === storyId);
    if (!story) return;
    activeReaderStory = story;
    activeReaderChapters = [];
    activeReaderIndex = 0;
    const cb = document.getElementById("readerBookCoverBox");
    if (cb) cb.innerHTML = U.buildCoverMarkup(story, { badges: false });
    document.getElementById("readerGenre").textContent = `${story.genre || "Story"} · ${story.language || "Hindi"}`;
    document.getElementById("readerStoryTitle").textContent = story.title;
    document.getElementById("readerStoryAuthor").textContent = `लेखक: ${story.pen_name || "VFX Author"} ↗`;
    document.getElementById("readerStorySynopsis").textContent = story.synopsis || "";
    document.getElementById("readerChapterBody").textContent = "अध्याय लोड हो रहा है...";
    document.getElementById("readerChapterSelect").innerHTML = "";
    const toc = document.getElementById("readerTocPanel");
    if (toc) { toc.innerHTML = ""; toc.classList.remove("open"); }
    go("reader");
    loadStorySocialData(story);
    try {
      const cols = U.chapterViewsColumnSupported
        ? "id, chapter_number, title, content, word_count, views, updated_at"
        : "id, chapter_number, title, content, word_count, updated_at";
      let res = await sb.from("chapters").select(cols).eq("story_id", storyId).eq("status", "published").order("chapter_number", { ascending: true });
      if (res.error && U.chapterViewsColumnSupported && /views/i.test(res.error.message || "")) {
        U.chapterViewsColumnSupported = false;
        res = await sb.from("chapters").select("id, chapter_number, title, content, word_count, updated_at").eq("story_id", storyId).eq("status", "published").order("chapter_number", { ascending: true });
      }
      if (res.error) throw res.error;
      activeReaderChapters = res.data || [];
      if (!activeReaderChapters.length) {
        document.getElementById("readerChapterBody").textContent = "इस कहानी में अभी कोई प्रकाशित अध्याय उपलब्ध नहीं है।";
        document.getElementById("readerChapterMeta").textContent = "0 Chapters";
        document.getElementById("readerPrevBtn").disabled = true;
        document.getElementById("readerNextBtn").disabled = true;
        if (typeof window.recordStoryView === "function") window.recordStoryView(story);
        return;
      }
      window.selectReaderChapter(0);
    } catch (err) {
      document.getElementById("readerChapterBody").textContent = "अध्याय लोड करने में समस्या आई: " + err.message;
    }
  };

  window.selectReaderChapter = function (idx) {
    if (!activeReaderChapters || idx < 0 || idx >= activeReaderChapters.length) return;
    activeReaderIndex = idx;
    const ch = activeReaderChapters[idx];
    document.getElementById("readerChapterBody").textContent = ch.content || "";
    document.getElementById("readerPrevBtn").disabled = idx === 0;
    document.getElementById("readerNextBtn").disabled = idx >= activeReaderChapters.length - 1;
    window.vfxRefreshChapterViewsUI();
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (typeof window.recordChapterView === "function") window.recordChapterView(activeReaderStory, ch);
    else if (typeof window.recordStoryView === "function") window.recordStoryView(activeReaderStory);
  };

  const _origChList = window.renderChaptersList;
  window.renderChaptersList = function () {
    const c = document.getElementById("chaptersList");
    if (!c) return _origChList();
    if (!currentStoryChapters?.length) {
      c.innerHTML = '<div class="table-empty">अभी कोई अध्याय (Chapter) नहीं जोड़ा गया है। नीचे अपना पहला अध्याय लिखें।</div>';
      return;
    }
    c.innerHTML = currentStoryChapters.map((ch) =>
      `<div class="chapter-row"><div><b>भाग ${ch.chapter_number}: ${escapeHtml(ch.title)}</b>` +
      `<small>${ch.word_count || 0} words · 👁 ${Number(ch.views || 0).toLocaleString("en-IN")} व्यूज़ · Updated ${formatDate(ch.updated_at)}</small></div>` +
      `<div class="story-actions"><span class="badge ${ch.status === "published" ? "published" : "draft"}">${escapeHtml(ch.status)}</span>` +
      `<button class="secondary btn-sm" onclick="editChapter('${ch.id}')">Edit</button>` +
      `<button class="danger-btn btn-sm" onclick="deleteChapter('${ch.id}')">Delete</button></div></div>`
    ).join("");
  };

  const _origPubPage = window.renderPublicationsPage;
  window.renderPublicationsPage = function () {
    _origPubPage();
    let list = userStories || [];
    if (currentPubFilter === "published") list = list.filter((s) => s.status === "published");
    if (currentPubFilter === "draft") list = list.filter((s) => s.status !== "published");
    document.querySelectorAll("#publicationsContainer .story-card").forEach((card, i) => {
      if (list[i] && !card.querySelector(".vfx-mini-cover")) card.insertAdjacentHTML("afterbegin", U.buildMiniCoverHTML(list[i]));
    });
  };

  const _origOverview = window.renderOverview;
  window.renderOverview = function () {
    _origOverview();
    const list = (userStories || []).filter((s) => s.status === "published").slice(0, 4);
    document.querySelectorAll("#overviewPublicationsList .story-card").forEach((card, i) => {
      if (list[i] && !card.querySelector(".vfx-mini-cover")) card.insertAdjacentHTML("afterbegin", U.buildMiniCoverHTML(list[i]));
    });
  };

  const _origMsgUI = window.renderMessagesUI;
  window.renderMessagesUI = function () {
    _origMsgUI();
    const ph = document.getElementById("msgActivePartnerName");
    if (ph && activeChatPartnerId) {
      ph.style.cursor = "pointer";
      ph.title = "लेखक की प्रोफाइल देखें";
      ph.onclick = () => window.openAuthorProfile(activeChatPartnerId, activeChatPartnerName);
    }
  };

  U.injectCoverUploader = function () {
    const grid = document.querySelector("#stepPane1 .form-grid");
    if (!grid || document.getElementById("vfxCoverUploaderWrap")) return;
    const wrap = document.createElement("div");
    wrap.className = "field full";
    wrap.id = "vfxCoverUploaderWrap";
    wrap.innerHTML = `<label>Book Cover Poster (2:3 किताब का पोस्टर — वैकल्पिक, ऑटो-कंप्रेस)</label><input type="hidden" id="storyCoverUrl"><div class="vfx-cover-uploader"><div class="vfx-cover-preview-wrap" id="vfxCoverPreviewBox"></div><div class="vfx-cover-upload-controls"><input type="file" id="storyCoverFileInput" accept="image/jpeg,image/png,image/webp,image/*" style="display:none"><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="secondary btn-sm" onclick="document.getElementById('storyCoverFileInput').click()">📷 पोस्टर चुनें</button><button type="button" class="danger-btn btn-sm" id="removeCoverBtn" style="display:none" onclick="window.removeStoryCover()">✕ हटाएँ</button></div><span class="helper">बड़ी फोटो भी अपने-आप 2:3 साइज (~40–70 KB) में कंप्रेस होगी।</span><span class="vfx-comp-status" id="vfxCompStatus"></span></div></div>`;
    grid.appendChild(wrap);
    document.getElementById("storyCoverFileInput").addEventListener("change", onCoverPicked);
    ["storyTitle", "authorName", "genre"].forEach((id) => {
      document.getElementById(id)?.addEventListener("input", refreshPreview);
      document.getElementById(id)?.addEventListener("change", refreshPreview);
    });
    refreshPreview();
  };

  function refreshPreview() {
    const box = document.getElementById("vfxCoverPreviewBox");
    if (!box) return;
    const ps = {
      title: document.getElementById("storyTitle")?.value.trim() || "आपकी कहानी",
      pen_name: document.getElementById("authorName")?.value.trim() || currentAuthor?.pen_name || "लेखक",
      genre: document.getElementById("genre")?.value || "Drama",
      cover_url: coverRemoved ? "" : (coverDataUrl || document.getElementById("storyCoverUrl")?.value || "")
    };
    box.innerHTML = U.buildCoverMarkup(ps, { badges: false });
    const rm = document.getElementById("removeCoverBtn");
    if (rm) rm.style.display = ps.cover_url ? "inline-block" : "none";
  }

  async function compressCover(file) {
    const W = 450, H = 675, MAX = 75 * 1024;
    const src = await new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => res(fr.result);
      fr.onerror = () => rej(new Error("फाइल पढ़ने में दिक्कत आई।"));
      fr.readAsDataURL(file);
    });
    const img = await new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => rej(new Error("कृपया JPG/PNG/WebP फोटो चुनें।"));
      im.src = src;
    });
    const cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    const sR = img.naturalWidth / img.naturalHeight, dR = W / H;
    let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
    if (sR > dR) { sw = Math.round(img.naturalHeight * dR); sx = Math.round((img.naturalWidth - sw) / 2); }
    else { sh = Math.round(img.naturalWidth / dR); sy = Math.round((img.naturalHeight - sh) / 2); }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
    let mime = "image/webp";
    let blob = await new Promise((r) => cv.toBlob(r, mime, 0.82));
    if (!blob || blob.type !== "image/webp") { mime = "image/jpeg"; blob = await new Promise((r) => cv.toBlob(r, mime, 0.82)); }
    let q = 0.80;
    while (blob && blob.size > MAX && q > 0.42) { q -= 0.08; blob = await new Promise((r) => cv.toBlob(r, mime, q)); }
    if (!blob) throw new Error("इमेज कंप्रेस नहीं हो सकी।");
    return { blob, dataUrl: cv.toDataURL(mime, q), sizeBytes: blob.size };
  }

  async function onCoverPicked(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const st = document.getElementById("vfxCompStatus");
    if (st) { st.style.display = "block"; st.className = "vfx-comp-status warn"; st.textContent = "पोस्टर कंप्रेस हो रहा है..."; }
    try {
      const orig = file.size >= 1048576 ? (file.size / 1048576).toFixed(2) + " MB" : Math.round(file.size / 1024) + " KB";
      const out = await compressCover(file);
      coverBlob = out.blob; coverDataUrl = out.dataUrl; coverRemoved = false;
      if (st) { st.className = "vfx-comp-status"; st.textContent = `${orig} → ${Math.max(1, Math.round(out.sizeBytes / 1024))} KB (कवर तैयार ✓)`; }
      refreshPreview();
    } catch (err) {
      if (st) { st.className = "vfx-comp-status warn"; st.textContent = err.message; }
      toast(err.message);
    }
  }

  window.removeStoryCover = function () {
    coverBlob = null; coverDataUrl = null; coverRemoved = true;
    const fi = document.getElementById("storyCoverFileInput"); if (fi) fi.value = "";
    const st = document.getElementById("vfxCompStatus"); if (st) { st.style.display = "none"; st.textContent = ""; }
    refreshPreview();
  };

  async function uploadCover(storyId) {
    if (coverRemoved) return "";
    if (!coverBlob) return document.getElementById("storyCoverUrl")?.value || "";
    try {
      const ext = coverBlob.type === "image/webp" ? "webp" : "jpg";
      const path = `${currentUser.id}/${storyId}.${ext}`;
      const up = await sb.storage.from("book-covers").upload(path, coverBlob, { upsert: true, cacheControl: "31536000", contentType: coverBlob.type || "image/webp" });
      if (!up.error) {
        const pub = sb.storage.from("book-covers").getPublicUrl(path);
        if (pub?.data?.publicUrl) return `${pub.data.publicUrl}?v=${Date.now()}`;
      }
    } catch {}
    return coverDataUrl && coverDataUrl.length <= 135000 ? coverDataUrl : "";
  }

  function clearPending() {
    coverBlob = null; coverDataUrl = null; coverRemoved = false;
    const st = document.getElementById("vfxCompStatus"); if (st) st.style.display = "none";
  }

  const _origReset = window.resetStoryEditor;
  window.resetStoryEditor = function (silent = false) {
    clearPending();
    const u = document.getElementById("storyCoverUrl"); if (u) u.value = "";
    const fi = document.getElementById("storyCoverFileInput"); if (fi) fi.value = "";
    _origReset(silent);
    refreshPreview();
  };

  const _origOpenEdit = window.openStoryInEditor;
  window.openStoryInEditor = async function (storyId, step = 1) {
    clearPending();
    const s = (userStories || []).find((x) => x.id === storyId);
    const u = document.getElementById("storyCoverUrl"); if (u) u.value = s?.cover_url || "";
    await _origOpenEdit(storyId, step);
    refreshPreview();
  };

  window.saveStoryDetails = async function (goNext = false) {
    if (!currentUser) { toast("ड्राफ्ट सेव करने के लिए कृपया पहले Google से लॉगिन करें।"); return; }
    if (!currentAuthor) { toast("पहले Creator Profile में अपनी लेखक (Author) ID बनाएँ।"); go("profile"); return; }
    const title = document.getElementById("storyTitle").value.trim();
    const pen_name = document.getElementById("authorName").value.trim() || currentAuthor?.pen_name || "";
    const genre = document.getElementById("genre").value || "Other";
    const language = document.getElementById("storyLanguage").value || "Hindi";
    const synopsis = document.getElementById("synopsis").value.trim();
    const existingId = document.getElementById("editingStoryId").value;
    if (!title) { toast("कृपया कहानी का शीर्षक लिखें।"); return; }
    if (!pen_name) { toast("कृपया Pen Name / Author का नाम लिखें।"); return; }
    const btn = goNext ? document.getElementById("continueChaptersBtn") : document.getElementById("saveDraftBtn");
    btn.disabled = true;
    try {
      const res = existingId
        ? await sb.from("stories").update({ title, pen_name, genre, language, synopsis, updated_at: new Date().toISOString() }).eq("id", existingId).eq("author_id", currentUser.id).select().single()
        : await sb.from("stories").insert({ author_id: currentUser.id, title, pen_name, genre, language, synopsis, status: "draft" }).select().single();
      if (res.error) throw res.error;
      const saved = res.data;
      if (coverBlob || coverRemoved) {
        const finalUrl = await uploadCover(saved.id);
        const cu = await sb.from("stories").update({ cover_url: finalUrl || null }).eq("id", saved.id).eq("author_id", currentUser.id);
        if (cu.error) toast("कहानी सेव हुई, पर पोस्टर के लिए पहले Supabase SQL Run करें।");
        else { document.getElementById("storyCoverUrl").value = finalUrl || ""; clearPending(); }
      }
      document.getElementById("editingStoryId").value = saved.id;
      document.getElementById("editorStatusText").textContent = `Saved · Status: ${(saved.status || "draft").toUpperCase()}`;
      await loadAllUserData(); await loadPublicLibrary(false); refreshPreview();
      toast("कहानी का विवरण और पोस्टर सेव हो गया!");
      if (goNext) setEditorStep(2);
    } catch (err) { toast("Save Error: " + err.message); }
    finally { btn.disabled = false; }
  };
})();
/* VFX NOVEL — vfx-part4.js (Ambience Sounds, PWA Mobile Install & Bootstrap) */
(function () {
  "use strict";
  const U = (window.VFX_UPG = window.VFX_UPG || {});
  let savedVol = 55;
  try { savedVol = Number(localStorage.getItem("vfx_amb_vol") || 55); } catch {}
  const amb = {
    mode: "off",
    volume: savedVol / 100,
    ctx: null, master: null, rain: null, breeze: null, fluteTimer: null, fluteAudio: null
  };

  function getCtx() {
    if (!amb.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { toast("आपका ब्राउज़र बैकग्राउंड साउंड सपोर्ट नहीं करता।"); return null; }
      amb.ctx = new AC();
      amb.master = amb.ctx.createGain();
      amb.master.gain.value = amb.volume;
      amb.master.connect(amb.ctx.destination);
    }
    if (amb.ctx.state === "suspended") amb.ctx.resume();
    return amb.ctx;
  }

  function noiseBuf(ctx, type) {
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), out = buf.getChannelData(0);
    if (type === "pink") {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520; b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.0168980;
        out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.055; b6 = w * 0.115926;
      }
    } else {
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.02 * w) / 1.02;
        out[i] = last * 0.25;
      }
    }
    return buf;
  }

  function startRain() {
    const ctx = getCtx(); if (!ctx) return;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf(ctx, "pink"); src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1750;
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 190;
    const g = ctx.createGain(); g.gain.value = 0.55;
    src.connect(hp); hp.connect(lp); lp.connect(g); g.connect(amb.master);
    src.start(); amb.rain = { src };
  }

  function startBreeze() {
    const ctx = getCtx(); if (!ctx) return;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf(ctx, "brown"); src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 340; lp.Q.value = 1.6;
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    lfo.frequency.value = 0.13; lg.gain.value = 170;
    lfo.connect(lg); lg.connect(lp.frequency);
    const g = ctx.createGain(); g.gain.value = 0.72;
    src.connect(lp); lp.connect(g); g.connect(amb.master);
    src.start(); lfo.start(); amb.breeze = { src, lfo };
  }

  function fluteNote(ctx, freq, t, dur) {
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), vib = ctx.createOscillator();
    const vg = ctx.createGain(), og = ctx.createGain(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    o1.type = "sine"; o1.frequency.setValueAtTime(freq, t);
    o2.type = "triangle"; o2.frequency.setValueAtTime(freq * 2, t); og.gain.value = 0.08;
    vib.frequency.value = 5.1; vg.gain.value = 2.6; vib.connect(vg); vg.connect(o1.frequency);
    lp.type = "lowpass"; lp.frequency.value = 1400;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.14, t + Math.min(0.45, dur * 0.28));
    g.gain.exponentialRampToValueAtTime(0.10, t + dur * 0.72);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o1.connect(lp); o2.connect(og); og.connect(lp); lp.connect(g); g.connect(amb.master);
    o1.start(t); o2.start(t); vib.start(t);
    o1.stop(t + dur + 0.05); o2.stop(t + dur + 0.05); vib.stop(t + dur + 0.05);
  }

  function synthFluteLoop() {
    const ctx = getCtx(); if (!ctx) return;
    const scale = [293.66, 329.63, 369.99, 440, 493.88, 587.33];
    const phrases = [[0, 1, 2, 3, 2], [3, 4, 5, 4, 3], [2, 1, 0, 2, 1], [3, 2, 1, 0]];
    let i = 0;
    const next = () => {
      if (amb.mode !== "flute" && amb.mode !== "rain_flute") return;
      let t = ctx.currentTime + 0.08;
      phrases[i++ % phrases.length].forEach((n) => {
        const d = 1.6 + Math.random() * 1.1;
        fluteNote(ctx, scale[n], t, d);
        t += d * 0.85;
      });
      amb.fluteTimer = setTimeout(next, Math.round((t - ctx.currentTime + 1.4) * 1000));
    };
    next();
  }

  function startFlute() {
    getCtx();
    try {
      const a = new Audio("./flute.mp3");
      a.loop = true; a.volume = amb.volume; amb.fluteAudio = a;
      let fbDone = false;
      const fb = () => {
        if (fbDone) return; fbDone = true;
        if (amb.fluteAudio === a) {
          amb.fluteAudio = null;
          if (amb.mode === "flute" || amb.mode === "rain_flute") synthFluteLoop();
        }
      };
      a.addEventListener("error", fb, { once: true });
      const pr = a.play();
      if (pr && typeof pr.catch === "function") pr.catch(fb);
    } catch { synthFluteLoop(); }
  }

  function stopAll() {
    if (amb.rain) { try { amb.rain.src.stop(); } catch {} amb.rain = null; }
    if (amb.breeze) { try { amb.breeze.src.stop(); amb.breeze.lfo.stop(); } catch {} amb.breeze = null; }
    if (amb.fluteTimer) { clearTimeout(amb.fluteTimer); amb.fluteTimer = null; }
    if (amb.fluteAudio) { try { amb.fluteAudio.pause(); } catch {} amb.fluteAudio = null; }
  }

  window.setAmbienceMode = function (mode) {
    stopAll(); amb.mode = mode;
    if (mode === "rain") startRain();
    else if (mode === "breeze") startBreeze();
    else if (mode === "flute") startFlute();
    else if (mode === "rain_flute") { startRain(); startFlute(); }
    document.querySelectorAll(".vfx-amb-btn").forEach((b) => b.classList.toggle("active", b.dataset.amb === mode));
    const rb = document.getElementById("readerAmbBtn");
    if (rb) rb.textContent = mode === "off" ? "🎧" : "🎵";
  };

  window.setAmbienceVolume = function (pct) {
    const v = Math.min(100, Math.max(0, Number(pct) || 0)) / 100;
    amb.volume = v;
    try { localStorage.setItem("vfx_amb_vol", String(Math.round(v * 100))); } catch {}
    if (amb.master && amb.ctx) amb.master.gain.setTargetAtTime(v, amb.ctx.currentTime, 0.08);
    if (amb.fluteAudio) amb.fluteAudio.volume = v;
    document.querySelectorAll(".vfx-amb-slider").forEach((s) => { s.value = String(Math.round(v * 100)); });
  };

  U.buildAmbienceBarHTML = function (prefix) {
    const v = Math.round(amb.volume * 100);
    return `<span class="vfx-amb-label">🎧 माहौल</span>` +
      `<button type="button" class="vfx-amb-btn ${amb.mode === "off" ? "active" : ""}" data-amb="off">बंद</button>` +
      `<button type="button" class="vfx-amb-btn ${amb.mode === "rain" ? "active" : ""}" data-amb="rain">🌧 बारिश</button>` +
      `<button type="button" class="vfx-amb-btn ${amb.mode === "flute" ? "active" : ""}" data-amb="flute">🪈 बांसुरी</button>` +
      `<button type="button" class="vfx-amb-btn ${amb.mode === "breeze" ? "active" : ""}" data-amb="breeze">🌬 हवा</button>` +
      `<button type="button" class="vfx-amb-btn ${amb.mode === "rain_flute" ? "active" : ""}" data-amb="rain_flute">🌧+🪈 दोनों</button>` +
      `<span class="vfx-amb-vol">🔊 <input id="${prefix}AmbVol" class="vfx-amb-slider" type="range" min="0" max="100" value="${v}" aria-label="Volume"></span>`;
  };

  U.bindAmbienceControls = function (el) {
    el.querySelectorAll(".vfx-amb-btn").forEach((b) => b.addEventListener("click", () => window.setAmbienceMode(b.dataset.amb)));
    el.querySelectorAll(".vfx-amb-slider").forEach((s) => s.addEventListener("input", (e) => window.setAmbienceVolume(e.target.value)));
  };

  U.injectWriteAmbienceBar = function () {
    const ep = document.getElementById("writeEditorPanel");
    if (!ep || document.getElementById("writeAmbienceBar")) return;
    const bar = document.createElement("div");
    bar.id = "writeAmbienceBar";
    bar.className = "vfx-ambience-bar";
    bar.innerHTML = U.buildAmbienceBarHTML("write");
    ep.insertBefore(bar, ep.firstChild);
    U.bindAmbienceControls(bar);
  };

  let deferredPrompt = null;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); deferredPrompt = e;
    const btn = document.getElementById("pwaInstallBtn");
    if (btn) btn.style.display = "inline-flex";
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    const btn = document.getElementById("pwaInstallBtn");
    if (btn) btn.style.display = "none";
    toast("VFX NOVEL आपके फोन पर इंस्टॉल हो गया है!");
  });
  window.installVfxApp = async function () {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      try { await deferredPrompt.userChoice; } catch {}
      deferredPrompt = null;
      const btn = document.getElementById("pwaInstallBtn");
      if (btn) btn.style.display = "none";
      return;
    }
    toast(/iPad|iPhone|iPod/.test(navigator.userAgent || "")
      ? "iPhone में नीचे Share (⬆️) दबाकर 'Add to Home Screen' चुनें।"
      : "Chrome के ऊपर 3 डॉट्स (⋮) → 'Add to Home screen / Install app' चुनें।");
  };
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch((err) => console.warn("SW register failed:", err.message));
    });
  }

  const _origTheme = window.applyAppTheme;
  if (typeof _origTheme === "function") {
    window.applyAppTheme = function (mode) {
      _origTheme(mode);
      document.querySelectorAll("#settings .quick").forEach((q) => {
        const b = q.querySelector("b"), sm = q.querySelector("small");
        if (b && b.textContent.trim() === "Appearance" && sm) {
          sm.textContent = mode === "paper" ? "Warm Paper Light Workspace" : "Premium Midnight Dark Workspace";
        }
      });
    };
  }

  const _prevGo = window.go;
  window.go = function (id) {
    if (id === "authorProfile" && U.ensureAuthorProfileSection) U.ensureAuthorProfileSection();
    _prevGo(id);
    if (id === "authorProfile") {
      document.querySelectorAll(".nav button").forEach((b) => b.classList.toggle("active", b.dataset.page === "library"));
      document.querySelectorAll(".mob-nav-btn[data-page]").forEach((b) => b.classList.toggle("active", b.dataset.page === "library"));
    }
  };

  window.addEventListener("DOMContentLoaded", () => {
    if (U.ensureAuthorProfileSection) U.ensureAuthorProfileSection();
    if (U.enhanceReaderDOM) U.enhanceReaderDOM();
    if (U.injectCoverUploader) U.injectCoverUploader();
    U.injectWriteAmbienceBar();
    try { if (typeof window.applyAppTheme === "function") window.applyAppTheme(localStorage.getItem("vfx_app_theme") || "midnight"); } catch {}
    const aid = new URLSearchParams(window.location.search).get("author");
    if (aid && window.openAuthorProfile) setTimeout(() => window.openAuthorProfile(aid, "VFX Author"), 500);
  });
})();
