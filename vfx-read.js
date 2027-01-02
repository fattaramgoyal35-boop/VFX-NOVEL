/* VFX NOVEL: कितना पढ़ा, उतनी भरी लाइन */
(() => {
  const KEY = 'vfx-read-progress'; // { कहानीID: { total, ch: { भागID: प्रतिशत } } }
  const $ = (id) => document.getElementById(id);
  const json = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (_) { return {}; } };
  const marks = json(KEY);
  // पहले वाले टिक को पूरा पढ़ा हुआ मानें
  Object.entries(json('vfx-read-marks')).forEach(([s, list]) => {
    marks[s] = marks[s] || { total: 0, ch: {} };
    list.forEach((c) => { marks[s].ch[c] = 100; });
  });
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(marks)); localStorage.removeItem('vfx-read-marks'); } catch (_) {} };

  let story = null, chapter = null, since = 0;
  window.addEventListener('vfx:story', (e) => { story = String(e.detail.id); });

  // अभी खुला भाग कितना पढ़ा गया (0-100)
  function current() {
    const book = document.querySelector('[data-stage]')?.parentElement.querySelector('[data-count]')?.textContent;
    if (book) {
      if (book.includes('समाप्त')) return 100;
      const m = book.match(/(\d+)\s*\/\s*(\d+)/);
      return m ? Math.round((m[1] / m[2]) * 100) : 0;
    }
    const box = $('readerContent')?.getBoundingClientRect();
    if (!box || !box.height) return 0;
    return Math.max(0, Math.min(100, Math.round(((innerHeight - box.top - 80) / box.height) * 100)));
  }

  // बुक व्यू में ऊपर भरती हुई लाइन
  function bookBar() {
    const stage = document.querySelector('[data-stage]');
    if (!stage) return;
    let host = stage.parentElement.querySelector(':scope > .vfx-book-line');
    if (!host) {
      host = document.createElement('div');
      host.className = 'vfx-book-line';
      host.style.paddingBottom = '6px';
      stage.parentElement.insertBefore(host, stage);
    }
    bar(host, current());
  }

  function track() {
    const reading = $('page-reader')?.classList.contains('active');
    const id = reading ? $('readerMeta')?.dataset.chapter : null;
    if (id !== chapter) { chapter = id; since = Date.now(); }
    // 5 सेकंड से कम खोलने पर कुछ दर्ज न हो
    if (!id || !story || document.hidden || Date.now() - since < 5000) return;
    const s = (marks[story] = marks[story] || { total: 0, ch: {} });
    const value = current();
    if (value > (s.ch[id] || 0)) { s.ch[id] = value; store(); paint(); }
  }

  function bar(host, percent) {
    let b = host.querySelector(':scope > .vfx-bar');
    if (!percent) { b?.remove(); return; }
    if (!b) {
      b = document.createElement('span');
      b.className = 'vfx-bar';
      b.style.cssText = 'display:block;height:5px;border-radius:5px;background:#8884;margin-top:6px;overflow:hidden;width:100%';
      b.innerHTML = '<span style="display:block;height:100%;border-radius:5px;background:linear-gradient(90deg,#1e40ff,#19d3ff)"></span>';
      host.appendChild(b);
    }
    const fill = b.firstElementChild;
    if (fill.style.width !== percent + '%') {
      fill.style.width = percent + '%';
      b.title = percent + '% पढ़ा';
    }
  }

  function paint() {
    // भागों की सूची
    const rows = document.querySelectorAll('#storyDetail [data-ch]');
    const all = Object.assign({}, ...Object.values(marks).map((s) => s.ch));
    rows.forEach((row) => {
      const id = row.querySelector('[data-ch-rating]')?.dataset.chRating;
      bar(row.firstElementChild, all[id] || 0);
    });
    if (rows.length && story && marks[story] && marks[story].total !== rows.length) { marks[story].total = rows.length; store(); }
    // कहानी के कार्ड
    document.querySelectorAll('[data-story]').forEach((card) => {
      const s = marks[card.dataset.story];
      if (!s) return bar(card, 0);
      const values = Object.values(s.ch);
      const total = Math.max(s.total || 0, values.length, 1);
      bar(card, Math.min(100, Math.round(values.reduce((a, b) => a + b, 0) / total)));
    });
  }

  let pending = null;
  new MutationObserver(() => { clearTimeout(pending); pending = setTimeout(paint, 250); })
    .observe(document.body, { subtree: true, childList: true });
  setInterval(track, 1000);
  setInterval(bookBar, 300);
  store();
  paint();
})();
