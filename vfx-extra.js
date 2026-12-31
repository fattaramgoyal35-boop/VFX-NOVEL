/* VFX NOVEL: ऐप रेटिंग/फीडबैक + रचना "पूर्ण" निशान */
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const db = () => (window.sb && typeof window.sb.from === 'function' ? window.sb : null);
  const userId = async () => (await db().auth.getSession()).data?.session?.user?.id || null;

  // ---------- 1) ऐप रेटिंग और फीडबैक ----------
  async function openFeedback() {
    const client = db();
    if (!client) return;
    const uid = await userId();
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;inset:0;z-index:80;background:#000a;display:flex;align-items:flex-end;justify-content:center;padding:12px';
    el.innerHTML = `<div class="card" style="width:min(560px,100%);max-height:85vh;overflow:auto;margin:0">
      <h3>⭐ VFX NOVEL को रेटिंग दें</h3><p class="muted" data-avg></p>
      <div>${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-star="${n}" aria-label="${n} स्टार" style="background:none;border:0;font-size:38px;padding:4px;color:#999">★</button>`).join('')}</div>
      <textarea data-msg maxlength="1000" rows="4" placeholder="क्या अच्छा लगा? क्या सुधारें?" style="width:100%"></textarea>
      <div class="actions"><button type="button" class="btn primary" data-send>${uid ? 'भेजें' : 'भेजने के लिए लॉगिन करें'}</button><button type="button" class="btn" data-close>बंद करें</button></div>
      <p data-status></p><div data-all></div></div>`;
    document.body.appendChild(el);
    const q = (s) => el.querySelector(s);
    let stars = 0;
    const paint = () => el.querySelectorAll('[data-star]').forEach((b) => { b.style.color = Number(b.dataset.star) <= stars ? '#f5a800' : '#999'; });
    el.querySelectorAll('[data-star]').forEach((b) => { b.onclick = () => { stars = Number(b.dataset.star); paint(); }; });
    q('[data-close]').onclick = () => el.remove();
    q('[data-send]').disabled = !uid;

    client.rpc('vfx_app_rating').then(({ data }) => {
      if (data?.[0]?.total) q('[data-avg]').textContent = `औसत ⭐ ${data[0].average} (${data[0].total} रेटिंग)`;
    });
    if (uid) {
      const { data } = await client.from('vfx_app_feedback').select('rating,message').eq('user_id', uid).maybeSingle();
      if (data) { stars = data.rating; q('[data-msg]').value = data.message || ''; paint(); }
      // एडमिन को सभी फीडबैक दिखें (बाकी को डेटाबेस सिर्फ़ अपना देता है)
      const admin = await client.from('contest_admins').select('user_id').eq('user_id', uid).maybeSingle();
      if (admin.data) {
        const all = await client.from('vfx_app_feedback').select('rating,message,updated_at').order('updated_at', { ascending: false }).limit(100);
        q('[data-all]').innerHTML = '<h4>सभी फीडबैक (एडमिन)</h4>' + (all.data || []).map((f) => `<div class="card"><b>${'★'.repeat(f.rating)}</b><div style="white-space:pre-wrap">${esc(f.message)}</div></div>`).join('');
      }
    }
    q('[data-send]').onclick = async () => {
      if (!stars) { q('[data-status]').textContent = 'पहले स्टार चुनें।'; return; }
      const { error } = await client.from('vfx_app_feedback').upsert({ user_id: uid, rating: stars, message: q('[data-msg]').value.trim(), updated_at: new Date().toISOString() });
      q('[data-status]').textContent = error ? 'नहीं भेजा गया: ' + error.message : 'धन्यवाद! आपका फीडबैक मिल गया ✓';
    };
  }

  ['page-read', 'page-profile'].forEach((id) => {
    const page = $(id) || (id === 'page-read' ? $('storyGrid')?.closest('.page') : null);
    if (!page) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn';
    b.textContent = '⭐ ऐप को रेटिंग / फीडबैक दें';
    b.style.margin = '12px 0';
    b.onclick = openFeedback;
    page.appendChild(b);
  });

  // ---------- 2) रचना पूर्ण / जारी ----------
  let done = new Set();

  function markCards() {
    document.querySelectorAll('[data-story]').forEach((card) => {
      const has = card.querySelector(':scope > .vfx-done');
      if (done.has(card.dataset.story) && !has) card.insertAdjacentHTML('beforeend', '<span class="vfx-done" style="display:block;color:#1f9d55;font-weight:700;font-size:12px">✅ पूर्ण</span>');
      else if (!done.has(card.dataset.story) && has) has.remove();
    });
  }

  async function loadDone() {
    if (!db()) return;
    const { data, error } = await db().from('stories').select('id').eq('is_complete', true).limit(1000);
    if (error) return console.warn('complete', error.message);
    done = new Set(data.map((s) => String(s.id)));
    markCards();
  }

  async function decorateDetail() {
    const box = $('storyDetail');
    const first = box?.querySelector('[data-ch-rating]');
    if (!first || box.querySelector('[data-complete]')) return;
    const mark = document.createElement('div');
    mark.dataset.complete = '1';
    mark.style.margin = '10px 0';
    box.querySelector('h3')?.before(mark);
    const ch = await db().from('chapters').select('story_id').eq('id', first.dataset.chRating).maybeSingle();
    if (!ch.data) return;
    const { data: story } = await db().from('stories').select('id,author_id,is_complete').eq('id', ch.data.story_id).maybeSingle();
    if (!story) return;
    const mine = (await userId()) === story.author_id;
    const draw = () => {
      mark.innerHTML = `<b style="color:${story.is_complete ? '#1f9d55' : '#d97706'}">${story.is_complete ? '✅ रचना पूर्ण हो चुकी है' : '⏳ रचना जारी है'}</b>
        ${mine ? `<br><button type="button" class="btn sm">${story.is_complete ? 'फिर से "जारी" करें' : '✅ पूर्ण के रूप में चिह्नित करें'}</button>` : ''}`;
      const b = mark.querySelector('button');
      if (b) b.onclick = async () => {
        b.disabled = true;
        const value = !story.is_complete;
        const { data, error } = await db().from('stories').update({ is_complete: value }).eq('id', story.id).select('id');
        if (error || !data?.length) { b.disabled = false; alert('बदलाव सेव नहीं हुआ।'); return; }
        story.is_complete = value;
        draw();
        loadDone();
      };
    };
    draw();
  }

  let timer = null;
  new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(() => { markCards(); decorateDetail().catch(console.warn); }, 250);
  }).observe(document.body, { childList: true, subtree: true });
  loadDone();
})();
