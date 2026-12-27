(function () {
  function tryOpenStory() {
    const params = new URLSearchParams(window.location.search);
    const storyId = params.get("story") || params.get("id") || params.get("post");
    if (!storyId) return;

    let attempts = 0;
    const maxAttempts = 20;

    const timer = setInterval(() => {
      attempts++;

      const fnNames = [
        "openStory",
        "readStory",
        "showStory",
        "viewStory",
        "openPost",
        "openPoem",
        "loadStory"
      ];

      for (const name of fnNames) {
        if (typeof window[name] === "function") {
          clearInterval(timer);
          window[name](storyId);
          return;
        }
      }

      const card = document.querySelector(
        `[data-id="${storyId}"], [data-story-id="${storyId}"]`
      );
      if (card) {
        clearInterval(timer);
        card.click();
        return;
      }

      if (attempts >= maxAttempts) {
        clearInterval(timer);
      }
    }, 500);
  }

  window.addEventListener("load", tryOpenStory);
})();
