const express = require('express');
const session = require('cookie-session');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const cloudinary = require('cloudinary').v2; // reads CLOUDINARY_URL automatically

const ADMIN_USER = process.env.ADMIN_USER || 'artist';
const ADMIN_HASH = bcrypt.hashSync(process.env.ADMIN_PASS || 'change-me-now', 10);
const SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SITE = 'Artfluence by Warda';
const TAG = 'artfluence';
const TAGLINE = 'Contemporary Abstract Art & Islamic Art';
const SLOGAN = 'Art Beyond Trends.';
const FIELDS = 'ABSTRACT ART | ISLAMIC CALLIGRAPHY';
const DELIVERY = 'Within 3 to 7 days';
const PAYMENTS = ['Easypaisa', 'Bank Transfer', 'Cash on Delivery'];
const BASE = (process.env.SITE_URL || 'https://artbywarda.vercel.app').replace(/\/+$/, '');
const INSTA = 'https://www.instagram.com/artfluence_bywarda';
// WhatsApp number in international format, digits only (e.g. 923001234567). Set WHATSAPP_NUMBER in Vercel, or edit here.
const WHATSAPP = (process.env.WHATSAPP_NUMBER || '923353698176').replace(/\D/g, '');

const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ogUrl = (id) => cloudinary.url(id, { secure: true, width: 1200, height: 630, crop: 'fill', gravity: 'auto', quality: 80, format: 'jpg' });
const imgUrl = (id) => cloudinary.url(id, { secure: true, width: 1000, crop: 'limit', quality: 'auto', fetch_format: 'auto' });

// A price typed as just a number (e.g. 5000) is shown as "Rs. 5,000"; anything else (like "Rs. 4,500 – 12x16 inch") is shown as typed.
const fmtPrice = (v) => { const t = String(v || '').trim(); return /^\d[\d,]*$/.test(t) ? 'Rs. ' + Number(t.replace(/,/g, '')).toLocaleString('en-US') : t; };
const clean = (t) => String(t).replace(/Image\s+Save\s+Cancel/gi, '').replace(/©\s*\d{4}\s*ArtfluencebyWarda/gi, '').replace(/[ \t]{2,}/g, ' ').trim();
// Paintings live in Cloudinary: image + title/price/desc stored as its "context" metadata.
let cache = null, cacheAt = 0;
const bust = () => { cache = null; };
async function load() {
  if (cache && Date.now() - cacheAt < 60000) return cache;
  const r = await cloudinary.api.resources_by_tag(TAG, { context: true, max_results: 500 });
  cache = r.resources.map((x) => {
    const c = (x.context && x.context.custom) || {};
    return { id: x.public_id, title: c.title || '', price: fmtPrice(c.price), desc: clean(c.desc || ''), sold: c.sold === 'yes', category: c.category || '', size: c.size || '', medium: c.medium || '', image: imgUrl(x.public_id), og: ogUrl(x.public_id), ts: Date.parse(x.created_at) };
  }).sort((a, b) => b.ts - a.ts);
  cacheAt = Date.now();
  return cache;
}
const meta = (b) => ({ title: (b.title || '').trim(), price: (b.price || '').trim(), desc: (b.desc || '').trim(), category: (b.category || '').trim(), size: (b.size || '').trim(), medium: (b.medium || '').trim(), sold: b.sold ? 'yes' : 'no' });
const send = (buf) => new Promise((ok, no) => cloudinary.uploader.upload_stream(
  { tags: [TAG], public_id: crypto.randomBytes(8).toString('hex'), resource_type: 'image' }, (e, r) => (e ? no(e) : ok(r))).end(buf));

