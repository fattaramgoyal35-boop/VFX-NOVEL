/* VFX NOVEL: बुक व्यू (पन्ना पलटना) + चैट कीबोर्ड सुधार */
(() => {
  const $ = (id) => document.getElementById(id);

  // ---------- बुक व्यू ----------
  let book = null, lastKey = '', size = Number(localStorage.getItem('vfx-book-size')) || 19;

  const textOfChapter = () => ($('readerContent')?.textContent || '').trim();

  function openBook() {
    const text = textOfChapter();
    if (!text || book) return;
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;inset:0;z-index:45;background:#3b2a1a;display:flex;flex-direction:column;padding:env(safe-area-inset-top) 8px env(safe-area-inset-bottom)';
    el.innerHTML = `<div style="display:flex;gap:8px;justify-content:space-between;padding:8px 0">
        <button type="button" class="btn sm" data-a="close">✕ बंद करें</button>
        <span><button type="button" class="btn sm" data-a="small">A−</button> <button type="button" class="btn sm" data-a="big">A+</button></span></div>
      <div data-stage style="flex:1;min-height:0;position:relative;perspective:1600px;touch-action:none;user-select:none"></div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 0;color:#f5e8ce">
        <button type="button" class="btn sm" data-a="prev">‹</button><span data-count></span><button type="button" class="btn sm" data-a="next">›</button></div>`;
    document.body.appendChild(el);
    book = { el, stage: el.querySelector('[data-stage]'), page: 0, total: 1, busy: false };

    let x = null;
    book.stage.onpointerdown = (e) => {
      if (e.target.closest('button')) return; // आखिरी पन्ने के बटन
      x = e.clientX; book.stage.setPointerCapture(e.pointerId); };
    book.stage.onpointerup = (e) => {
      if (x === null) return;
      const dx = e.clientX - x;
      x = null;
      if (dx < -40) turn(1);
      else if (dx > 40) turn(-1);
      else turn(e.clientX < innerWidth / 3 ? -1 : 1);
    };
    el.onclick = (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'close') closeBook();
      else if (a === 'prev') turn(-1);
      else if (a === 'next') turn(1);
      else if (a === 'star') { document.querySelector(`#vfxReaderStars [data-star="${e.target.dataset.n}"]`)?.click(); later(); }
      else if (a === 'like' || a === 'follow') { $(a === 'like' ? 'readerLike' : 'readerFollow')?.click(); later(); }
      else if (a === 'share') $('readerShare')?.click();
      else if (a === 'comment') {
        closeBook();
        if ($('commentsPanel')?.classList.contains('hidden')) $('readerComments')?.click();
        setTimeout(() => $('commentsPanel')?.scrollIntoView({ behavior: 'smooth' }), 200);
      }
      else if (a === 'small' || a === 'big') {
        size = Math.min(28, Math.max(15, size + (a === 'big' ? 2 : -2)));
        localStorage.setItem('vfx-book-size', size);
        paginate();
      } else if (a === 'chapter') {
        closeBook();
        lastKey = '';
        $('nextChapter')?.click();
      }
    };
    paginate();
  }

  function paginate() {
    const w = book.stage.clientWidth, h = book.stage.clientHeight, pad = 22;
    book.stage.innerHTML = `<div data-page style="position:absolute;inset:0;overflow:hidden;background:#f6ecd6;color:#35271a;border-radius:6px 14px 14px 6px;box-shadow:inset 14px 0 18px -14px #0007">
      <div data-flow style="height:${h - 48}px;margin-top:24px;padding:0 ${pad}px;column-width:${w - pad * 2}px;column-gap:${pad * 2}px;column-fill:auto;white-space:pre-wrap;overflow-wrap:anywhere;font:${size}px/1.85 Georgia,'Noto Serif Devanagari',serif"></div>
      <div data-endpanel style="position:absolute;inset:0;background:#f6ecd6;display:none;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:20px;text-align:center;overflow:auto">
        <b style="font-size:20px">— भाग समाप्त —</b>
        <div>इस भाग को रेटिंग दें<br>${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-a="star" data-n="${n}" style="background:none;border:0;font-size:36px;padding:4px;color:#bbae93">★</button>`).join('')}</div>
        <button type="button" class="btn" data-a="like"></button>
        <button type="button" class="btn" data-a="comment">💬 कमेंट</button>
        <button type="button" class="btn" data-a="follow"></button>
        <button type="button" class="btn" data-a="share">↗ शेयर</button>
        <button type="button" class="btn primary" data-a="chapter">अगला भाग ›</button></div></div>`;
    const flow = book.stage.querySelector('[data-flow]');
    flow.textContent = textOfChapter();
    book.total = Math.max(1, Math.ceil((flow.scrollWidth - pad - 2) / w)) + 1; // +1 आखिरी पन्ना
    book.page = Math.min(book.page, book.total - 1);
    book.busy = false;
    show();
  }

  const shift = (node, i) => {
    node.querySelector('[data-flow]').style.transform = `translateX(-${i * book.stage.clientWidth}px)`;
    node.querySelector('[data-endpanel]').style.display = i === book.total - 1 ? 'flex' : 'none';
  };

  // असली रीडर के बटनों की हालत आखिरी पन्ने पर दिखाएँ
  function sync() {
    if (!book) return;
    book.stage.querySelectorAll('[data-endpanel]').forEach((panel) => {
      panel.querySelector('[data-a="like"]').textContent = $('readerLike')?.textContent || '♡ Like';
      panel.querySelector('[data-a="follow"]').textContent = $('readerFollow')?.textContent || '＋ Follow';
      panel.querySelectorAll('[data-a="star"]').forEach((b) => {
        const on = document.querySelector(`#vfxReaderStars [data-star="${b.dataset.n}"]`)?.classList.contains('active');
        b.style.color = on ? '#f5a800' : '#bbae93';
      });
      panel.querySelector('[data-a="chapter"]').style.display = $('nextChapter')?.disabled ? 'none' : '';
    });
  }
  const later = () => [200, 900, 2000].forEach((ms) => setTimeout(sync, ms));

  function show() {
    shift(book.stage.querySelector('[data-page]'), book.page);
    book.el.querySelector('[data-count]').textContent = book.page === book.total - 1 ? 'भाग समाप्त' : `पन्ना ${book.page + 1} / ${book.total - 1}`;
    sync();
  }

  // पन्ना पलटने की सरसराहट (ब्राउज़र में ही बनती है, कोई ऑडियो फ़ाइल नहीं चाहिए)
  let audio = null;
  function flipSound() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      const len = Math.floor(audio.sampleRate * 0.4);
      const buf = audio.createBuffer(1, len, audio.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const swish = Math.sin(Math.PI * t) ** 2;
        const snap = t > 0.72 ? Math.exp(-(t - 0.72) * 30) : 0;
        data[i] = (Math.random() * 2 - 1) * (swish * 0.5 + snap * 0.7) * (0.6 + Math.random() * 0.4);
      }
      const src = audio.createBufferSource();
      const filter = audio.createBiquadFilter();
      const gain = audio.createGain();
      src.buffer = buf;
      filter.type = 'bandpass';
      filter.frequency.value = 2600;
      filter.Q.value = 0.7;
      gain.gain.value = 0.5;
      src.connect(filter).connect(gain).connect(audio.destination);
      src.start();
    } catch (_) {}
  }

  function turn(step) {
    const target = book.page + step;
    if (book.busy || target < 0 || target >= book.total) return;
    const page = book.stage.querySelector('[data-page]');
    const leaf = page.cloneNode(true);
    leaf.style.transformOrigin = 'left center';
    leaf.style.backfaceVisibility = 'hidden';
    leaf.style.boxShadow = '6px 0 24px #0006';
    book.stage.appendChild(leaf);
    const flat = { transform: 'rotateY(0deg)', filter: 'brightness(1)' };
    const lifted = { transform: 'rotateY(-100deg)', filter: 'brightness(.7)' };
    const current = book;
    current.busy = true;
    flipSound();
    if (step > 0) { shift(leaf, book.page); book.page = target; show(); }
    else shift(leaf, target);
    const anim = leaf.animate(step > 0 ? [flat, lifted] : [lifted, flat], { duration: 480, easing: 'ease-in-out', fill: 'forwards' });
    anim.onfinish = () => {
      if (book !== current) return;
      if (step < 0) { book.page = target; show(); }
      leaf.remove();
      book.busy = false;
    };
  }

  function closeBook() {
    book?.el.remove();
    book = null;
  }

  const reader = $('page-reader'), content = $('readerContent');
  if (reader && content) {
    let timer = null;
    new MutationObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const text = textOfChapter();
        const key = text.length + text.slice(0, 120);
        const comments = $('commentsPanel') && !$('commentsPanel').classList.contains('hidden');
        if (reader.classList.contains('active') && text && key !== lastKey && !comments) { lastKey = key; openBook(); }
      }, 200);
    }).observe(content, { childList: true, subtree: true, characterData: true });
    new MutationObserver(() => {
      if (!reader.classList.contains('active')) { lastKey = ''; closeBook(); }
    }).observe(reader, { attributes: true, attributeFilter: ['class'] });
    const again = document.createElement('button');
    again.type = 'button';
    again.className = 'btn';
    again.textContent = '📖 बुक';
    again.onclick = openBook;
    $('fontDown')?.parentElement.prepend(again);
  }

  // ---------- चैट: कीबोर्ड टिका रहे और आखिरी मैसेज न छुपे ----------
  const chat = $('chatView'), form = $('chatForm'), input = $('chatText'), list = $('chatMessages');
  if (chat && form && input && list) {
    chat.style.zIndex = '35'; // नीचे वाली नेविगेशन पट्टी के ऊपर
    const button = form.querySelector('button');
    // "भेजें" दबाने पर कर्सर इनपुट से न हटे
    ['pointerdown', 'mousedown'].forEach((t) => button?.addEventListener(t, (e) => e.preventDefault()));
    form.addEventListener('submit', () => input.focus());
    const bottom = () => { list.scrollTop = list.scrollHeight; };
    const fit = () => {
      const vv = window.visualViewport;
      if (!vv || !chat.classList.contains('open')) return;
      chat.style.top = vv.offsetTop + 'px';
      chat.style.height = vv.height + 'px';
      chat.style.bottom = 'auto';
      requestAnimationFrame(bottom);
    };
    window.visualViewport?.addEventListener('resize', fit);
    window.visualViewport?.addEventListener('scroll', fit);
    input.addEventListener('focus', () => setTimeout(fit, 300));
    new MutationObserver(fit).observe(chat, { attributes: true, attributeFilter: ['class'] });
  }
})();
