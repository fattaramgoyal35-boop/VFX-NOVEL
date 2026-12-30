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
        <button type="button" class="btn sm" data-a="prev">‹</button><span data-count></span><button type="button" class="btn sm" data-a="next">›</button></div>
      <div data-end style="display:none;gap:8px;justify-content:center;padding-bottom:8px">
        <button type="button" class="btn sm" data-a="close">♡ लाइक / रेटिंग / कमेंट</button><button type="button" class="btn sm primary" data-a="chapter">अगला भाग ›</button></div>`;
    document.body.appendChild(el);
    book = { el, stage: el.querySelector('[data-stage]'), page: 0, total: 1, busy: false };

    let x = null;
    book.stage.onpointerdown = (e) => { x = e.clientX; book.stage.setPointerCapture(e.pointerId); };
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
      <div data-flow style="height:${h - 48}px;margin-top:24px;padding:0 ${pad}px;column-width:${w - pad * 2}px;column-gap:${pad * 2}px;column-fill:auto;white-space:pre-wrap;overflow-wrap:anywhere;font:${size}px/1.85 Georgia,'Noto Serif Devanagari',serif"></div></div>`;
    const flow = book.stage.querySelector('[data-flow]');
    flow.textContent = textOfChapter();
    book.total = Math.max(1, Math.ceil((flow.scrollWidth - pad - 2) / w));
    book.page = Math.min(book.page, book.total - 1);
    book.busy = false;
    show();
  }

  const shift = (node, i) => { node.querySelector('[data-flow]').style.transform = `translateX(-${i * book.stage.clientWidth}px)`; };

  function show() {
    shift(book.stage.querySelector('[data-page]'), book.page);
    book.el.querySelector('[data-count]').textContent = `पन्ना ${book.page + 1} / ${book.total}`;
    book.el.querySelector('[data-end]').style.display = book.page === book.total - 1 ? 'flex' : 'none';
    book.el.querySelector('[data-a="chapter"]').style.display = $('nextChapter')?.disabled ? 'none' : '';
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


/* VFX NOVEL: पन्ना पलटने की आवाज़ (अलग से नीचे जोड़ने वाला कोड) */
(() => {
  if (window.__vfxBookSoundLoaded) return;
  window.__vfxBookSoundLoaded = true;

  let soundOn = localStorage.getItem('vfx-book-sound') !== '0';
  let audioCtx = null, noiseBuf = null, lastStep = 1;

  function ensureAudio() {
    if (!soundOn) return null;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!audioCtx) audioCtx = new AC();
      if (!noiseBuf) {
        const len = Math.floor(audioCtx.sampleRate * 0.5);
        noiseBuf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
        const data = noiseBuf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
          b6 = white * 0.115926;
        }
      }
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      return audioCtx;
    } catch (_) {
      return null;
    }
  }

  function triggerFlipSound(ctx, step) {
    try {
      const now = ctx.currentTime;
      const forward = step >= 0;

      // 1) मुख्य पन्ना सरकने की आवाज़
      const swish = ctx.createBufferSource();
      swish.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(forward ? 1400 : 1200, now);
      bp.frequency.exponentialRampToValueAtTime(forward ? 3200 : 2800, now + 0.14);
      bp.frequency.exponentialRampToValueAtTime(forward ? 950 : 1300, now + 0.36);
      bp.Q.setValueAtTime(0.9, now);
      bp.Q.linearRampToValueAtTime(1.4, now + 0.15);
      bp.Q.linearRampToValueAtTime(0.7, now + 0.36);

      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.0001, now);
      sg.gain.linearRampToValueAtTime(1.65, now + 0.06);
      sg.gain.exponentialRampToValueAtTime(0.75, now + 0.19);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

      swish.connect(bp);
      bp.connect(sg);
      sg.connect(ctx.destination);
      swish.start(now, Math.random() * 0.05, 0.4);

      // 2) कागज़ उठने की हल्की खुरदुरी आवाज़
      const crisp = ctx.createBufferSource();
      crisp.buffer = noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(2400, now);

      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.0001, now);
      cg.gain.linearRampToValueAtTime(0.7, now + 0.03);
      cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

      crisp.connect(hp);
      hp.connect(cg);
      cg.connect(ctx.destination);
      crisp.start(now, 0.08, 0.18);

      // 3) पन्ना टिकने की नरम थाप
      const settle = ctx.createBufferSource();
      settle.buffer = noiseBuf;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420, now + 0.24);

      const lg = ctx.createGain();
      lg.gain.setValueAtTime(0.0001, now + 0.22);
      lg.gain.linearRampToValueAtTime(0.4, now + 0.27);
      lg.gain.exponentialRampToValueAtTime(0.0001, now + 0.39);

      settle.connect(lp);
      lp.connect(lg);
      lg.connect(ctx.destination);
      settle.start(now + 0.22, 0.12, 0.18);
    } catch (_) {}
  }

  function playPageFlip(step = 1) {
    if (!soundOn) return;
    const ctx = ensureAudio();
    if (!ctx || !noiseBuf) return;
    if (ctx.state === 'running') {
      triggerFlipSound(ctx, step);
    } else if (ctx.state === 'suspended') {
      ctx.resume().then(() => triggerFlipSound(ctx, step)).catch(() => {});
    }
  }

  // मोबाइल ब्राउज़र में पहले टच पर ही ऑडियो अनलॉक करें
  ['pointerdown', 'touchstart'].forEach((ev) => {
    document.addEventListener(ev, () => ensureAudio(), { passive: true, capture: true });
  });

  function attachBookOverlay(el) {
    if (!el || el.nodeType !== 1 || el.dataset.vfxSoundReady) return;
    const stage = el.querySelector('[data-stage]');
    if (!stage || el.querySelector('[data-a="sound"]')) return;
    el.dataset.vfxSoundReady = '1';

    // ऊपर A− के बगल में 🔊 / 🔇 बटन जोड़ें
    const smallBtn = el.querySelector('[data-a="small"]');
    if (smallBtn && smallBtn.parentElement) {
      const sb = document.createElement('button');
      sb.type = 'button';
      sb.className = 'btn sm';
      sb.setAttribute('aria-label', 'आवाज़ चालू या बंद करें');
      sb.textContent = soundOn ? '🔊' : '🔇';
      sb.style.marginRight = '4px';
      sb.onclick = (e) => {
        e.stopPropagation();
        soundOn = !soundOn;
        localStorage.setItem('vfx-book-sound', soundOn ? '1' : '0');
        sb.textContent = soundOn ? '🔊' : '🔇';
        if (soundOn) playPageFlip(1);
      };
      smallBtn.parentElement.prepend(sb);
    }

    // दिशा पहचानें (आगे या पीछे पन्ना पलटना)
    let sx = null;
    stage.addEventListener('pointerdown', (e) => { ensureAudio(); sx = e.clientX; }, true);
    stage.addEventListener('pointerup', (e) => {
      if (sx === null) return;
      const dx = e.clientX - sx;
      sx = null;
      if (dx < -40) lastStep = 1;
      else if (dx > 40) lastStep = -1;
      else lastStep = e.clientX < innerWidth / 3 ? -1 : 1;
    }, true);
    el.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'prev') lastStep = -1;
      else if (a === 'next') lastStep = 1;
    }, true);

    // जब भी पन्ना पलटने का एनिमेशन (leaf) जुड़े, आवाज़ चलाएँ
    new MutationObserver((muts) => {
      for (const m of muts) {
        for (const n of m.addedNodes) {
          if (n.nodeType === 1 && n.hasAttribute('data-page') && n.style.transformOrigin) {
            playPageFlip(lastStep);
            return;
          }
        }
      }
    }).observe(stage, { childList: true });
  }

  // बुक खुलते ही अपने आप जुड़ जाए
  new MutationObserver((muts) => {
    for (const m of muts) {
      for (const n of m.addedNodes) {
        if (n.nodeType === 1 && n.querySelector && n.querySelector('[data-stage]')) {
          attachBookOverlay(n);
        }
      }
    }
  }).observe(document.body, { childList: true });

  const existing = document.querySelector('[data-stage]')?.parentElement;
  if (existing) attachBookOverlay(existing);
})();