const app = express();
// Vercel may hand us "/api?__p=<real path>"; restore the real page address here so every page works.
app.use((req, res, next) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/api' && u.searchParams.has('__p')) {
    const p = u.searchParams.get('__p');
    u.searchParams.delete('__p');
    req.url = '/' + p + u.search;
  } else if (u.pathname.startsWith('/api/')) {
    req.url = u.pathname.slice(4) + u.search;
  }
  next();
});
app.set('trust proxy', 1);
app.use((req, res, next) => { const r = res.redirect.bind(res); res.redirect = (u) => r(303, u); next(); });
app.use(express.urlencoded({ extended: false }));
app.use(session({
  name: 'af', keys: [SECRET], httpOnly: true, sameSite: 'strict',
  secure: process.env.NODE_ENV === 'production', maxAge: 1000 * 60 * 60 * 8
}));
const upload = multer({
  storage: multer.memoryStorage(), limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (req, f, cb) => cb(null, /^image\/(jpeg|png|webp|gif)$/.test(f.mimetype))
});
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error(e); res.status(500).send('Something went wrong. Please try again.'); });

const css = `<style>
:root{--bg:#0b1a2b;--card:rgba(18,34,56,.9);--tx:#f3eee6;--mu:#aebfd2;--ac:#f2b66d;--bd:#2c4666}
body{background:linear-gradient(180deg,#050b18 0%,#0b1a2e 55%,#16304d 100%) fixed!important;min-height:100vh;position:relative}
body::before{content:'';position:fixed;inset:0;z-index:-1;pointer-events:none;
background-image:radial-gradient(1.6px 1.6px at 20px 30px,#fff,transparent),radial-gradient(1px 1px at 90px 80px,#fff,transparent),radial-gradient(2px 2px at 150px 20px,#ffe9a8,transparent),radial-gradient(1px 1px at 60px 140px,#fff,transparent),radial-gradient(1.5px 1.5px at 190px 120px,#cfe3ff,transparent),
radial-gradient(1px 1px at 40px 90px,#fff,transparent),radial-gradient(1.8px 1.8px at 250px 200px,#fff,transparent),radial-gradient(1px 1px at 120px 230px,#ffe9a8,transparent);
background-size:230px 190px,230px 190px,230px 190px,230px 190px,230px 190px,330px 270px,330px 270px,330px 270px;animation:tw 4s ease-in-out infinite alternate}
body::after{content:'';position:fixed;top:46px;right:9vw;width:84px;height:84px;border-radius:50%;z-index:-1;pointer-events:none;
background:radial-gradient(circle at 30% 30%,#fffdf0,#f6e9b4 55%,#e2d093);
box-shadow:inset -8px -6px 14px rgba(150,130,70,.35),0 0 28px 8px rgba(255,244,200,.35),0 0 90px 35px rgba(255,244,200,.14)}
@keyframes tw{from{opacity:.55}to{opacity:1}}
@media(prefers-reduced-motion:reduce){body::before{animation:none}}
@media(max-width:600px){body::after{width:54px;height:54px;top:20px;right:16px}}
.p{color:#1b1b1b!important}.d{color:#ff8a80!important}.err{color:#ff8a80!important}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--tx);font-family:Georgia,serif}
a{color:var(--ac)}header{text-align:center;padding:36px 16px 12px}h1{margin:0;font-weight:400;letter-spacing:.05em}
nav{display:flex;gap:12px;justify-content:center;margin-top:10px;flex-wrap:wrap}
main{max-width:1100px;margin:0 auto;padding:16px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:18px}
.c{background:var(--card);border:1px solid var(--bd);border-radius:10px;overflow:hidden}
.c img{width:100%;aspect-ratio:4/5;object-fit:cover;display:block}.i{padding:12px 14px}
.c h3{margin:0 0 4px;font-weight:400}.mu{color:var(--mu);font-size:.92rem}.pr{color:var(--ac);font-weight:bold;margin-top:6px}
button,.btn{font:inherit;cursor:pointer;border-radius:8px;border:1px solid var(--bd);background:var(--card);color:var(--tx);padding:8px 14px;text-decoration:none;display:inline-block}
.p{background:var(--ac);border-color:var(--ac);color:#fff}.d{color:#c0392b}
form.box{max-width:440px;margin:30px auto;background:var(--card);border:1px solid var(--bd);border-radius:12px;padding:20px}
label{display:block;margin:10px 0 4px;color:var(--mu);font-size:.9rem}
input,textarea{width:100%;font:inherit;padding:9px;border:1px solid var(--bd);border-radius:8px;background:var(--bg);color:var(--tx)}
.wa{background:#25D366;border-color:#25D366;color:#fff;margin-top:10px;font-weight:bold}
.act{display:flex;gap:8px;padding:0 14px 14px}.act form{margin:0}.err{color:#c0392b;text-align:center}
.hero{text-align:center;padding:4px 16px 26px;color:var(--mu)}.hero p{max-width:620px;margin:6px auto 0;font-size:1.08rem;font-style:italic}
.c.clk{cursor:pointer;transition:transform .15s,box-shadow .15s}.c.clk:hover{transform:translateY(-3px);box-shadow:0 8px 22px rgba(0,0,0,.12)}
.cl{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.im{position:relative}.sold{position:absolute;top:10px;left:10px;background:#2a2420;color:#fff;padding:4px 12px;border-radius:20px;font-size:.8rem;letter-spacing:.08em}
.wa{background:#25D366;border-color:#25D366;color:#fff;margin-top:10px;font-weight:bold}.wa.off{background:var(--bd);border-color:var(--bd);color:var(--mu);pointer-events:none}
.wa-f{position:fixed;right:16px;bottom:16px;z-index:50;background:#25D366;color:#fff;text-decoration:none;padding:12px 18px;border-radius:30px;font-family:system-ui,sans-serif;font-weight:bold;box-shadow:0 4px 14px rgba(0,0,0,.3)}
.modal{position:fixed;inset:0;background:rgba(0,0,0,.78);display:none;align-items:center;justify-content:center;padding:14px;z-index:100}.modal.o{display:flex}
.mb{position:relative;background:var(--card);border-radius:12px;max-width:920px;width:100%;max-height:92vh;overflow:auto;display:grid;grid-template-columns:1.1fr 1fr}
.mb img{width:100%;height:100%;max-height:92vh;object-fit:contain;background:#111}.md{padding:22px}.md h2{margin:0 0 8px;font-weight:400}.md .t{white-space:pre-line;color:var(--mu);line-height:1.6}
.x{position:absolute;top:8px;right:10px;font-size:1.6rem;line-height:1;background:rgba(0,0,0,.55);color:#fff;border:0;border-radius:50%;width:34px;height:34px;padding:0;z-index:2}
@media(max-width:700px){.mb{grid-template-columns:1fr}}
.sec{max-width:760px;margin:56px auto 0;padding:26px 22px;background:var(--card);border:1px solid var(--bd);border-radius:12px;text-align:center}
.sec h2{margin:0 0 14px;font-weight:400;letter-spacing:.04em}.sec p{line-height:1.75;margin:0 0 10px}
.steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:14px;margin-top:16px;text-align:center}
.steps div{padding:14px 10px;border:1px solid var(--bd);border-radius:10px;background:var(--bg)}.steps b{display:block;color:var(--ac);font-size:1.4rem}
.one{max-width:760px;margin:10px auto;background:var(--card);border:1px solid var(--bd);border-radius:12px;overflow:hidden;position:relative}.one img{width:100%;max-height:75vh;object-fit:contain;background:#111;display:block}
.sz{color:var(--ac);font-size:.88rem;margin:0 0 6px}
.flt{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:0 0 20px}.flt button{border-radius:20px;padding:6px 16px}.flt button.on{background:var(--ac);border-color:var(--ac);color:#1b1b1b}
.cust{background:linear-gradient(135deg,rgba(242,182,109,.16),rgba(242,182,109,0)),#16263d}
body{font-family:'Lora',Georgia,serif}
h1,h2,h3{font-family:'Cormorant Garamond',Georgia,serif}
h1{font-size:clamp(2rem,6vw,3.2rem)!important;font-weight:600!important;letter-spacing:.1em!important;background:linear-gradient(90deg,#f2b66d,#fff1cf,#f2b66d);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
h1 a{-webkit-text-fill-color:transparent}
.tg{letter-spacing:.22em;text-transform:uppercase;font-size:.78rem;color:var(--mu);margin-top:4px;font-family:'Lora',Georgia,serif}
.slogan{font-family:'Cormorant Garamond',Georgia,serif;font-size:clamp(1.9rem,5vw,2.8rem);font-style:italic;color:var(--tx);line-height:1.15}
.flds{letter-spacing:.3em;font-size:.78rem;color:var(--ac);margin-top:10px}
.sub{color:var(--ac);font-family:'Cormorant Garamond',Georgia,serif;font-size:1.25rem;margin:-6px 0 14px}.quote{font-family:'Cormorant Garamond',Georgia,serif;font-style:italic;font-size:1.3rem;color:var(--ac);margin-top:18px!important}
.orn{color:var(--ac);letter-spacing:.6em;font-size:.8rem;margin-top:2px}
.c h3{font-size:1.3rem;font-weight:600}.sec h2{font-size:1.9rem}
@keyframes up{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
.c{animation:up .5s ease both}
@media(prefers-reduced-motion:reduce){.c{animation:none}}
.faq{text-align:left}.faq details{border-top:1px solid var(--bd);padding:12px 4px}.faq summary{cursor:pointer;font-weight:500;list-style:none}.faq summary::before{content:'+ ';color:var(--ac);font-weight:bold}.faq details[open] summary::before{content:'− '}.faq p{margin:8px 0 0;color:var(--mu)}
footer{text-align:center;color:var(--mu);padding:30px;font-size:.85rem}
</style>`;

