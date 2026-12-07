const express = require('express');
const session = require('cookie-session');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const cloudinary = require('cloudinary').v2; // reads CLOUDINARY_URL automatically

const ADMIN_USER = process.env.ADMIN_USER || 'artist';
const ADMIN_HASH = bcrypt.hashSync(process.env.ADMIN_PASS || 'change-me-now', 10);
const SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SITE = 'ArtfluencebyWarda';
const TAG = 'artfluence';
const INSTA = 'https://www.instagram.com/artfluence_bywarda';
// WhatsApp number in international format, digits only (e.g. 923001234567). Set WHATSAPP_NUMBER in Vercel, or edit here.
const WHATSAPP = (process.env.WHATSAPP_NUMBER || '923353698176').replace(/\D/g, '');

const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const imgUrl = (id) => cloudinary.url(id, { secure: true, width: 1000, crop: 'limit', quality: 'auto', fetch_format: 'auto' });

// Paintings live in Cloudinary: image + title/price/desc stored as its "context" metadata.
let cache = null, cacheAt = 0;
const bust = () => { cache = null; };
async function load() {
  if (cache && Date.now() - cacheAt < 60000) return cache;
  const r = await cloudinary.api.resources_by_tag(TAG, { context: true, max_results: 500 });
  cache = r.resources.map((x) => {
    const c = (x.context && x.context.custom) || {};
    return { id: x.public_id, title: c.title || '', price: c.price || '', desc: c.desc || '', image: imgUrl(x.public_id), ts: Date.parse(x.created_at) };
  }).sort((a, b) => b.ts - a.ts);
  cacheAt = Date.now();
  return cache;
}
const meta = (b) => ({ title: (b.title || '').trim(), price: (b.price || '').trim(), desc: (b.desc || '').trim() });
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
:root{--bg:#faf7f2;--card:#fff;--tx:#2a2420;--mu:#8a7f76;--ac:#b5523b;--bd:#e6ddd2}
@media(prefers-color-scheme:dark){:root{--bg:#1c1917;--card:#292422;--tx:#f1ebe4;--mu:#a89d93;--ac:#e0765d;--bd:#3d3531}}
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
footer{text-align:center;color:var(--mu);padding:30px;font-size:.85rem}
</style>`;

const page = (title, body, admin) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>${css}</head><body>
<header><h1><a href="/" style="text-decoration:none;color:inherit">${SITE}</a></h1>
<nav>${admin ? '<a href="/admin">Dashboard</a><a href="/admin/new">+ Add painting</a><form method="post" action="/logout" style="margin:0"><button>Logout</button></form>' : '<a href="/">Gallery</a><a href="' + INSTA + '" target="_blank" rel="noopener">Instagram</a>'}</nav></header>
<main>${body}</main><footer>Follow us on <a href="${INSTA}" target="_blank" rel="noopener">Instagram</a> · Order on <a href="https://wa.me/${WHATSAPP}" target="_blank" rel="noopener">WhatsApp</a><br>© ${new Date().getFullYear()} ${SITE}</footer></body></html>`;

const card = (p, admin) => `<div class="c"><img loading="lazy" src="${esc(p.image)}" alt="${esc(p.title)}">
<div class="i"><h3>${esc(p.title)}</h3><div class="mu">${esc(p.desc)}</div>${p.price ? `<div class="pr">${esc(p.price)}</div>` : ''}
${admin ? '' : `<a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/${WHATSAPP}?text=${encodeURIComponent('Assalamualaikum! I would like to order this painting: ' + p.title + (p.price ? ' (' + p.price + ')' : ''))}">Order on WhatsApp</a>`}</div>
${admin ? `<div class="act"><a class="btn" href="/admin/edit/${p.id}">Edit</a>
<form method="post" action="/admin/delete/${p.id}" onsubmit="return confirm('Delete this painting?')"><input type="hidden" name="_c" value="1"><button class="d">Delete</button></form></div>` : ''}</div>`;

const needAdmin = (req, res, next) => (req.session.admin ? next() : res.redirect('/login'));
const sameOrigin = (req, res, next) => {
  const o = req.get('origin');
  if (o && new URL(o).host !== req.get('host')) return res.status(403).send('Blocked');
  next();
};

app.get('/', wrap(async (req, res) => {
  const items = await load();
  res.send(page(SITE + ' – Paintings', items.length ? `<div class="grid">${items.map((p) => card(p, false)).join('')}</div>` : '<p class="mu" style="text-align:center">No paintings yet.</p>', false));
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
<label>Price / size (optional)</label><input name="price" value="${esc(p?.price)}"><label>Description</label><textarea name="desc" rows="3">${esc(p?.desc)}</textarea>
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

app.use((err, req, res, next) => res.status(400).send('Upload failed: image must be under 4 MB and a JPG, PNG, WEBP or GIF.'));
module.exports = app;
if (require.main === module) app.listen(process.env.PORT || 3000, () => console.log('Artfluence running'));
