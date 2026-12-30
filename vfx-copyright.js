/* VFX NOVEL: मौलिकता की घोषणा + एडमिन के लिए कॉपी जाँच */
(() => {
  const db = () => (window.sb && typeof window.sb.from === 'function' ? window.sb : null);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function sheet(html) {
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;inset:0;z-index:80;background:#000a;display:flex;align-items:flex-end;justify-content:center;padding:12px';
    el.innerHTML = `<div class="card" style="width:min(560px,100%);max-height:85vh;overflow:auto;margin:0">${html}</div>`;
    document.body.appendChild(el);
    return el;
  }

  // 1) पब्लिश से पहले घोषणा
  let allowed = false;
  document.addEventListener('click', (e) => {
    const btn = e.target.closest && e.target.closest('#publishBtn, #cwPublishBtn');
    if (!btn) return;
    if (allowed) { allowed = false; return; }
    e.preventDefault();
    e.stopImmediatePropagation();
    const el = sheet(`<h3>©️ मौलिकता की घोषणा</h3>
      <label style="display:flex;gap:10px;align-items:flex-start"><input type="checkbox" data-ok>
      <span>यह मेरी मौलिक रचना है, या इसे प्रकाशित करने का मुझे अधिकार है। कॉपी पाए जाने पर रचना हटाई जा सकती है और इनाम व कमाई रोकी जा सकती है।</span></label>
      <div class="actions"><button type="button" class="btn primary" data-go disabled>प्रकाशित करें</button><button type="button" class="btn" data-no>रद्द करें</button></div>`);
    const go = el.querySelector('[data-go]');
    el.querySelector('[data-ok]').onchange = (ev) => { go.disabled = !ev.target.checked; };
    el.querySelector('[data-no]').onclick = () => el.remove();
    go.onclick = () => { el.remove(); allowed = true; btn.click(); allowed = false; };
  }, true);

  // 2) एडमिन: संभावित कॉपी की सूची
  async function openReport() {
    const el = sheet('<h3>©️ कॉपी जाँच</h3><div data-list>लोड हो रही है…</div><button type="button" class="btn" data-close>बंद करें</button>');
    el.querySelector('[data-close]').onclick = () => el.remove();
    const list = el.querySelector('[data-list]');
    const { data, error } = await db().rpc('vfx_copy_report');
    if (error) { list.textContent = 'सूची नहीं खुली: ' + error.message; return; }
    list.innerHTML = data.map((r, i) => `<div class="card">
      <b>${esc(r.match_percent)}% मिलान</b><br>
      नई: ${esc(r.title)} — ${esc(r.pen_name)}<br>पहले से: ${esc(r.source_title)} — ${esc(r.source_pen_name)}
      <div class="actions"><button type="button" class="btn sm" data-new="${i}">नई पढ़ें</button><button type="button" class="btn sm" data-old="${i}">पुरानी पढ़ें</button><button type="button" class="btn sm" data-done="${i}">जाँच लिया ✓</button></div></div>`).join('') || '<p>कोई संदिग्ध रचना नहीं है।</p>';
    list.onclick = async (ev) => {
      const b = ev.target.closest('button');
      if (!b) return;
      const d = b.dataset;
      if (d.new) { el.remove(); window.openStory(data[d.new].story_id, { chapter: data[d.new].chapter_id }); }
      else if (d.old) { el.remove(); window.openStory(data[d.old].source_story_id, { chapter: data[d.old].source_chapter_id }); }
      else if (d.done) {
        const r = data[d.done];
        const res = await db().rpc('vfx_copy_reviewed', { p_chapter_id: r.chapter_id, p_source_id: r.source_chapter_id });
        if (!res.error) b.closest('.card').remove();
      }
    };
  }

  async function addAdminButton() {
    const page = document.getElementById('page-profile');
    const client = db();
    if (!page || !client) return;
    const { data } = await client.auth.getSession();
    const uid = data?.session?.user?.id;
    let isAdmin = false;
    if (uid) isAdmin = !!(await client.from('contest_admins').select('user_id').eq('user_id', uid).maybeSingle()).data;
    const old = document.getElementById('vfxCopyBtn');
    if (!isAdmin) { old?.remove(); return; }
    if (old) return;
    const b = document.createElement('button');
    b.id = 'vfxCopyBtn';
    b.type = 'button';
    b.className = 'btn';
    b.textContent = '©️ कॉपी जाँच (एडमिन)';
    b.onclick = openReport;
    page.appendChild(b);
  }

  // प्रोफ़ाइल पेज खुलने पर बटन जोड़ें
  const page = document.getElementById('page-profile');
  if (page) new MutationObserver(() => { if (page.classList.contains('active') && !document.getElementById('vfxCopyBtn')) addAdminButton(); })
    .observe(page, { attributes: true, attributeFilter: ['class'] });
})();
/* VFX NOVEL: मौलिकता की घोषणा + एडमिन के लिए कॉपी जाँच */
(() => {
  const db = () => (window.sb && typeof window.sb.from === 'function' ? window.sb : null);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function sheet(html) {
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;inset:0;z-index:80;background:#000a;display:flex;align-items:flex-end;justify-content:center;padding:12px';
    el.innerHTML = `<div class="card" style="width:min(560px,100%);max-height:85vh;overflow:auto;margin:0">${html}</div>`;
    document.body.appendChild(el);
    return el;
  }

  // 1) पब्लिश से पहले घोषणा
  let allowed = false;
  document.addEventListener('click', (e) => {
    const btn = e.target.closest && e.target.closest('#publishBtn, #cwPublishBtn');
    if (!btn) return;
    if (allowed) { allowed = false; return; }
    e.preventDefault();
    e.stopImmediatePropagation();
    const el = sheet(`<h3>©️ मौलिकता की घोषणा</h3>
      <label style="display:flex;gap:10px;align-items:flex-start"><input type="checkbox" data-ok>
      <span>यह मेरी मौलिक रचना है, या इसे प्रकाशित करने का मुझे अधिकार है। कॉपी पाए जाने पर रचना हटाई जा सकती है और इनाम व कमाई रोकी जा सकती है।</span></label>
      <div class="actions"><button type="button" class="btn primary" data-go disabled>प्रकाशित करें</button><button type="button" class="btn" data-no>रद्द करें</button></div>`);
    const go = el.querySelector('[data-go]');
    el.querySelector('[data-ok]').onchange = (ev) => { go.disabled = !ev.target.checked; };
    el.querySelector('[data-no]').onclick = () => el.remove();
    go.onclick = () => { el.remove(); allowed = true; btn.click(); allowed = false; };
  }, true);

  // 2) एडमिन: संभावित कॉपी की सूची
  async function openReport() {
    const el = sheet('<h3>©️ कॉपी जाँच</h3><div data-list>लोड हो रही है…</div><button type="button" class="btn" data-close>बंद करें</button>');
    el.querySelector('[data-close]').onclick = () => el.remove();
    const list = el.querySelector('[data-list]');
    const { data, error } = await db().rpc('vfx_copy_report');
    if (error) { list.textContent = 'सूची नहीं खुली: ' + error.message; return; }
    list.innerHTML = data.map((r, i) => `<div class="card">
      <b>${esc(r.match_percent)}% मिलान</b><br>
      नई: ${esc(r.title)} — ${esc(r.pen_name)}<br>पहले से: ${esc(r.source_title)} — ${esc(r.source_pen_name)}
      <div class="actions"><button type="button" class="btn sm" data-new="${i}">नई पढ़ें</button><button type="button" class="btn sm" data-old="${i}">पुरानी पढ़ें</button><button type="button" class="btn sm" data-done="${i}">जाँच लिया ✓</button></div></div>`).join('') || '<p>कोई संदिग्ध रचना नहीं है।</p>';
    list.onclick = async (ev) => {
      const b = ev.target.closest('button');
      if (!b) return;
      const d = b.dataset;
      if (d.new) { el.remove(); window.openStory(data[d.new].story_id, { chapter: data[d.new].chapter_id }); }
      else if (d.old) { el.remove(); window.openStory(data[d.old].source_story_id, { chapter: data[d.old].source_chapter_id }); }
      else if (d.done) {
        const r = data[d.done];
        const res = await db().rpc('vfx_copy_reviewed', { p_chapter_id: r.chapter_id, p_source_id: r.source_chapter_id });
        if (!res.error) b.closest('.card').remove();
      }
    };
  }

  async function addAdminButton() {
    const page = document.getElementById('page-profile');
    const client = db();
    if (!page || !client) return;
    const { data } = await client.auth.getSession();
    const uid = data?.session?.user?.id;
    let isAdmin = false;
    if (uid) isAdmin = !!(await client.from('contest_admins').select('user_id').eq('user_id', uid).maybeSingle()).data;
    const old = document.getElementById('vfxCopyBtn');
    if (!isAdmin) { old?.remove(); return; }
    if (old) return;
    const b = document.createElement('button');
    b.id = 'vfxCopyBtn';
    b.type = 'button';
    b.className = 'btn';
    b.textContent = '©️ कॉपी जाँच (एडमिन)';
    b.onclick = openReport;
    page.appendChild(b);
  }

  // प्रोफ़ाइल पेज खुलने पर बटन जोड़ें
  const page = document.getElementById('page-profile');
  if (page) new MutationObserver(() => { if (page.classList.contains('active') && !document.getElementById('vfxCopyBtn')) addAdminButton(); })
    .observe(page, { attributes: true, attributeFilter: ['class'] });
})();
