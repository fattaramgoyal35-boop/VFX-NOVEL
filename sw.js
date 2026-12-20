// VFX NOVEL - Smart Anti-Fake View Counter (30s Timer + Scroll + 24h Lock + No Self-Views)
(function () {
  let vfxViewTimer = null;
  let vfxScrollHandler = null;

  window.recordStoryView = function (story) {
    // पिछली कहानी का कोई पुराना टाइमर चल रहा हो तो बंद करें
    if (vfxViewTimer) clearTimeout(vfxViewTimer);
    if (vfxScrollHandler) window.removeEventListener("scroll", vfxScrollHandler);

    if (typeof sb === "undefined" || !sb || !story || !story.id) return;

    // नियम 1: लेखक खुद अपनी कहानी पढ़े तो व्यू न गिनें
    if (
      typeof currentUser !== "undefined" &&
      currentUser &&
      story.author_id &&
      String(currentUser.id) === String(story.author_id)
    ) {
      return;
    }

    // नियम 2: 24 घंटे का लॉक (एक ही डिवाइस से बार-बार रिफ्रेश रोकने के लिए)
    const storageKey = "vfx_viewed_24h_" + String(story.id);
    const lastViewed = Number(localStorage.getItem(storageKey) || 0);
    const twentyFourHours = 24 * 60 * 60 * 1000;

    if (Date.now() - lastViewed < twentyFourHours) {
      return;
    }

    // नियम 3: कम से कम 30 सेकंड रुकना + थोड़ा नीचे स्क्रॉल करना ज़रूरी
    let timerDone = false;
    let hasScrolled = false;
    let counted = false;

    async function saveRealView() {
      if (counted || !timerDone || !hasScrolled || document.hidden) return;

      // चेक करें कि पाठक अभी भी इसी कहानी के रीडर पेज पर है
      const readerPage = document.getElementById("reader");
      if (!readerPage || !readerPage.classList.contains("active")) return;
      if (
        typeof activeReaderStory !== "undefined" &&
        activeReaderStory &&
        activeReaderStory.id !== story.id
      ) {
        return;
      }

      counted = true;
      window.removeEventListener("scroll", vfxScrollHandler);

      try {
        // आपके ऐप के मौजूदा Supabase फ़ंक्शन से व्यू +1 करें (ताकि 28-दिन मोनेटाइज़ेशन भी अपडेट हो)
        const { data, error } = await sb.rpc("increment_story_views", {
          p_story_id: story.id,
        });
        if (!error) {
          localStorage.setItem(storageKey, String(Date.now()));
          if (typeof data === "number") {
            story.views = data;
            if (typeof renderPublicLibrary === "function") {
              renderPublicLibrary();
            }
          }
        }
      } catch (err) {
        console.warn("Smart view counter error:", err.message);
      }
    }

    vfxScrollHandler = function () {
      if (window.scrollY > 120) {
        hasScrolled = true;
        saveRealView();
      }
    };

    window.addEventListener("scroll", vfxScrollHandler, { passive: true });

    vfxViewTimer = setTimeout(function () {
      timerDone = true;
      // अगर अध्याय बहुत छोटा है और स्क्रॉल करने की जगह नहीं है, तो 30 सेकंड पर काउंट हो जाए
      if (document.documentElement.scrollHeight <= window.innerHeight + 150) {
        hasScrolled = true;
      }
      saveRealView();
    }, 30000); // 30 सेकंड
  };
})();