const page = (title, body, admin, ogImage, ogx = {}) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="${esc(ogx.desc || SLOGAN + ' ' + TAGLINE + ' by Warda Shakeel')}"><meta property="og:title" content="${esc(ogx.title || SITE)}"><meta property="og:description" content="${esc(ogx.desc || SLOGAN + ' ' + TAGLINE)}"><meta property="og:type" content="website"><meta property="og:site_name" content="${esc(SITE)}"><meta property="og:url" content="${BASE}${ogx.path || '/'}">${ogImage ? `<meta property="og:image" content="${esc(ogImage)}"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${esc(ogImage)}">` : ''}<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&family=Lora:wght@400;500&display=swap" rel="stylesheet">${admin || title === 'Login' ? '<meta name="robots" content="noindex,nofollow">' : ''}${ogx.ld ? `<script type="application/ld+json">${ogx.ld}</script>` : ''}<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ctext y='.9em' font-size='90'%3E%F0%9F%8E%A8%3C/text%3E%3C/svg%3E"><title>${esc(title)}</title>${css}</head><body>
<header><h1><a href="/" style="text-decoration:none;color:inherit">${SITE}</a></h1><div class="tg">${esc(TAGLINE)}</div><div class="orn">✦ ✦ ✦</div>
<nav>${admin ? '<a href="/admin">Dashboard</a><a href="/admin/new">+ Add painting</a><form method="post" action="/logout" style="margin:0"><button>Logout</button></form>' : '<a href="/">Gallery</a><a href="/#about">About</a><a href="/#order">How to order</a><a href="/#custom">Custom order</a><a href="/#faq">FAQ</a><a href="' + INSTA + '" target="_blank" rel="noopener">Instagram</a>'}</nav></header>
<main>${body}</main>${admin ? '' : `<a class="wa-f" target="_blank" rel="noopener" href="https://wa.me/${WHATSAPP}">WhatsApp</a>`}<footer>Follow us on <a href="${INSTA}" target="_blank" rel="noopener">Instagram</a> · Order on <a href="https://wa.me/${WHATSAPP}" target="_blank" rel="noopener">WhatsApp</a><br>© ${new Date().getFullYear()} ${SITE}</footer></body></html>`;

const detail = (p) => [p.size, p.medium].filter(Boolean).join(' · ');
const waLink = (p) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent('Assalamualaikum! I would like to order this painting:\n' + p.title + (p.price ? ' (' + p.price + ')' : '') + '\n' + BASE + '/p/' + p.id)}`;
const card = (p, admin, idx) => `<div class="c${admin ? '' : ' clk'}"${admin ? '' : ` data-i="${idx}" data-cat="${esc(p.category)}"`}><div class="im"><img loading="lazy" src="${esc(p.image)}" alt="${esc(p.title)}">${p.sold ? '<span class="sold">SOLD</span>' : ''}</div>
<div class="i"><h3>${esc(p.title)}</h3>${detail(p) ? `<div class="sz">${esc(detail(p))}</div>` : ''}<div class="mu ${admin ? '' : 'cl'}">${esc(p.desc)}</div>${p.price ? `<div class="pr">${esc(p.price)}</div>` : ''}
${admin ? '' : (p.sold ? '<span class="btn wa off">Sold</span>' : `<a class="btn wa" target="_blank" rel="noopener" onclick="event.stopPropagation()" href="${waLink(p)}">Order on WhatsApp</a>`)}</div>
${admin ? `<div class="act"><a class="btn" href="/admin/edit/${p.id}">Edit</a>
<form method="post" action="/admin/delete/${p.id}" onsubmit="return confirm('Delete this painting?')"><input type="hidden" name="_c" value="1"><button class="d">Delete</button></form></div>` : ''}</div>`;

