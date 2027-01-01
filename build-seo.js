// हर प्रकाशित कहानी का पेज (s/ID/), sitemap.xml और robots.txt बनाता है। GitHub Action इसे चलाता है।
const fs = require('fs');
const SITE = 'https://vfxnovel.in';
const app = fs.readFileSync('index.html', 'utf8');
const URL_ = app.match(/SUPABASE_URL\s*=\s*'([^']+)'/)[1];
const KEY = app.match(/SUPABASE_KEY\s*=\s*'([^']+)'/)[1]; // सार्वजनिक (publishable) key

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plain = (v) => String(v ?? '').replace(/<[^>]+>/g, ' ').replace(/[ \t]+/g, ' ').trim();

async function all(query) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const res = await fetch(`${URL_}/rest/v1/${query}&limit=1000&offset=${from}`, { headers: { apikey: KEY } });
    if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
    const page = await res.json();
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}

function html(s, chapters) {
  const link = `${SITE}/s/${s.id}/`;
  const open = `/?story=${encodeURIComponent(s.id)}`;
  const desc = (plain(s.synopsis) || plain(chapters[0]?.content) || `${s.title} — VFX NOVEL पर पढ़ें`).replace(/\s+/g, ' ').slice(0, 160);
  const image = /^https:\/\//.test(s.cover_url || '') ? s.cover_url : `${SITE}/icon-512.png`;
  const title = `${s.title} — ${s.pen_name || 'लेखक'} | VFX NOVEL`;
  return `<!doctype html>
<html lang="hi"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${link}">
<meta property="og:type" content="article"><meta property="og:site_name" content="VFX NOVEL">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${link}"><meta property="og:image" content="${esc(image)}">
<meta name="twitter:card" content="summary_large_image">
<style>body{max-width:640px;margin:0 auto;padding:20px;font:18px/1.8 system-ui,sans-serif;background:#10111b;color:#eee}img{max-width:220px;border-radius:12px}a{color:#ffd233}.b{display:inline-block;background:#ffd233;color:#111;padding:12px 20px;border-radius:12px;font-weight:700;text-decoration:none}p{white-space:pre-wrap}</style>
</head><body>
<a href="/">VFX NOVEL</a>
<h1>${esc(s.title)}</h1><div>लेखक: ${esc(s.pen_name || 'लेखक')}${s.genre ? ' · ' + esc(s.genre) : ''}</div>
<img src="${esc(image)}" alt="${esc(s.title)}">
<p>${esc(plain(s.synopsis))}</p>
<a class="b" href="${open}">ऐप में पूरी कहानी पढ़ें</a>
${chapters[0] ? `<h2>${esc(chapters[0].title || 'भाग 1')}</h2><p>${esc(plain(chapters[0].content).slice(0, 1500))}…</p>` : ''}
<h2>सभी भाग</h2><ol>${chapters.map((c) => `<li><a href="${open}&amp;chapter=${encodeURIComponent(c.id)}">${esc(c.title || 'भाग ' + c.chapter_number)}</a></li>`).join('')}</ol>
</body></html>`;
}

(async () => {
  const stories = await all('stories?select=*&status=eq.published&order=id');
  const chapters = await all('chapters?select=id,story_id,title,content,chapter_number&status=eq.published&order=story_id,chapter_number,id');
  if (!stories.length) throw new Error('कोई कहानी नहीं मिली, पुरानी फ़ाइलें वैसी ही रहेंगी');
  fs.rmSync('s', { recursive: true, force: true }); // हटाई गई कहानियों के पेज भी हट जाएँ
  const urls = [`<url><loc>${SITE}/</loc></url>`];
  for (const s of stories) {
    const mine = chapters.filter((c) => c.story_id === s.id);
    if (!mine.length) continue;
    fs.mkdirSync(`s/${s.id}`, { recursive: true });
    fs.writeFileSync(`s/${s.id}/index.html`, html(s, mine));
    urls.push(`<url><loc>${SITE}/s/${s.id}/</loc>${s.updated_at ? `<lastmod>${s.updated_at.slice(0, 10)}</lastmod>` : ''}</url>`);
  }
  fs.writeFileSync('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
  fs.writeFileSync('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
  console.log(`${urls.length - 1} कहानी पेज बने`);
})().catch((e) => { console.error(e); process.exit(1); });
