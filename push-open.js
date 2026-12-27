(function () {
  // 1. कहानी या पोस्ट खोलने वाला मुख्य फ़ंक्शन
  function triggerOpen(storyIdOrTitle) {
    if (!storyIdOrTitle) return false;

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
        window[name](storyIdOrTitle);
        return true;
      }
    }

    // अगर ID से कोई कार्ड DOM में मौजूद हो
    const cardById = document.querySelector(
      `[data-id="${storyIdOrTitle}"], [data-story-id="${storyIdOrTitle}"]`
    );
    if (cardById) {
      cardById.click();
      return true;
    }

    // अगर टाइटल (जैसे "प्रेम" या "अनकहा अनुराग") से कोई कहानी कार्ड मिले
    const allCards = document.querySelectorAll(".story-card, .card, [onclick]");
    for (const el of allCards) {
      if (el.textContent && el.textContent.includes(storyIdOrTitle)) {
        el.click();
        return true;
      }
    }
    return false;
  }

  // 2. ऊपर वाले पुश नोटिफिकेशन से खुलने पर (URL में ?story=ID)
  function checkUrlOnLoad() {
    const params = new URLSearchParams(window.location.search);
    const storyId = params.get("story") || params.get("id") || params.get("post");
    if (!storyId) return;

    let attempts = 0;
    const timer = setInterval(() => {
      attempts++;
      if (triggerOpen(storyId) || attempts >= 20) {
        clearInterval(timer);
      }
    }, 500);
  }

  // 3. ऐप के अंदर "सूचनाएँ" वाले कार्ड पर टैप करने पर
  document.addEventListener("click", function (e) {
    const text = e.target.closest("div")?.innerText || "";
    if (!text.includes("ने")) return;

    // अगर रील का नोटिफिकेशन है
    if (text.includes("रील")) {
      const reelTab = Array.from(document.querySelectorAll("button, a, div")).find(
        (el) => el.textContent.trim() === "Reels" || el.textContent.trim() === "रील"
      );
      if (reelTab) reelTab.click();
      return;
    }

    // कार्ड में "कहानी का नाम" डबल कोट्स ("...") के अंदर से निकालें
    const match = text.match(/"([^"]+)"/);
    if (match && match[1]) {
      const title = match[1].trim();
      const readBtn = Array.from(document.querySelectorAll("button, a, span")).find(
        (el) => el.textContent.trim() === "Read"
      );
      if (readBtn) readBtn.click();

      setTimeout(() => {
        triggerOpen(title);
      }, 400);
    }
  });

  window.addEventListener("load", checkUrlOnLoad);
})();
