/* VFX NOVEL: खुली कहानी का Title, विवरण और शेयर लिंक */
(() => {
  const meta = document.querySelector('meta[name="description"]');
  const base = { title: document.title, desc: meta?.content || '' };
  let map = {}; // कहानी ID → साफ़ पता (बिल्ड के समय बनता है)
  fetch('/s/map.json', { cache: 'no-store' }).then((r) => r.ok && r.json()).then((d) => { map = d || {}; }).catch(() => {});
  let current = null;

  window.addEventListener('vfx:story', (e) => {
    const s = (current = e.detail);
    document.title = `${s.title} — ${s.pen_name || 'लेखक'} | VFX NOVEL`;
    if (meta) meta.content = String(s.synopsis || s.title).slice(0, 160);
    history.replaceState(null, '', `${location.pathname}?story=${encodeURIComponent(s.id)}`);
  });

  // शेयर करते समय प्रीव्यू वाला लिंक भेजें
  if (navigator.share) {
    const share = navigator.share.bind(navigator);
    navigator.share = (data) => {
      let url = data?.url;
      try {
        const id = new URL(url, location.href).searchParams.get('story');
        if (id && map[id]) url = `${location.origin}/s/${map[id]}/`;
      } catch (_) {}
      return share({ ...data, url });
    };
  }

  // कहानी से बाहर आने पर पहले जैसा
  const pages = document.querySelectorAll('.page');
  const check = () => {
    const inStory = ['page-story', 'page-reader'].some((id) => document.getElementById(id)?.classList.contains('active'));
    if (inStory || !current) return;
    current = null;
    document.title = base.title;
    if (meta) meta.content = base.desc;
    history.replaceState(null, '', location.pathname);
  };
  const observer = new MutationObserver(() => setTimeout(check, 50));
  pages.forEach((p) => observer.observe(p, { attributes: true, attributeFilter: ['class'] }));
})();
