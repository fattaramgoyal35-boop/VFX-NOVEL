/* VFX NOVEL — vfx-author-avatar.js (लेखक प्रोफ़ाइल फ़ोटो अपलोड, ऑटो-कंप्रेस और डिस्प्ले) */
(function () {
  "use strict";
  let pendingBlob = null;
  let pendingDataUrl = null;
  let avatarColSupported = true;

  const st = document.createElement("style");
  st.id = "vfx-author-avatar-style";
  st.textContent = `
    .vfx-av-box{display:flex;gap:14px;align-items:center;flex-wrap:wrap;padding:12px;border:1px dashed var(--line-strong);border-radius:14px;background:var(--surface-subtle)}
    .vfx-av-preview{width:72px;height:72px;border-radius:50%;overflow:hidden;border:2px solid var(--gold);background:var(--panel2);color:var(--gold2);display:grid;place-items:center;font-family:var(--font-display);font-size:26px;font-weight:800;flex-shrink:0}
    .vfx-av-preview img{width:100%;height:100%;object-fit:cover}
    .vfx-av-actions{display:flex;flex-direction:column;gap:6px;flex:1;min-width:180px}
    .vfx-av-status{font-size:11.5px;color:var(--green);font-weight:600;display:none}
    .vfx-card-av{width:20px;height:20px;border-radius:50%;object-fit:cover;vertical-align:middle;margin-right:5px;border:1px solid var(--gold-border)}
  `;
  document.head.appendChild(st);

  function getAvatarUrl(authorId) {
    if (typeof currentUser !== "undefined" && currentUser?.id === authorId && currentAuthor?.avatar_url) {
      return currentAuthor.avatar_url;
    }
    const dir = typeof publicAuthorsDirectory !== "undefined" ? publicAuthorsDirectory : [];
    const match = dir.find((a) => a.user_id === authorId);
    if (match?.avatar_url) return match.avatar_url;
    return currentUser?.id === authorId ? (currentUser?.user_metadata?.avatar_url || "") : "";
  }

  async function compressAvatar(file) {
    const SIZE = 320, MAX = 60 * 1024;
    const src = await new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => res(fr.result);
      fr.onerror = () => rej(new Error("फ़ोटो पढ़ने में दिक्कत आई।"));
      fr.readAsDataURL(file);
    });
    const img = await new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => rej(new Error("कृपया JPG, PNG या WebP फ़ोटो चुनें।"));
      im.src = src;
    });
    const cv = document.createElement("canvas");
    cv.width = SIZE; cv.height = SIZE;
    const ctx = cv.getContext("2d");
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    const s = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = Math.round((img.naturalWidth - s) / 2), sy = Math.round((img.naturalHeight - s) / 2);
    ctx.drawImage(img, sx, sy, s, s, 0, 0, SIZE, SIZE);
    let mime = "image/webp", q = 0.84;
    let blob = await new Promise((r) => cv.toBlob(r, mime, q));
    if (!blob || blob.type !== "image/webp") { mime = "image/jpeg"; blob = await new Promise((r) => cv.toBlob(r, mime, q)); }
    while (blob && blob.size > MAX && q > 0.45) { q -= 0.08; blob = await new Promise((r) => cv.toBlob(r, mime, q)); }
    if (!blob) throw new Error("फ़ोटो कंप्रेस नहीं हो सकी।");
    return { blob, dataUrl: cv.toDataURL(mime, q), sizeBytes: blob.size };
  }

  function injectUploader() {
    const saveBtn = document.getElementById("saveAuthorBtn");
    const grid = document.querySelector("#profile .form-grid");
    if (!saveBtn || !grid || document.getElementById("vfxAvatarUploader")) return;
    const wrap = document.createElement("div");
    wrap.className = "field full"; wrap.id = "vfxAvatarUploader";
    wrap.innerHTML = `<label>लेखक प्रोफ़ाइल फ़ोटो (वैकल्पिक — ऑटो-कंप्रेस)</label><div class="vfx-av-box"><div class="vfx-av-preview" id="vfxAvPreview">A</div><div class="vfx-av-actions"><input type="file" id="vfxAvInput" accept="image/jpeg,image/png,image/webp,image/*" style="display:none"><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="secondary btn-sm" id="vfxAvPickBtn">📷 फ़ोटो चुनें</button><button type="button" class="danger-btn btn-sm" id="vfxAvRemoveBtn" style="display:none">✕ हटाएँ</button></div><span class="helper">वर्ग (1:1) फ़ोटो ~60 KB में कंप्रेस होगी।</span><span class="vfx-av-status" id="vfxAvStatus"></span></div></div>`;
    grid.appendChild(wrap);

    wrap.querySelector("#vfxAvPickBtn").addEventListener("click", () => wrap.querySelector("#vfxAvInput").click());
    wrap.querySelector("#vfxAvInput").addEventListener("change", async (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      const stEl = document.getElementById("vfxAvStatus");
      if (stEl) { stEl.style.display = "block"; stEl.textContent = "फ़ोटो कंप्रेस हो रही है..."; }
      try {
        const out = await compressAvatar(f);
        pendingBlob = out.blob; pendingDataUrl = out.dataUrl;
        if (stEl) stEl.textContent = `तैयार (${Math.max(1, Math.round(out.sizeBytes / 1024))} KB) — Save दबाएँ`;
        syncPreview();
      } catch (err) { toast(err.message); }
    });
    wrap.querySelector("#vfxAvRemoveBtn").addEventListener("click", async () => {
      pendingBlob = null; pendingDataUrl = null;
      const inp = document.getElementById("vfxAvInput"); if (inp) inp.value = "";
      if (sb && currentUser && avatarColSupported) {
        await sb.from("authors").update({ avatar_url: null }).eq("user_id", currentUser.id);
        if (currentAuthor) currentAuthor.avatar_url = null;
      }
      const stEl = document.getElementById("vfxAvStatus"); if (stEl) stEl.style.display = "none";
      syncPreview(); paintAvatars();
    });
    syncPreview();
  }

  function syncPreview() {
    const box = document.getElementById("vfxAvPreview");
    const rm = document.getElementById("vfxAvRemoveBtn");
    if (!box) return;
    const url = pendingDataUrl || (typeof currentAuthor !== "undefined" ? currentAuthor?.avatar_url : "") || "";
    const letter = ((document.getElementById("profPenName")?.value || currentAuthor?.pen_name || "A")[0] || "A").toUpperCase();
    box.innerHTML = url ? `<img src="${escapeHtml(url)}" alt="">` : escapeHtml(letter);
    if (rm) rm.style.display = url ? "inline-block" : "none";
  }

  function paintAvatars() {
    if (typeof currentUser !== "undefined" && currentUser && currentAuthor) {
      const url = pendingDataUrl || currentAuthor.avatar_url || currentUser.user_metadata?.avatar_url || "";
      const pcAv = document.getElementById("pcAvatar");
      if (pcAv && url) pcAv.innerHTML = `<img src="${escapeHtml(url)}" alt="">`;
    }
    const apId = new URLSearchParams(window.location.search).get("author");
    const activeAp = document.getElementById("authorProfile")?.classList.contains("active");
    if (activeAp && typeof currentUser !== "undefined" && currentUser) {
      const pen = document.getElementById("apPenName")?.textContent || "";
      const dir = typeof publicAuthorsDirectory !== "undefined" ? publicAuthorsDirectory : [];
      const match = dir.find((a) => a.pen_name === pen || a.user_id === apId);
      const url = match?.avatar_url || (currentAuthor?.pen_name === pen ? currentAuthor?.avatar_url : "");
      const apAv = document.getElementById("apAvatar");
      if (apAv && url) apAv.innerHTML = `<img src="${escapeHtml(url)}" alt="">`;
    }
    document.querySelectorAll(".vfx-book-author-link").forEach((btn) => {
      const url = getAvatarUrl(btn.dataset.authorId);
      if (url && !btn.querySelector(".vfx-card-av")) {
        const img = document.createElement("img");
        img.className = "vfx-card-av"; img.src = url; img.alt = ""; img.loading = "lazy";
        img.onerror = () => img.remove();
        btn.insertBefore(img, btn.firstChild);
      }
    });
  }

  const _origSave = window.saveAuthorProfile;
  if (typeof _origSave === "function") {
    window.saveAuthorProfile = async function () {
      await _origSave();
      if (!sb || !currentUser || !currentAuthor || !pendingBlob || !avatarColSupported) return;
      try {
        const ext = pendingBlob.type === "image/webp" ? "webp" : "jpg";
        const path = `${currentUser.id}/avatar.${ext}`;
        const up = await sb.storage.from("avatars").upload(path, pendingBlob, { upsert: true, cacheControl: "31536000", contentType: pendingBlob.type || "image/webp" });
        if (up.error) throw up.error;
        const pub = sb.storage.from("avatars").getPublicUrl(path);
        const finalUrl = pub?.data?.publicUrl ? `${pub.data.publicUrl}?v=${Date.now()}` : "";
        if (finalUrl) {
          const upd = await sb.from("authors").update({ avatar_url: finalUrl }).eq("user_id", currentUser.id);
          if (upd.error) { avatarColSupported = false; return; }
          currentAuthor.avatar_url = finalUrl;
          pendingBlob = null; pendingDataUrl = null;
          const stEl = document.getElementById("vfxAvStatus"); if (stEl) stEl.style.display = "none";
          if (typeof window.renderAuthorProfileForm === "function") window.renderAuthorProfileForm();
          paintAvatars();
          toast("लेखक की प्रोफ़ाइल फ़ोटो सेव हो गई!");
        }
      } catch (err) { toast("Avatar Upload: " + err.message); }
    };
  }

  const _origRenderForm = window.renderAuthorProfileForm;
  if (typeof _origRenderForm === "function") {
    window.renderAuthorProfileForm = function () {
      _origRenderForm();
      injectUploader();
      syncPreview();
      paintAvatars();
    };
  }

  window.addEventListener("DOMContentLoaded", () => {
    injectUploader();
    setTimeout(paintAvatars, 700);
  });
    function applyApAvatar(url) {
    const apAv = document.getElementById("apAvatar");
    if (!apAv || !url) return;
    apAv.innerHTML = `<img src="${escapeHtml(url)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`;
  }

  function hookRpcAvatar() {
    const client = (typeof sb !== "undefined" && sb) || window.sb;
    if (!client || typeof client.rpc !== "function" || client._vfxAvHooked) return;
    client._vfxAvHooked = true;
    const _origRpc = client.rpc.bind(client);
    client.rpc = async function (fn, args) {
      const res = await _origRpc(fn, args);
      if (fn === "get_public_author_profile" && res?.data?.avatar_url) {
        setTimeout(() => applyApAvatar(res.data.avatar_url), 80);
      }
      return res;
    };
  }

  hookRpcAvatar();
  setTimeout(hookRpcAvatar, 1200);

  const apEl = document.getElementById("authorProfile");
  if (apEl && typeof MutationObserver !== "undefined") {
    new MutationObserver(() => {
      if (apEl.classList.contains("active")) {
        setTimeout(paintAvatars, 120);
      }
    }).observe(apEl, { attributes: true, attributeFilter: ["class"] });
  }
})();
