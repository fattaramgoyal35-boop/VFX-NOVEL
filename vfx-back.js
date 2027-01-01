/* VFX NOVEL: फ़ोन का "पीछे" बटन ऐप के अंदर एक कदम पीछे ले जाए */
(() => {
  const $ = (s) => document.querySelector(s);
  const click = (s) => $(s)?.click();
  const open = (s) => $(s)?.classList.contains('open');

  // ऊपर खुली चीज़ें, सबसे ऊपर वाली पहले
  const layers = [
    [() => open('#modalBack'), () => { $('#modalBack').classList.remove('open'); $('#modalBody').innerHTML = ''; }],
    [() => $('[data-st="close"]'), () => click('[data-st="close"]')],                 // स्टेटस
    [() => $('[data-stage]'), () => $('[data-stage]').parentElement.querySelector('[data-a="close"]').click()], // बुक
    [() => open('#vfxReelComments'), () => click('#vrCloseComments')],
    [() => open('#vfxReelComposer'), () => $('#vfxReelComposer').classList.remove('open')],
    [() => open('#vfxReelsOverlay'), () => click('#vrCloseBtn')],
    [() => open('#vcSheetBack'), () => (click('#vcCloseSheet'), $('#vcSheetBack').classList.remove('open'))],
    [() => open('#vcShell'), () => click('#vcBackBtn')],
    [() => open('#vfxRwModalBack'), () => $('#vfxRwModalBack').classList.remove('open')],
    [() => open('#vfxSfWarnModal'), () => $('#vfxSfWarnModal').classList.remove('open', 'show')],
    [() => open('#vfxSafetyOverlay'), () => $('#vfxSafetyOverlay').classList.remove('open', 'show')],
    [() => open('#vfxMyWorksOverlay'), () => $('#vfxMyWorksOverlay').classList.remove('open')],
    [() => open('#chatView'), () => click('#chatBack')]
  ];

  const page = () => $('.page.active')?.id || 'page-read';
  const depth = () => layers.filter(([isOpen]) => isOpen()).length
    + (page() === 'page-read' ? 0 : page() === 'page-reader' ? 2 : 1);

  function goBack() {
    const top = layers.find(([isOpen]) => isOpen());
    if (top) return top[1]();
    const button = { 'page-reader': '#closeReader', 'page-story': '#closeStory', 'page-author': '#closeAuthorPage', 'page-library': '#closeLibrary' }[page()];
    if (button && $(button)) return click(button);
    click('#bottomNav [data-page="read"]');
  }

  // जितना अंदर गए हैं, फ़ोन के इतिहास में उतने कदम रखें
  let pushed = history.state?.vfxDepth || 0;
  let timer = null;
  const sync = () => {
    const d = depth();
    while (pushed < d) history.pushState({ vfxDepth: ++pushed }, '');
  };
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(sync, 60); })
    .observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });

  addEventListener('popstate', () => {
    pushed = history.state?.vfxDepth || 0;
    if (depth() > 0) { goBack(); setTimeout(sync, 120); }
    else if (pushed > 0) history.back(); // बचे हुए पुराने कदम हटाएँ
  });
})();
