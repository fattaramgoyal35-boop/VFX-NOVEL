// VFX NOVEL — Smart Anti-Fake View Counter (Story + Per-Chapter Views)
(function () {
  let vfxViewTimer = null;
  let vfxScrollHandler = null;
  let vfxVisHandler = null;

  function clearViewWatchers() {
    if (vfxViewTimer) clearTimeout(vfxViewTimer);
    if (vfxScrollHandler) window.removeEventListener("scroll", vfxScrollHandler);
    if (vfxVisHandler) document.removeEventListener("visibilitychange", vfxVisHandler);
    vfxViewTimer = null;
    vfxScrollHandler = null;
    vfxVisHandler = null;
  }

  function isSelfView(story) {
    return (
      typeof currentUser !== "undefined" &&
      currentUser &&
      story &&
      story.author_id &&
      String(currentUser.id) === String(story.author_id)
    );
  }

  function isStillReading(storyId, chapterId) {
    const readerPage = document.getElementById("reader");
    if (!readerPage || !readerPage.classList.contains("active")) return false;
    if (typeof activeReaderStory !== "undefined" && activeReaderStory && activeReaderStory.id !== storyId) {
      return false;
    }
    if (chapterId && typeof activeReaderChapters !== "undefined" && typeof activeReaderIndex !== "undefined") {
      const curCh = activeReaderChapters[activeReaderIndex];
      if (!curCh || curCh.id !== chapterId) return false;
    }
    return true;
  }

  window.recordStoryView = function (story) {
    clearViewWatchers();
    if (typeof sb === "undefined" || !sb || !story || !story.id) return;
    if (isSelfView(story)) return;

    const storageKey = "vfx_viewed_24h_" + String(story.id);
    const lastViewed = Number(localStorage.getItem(storageKey) || 0);
    if (Date.now() - lastViewed < 24 * 60 * 60 * 1000) return;

    let timerDone = false;
    let hasScrolled = false;
    let counted = false;

    async function saveRealView() {
      if (counted || !timerDone || !hasScrolled || document.hidden) return;
      if (!isStillReading(story.id, null)) return;

      counted = true;
      clearViewWatchers();
      try {
        const { data, error } = await sb.rpc("increment_story_views", { p_story_id: story.id });
        if (!error) {
          localStorage.setItem(storageKey, String(Date.now()));
          if (typeof data === "number") {
            story.views = data;
            if (typeof renderPublicLibrary === "function") renderPublicLibrary();
          }
        }
      } catch (err) {
        console.warn("Smart story view error:", err.message);
      }
    }

    vfxScrollHandler = function () {
      if (window.scrollY > 120) {
        hasScrolled = true;
        saveRealView();
      }
    };
    vfxVisHandler = function () { saveRealView(); };
    window.addEventListener("scroll", vfxScrollHandler, { passive: true });
    document.addEventListener("visibilitychange", vfxVisHandler);

    vfxViewTimer = setTimeout(function () {
      timerDone = true;
      if (document.documentElement.scrollHeight <= window.innerHeight + 150) hasScrolled = true;
      saveRealView();
    }, 30000);
  };

  window.recordChapterView = function (story, chapter) {
    clearViewWatchers();
    if (typeof sb === "undefined" || !sb || !story || !story.id || !chapter || !chapter.id) return;
    if (isSelfView(story)) return;

    const chKey = "vfx_ch_viewed_24h_" + String(chapter.id);
    const lastViewed = Number(localStorage.getItem(chKey) || 0);
    if (Date.now() - lastViewed < 24 * 60 * 60 * 1000) return;

    let timerDone = false;
    let hasScrolled = false;
    let counted = false;

    async function saveRealChapterView() {
      if (counted || !timerDone || !hasScrolled || document.hidden) return;
      if (!isStillReading(story.id, chapter.id)) return;

      counted = true;
      clearViewWatchers();

      try {
        const { data, error } = await sb.rpc("increment_chapter_views", {
          p_chapter_id: chapter.id,
          p_story_id: story.id
        });

        if (error) {
          // अगर नया SQL अभी नहीं चलाया गया है, तो पुराने story view RPC पर फ़ॉलबैक
          const storyKey = "vfx_viewed_24h_" + String(story.id);
          const lastStoryView = Number(localStorage.getItem(storyKey) || 0);
          if (Date.now() - lastStoryView >= 24 * 60 * 60 * 1000) {
            const fb = await sb.rpc("increment_story_views", { p_story_id: story.id });
            if (!fb.error && typeof fb.data === "number") {
              localStorage.setItem(storyKey, String(Date.now()));
              story.views = fb.data;
              if (typeof renderPublicLibrary === "function") renderPublicLibrary();
            }
          }
          return;
        }

        localStorage.setItem(chKey, String(Date.now()));
        if (data && typeof data === "object" && !data.skipped) {
          if (typeof data.chapter_views === "number") chapter.views = data.chapter_views;
          if (typeof data.story_views === "number") story.views = data.story_views;
          if (typeof window.vfxRefreshChapterViewsUI === "function") {
            window.vfxRefreshChapterViewsUI();
          }
          if (typeof renderPublicLibrary === "function") renderPublicLibrary();
        }
      } catch (err) {
        console.warn("Smart chapter view error:", err.message);
      }
    }

    vfxScrollHandler = function () {
      if (window.scrollY > 120) {
        hasScrolled = true;
        saveRealChapterView();
      }
    };
    vfxVisHandler = function () { saveRealChapterView(); };
    window.addEventListener("scroll", vfxScrollHandler, { passive: true });
    document.addEventListener("visibilitychange", vfxVisHandler);

    vfxViewTimer = setTimeout(function () {
      timerDone = true;
      if (document.documentElement.scrollHeight <= window.innerHeight + 150) hasScrolled = true;
      saveRealChapterView();
    }, 30000);
  };
})();
