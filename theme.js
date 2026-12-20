(function () {
  const STORAGE_KEY = 'vfx_novel_theme';

  const style = document.createElement('style');
  style.id = 'vfx-theme-style';
  style.textContent = `
    html.vfx-light, html.vfx-light body {
      background-color: #f6f3ec !important;
      color: #1c1b18 !important;
    }
    html.vfx-light .vfx-l-page {
      background-color: #f6f3ec !important;
      color: #1c1b18 !important;
    }
    html.vfx-light .vfx-l-surface {
      background-color: #ffffff !important;
      color: #1c1b18 !important;
      border-color: #dfd8c8 !important;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.05) !important;
    }
    html.vfx-light .vfx-l-text {
      color: #1c1b18 !important;
    }
    html.vfx-light .vfx-l-muted {
      color: #57534a !important;
    }
    html.vfx-light .vfx-l-gold {
      color: #8a5e0e !important;
    }
    html.vfx-light input,
    html.vfx-light textarea,
    html.vfx-light select {
      background-color: #ffffff !important;
      color: #1c1b18 !important;
      border-color: #cfc7b6 !important;
    }
    html.vfx-light input::placeholder,
    html.vfx-light textarea::placeholder {
      color: #7c766b !important;
    }
    html.vfx-light hr {
      border-color: #e3dccd !important;
    }
    #vfx-theme-btn {
      position: fixed;
      bottom: 18px;
      right: 16px;
      z-index: 99999;
      padding: 10px 15px;
      border-radius: 999px;
      border: 1px solid rgba(212, 175, 55, 0.55);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.25);
      transition: transform 0.15s ease;
    }
    #vfx-theme-btn:active {
      transform: scale(0.95);
    }
  `;
  document.head.appendChild(style);

  function parseRGB(str) {
    const m = str && str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
    if (!m) return null;
    return {
      r: Number(m[1]),
      g: Number(m[2]),
      b: Number(m[3]),
      a: m[4] === undefined ? 1 : Number(m[4])
    };
  }

  function scanAndTheme(root) {
    if (!document.documentElement.classList.contains('vfx-light')) return;
    const nodes = (root || document.body).querySelectorAll('*');
    nodes.forEach((el) => {
      if (
        el.id === 'vfx-theme-btn' ||
        el.dataset.vfxScanned === '1' ||
        /^(SCRIPT|STYLE|IMG|SVG|PATH|VIDEO|CANVAS|IFRAME)$/.test(el.tagName)
      ) return;

      const cs = window.getComputedStyle(el);
      const bg = parseRGB(cs.backgroundColor);
      const col = parseRGB(cs.color);

      if (bg && bg.a > 0.2 && bg.r < 68 && bg.g < 68 && bg.b < 68) {
        if (bg.r < 18 && bg.g < 18 && bg.b < 18) {
          el.classList.add('vfx-l-page');
        } else {
          el.classList.add('vfx-l-surface');
        }
      }

      const isColoredBtn = bg && bg.a > 0.3 && (bg.r > 120 || bg.g > 120 || bg.b > 120);
      if (col && !isColoredBtn) {
        const isNeutralLight = col.r > 175 && col.g > 175 && col.b > 175 &&
          Math.abs(col.r - col.g) < 25 && Math.abs(col.g - col.b) < 25;
        const isNeutralMuted = col.r > 110 && col.r <= 175 &&
          Math.abs(col.r - col.g) < 25 && Math.abs(col.g - col.b) < 25;
        const isLightGold = col.r > 180 && col.g > 140 && col.b < 130;

        if (isNeutralLight) el.classList.add('vfx-l-text');
        else if (isNeutralMuted) el.classList.add('vfx-l-muted');
        else if (isLightGold) el.classList.add('vfx-l-gold');
      }

      el.dataset.vfxScanned = '1';
    });
  }

  function updateButton(btn, mode) {
    if (mode === 'light') {
      btn.textContent = '🌙 डार्क मोड';
      btn.style.background = '#181818';
      btn.style.color = '#f5d782';
    } else {
      btn.textContent = '☀️ सफ़ेद मोड';
      btn.style.background = '#ffffff';
      btn.style.color = '#181818';
    }
  }

  function setTheme(mode, btn) {
    localStorage.setItem(STORAGE_KEY, mode);
    if (mode === 'light') {
      document.documentElement.classList.add('vfx-light');
      scanAndTheme(document.body);
    } else {
      document.documentElement.classList.remove('vfx-light');
    }
    if (btn) updateButton(btn, mode);
  }

  function init() {
    const btn = document.createElement('button');
    btn.id = 'vfx-theme-btn';
    btn.type = 'button';
    document.body.appendChild(btn);

    const saved = localStorage.getItem(STORAGE_KEY) || 'light';
    setTheme(saved, btn);

    btn.addEventListener('click', () => {
      const next = document.documentElement.classList.contains('vfx-light') ? 'dark' : 'light';
      setTheme(next, btn);
    });

    let timer = null;
    const observer = new MutationObserver(() => {
      if (!document.documentElement.classList.contains('vfx-light')) return;
      clearTimeout(timer);
      timer = setTimeout(() => scanAndTheme(document.body), 120);
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
