// हर प्रकाशित कहानी का पेज (s/ID/), sitemap.xml और robots.txt बनाता है। GitHub Action इसे चलाता है।
const fs = require('fs');
const SITE = 'https://vfxnovel.in';
const app = fs.readFileSync('index.html', 'utf8');
const URL_ = app.match(/SUPABASE_URL\s*=\s*'([^']+)'/)[1];
const KEY = app.match(/SUPABASE_KEY\s*=\s*'([^']+)'/)[1]; // सार्वजनिक (publishable) key

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plain = (v) => String(v ?? '').replace(/<[^>]+>/g, ' ').replace(/[ \t]+/g, ' ').trim();

// हिंदी शीर्षक से अंग्रेज़ी अक्षरों वाला साफ़ पता
const V = { अ: 'a', आ: 'aa', इ: 'i', ई: 'ee', उ: 'u', ऊ: 'oo', ऋ: 'ri', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au' };
const M = { 'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o' };
const C = Object.fromEntries('क:k ख:kh ग:g घ:gh ङ:n च:ch छ:chh ज:j झ:jh ञ:n ट:t ठ:th ड:d ढ:dh ण:n त:t थ:th द:d ध:dh न:n प:p फ:ph ब:b भ:bh म:m य:y र:r ल:l व:v श:sh ष:sh स:s ह:h ळ:l'.split(' ').map((x) => x.split(':')));
function slug(s) {
  const words = String(s.title || '').normalize('NFD').replace(/\u093c/g, '').toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u);
  const roman = words.map((w) => {
    const ch = [...w];
    return ch.map((c, i) => {
      if (C[c]) {
        const n = ch[i + 1];
        const silent = n === undefined && i > 0; // शब्द के आखिर में "अ" नहीं
        return C[c] + (M[n] || n === '्' || silent ? '' : 'a');
      }
      return V[c] || M[c] || (c === 'ं' || c === 'ँ' ? 'n' : /[a-z0-9]/.test(c) ? c : '');
    }).join('');
  }).filter(Boolean).join('-').slice(0, 60);
  return `${roman || 'kahani'}-${String(s.id).slice(0, 8)}`;
}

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
  const link = `${SITE}/s/${slug(s)}/`;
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
  const map = {};
  const list = [];
  for (const s of stories) {
    const mine = chapters.filter((c) => c.story_id === s.id);
    if (!mine.length) continue;
    const name = slug(s);
    fs.mkdirSync(`s/${name}`, { recursive: true });
    fs.writeFileSync(`s/${name}/index.html`, html(s, mine));
    // पुराना ID वाला लिंक नए पते पर भेजे
    fs.mkdirSync(`s/${s.id}`, { recursive: true });
    fs.writeFileSync(`s/${s.id}/index.html`, `<!doctype html><meta charset="utf-8"><link rel="canonical" href="${SITE}/s/${name}/"><meta http-equiv="refresh" content="0;url=/s/${name}/">`);
    map[s.id] = name;
    list.push(`<li><a href="/s/${name}/">${esc(s.title)}</a> — ${esc(s.pen_name || 'लेखक')}</li>`);
    urls.push(`<url><loc>${SITE}/s/${name}/</loc>${s.updated_at ? `<lastmod>${s.updated_at.slice(0, 10)}</lastmod>` : ''}</url>`);
  }
  fs.mkdirSync('s', { recursive: true });
  fs.writeFileSync('s/map.json', JSON.stringify(map));
  fs.writeFileSync('s/index.html', `<!doctype html><html lang="hi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>सभी कहानियाँ | VFX NOVEL</title><meta name="description" content="VFX NOVEL पर प्रकाशित हिंदी कहानियाँ, कविताएँ और उपन्यास।"><link rel="canonical" href="${SITE}/s/"></head><body><a href="/">VFX NOVEL</a><h1>सभी कहानियाँ</h1><ul>${list.join('')}</ul></body></html>`);
  urls.push(`<url><loc>${SITE}/s/</loc></url>`);
  fs.writeFileSync('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
  fs.writeFileSync('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
  console.log(`${list.length} कहानी पेज बने`);
})().catch((e) => { console.error(e); process.exit(1); });