const modalHtml = (items) => `<div class="modal" id="m"><div class="mb"><button class="x" id="mx" aria-label="Close">&times;</button><img id="mi" alt=""><div class="md"><h2 id="mt"></h2><div class="pr" id="mp"></div><div class="sz" id="ms"></div><p class="t" id="md"></p><a class="btn wa" id="mw" target="_blank" rel="noopener">Order on WhatsApp</a></div></div></div>
<script>
var P=${JSON.stringify(items.map((p) => ({ t: p.title, p: p.price, d: p.desc, i: p.image, s: p.sold, z: detail(p), w: waLink(p) }))).replace(/</g, '\\u003c')};
var m=document.getElementById('m');
function closeM(){m.classList.remove('o');document.body.style.overflow='';}
document.querySelectorAll('.c[data-i]').forEach(function(c){c.addEventListener('click',function(){
  var x=P[+c.dataset.i];document.getElementById('mi').src=x.i;document.getElementById('mi').alt=x.t;
  document.getElementById('mt').textContent=x.t;document.getElementById('mp').textContent=x.p;document.getElementById('ms').textContent=x.z;document.getElementById('md').textContent=x.d;
  var w=document.getElementById('mw');w.href=x.w;w.textContent=x.s?'Sold':'Order on WhatsApp';w.className='btn wa'+(x.s?' off':'');
  m.classList.add('o');document.body.style.overflow='hidden';});});
document.getElementById('mx').onclick=closeM;m.addEventListener('click',function(e){if(e.target===m)closeM();});
document.addEventListener('keydown',function(e){if(e.key==='Escape')closeM();});
</script>`;

