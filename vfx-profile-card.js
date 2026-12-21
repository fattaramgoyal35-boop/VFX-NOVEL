/* VFX NOVEL — vfx-profile-card.js (लेखक बनते ही फॉर्म छिपाकर प्रोफाइल कार्ड दिखाता है) */
(function () {
  "use strict";
  let isEditing = false;

  const st = document.createElement("style");
  st.id = "vfx-profile-card-style";
  st.textContent = `
    .vfx-pc-card{background:linear-gradient(145deg,var(--gold-bg),var(--panel));border:1px solid var(--gold-border);border-radius:var(--radius);padding:24px;box-shadow:var(--shadow-sm);display:flex;flex-direction:column;gap:16px}
    .vfx-pc-top{display:flex;align-items:center;gap:16px;flex-wrap:wrap}
    .vfx-pc-avatar{width:68px;height:68px;border-radius:50%;flex-shrink:0;background:var(--panel2);border:2px solid var(--gold);color:var(--gold2);display:grid;place-items:center;font-family:var(--font-display);font-size:26px;font-weight:800;overflow:hidden}
    .vfx-pc-avatar img{width:100%;height:100%;object-fit:cover}
    .vfx-pc-ident{flex:1;min-width:180px}
    .vfx-pc-name{font-family:var(--font-display);font-size:22px;font-weight:700;color:var(--text);margin:4px 0 2px;line-height:1.25}
    .vfx-pc-sub{font-size:12.5px;color:var(--gold2);font-weight:600}
    .vfx-pc-bio{margin:0;font-size:13.5px;color:var(--text-soft);line-height:1.65;white-space:pre-wrap;padding:12px 14px;background:var(--surface-subtle);border:1px solid var(--line);border-radius:12px}
    .vfx-pc-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
    .vfx-pc-stat{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:12px;text-align:center}
    .vfx-pc-stat strong{display:block;font-size:19px;color:var(--gold2);line-height:1.2}
    .vfx-pc-stat span{font-size:11px;color:var(--muted)}
    .vfx-pc-actions{display:flex;gap:10px;flex-wrap:wrap;align-items:center;padding-top:6px;border-top:1px solid var(--line)}
    .vfx-pc-email{font-size:11.5px;color:var(--muted);margin-left:auto}
    @media(max-width:680px){.vfx-pc-card{padding:18px}.vfx-pc-email{margin-left:0;width:100%}}
  `;
  document.head.appendChild(st);

  function getFormPanel() {
    const prof = document.getElementById("profile");
    if (!prof) return null;
    const panels = prof.querySelectorAll(".panel");
    for (let i = 0; i < panels.length; i++) {
      if (panels[i].querySelector("#saveAuthorBtn")) return panels[i];
    }
    return null;
  }

  function ensureCard() {
    let card = document.getElementById("vfxAuthorSummaryCard");
    if (card) return card;
    const formPanel = getFormPanel();
    if (!formPanel) return null;

    card = document.createElement("div");
    card.id = "vfxAuthorSummaryCard";
    card.className = "vfx-pc-card";
    card.style.display = "none";
    card.innerHTML = `
      <div class="vfx-pc-top">
        <div class="vfx-pc-avatar" id="pcAvatar">A</div>
        <div class="vfx-pc-ident">
          <span class="badge published">✓ Registered Author</span>
          <div class="vfx-pc-name" id="pcPenName">Author</div>
          <div class="vfx-pc-sub" id="pcHandle">@author · Hindi</div>
        </div>
      </div>
      <p class="vfx-pc-bio" id="pcBio"></p>
      <div class="vfx-pc-stats">
        <div class="vfx-pc-stat"><strong id="pcBooks">0</strong><span>प्रकाशित किताबें</span></div>
        <div class="vfx-pc-stat"><strong id="pcViews">0</strong><span>कुल व्यूज़</span></div>
        <div class="vfx-pc-stat"><strong id="pcFollowers">0</strong><span>फॉलोअर्स</span></div>
      </div>
      <div class="vfx-pc-actions">
        <button type="button" class="primary btn-sm" id="pcViewPublicBtn">👁 पब्लिक प्रोफाइल देखें</button>
        <button type="button" class="secondary btn-sm" id="pcEditBtn">✎ प्रोफाइल एडिट करें</button>
        <span class="vfx-pc-email" id="pcEmail"></span>
      </div>`;
    formPanel.parentElement.insertBefore(card, formPanel);

    card.querySelector("#pcViewPublicBtn").addEventListener("click", () => {
      if (currentUser && currentAuthor && typeof window.openAuthorProfile === "function") {
        window.openAuthorProfile(currentUser.id, currentAuthor.pen_name);
      }
    });
    card.querySelector("#pcEditBtn").addEventListener("click", () => {
      isEditing = true;
      window.renderAuthorProfileForm();
    });

    const saveBtn = document.getElementById("saveAuthorBtn");
    if (saveBtn && !document.getElementById("pcCancelEditBtn")) {
      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.id = "pcCancelEditBtn";
      cancelBtn.className = "secondary btn-sm";
      cancelBtn.style.display = "none";
      cancelBtn.style.marginRight = "8px";
      cancelBtn.textContent = "← वापस प्रोफाइल पर";
      cancelBtn.addEventListener("click", () => {
        isEditing = false;
        window.renderAuthorProfileForm();
      });
      saveBtn.parentElement.insertBefore(cancelBtn, saveBtn);
    }
    return card;
  }

  function populateFormFromState() {
    if (currentAuthor) {
      document.getElementById("profPenName").value = currentAuthor.pen_name || "";
      document.getElementById("profUsername").value = currentAuthor.username || "";
      document.getElementById("profFullName").value = currentAuthor.full_name || "";
      document.getElementById("profLanguage").value = currentAuthor.primary_language || "Hindi";
      document.getElementById("profBio").value = currentAuthor.bio || "";
      document.getElementById("profTermsCheck").checked = !!currentAuthor.agreed_terms;
    } else if (currentUser && !document.getElementById("profFullName").value) {
      document.getElementById("profFullName").value = currentUser.user_metadata?.full_name || "";
    }
  }

  window.renderAuthorProfileForm = function () {
    const formPanel = getFormPanel();
    const card = ensureCard();
    const badge = document.getElementById("authorStatusBadge");
    const title = document.getElementById("authorFormTitle");
    const btn = document.getElementById("saveAuthorBtn");
    const termsEl = document.getElementById("profTermsCheck");
    const termsField = termsEl ? termsEl.closest(".field") : null;
    const cancelBtn = document.getElementById("pcCancelEditBtn");
    const oldPubBtn = document.getElementById("viewMyPublicProfileBtn");
    if (!formPanel || !badge || !title || !btn) return;

    populateFormFromState();

    // रजिस्टर हो चुके लेखक को फॉर्म की जगह सिर्फ़ प्रोफाइल कार्ड दिखे
    if (currentAuthor && !isEditing) {
      formPanel.style.display = "none";
      if (card) {
        card.style.display = "flex";
        const avatar = document.getElementById("pcAvatar");
        const meta = currentUser?.user_metadata || {};
        if (meta.avatar_url) {
          avatar.innerHTML = `<img src="${escapeHtml(meta.avatar_url)}" alt="">`;
        } else {
          avatar.textContent = ((currentAuthor.pen_name || "A")[0] || "A").toUpperCase();
        }
        document.getElementById("pcPenName").textContent = currentAuthor.pen_name || "Author";
        document.getElementById("pcHandle").textContent = `@${currentAuthor.username || ""} · ${currentAuthor.primary_language || "Hindi"} Author`;
        document.getElementById("pcBio").textContent =
          currentAuthor.bio || "अभी कोई Bio नहीं जोड़ा गया है। 'प्रोफाइल एडिट करें' पर टैप करके लिख सकते हैं।";
        const pub = (typeof userStories !== "undefined" ? userStories : []).filter((s) => s.status === "published");
        const totalViews = pub.reduce((sum, s) => sum + (Number(s.views) || 0), 0);
        document.getElementById("pcBooks").textContent = String(pub.length);
        document.getElementById("pcViews").textContent = totalViews.toLocaleString("en-IN");
        document.getElementById("pcFollowers").textContent = String(
          typeof authorFollowersCount !== "undefined" ? authorFollowersCount : 0
        );
        document.getElementById("pcEmail").textContent = currentUser?.email || "";
      }
      return;
    }

    // नया रजिस्ट्रेशन या एडिट मोड में ही फॉर्म दिखे
    if (card) card.style.display = "none";
    formPanel.style.display = "block";
    if (oldPubBtn) oldPubBtn.style.display = "none";
    if (currentAuthor) {
      badge.className = "badge published";
      badge.textContent = "Editing Profile";
      title.textContent = "Author Profile एडिट करें";
      btn.textContent = "Save Changes";
      if (termsField) termsField.style.display = currentAuthor.agreed_terms ? "none" : "flex";
      if (cancelBtn) cancelBtn.style.display = "inline-block";
    } else {
      badge.className = "badge draft";
      badge.textContent = "Not Registered";
      title.textContent = "Become an Author Registration";
      btn.textContent = "Complete Author Registration";
      if (termsField) termsField.style.display = "flex";
      if (cancelBtn) cancelBtn.style.display = "none";
    }
  };

  // सबमिट/सेव सफल होते ही फॉर्म अपने-आप छिप जाए और प्रोफाइल कार्ड दिख जाए
  const _origSave = window.saveAuthorProfile;
  if (typeof _origSave === "function") {
    window.saveAuthorProfile = async function () {
      const prevAuthor = currentAuthor;
      const prevUpdated = currentAuthor ? currentAuthor.updated_at : null;
      await _origSave();
      if (currentAuthor && (currentAuthor !== prevAuthor || currentAuthor.updated_at !== prevUpdated)) {
        isEditing = false;
        window.renderAuthorProfileForm();
      }
    };
  }

  window.addEventListener("DOMContentLoaded", () => {
    window.renderAuthorProfileForm();
  });
})();
