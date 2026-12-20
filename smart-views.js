// VFX NOVEL - Smart Anti-Fake View Counter
let vfxViewTimer = null;
let vfxScrollHandler = null;

window.trackSmartView = function (supabaseClient, storyId, authorId, currentUserId) {
  // पिछली कहानी का कोई पुराना टाइमर चल रहा हो तो बंद करें
  if (vfxViewTimer) clearTimeout(vfxViewTimer);
  if (vfxScrollHandler) window.removeEventListener("scroll", vfxScrollHandler);

  if (!supabaseClient || !storyId) return;

  // नियम 1: लेखक खुद अपनी कहानी पढ़े तो व्यू न गिनें
  if (currentUserId && authorId && String(currentUserId) === String(authorId)) {
    return;
  }

  // नियम 2: 24 घंटे का लॉक (एक ही डिवाइस से बार-बार रिफ्रेश रोकने के लिए)
  const storageKey = "vfx_viewed_" + String(storyId);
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
    counted = true;
    window.removeEventListener("scroll", vfxScrollHandler);

    try {
      const { error } = await supabaseClient.rpc("increment_story_view", {
        p_story_id: String(storyId),
      });
      if (!error) {
        localStorage.setItem(storageKey, String(Date.now()));
      }
    } catch (err) {
      console.error("View count error:", err);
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
    saveRealView();
  }, 30000); // 30 सेकंड
};