const customHtml = () => `<section class="sec cust" id="custom"><h2>Custom Orders</h2><p>Want a painting made just for you? A verse in calligraphy, a name, your favourite colours or a gift for someone special — tell me your idea and I will paint it for you.</p>
<a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/${WHATSAPP}?text=${encodeURIComponent('Assalamualaikum! I would like to order a custom painting. My idea: ')}">Tell me your idea on WhatsApp</a></section>
`;
const filterHtml = (items) => { const cats = [...new Set(items.map((p) => p.category).filter(Boolean))]; return cats.length < 2 ? '' : `<div class="flt" id="flt"><button class="on" data-f="">All</button>${cats.map((c) => `<button data-f="${esc(c)}">${esc(c)}</button>`).join('')}</div>
<script>document.getElementById('flt').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;this.querySelectorAll('button').forEach(function(x){x.classList.toggle('on',x===b)});
document.querySelectorAll('.c[data-i]').forEach(function(c){c.style.display=(!b.dataset.f||c.dataset.cat===b.dataset.f)?'':'none'});});</script>`; };
const faqHtml = () => { const q = [
  ['Are the paintings original?', 'Yes. Every painting is original and handmade by Warda Shakeel.'],
  ['How do I place an order?', 'Tap “Order on WhatsApp” on the painting you like. A message with the painting’s name, price and picture opens on WhatsApp, and we take it from there.'],
  ['How long does delivery take?', DELIVERY + '. We will confirm the details with you on WhatsApp.'],
  ['How can I pay?', 'You can pay by ' + PAYMENTS.join(', ') + '. We share the payment details with you on WhatsApp once your order is confirmed.'],
  ['Can I order a custom painting?', 'Yes! Send your idea on WhatsApp — a verse in calligraphy, your favourite colours or a gift idea — and we will discuss size and price with you.']
]; return `<section class="sec faq" id="faq"><h2 style="text-align:center">Frequently Asked Questions</h2>${q.map((x) => `<details><summary>${esc(x[0])}</summary><p>${esc(x[1])}</p></details>`).join('')}</section>`; };
const aboutHtml = () => `<section class="sec" id="about"><h2>About the Artist</h2><div class="sub">A Little About My Art Journey</div>
<p>I am <strong>Warda Shakeel</strong>, the artist behind <strong>Artfluence by Warda</strong>.</p>
<p>Art has always been a beautiful way for me to express ideas, feelings, and creativity. I love playing with colours, textures, and shapes to turn simple thoughts into something meaningful.</p>
<p>My work focuses on two areas: <strong>Abstract Art</strong> and <strong>Islamic Art</strong>. Through abstract art, I express emotions and ideas using colours and forms. Through Islamic calligraphy, I bring together my love for art and the beauty of meaningful words from the Quran.</p>
<p>Every piece I create is made with care, patience, and a personal touch. I hope my artwork not only adds beauty to your space but also gives you something to feel, enjoy, and connect with.</p>
<p>Through Artfluence by Warda, I am happy to share my creative journey with everyone who appreciates art and its beauty.</p>
<p class="quote">Every artwork has a feeling, a story, and a little piece of the artist behind it.</p></section>
<section class="sec" id="order"><h2>How to Order</h2><p>Ordering is simple and personal.</p>
<div class="steps"><div><b>1</b>Choose your favourite painting</div><div><b>2</b>Tap “Order on WhatsApp”</div><div><b>3</b>We confirm price, payment and delivery with you</div><div><b>4</b>Your painting is carefully packed and sent</div></div>
<div class="steps"><div><b>🚚</b>Delivery<br>${esc(DELIVERY)}</div><div><b>💳</b>Payment<br>${esc(PAYMENTS.join(' · '))}</div></div></section>`;

