/* VFX NOVEL: हर सूचना को सही जगह खोलना */
(() => {
  const db = () => window.sb;
  const $ = (s) => document.querySelector(s);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function waitFor(get, ms = 8000) {
    for (let t = 0; t < ms; t += 200) { const v = get(); if (v) return v; await sleep(200); }
    return null;
  }
  async function find(table, cols, id) {
    if (!id) return null;
    const { data, error } = await db().from(table).select(cols).eq('id', id).maybeSingle();
    return error ? null : data;
  }
  // पेज के मौजूदा क्लिक-हैंडलर से काम लेने के लिए अस्थायी बटन
  function tap(parent, attrs) {
    const el = document.createElement('span');
    Object.assign(el.dataset, attrs);
    el.hidden = true;
    parent.appendChild(el);
    el.click();
    el.remove();
  }
  const nav = (page) => ($(`#bottomNav [data-page="${page}"]`) || $(`[data-page="${page}"]`))?.click();

  const openReel = async (id) => { const reels = await waitFor(() => window.VFXReels); if (reels) reels.open(true, id || null); return !!reels; };
  const openStatus = async (userId) => {
    nav('chat');
    const el = await waitFor(() => userId && $(`#statusStrip [data-view-status="${CSS.escape(userId)}"]`), 5000);
    if (el) el.click();
    return true;
  };
  const openChatWith = async (userId, name) => {
    nav('chat');
    await sleep(600);
    const list = $('#threadList');
    if (list && userId) tap(list, { openChat: userId, chatName: name || 'लेखक' });
    return true;
  };

  async function route(n) {
    let d = n.data || {};
    if (typeof d === 'string') { try { d = JSON.parse(d); } catch (_) { d = {}; } }
    let url = null;
    try { if (n.url || n.link || d.url) url = new URL(n.url || n.link || d.url, location.href); } catch (_) {}
    const p = url?.searchParams;
    const text = `${n.type || ''} ${n.message || n.title || ''} ${url ? url.search : ''}`.toLowerCase();
    const ids = [n.entity_id, n.target_id, d.id].filter(Boolean);
    const actor = n.actor_id || d.actor_id || n.sender_id || d.sender_id;

    if (/reel|रील/.test(text)) {
      let id = n.reel_id || d.reel_id || p?.get('reel');
      for (const x of ids) if (!id && await find('story_reels', 'id', x)) id = x;
      return openReel(id);
    }
    if (/status|स्टेटस/.test(text)) return openStatus(p?.get('status') || actor);
    if (/chat|message|संदेश|मैसेज/.test(text)) return openChatWith(p?.get('chat') || actor, n.actor_name);

    const chapter = n.chapter_id || d.chapter_id || p?.get('chapter');
    let story = n.story_id || d.story_id || p?.get('story');
    const followed = /follow|फ़ॉलो|फॉलो/.test(text);
    const newPost = /publish|प्रकाशित|नया भाग|new_(story|chapter)/.test(text);
    if (followed && !newPost && !story && actor) { tap(document.body, { openAuthor: actor }); return true; }
    if (/reward|रिवॉर्ड|utr/.test(text)) {
      const b = await waitFor(() => $('#openWritingRewardBtn') || $('#vfxReadingRewardBtn'), 4000);
      if (b) { b.click(); return true; }
    }
    if (/contest|प्रतियोगिता|विजेता/.test(text) && !story) {
      nav('studio');
      const b = await waitFor(() => $('#vcStudioBanner'), 5000);
      if (b) { b.click(); return true; }
    }

    if (!story && chapter) story = (await find('chapters', 'story_id', chapter))?.story_id;
    for (const x of ids) {
      if (story) break;
      if (await find('stories', 'id', x)) story = x;
      else {
        const ch = await find('chapters', 'story_id', x);
        if (ch) { window.openStory(ch.story_id, { chapter: x }); return true; }
        if (await find('story_reels', 'id', x)) return openReel(x);
      }
    }
    if (story) { (await waitFor(() => window.openStory))?.(story, { chapter, comments: /comment|टिप्पणी|कमेंट/.test(text) }); return true; }
    const title = (String(n.message || '').match(/["“]([^"”]+)["”]/) || [])[1];
    if (title) {
      const { data } = await db().from('stories').select('id').eq('title', title.trim()).limit(1);
      if (data?.[0]) { window.openStory(data[0].id); return true; }
    }
    if (url && url.origin !== location.origin) { location.href = url.href; return true; }
    if (actor) { tap(document.body, { openAuthor: actor }); return true; }
    alert(n.message || 'इस सूचना के साथ कोई लिंक नहीं है।');
    return false;
  }

  // ऐप के अंदर की घंटी वाली सूचनाएँ
  document.addEventListener('click', async (e) => {
    const card = e.target.closest?.('#notificationList [data-notif-id]');
    if (!card || e.target.closest('[data-read-notif]')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const id = card.dataset.notifId;
    const { data } = await db().from('notifications').select('*').eq('id', id).maybeSingle();
    if (!data) return;
    db().from('notifications').update({ is_read: true }).eq('id', id).then(() => {});
    route(data).catch((err) => console.warn('notify', err));
  }, true);

  // ऊपर वाले (push) नोटिफ़िकेशन के लिंक: ?reel= ?status= ?chat=
  const q = new URLSearchParams(location.search);
  const kind = ['reel', 'status', 'chat'].find((k) => q.get(k));
  if (kind) {
    const value = q.get(kind);
    q.delete(kind);
    history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
    waitFor(() => window.sb && window.openStory).then(() => sleep(1200)).then(() => {
      if (kind === 'reel') openReel(value);
      else if (kind === 'status') openStatus(value);
      else openChatWith(value);
    });
  }
})();
