/* VFX NOVEL — vfx-profile-card.js (New Compact Profile Hub Compatible) */
(function () {
  "use strict";
  // नई index.html में कॉम्पैक्ट प्रोफ़ाइल कार्ड (✓ टिक, फ़ॉलोअर्स, फ़ॉलोइंग और फोल्डेबल एडिट फ़ॉर्म)
  // पहले से बिल्ट-इन है, इसलिए यह फ़ाइल अब उसे ओवरराइट नहीं करेगी।
  window.addEventListener("DOMContentLoaded", () => {
    if (typeof window.renderAuthorProfileForm === "function") {
      try { window.renderAuthorProfileForm(); } catch (e) {}
    }
  });
})();