const needAdmin = (req, res, next) => (req.session.admin ? next() : res.redirect('/login'));
const sameOrigin = (req, res, next) => {
  const o = req.get('origin');
  if (o && new URL(o).host !== req.get('host')) return res.status(403).send('Blocked');
  next();
};

app.get('/', wrap(async (req, res) => {
  const items = await load();
  const body = `<div class="hero"><div class="slogan">${esc(SLOGAN)}</div><div class="flds">${esc(FIELDS)}</div></div>` +
    filterHtml(items) + (items.length ? `<div class="grid">${items.map((p, i) => card(p, false, i)).join('')}</div>` : '<p class="mu" style="text-align:center">No paintings yet.</p>') +
    customHtml() + aboutHtml() + faqHtml() + modalHtml(items);
  res.send(page(SITE + ' – Paintings', body, false, (items.find((p) => !p.sold) || items[0] || {}).og));
}));

app.get('/p/:id', wrap(async (req, res) => {
  const p = (await load()).find((x) => x.id === req.params.id);
  if (!p) return res.redirect('/');
  const d = [p.title, p.price, detail(p)].filter(Boolean).join(' · ');
  const body = `<div class="one"><img src="${esc(p.image)}" alt="${esc(p.title)}">${p.sold ? '<span class="sold">SOLD</span>' : ''}
<div class="md"><h2>${esc(p.title)}</h2>${p.price ? `<div class="pr">${esc(p.price)}</div>` : ''}${detail(p) ? `<div class="sz">${esc(detail(p))}</div>` : ''}<p class="t">${esc(p.desc)}</p>
${p.sold ? '<span class="btn wa off">Sold</span>' : `<a class="btn wa" target="_blank" rel="noopener" href="${waLink(p)}">Order on WhatsApp</a>`} <button class="btn" id="sh" type="button">Share</button> <a class="btn" href="/">← All paintings</a></div></div>
<script>document.getElementById('sh').onclick=function(){var b=this,u=location.href;if(navigator.share){navigator.share({title:document.title,url:u}).catch(function(){});}else if(navigator.clipboard){navigator.clipboard.writeText(u).then(function(){b.textContent='Link copied ✓';});}};</script>`;
  const num = /^Rs\.?\s*([\d,]+)$/i.exec(p.price || '');
  const ld = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Product', name: p.title, image: [p.og], description: p.desc || TAGLINE, brand: { '@type': 'Brand', name: SITE },
    ...(num ? { offers: { '@type': 'Offer', priceCurrency: 'PKR', price: num[1].replace(/,/g, ''), availability: p.sold ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock', url: BASE + '/p/' + p.id } } : {}) }).replace(/</g, '\\u003c');
  res.send(page(p.title + ' – ' + SITE, body, false, p.og, { title: p.title + (p.price ? ' – ' + p.price : ''), desc: d + ' | ' + SITE, path: '/p/' + p.id, ld }));
}));

app.get('/robots.txt', (req, res) => res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /login\nSitemap: ${BASE}/sitemap.xml\n`));
app.get('/sitemap.xml', wrap(async (req, res) => {
  const items = await load();
  const u = (loc) => `<url><loc>${esc(loc)}</loc></url>`;
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${u(BASE + '/')}${items.map((p) => u(BASE + '/p/' + p.id)).join('')}</urlset>`);
}));

const fails = {};
app.get('/login', (req, res) => res.send(page('Login', `<form class="box" method="post" action="/login"><h3>Artist login</h3>
<label>Username</label><input name="u" autocomplete="username" required><label>Password</label><input type="password" name="p" autocomplete="current-password" required>
<p class="err">${req.query.e ? 'Wrong username or password' : ''}</p><button class="p">Login</button></form>`, false)));
app.post('/login', sameOrigin, (req, res) => {
  const ip = req.ip, f = fails[ip] || { n: 0, t: 0 };
  if (f.n >= 30 && Date.now() - f.t < 15 * 60 * 1000) return res.status(429).send('Too many attempts. Try again in 15 minutes.');
  const ok = req.body.u === ADMIN_USER && bcrypt.compareSync(req.body.p || '', ADMIN_HASH);
  if (!ok) { fails[ip] = { n: f.n + 1, t: Date.now() }; return res.redirect('/login?e=1'); }
  delete fails[ip];
  req.session = { admin: true }; res.redirect('/admin');
});
app.post('/logout', (req, res) => { req.session = null; res.redirect('/'); });

app.get('/admin', needAdmin, wrap(async (req, res) => {
  const items = await load();
  res.send(page('Dashboard', items.length ? `<div class="grid">${items.map((p) => card(p, true)).join('')}</div>` : '<p class="mu" style="text-align:center">No paintings yet. Click “Add painting”.</p>', true));
}));

const formHtml = (p, action) => `<form class="box" method="post" action="${action}" enctype="multipart/form-data">
<h3>${p ? 'Edit' : 'Add'} painting</h3><label>Title</label><input name="title" value="${esc(p?.title)}" required>
<label>Price (optional) — e.g. 5000</label><input name="price" value="${esc(p?.price)}">
<label>Category (optional)</label><input name="category" list="cats" value="${esc(p?.category)}" placeholder="e.g. Islamic Calligraphy"><datalist id="cats"><option value="Abstract Art"><option value="Islamic Calligraphy"><option value="Other"></datalist>
<label>Size (optional)</label><input name="size" value="${esc(p?.size)}" placeholder="e.g. 12x16 inch">
<label>Medium (optional)</label><input name="medium" value="${esc(p?.medium)}" placeholder="e.g. Acrylic on canvas"><label>Description</label><textarea name="desc" rows="3">${esc(p?.desc)}</textarea>
<label style="display:flex;gap:8px;align-items:center;color:var(--tx)"><input type="checkbox" name="sold" value="1" style="width:auto" ${p?.sold ? 'checked' : ''}> Mark as SOLD</label>
<label>Image ${p ? '(leave empty to keep current)' : ''}</label><input type="file" name="image" accept="image/*" ${p ? '' : 'required'}>
<p><button class="p">Save</button> <a class="btn" href="/admin">Cancel</a></p></form>
<script>
document.querySelector('input[type=file]').addEventListener('change', function (e) {
  var f = e.target.files[0]; if (!f || f.size < 2.5 * 1024 * 1024 || f.type === 'image/gif') return;
  var img = new Image(); img.onload = function () {
    var k = Math.min(1, 2200 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    c.toBlob(function (b) { var dt = new DataTransfer(); dt.items.add(new File([b], 'painting.jpg', { type: 'image/jpeg' })); e.target.files = dt.files; }, 'image/jpeg', 0.88);
  }; img.src = URL.createObjectURL(f);
});
</script>`;

app.get('/admin/new', needAdmin, (req, res) => res.send(page('Add painting', formHtml(null, '/admin/new'), true)));
app.post('/admin/new', needAdmin, sameOrigin, upload.single('image'), wrap(async (req, res) => {
  if (!req.file) return res.status(400).send('Please upload a JPG, PNG, WEBP or GIF image.');
  const r = await send(req.file.buffer);
  await cloudinary.uploader.explicit(r.public_id, { type: 'upload', context: meta(req.body) });
  bust(); res.redirect('/admin');
}));
app.get('/admin/edit/:id', needAdmin, wrap(async (req, res) => {
  const p = (await load()).find((x) => x.id === req.params.id);
  p ? res.send(page('Edit painting', formHtml(p, '/admin/edit/' + p.id), true)) : res.redirect('/admin');
}));
app.post('/admin/edit/:id', needAdmin, sameOrigin, upload.single('image'), wrap(async (req, res) => {
  const p = (await load()).find((x) => x.id === req.params.id);
  if (!p) return res.redirect('/admin');
  let id = p.id;
  if (req.file) { const r = await send(req.file.buffer); id = r.public_id; await cloudinary.uploader.destroy(p.id, { invalidate: true }); }
  await cloudinary.uploader.explicit(id, { type: 'upload', context: meta(req.body) });
  bust(); res.redirect('/admin');
}));
app.post('/admin/delete/:id', needAdmin, sameOrigin, wrap(async (req, res) => {
  const p = (await load()).find((x) => x.id === req.params.id);
  if (p) await cloudinary.uploader.destroy(p.id, { invalidate: true });
  bust(); res.redirect('/admin');
}));

app.use((req, res) => res.status(404).send(page('Page not found', `<section class="sec"><h2>Page not found</h2><p>Sorry, we couldn’t find that page. It may have been moved or the painting may no longer be listed.</p><a class="btn p" href="/">Back to the gallery</a></section>`, false)));
app.use((err, req, res, next) => res.status(400).send('Upload failed: image must be under 4 MB and a JPG, PNG, WEBP or GIF.'));
module.exports = app;
if (require.main === module) app.listen(process.env.PORT || 3000, () => console.log('Artfluence running'));
