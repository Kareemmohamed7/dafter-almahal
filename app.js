/* دفتر المحل - تطبيق إدارة محل إكسسوارات (Supabase) */
const CFG = window.SHOP_CONFIG;
const sb = window.__mockSb || supabase.createClient(CFG.url, CFG.anonKey);
const $ = (s, r = document) => r.querySelector(s);
const AR = '٠١٢٣٤٥٦٧٨٩';
const num = n => String(n).replace(/\d/g, d => AR[d]);
const fmt = n => num(Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })) + ' ج.م';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s || '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\u064B-\u0652]/g, '').replace(/[٠-٩]/g, d => AR.indexOf(d));
const toEn = s => String(s ?? '').replace(/[٠-٩]/g, d => AR.indexOf(d));
const STATUS = { new: ['جديد', 'blue'], ready: ['جاهز للشحن', 'low'], shipped: ['اتشحن', 'blue'], delivered: ['اتسلّم', 'ok'], returned: ['مرتجع', 'out'] };
const state = { user: null, products: [], customers: [], cart: [], cust: null, kind: 'shop', discount: 0, shipping: 0, q: '' };

function toast(msg, bad) { const t = $('#toast'); t.textContent = msg; t.className = 'show' + (bad ? ' bad' : ''); clearTimeout(toast.t); toast.t = setTimeout(() => t.className = '', 2800); }
function must(r) { if (r.error) { throw new Error(r.error.message || 'حصلت مشكلة'); } return r.data; }
async function safe(fn) { try { return await fn(); } catch (e) { toast(friendly(e.message), true); console.error(e); } }
function friendly(m) { if (/Failed to fetch|NetworkError/i.test(m)) return 'مفيش نت أو السيرفر مش بيرد'; if (/Invalid login/i.test(m)) return 'الإيميل أو الرقم السري غلط'; return m; }
const startDay = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const dayKey = d => { const x = new Date(d); return x.getFullYear() + '-' + (x.getMonth() + 1) + '-' + x.getDate(); };

/* ---------- data ---------- */
const db = {
  products: async () => must(await sb.from('products').select('*').order('name')),
  customers: async () => must(await sb.from('customers').select('*').order('name')),
  orders: async (from, to, limit = 1000) => { let q = sb.from('orders').select('*').order('created_at', { ascending: false }).limit(limit); if (from) q = q.gte('created_at', from.toISOString()); if (to) q = q.lt('created_at', to.toISOString()); return must(await q); },
  items: async from => { const ids = (await db.orders(from)).map(o => o.id); if (!ids.length) return []; return must(await sb.from('order_items').select('*').in('order_id', ids)); },
  orderItems: async id => must(await sb.from('order_items').select('*').eq('order_id', id)),
  order: async id => must(await sb.from('orders').select('*').eq('id', id).single()),
};
async function loadBase() { [state.products, state.customers] = await Promise.all([db.products(), db.customers()]); }

/* ---------- shell ---------- */
const NAV = [['home', 'الرئيسية'], ['sale', 'بيع سريع'], ['products', 'المنتجات والمخزون'], ['orders', 'الطلبات والشحن'], ['customers', 'العملاء'], ['reports', 'التقارير'], ['account', 'الحساب']];
const TABS = [['home', 'الرئيسية'], ['sale', 'بيع'], ['products', 'المنتجات'], ['orders', 'الطلبات'], ['customers', 'العملاء'], ['reports', 'التقارير'], ['account', 'الحساب']];
function shell(route) {
  const links = NAV.map(([k, t]) => `<a class="nav ${route === k ? 'on' : ''}" href="#/${k}">${t}</a>`).join('');
  const userBox = `<div class="user">${esc(state.user.email)}<br><span style="color:#9fb0d0">صلاحيات كاملة · متزامن ✓</span><br><a href="#/account" onclick="closeDrawer()">تغيير كلمة السر</a> · <a onclick="logout()">تسجيل خروج</a></div>`;
  $('#side').innerHTML = `<div class="logo">دفتر المحل<small>${esc(CFG.shopName)}</small></div>` + links + userBox;
  $('#drw').innerHTML = `<button id="mc" type="button" aria-label="إغلاق القائمة">✕</button><div class="logo">دفتر المحل<small>${esc(CFG.shopName)}</small></div>` + links + userBox;
  $('#tabs').innerHTML = TABS.map(([k, t]) => `<a class="${route === k ? 'on' : ''}" href="#/${k}">${t}</a>`).join('');
  $('#mb').onclick = openDrawer;
  $('#ov').onclick = closeDrawer;
  $('#mc').onclick = closeDrawer;
  $('#drw').querySelectorAll('.nav').forEach(a => a.onclick = closeDrawer);
}
function openDrawer() { $('#drw').classList.add('on'); $('#ov').classList.add('on'); $('#drw').setAttribute('aria-hidden', 'false'); $('#mb').setAttribute('aria-expanded', 'true'); }
function closeDrawer() { $('#drw').classList.remove('on'); $('#ov').classList.remove('on'); $('#drw').setAttribute('aria-hidden', 'true'); $('#mb').setAttribute('aria-expanded', 'false'); }
window.closeDrawer = closeDrawer;
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDrawer(); });
window.logout = async () => { await sb.auth.signOut(); location.hash = ''; location.reload(); };

function showLogin() {
  $('#app').classList.add('hidden'); const l = $('#login'); l.classList.remove('hidden');
  l.innerHTML = `<div class="l"><h1>دفتر المحل</h1><p>المنتجات والمخزون والمبيعات والشحن في مكان واحد.<br>انت وشريكك شايفين نفس البيانات من أي مكان.</p></div>
  <div class="r"><form id="lf"><h1>تسجيل الدخول</h1><div class="sub">ادخل بالإيميل والرقم السري</div>
  <label>الإيميل</label><input id="em" type="email" autocomplete="username" required dir="ltr" style="text-align:right">
  <label>الرقم السري</label><input id="pw" type="password" autocomplete="current-password" required dir="ltr" style="text-align:right">
  <div class="err" id="le"></div><button class="btn o" style="padding:14px">دخول</button>
  <div style="font-size:12px;color:#6b7488;text-align:center;margin-top:8px">الحسابات اتنين بس، ومفيش تسجيل لأي حد تاني.</div></form></div>`;
  $('#lf').onsubmit = async e => { e.preventDefault(); $('#le').textContent = ''; const r = await sb.auth.signInWithPassword({ email: $('#em').value.trim(), password: $('#pw').value }); if (r.error) { $('#le').textContent = friendly(r.error.message); return; } boot(); };
}

async function boot() {
  const { data } = await sb.auth.getSession();
  if (!data.session) return showLogin();
  state.user = data.session.user; $('#login').classList.add('hidden'); $('#app').classList.remove('hidden');
  await safe(loadBase); route();
}
window.addEventListener('hashchange', () => state.user && route());
async function route() {
  const [, r = 'home', arg] = location.hash.split('/'); const k = NAV.some(n => n[0] === r) || r === 'invoice' ? r : 'home';
  shell(k === 'invoice' ? 'orders' : k); closeDrawer(); $('#main').innerHTML = '<div class="sub">بيحمّل...</div>';
  await safe(() => ({ home: vHome, sale: vSale, products: vProducts, orders: vOrders, customers: vCustomers, reports: vReports, account: vAccount, invoice: () => vInvoice(arg) })[k]());
  window.scrollTo(0, 0);
}

/* ---------- home ---------- */
const live = o => o.status !== 'returned';
function sumOrders(os) { return { sales: os.reduce((a, o) => a + Number(o.total), 0), profit: os.reduce((a, o) => a + Number(o.profit), 0), n: os.length }; }
function lowList() { return state.products.filter(p => p.qty <= p.low_at).sort((a, b) => a.qty - b.qty); }
function stTag(p) { return p.qty <= 0 ? '<span class="tag out">خلص</span>' : p.qty <= p.low_at ? '<span class="tag low">قرب يخلص</span>' : '<span class="tag ok">متوفر</span>'; }
function bars(days, key, cls = '') { const mx = Math.max(1, ...days.map(d => d[key])); return `<div class="bar ${cls}">${days.map(d => `<div style="height:${Math.max(2, d[key] / mx * 100)}%"><b>${d[key] ? num(Math.round(d[key])) : ''}</b><span>${d.l}</span></div>`).join('')}</div>`; }
function lastDays(orders, n) {
  const out = [], names = ['أحد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة', 'سبت'];
  for (let i = n - 1; i >= 0; i--) { const d = startDay(); d.setDate(d.getDate() - i); out.push({ k: dayKey(d), l: n > 10 ? num(d.getDate()) : names[d.getDay()], sales: 0, profit: 0 }); }
  const m = Object.fromEntries(out.map(x => [x.k, x])); orders.filter(live).forEach(o => { const x = m[dayKey(o.created_at)]; if (x) { x.sales += Number(o.total); x.profit += Number(o.profit); } }); return out;
}
async function vHome() {
  const w = startDay(); w.setDate(w.getDate() - 6); const orders = await db.orders(w);
  const today = orders.filter(o => live(o) && new Date(o.created_at) >= startDay()); const t = sumOrders(today);
  const pend = orders.filter(o => o.kind === 'ship' && ['new', 'ready'].includes(o.status)).length; const low = lowList();
  const items = today.length ? (await db.items(startDay())).filter(i => today.some(o => o.id === i.order_id)).reduce((a, i) => a + i.qty, 0) : 0;
  $('#main').innerHTML = `<div class="head"><div><h1>أهلاً بيك 👋</h1><div class="sub">${num(new Date().toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}</div></div><a class="btn o" href="#/sale">+ بيع جديد</a></div>
  <div class="cards"><div class="card"><div class="l">مبيعات النهارده</div><div class="v">${fmt(t.sales)}</div><div class="n">${num(items)} قطعة · ${num(t.n)} طلبات</div></div>
  <div class="card"><div class="l">ربح النهارده</div><div class="v g">${fmt(t.profit)}</div><div class="n">هامش ربح ${num(t.sales ? Math.round(t.profit / t.sales * 100) : 0)}٪</div></div>
  <div class="card"><div class="l">طلبات محتاجة شحن</div><div class="v">${num(pend)}</div><div class="n"><a href="#/orders" style="color:inherit">افتح الطلبات</a></div></div>
  <div class="card"><div class="l">أصناف قربت تخلص</div><div class="v r">${num(low.length)}</div><div class="n">وصلت لحد التنبيه</div></div></div>
  <div class="row"><div class="box grow" style="flex:1.4"><h2>مبيعات آخر ٧ أيام</h2>${bars(lastDays(orders, 7), 'sales')}</div>
  <div class="box grow"><h2>أصناف قربت تخلص</h2>${low.length ? `<table>${low.slice(0, 6).map(p => `<tr><td>${esc(p.name)}</td><td><span class="tag ${p.qty <= 0 ? 'out' : 'low'}">${p.qty <= 0 ? 'خلص' : 'باقي ' + num(p.qty)}</span></td></tr>`).join('')}</table>` : '<div class="sub">كله متوفر ✓</div>'}</div></div>
  <div class="box"><h2>آخر المبيعات</h2>${ordersTable(orders.slice(0, 6))}</div>`;
}
function ordersTable(os) {
  if (!os.length) return '<div class="sub">لسه مفيش مبيعات.</div>';
  return `<table><tr><th>رقم الطلب</th><th>العميل</th><th>الإجمالي</th><th>الربح</th><th>الحالة</th></tr>${os.map(o => `<tr class="click" onclick="location.hash='#/invoice/${o.id}'"><td>#${num(o.num)}</td><td>${esc(o.customer_name) || 'بيع في المحل'}</td><td>${fmt(o.total)}</td><td class="g">${fmt(o.profit)}</td><td><span class="tag ${STATUS[o.status][1]}">${STATUS[o.status][0]}</span></td></tr>`).join('')}</table>`;
}

/* ---------- products ---------- */
async function vProducts() {
  await loadBase(); const cats = [...new Set(state.products.map(p => p.category).filter(Boolean))];
  const stock = state.products.reduce((a, p) => a + p.cost * p.qty, 0);
  $('#main').innerHTML = `<div class="head"><div><h1>المنتجات والمخزون</h1><div class="sub">${num(state.products.length)} صنف · قيمة المخزن بسعر الشراء ${fmt(stock)}</div></div><button class="btn o" onclick="editProduct()">+ منتج جديد</button></div>
  <div class="filters"><input id="pq" placeholder="دوّر باسم المنتج أو جزء منه..."><select id="pc"><option value="">كل الأقسام</option>${cats.map(c => `<option>${esc(c)}</option>`).join('')}</select><select id="ps"><option value="">الحالة: الكل</option><option value="ok">متوفر</option><option value="low">قرب يخلص</option><option value="out">خلص</option></select></div>
  <div class="box" id="plist"></div>`;
  const draw = () => {
    const q = norm($('#pq').value), c = $('#pc').value, s = $('#ps').value;
    const list = state.products.filter(p => (!q || norm(p.name).includes(q)) && (!c || p.category === c) && (!s || (s === 'out' ? p.qty <= 0 : s === 'low' ? p.qty > 0 && p.qty <= p.low_at : p.qty > p.low_at)));
    $('#plist').innerHTML = list.length ? `<table><tr><th>المنتج</th><th>القسم</th><th>سعر الشراء</th><th>سعر البيع</th><th>الربح للقطعة</th><th>الكمية</th><th>الحالة</th></tr>${list.map(p => `<tr class="click" onclick="editProduct('${p.id}')"><td>${esc(p.name)}</td><td>${esc(p.category)}</td><td>${fmt(p.cost)}</td><td>${fmt(p.price)}</td><td class="g"><b>${fmt(p.price - p.cost)}</b></td><td>${num(p.qty)}</td><td>${stTag(p)}</td></tr>`).join('')}</table>` : '<div class="sub">مفيش منتجات. دوس "منتج جديد".</div>';
  };
  ['pq', 'pc', 'ps'].forEach(i => $('#' + i).oninput = draw); draw();
}
function modal(html) { const m = $('#modal'); m.innerHTML = `<div class="m">${html}</div>`; m.classList.remove('hidden'); m.onclick = e => { if (e.target === m) closeModal(); }; }
window.closeModal = () => $('#modal').classList.add('hidden');
window.editProduct = id => {
  const p = state.products.find(x => x.id === id) || { name: '', category: '', cost: '', price: '', qty: '', low_at: 5 };
  modal(`<h2>${id ? 'تعديل منتج' : 'منتج جديد'}</h2><form id="pf"><label>الاسم</label><input name="name" required value="${esc(p.name)}">
  <label>القسم (خواتم، سلاسل...)</label><input name="category" list="cl" value="${esc(p.category)}"><datalist id="cl">${[...new Set(state.products.map(x => x.category).filter(Boolean))].map(c => `<option value="${esc(c)}">`).join('')}</datalist>
  <div class="two"><div><label>سعر الشراء</label><input name="cost" type="number" step="any" min="0" inputmode="decimal" required value="${p.cost}"></div><div><label>سعر البيع</label><input name="price" type="number" step="any" min="0" inputmode="decimal" required value="${p.price}"></div>
  <div><label>الكمية في المخزن</label><input name="qty" type="number" min="0" inputmode="numeric" required value="${p.qty}"></div><div><label>نبّهني لما توصل</label><input name="low_at" type="number" min="0" inputmode="numeric" value="${p.low_at}"></div></div>
  <div id="pp" class="sub" style="margin-top:10px"></div>
  <div style="display:flex;gap:8px;margin-top:14px"><button class="btn o" style="flex:1">حفظ</button><button type="button" class="btn l" onclick="closeModal()">إلغاء</button>${id ? '<button type="button" class="btn d" id="pd">حذف</button>' : ''}</div></form>`);
  const f = $('#pf'), pp = () => { const c = +f.cost.value, s = +f.price.value; $('#pp').innerHTML = f.price.value && f.cost.value ? `الربح للقطعة: <b class="${s >= c ? 'g' : 'r'}">${fmt(s - c)}</b>` : ''; }; f.oninput = pp; pp();
  f.onsubmit = e => { e.preventDefault(); safe(async () => { const row = { name: f.name.value.trim(), category: f.category.value.trim(), cost: +f.cost.value, price: +f.price.value, qty: Math.floor(+f.qty.value), low_at: Math.floor(+f.low_at.value || 0) }; must(id ? await sb.from('products').update(row).eq('id', id) : await sb.from('products').insert(row)); closeModal(); toast('اتحفظ ✓'); route(); }); };
  if (id) $('#pd').onclick = () => { if (confirm('تحذف المنتج ده؟ (الفواتير القديمة هتفضل زي ما هي)')) safe(async () => { must(await sb.from('products').delete().eq('id', id)); closeModal(); toast('اتحذف'); route(); }); };
};

/* ---------- quick sale ---------- */
async function vSale() {
  await loadBase();
  $('#main').innerHTML = `<h1>بيع سريع</h1><div class="sub">دوس على المنتج يتضاف للفاتورة. اكتب جزء من الاسم واضغط Enter يضيف أول نتيجة.</div>
  <div class="sale"><div class="prods"><input id="sq" placeholder="دوّر باسم المنتج..." autocomplete="off"><div class="pgrid" id="pg"></div></div>
  <div class="box cart" id="cart"></div></div>`;
  const sq = $('#sq'); sq.value = state.q || '';
  sq.oninput = () => { state.q = sq.value; drawGrid(); };
  sq.onkeydown = e => { if (e.key === 'Enter') { const f = filtered()[0]; if (f) { addCart(f.id); sq.value = ''; state.q = ''; drawGrid(); } } };
  drawGrid(); drawCart(); if (innerWidth > 860) sq.focus();
}
const filtered = () => { const q = norm(state.q); return state.products.filter(p => p.qty > 0 && (!q || norm(p.name).includes(q) || norm(p.category).includes(q))); };
function drawGrid() {
  const q = norm(state.q); const list = state.products.filter(p => !q || norm(p.name).includes(q) || norm(p.category).includes(q));
  $('#pg').innerHTML = list.map(p => { const inCart = (state.cart.find(c => c.id === p.id) || {}).qty || 0; return `<div class="pc ${p.qty - inCart <= 0 ? 'na' : ''}" onclick="addCart('${p.id}')"><div class="nm">${esc(p.name)}</div><div class="pr">${fmt(p.price)}</div><div class="st">متاح ${num(p.qty - inCart)}</div></div>`; }).join('') || '<div class="sub">مفيش منتج بالاسم ده.</div>';
}
window.addCart = id => { const p = state.products.find(x => x.id === id); const c = state.cart.find(x => x.id === id); if ((c ? c.qty : 0) + 1 > p.qty) return toast('الكمية المتاحة خلصت', true); c ? c.qty++ : state.cart.push({ id, qty: 1 }); drawGrid(); drawCart(); };
window.chgQty = (id, d) => { const c = state.cart.find(x => x.id === id), p = state.products.find(x => x.id === id); c.qty += d; if (c.qty > p.qty) { c.qty = p.qty; toast('الكمية المتاحة ' + num(p.qty), true); } if (c.qty <= 0) state.cart = state.cart.filter(x => x.id !== id); drawGrid(); drawCart(); };
function calc() {
  let sub = 0, cost = 0; state.cart.forEach(c => { const p = state.products.find(x => x.id === c.id); sub += p.price * c.qty; cost += p.cost * c.qty; });
  const d = state.cart.length ? Math.max(0, +state.discount || 0) : 0, s = state.cart.length && state.kind === 'ship' ? Math.max(0, +state.shipping || 0) : 0; return { sub, cost, d, s, total: sub - d + s, profit: sub - d - cost };
}
function drawCart() {
  const c = calc(), cu = state.cust;
  $('#cart').innerHTML = `<h2>الفاتورة الحالية</h2>${state.cart.length ? `<table>${state.cart.map(i => { const p = state.products.find(x => x.id === i.id); return `<tr><td>${esc(p.name)}<br><span class="sub" style="margin:0">${fmt(p.price)}</span></td><td><span class="qty"><button onclick="chgQty('${i.id}',-1)">−</button><b>${num(i.qty)}</b><button onclick="chgQty('${i.id}',1)">+</button></span></td><td><b>${fmt(p.price * i.qty)}</b></td></tr>`; }).join('')}</table>` : '<div class="sub">لسه مفيش أصناف. دوس على منتج.</div>'}
  <label>العميل (اختياري للبيع في المحل)</label><input id="cn" list="cust" placeholder="الاسم أو الرقم" value="${esc(cu ? cu.name : state.custName || '')}"><datalist id="cust">${state.customers.map(x => `<option value="${esc(x.name)}${x.phone ? ' · ' + esc(x.phone) : ''}">`).join('')}</datalist>
  <div class="two"><div><label>الموبايل</label><input id="cp" inputmode="tel" value="${esc(cu ? cu.phone : state.custPhone || '')}"></div><div><label>نوع الطلب</label><select id="ck"><option value="shop" ${state.kind === 'shop' ? 'selected' : ''}>بيع في المحل</option><option value="ship" ${state.kind === 'ship' ? 'selected' : ''}>طلب شحن</option></select></div></div>
  ${state.kind === 'ship' ? `<label>العنوان</label><input id="ca" value="${esc(cu ? cu.address : state.custAddr || '')}">` : ''}
  <div class="two"><div><label>خصم (ج.م)</label><input id="cd" type="number" min="0" step="any" inputmode="decimal" value="${state.discount || ''}"></div>${state.kind === 'ship' ? `<div><label>شحن (ج.م)</label><input id="cs" type="number" min="0" step="any" inputmode="decimal" value="${state.shipping || ''}"></div>` : '<div></div>'}</div>
  <div class="tot"><span>الإجمالي</span><span>${fmt(c.total)}</span></div><div style="display:flex;justify-content:space-between;margin:6px 0 14px" class="g"><span>ربح الفاتورة</span><b>${fmt(c.profit)}</b></div>
  <button class="btn o" id="confirm" style="width:100%;padding:14px;font-size:17px" ${state.cart.length ? '' : 'disabled'}>تأكيد البيع</button>`;
  const link = () => { const raw = $('#cn').value, name = raw.split(' · ')[0].trim(); const m = state.customers.find(x => x.name === name && (!raw.includes(' · ') || raw.endsWith(x.phone))); if (m) { state.cust = m; $('#cp').value = m.phone || ''; if ($('#ca')) $('#ca').value = m.address || ''; } else state.cust = null; state.custName = name; };
  $('#cn').onchange = () => { link(); };
  $('#cn').oninput = () => { state.custName = $('#cn').value; };
  $('#cp').oninput = () => state.custPhone = $('#cp').value; if ($('#ca')) $('#ca').oninput = () => state.custAddr = $('#ca').value;
  $('#ck').onchange = e => { state.kind = e.target.value; drawCart(); };
  $('#cd').oninput = e => { state.discount = e.target.value; refreshTotals(); }; if ($('#cs')) $('#cs').oninput = e => { state.shipping = e.target.value; refreshTotals(); };
  $('#confirm').onclick = confirmSale;
}
function refreshTotals() { const c = calc(); $('#cart .tot span:last-child').textContent = fmt(c.total); $('#cart .g b').textContent = fmt(c.profit); }
async function confirmSale() {
  const btn = $('#confirm'); if (btn.disabled) return;
  const name = ($('#cn').value.split(' · ')[0] || '').trim(), phone = toEn($('#cp').value).trim(), address = $('#ca') ? $('#ca').value.trim() : '';
  if (state.kind === 'ship' && (!name || !phone || !address)) return toast('طلب الشحن محتاج الاسم والموبايل والعنوان', true);
  const c = calc(); if (c.total < 0) return toast('الخصم أكبر من الفاتورة', true);
  btn.disabled = true;
  await safe(async () => {
    const cust = state.cust && state.cust.name === name ? { id: state.cust.id, name, phone, address } : { name, phone, address };
    const o = must(await sb.rpc('create_sale', { p_customer: cust, p_items: state.cart.map(i => ({ product_id: i.id, qty: i.qty })), p_discount: c.d, p_shipping: c.s, p_kind: state.kind }));
    const keepKind = state.kind; state.cart = []; state.cust = null; state.custName = state.custPhone = state.custAddr = ''; state.discount = state.shipping = 0; state.kind = 'shop';
    toast('اتسجل البيع ✓ ربح ' + fmt(o.profit)); await loadBase();
    if (keepKind === 'ship') location.hash = '#/invoice/' + o.id; else { drawGrid(); drawCart(); }
  });
  const b = $('#confirm'); if (b) b.disabled = !state.cart.length;
}

/* ---------- orders & invoice ---------- */
async function vOrders() {
  const orders = await db.orders(null, null, 500); let f = 'all';
  $('#main').innerHTML = `<div class="head"><div><h1>الطلبات والشحن</h1><div class="sub">دوس على الطلب يفتح الفاتورة</div></div></div>
  <div class="seg" style="margin-bottom:12px" id="sg"></div><div class="filters"><input id="oq" placeholder="دوّر برقم الطلب أو اسم العميل أو الموبايل..."></div><div class="box" id="ol"></div>`;
  const tabs = [['all', 'الكل'], ['ship', 'محتاج شحن'], ['shipped', 'اتشحن'], ['delivered', 'اتسلّم'], ['returned', 'مرتجع']];
  const draw = () => { const q = norm(toEn($('#oq').value)); $('#sg').innerHTML = tabs.map(([k, t]) => `<button class="btn ${f === k ? '' : 'l'} sm" data-k="${k}">${t}</button>`).join('');
    $('#sg').querySelectorAll('button').forEach(b => b.onclick = () => { f = b.dataset.k; draw(); });
    const l = orders.filter(o => (f === 'all' || (f === 'ship' ? ['new', 'ready'].includes(o.status) && o.kind === 'ship' : o.status === f)) && (!q || String(o.num).includes(q) || norm(o.customer_name).includes(q) || toEn(o.phone).includes(q)));
    $('#ol').innerHTML = ordersTable(l); }; $('#oq').oninput = draw; draw();
}
async function vInvoice(id) {
  const [o, items] = await Promise.all([db.order(id), db.orderItems(id)]);
  const st = Object.entries(STATUS).map(([k, [t]]) => `<option value="${k}" ${o.status === k ? 'selected' : ''}>${t}</option>`).join('');
  $('#main').innerHTML = `<div class="head noprint"><div><h1>فاتورة #${num(o.num)}</h1><div class="sub">${o.created_by ? 'سجّلها: ' + esc(o.created_by) : ''}</div></div><div><button class="btn l" onclick="history.back()">رجوع</button> <button class="btn o" onclick="window.print()">🖨 طباعة / PDF</button></div></div>
  <div class="row"><div class="inv"><div class="top"><div><div style="font-size:21px;font-weight:700">${esc(CFG.shopName)}</div></div><div style="text-align:left"><b>فاتورة #${num(o.num)}</b><div class="sub" style="margin:0">${num(new Date(o.created_at).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }))}</div></div></div>
  <div class="row" style="margin-bottom:14px"><div class="grow"><b>بيانات العميل</b><div style="line-height:1.9;font-size:14px">${esc(o.customer_name) || 'بيع في المحل'}<br>${esc(o.phone)}<br>${esc(o.address)}</div></div>${o.kind === 'ship' ? `<div><div class="cod">المطلوب تحصيله: ${fmt(o.total)}<br><span style="font-weight:400;font-size:12px">الدفع عند الاستلام</span></div></div>` : ''}</div>
  <table><tr><th>الصنف</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr>${items.map(i => `<tr><td>${esc(i.name)}</td><td>${num(i.qty)}</td><td>${fmt(i.price)}</td><td>${fmt(i.price * i.qty)}</td></tr>`).join('')}
  ${o.discount > 0 ? `<tr><td colspan="3">خصم</td><td>−${fmt(o.discount)}</td></tr>` : ''}${o.shipping > 0 ? `<tr><td colspan="3">شحن</td><td>${fmt(o.shipping)}</td></tr>` : ''}<tr><td colspan="3"><b>الإجمالي</b></td><td><b>${fmt(o.total)}</b></td></tr></table>
  <div class="sub" style="text-align:center;margin-top:18px">شكراً لتعاملكم معنا</div></div>
  <div class="box noprint" style="width:310px;height:fit-content"><h2>الطلب</h2><label>الحالة</label><select id="os" ${o.status === 'returned' ? 'disabled' : ''}>${st}</select>
  <label>شركة الشحن</label><input id="oc" value="${esc(o.courier)}"><label>رقم البوليصة</label><input id="ow" dir="ltr" style="text-align:right" value="${esc(o.waybill)}">
  <button class="btn o" id="osave" style="width:100%;margin-top:12px">حفظ</button><div class="sub" style="margin-top:12px">ربح الطلب (ما بيظهرش في الفاتورة): <b class="g">${fmt(o.profit)}</b><br>المرتجع بيرجّع الكميات للمخزن.</div></div></div>`;
  $('#osave').onclick = () => safe(async () => { const ns = $('#os').value; if (ns === 'returned' && o.status !== 'returned' && !confirm('تأكيد المرتجع؟ الكميات هترجع للمخزن ومش هتتحسب في المبيعات.')) return; must(await sb.rpc('set_order_status', { p_id: id, p_status: ns, p_courier: $('#oc').value.trim(), p_waybill: $('#ow').value.trim() })); toast('اتحفظ ✓'); route(); });
}

/* ---------- customers ---------- */
async function vCustomers() {
  await loadBase(); const orders = await db.orders(null, null, 2000); const st = {}; orders.filter(live).forEach(o => { if (o.customer_id) { const s = st[o.customer_id] ||= { n: 0, t: 0 }; s.n++; s.t += Number(o.total); } });
  $('#main').innerHTML = `<div class="head"><div><h1>العملاء</h1><div class="sub">${num(state.customers.length)} عميل</div></div><button class="btn o" onclick="editCustomer()">+ عميل جديد</button></div><div class="filters"><input id="cq" placeholder="دوّر بالاسم أو الموبايل..."></div><div class="box" id="cl"></div>`;
  const draw = () => { const q = norm(toEn($('#cq').value)); const l = state.customers.filter(c => !q || norm(c.name).includes(q) || toEn(c.phone).includes(q));
    $('#cl').innerHTML = l.length ? `<table><tr><th>الاسم</th><th>الموبايل</th><th>العنوان</th><th>الطلبات</th><th>إجمالي المشتريات</th></tr>${l.map(c => `<tr class="click" onclick="editCustomer('${c.id}')"><td>${esc(c.name)}</td><td>${esc(c.phone)}</td><td>${esc(c.address)}</td><td>${num((st[c.id] || {}).n || 0)}</td><td>${fmt((st[c.id] || {}).t || 0)}</td></tr>`).join('')}</table>` : '<div class="sub">مفيش عملاء. بيتضافوا لوحدهم لما تبيع لحد باسمه.</div>'; };
  $('#cq').oninput = draw; draw();
}
window.editCustomer = id => {
  const c = state.customers.find(x => x.id === id) || { name: '', phone: '', address: '', notes: '' };
  modal(`<h2>${id ? 'تعديل عميل' : 'عميل جديد'}</h2><form id="cf"><label>الاسم</label><input name="name" required value="${esc(c.name)}"><label>الموبايل</label><input name="phone" inputmode="tel" value="${esc(c.phone)}"><label>العنوان</label><input name="address" value="${esc(c.address)}"><label>ملاحظات</label><input name="notes" value="${esc(c.notes)}">
  <div style="display:flex;gap:8px;margin-top:14px"><button class="btn o" style="flex:1">حفظ</button><button type="button" class="btn l" onclick="closeModal()">إلغاء</button>${id ? '<button type="button" class="btn d" id="cd2">حذف</button>' : ''}</div></form>`);
  const f = $('#cf'); f.onsubmit = e => { e.preventDefault(); safe(async () => { const row = { name: f.name.value.trim(), phone: toEn(f.phone.value).trim(), address: f.address.value.trim(), notes: f.notes.value.trim() }; must(id ? await sb.from('customers').update(row).eq('id', id) : await sb.from('customers').insert(row)); closeModal(); toast('اتحفظ ✓'); route(); }); };
  if (id) $('#cd2').onclick = () => { if (confirm('تحذف العميل؟ (طلباته القديمة هتفضل)')) safe(async () => { must(await sb.from('customers').delete().eq('id', id)); closeModal(); route(); }); };
};

/* ---------- reports ---------- */
let rng = 'month';
async function vReports() {
  await loadBase(); const from = startDay(); if (rng === 'week') from.setDate(from.getDate() - 6); if (rng === 'month') from.setDate(1);
  const all = await db.orders(from), os = all.filter(live), ret = all.filter(o => !live(o)); const t = sumOrders(os);
  const its = await db.items(from); const liveIds = new Set(os.map(o => o.id)); const tp = {};
  its.filter(i => liveIds.has(i.order_id)).forEach(i => { const x = tp[i.name] ||= { q: 0, p: 0 }; x.q += i.qty; x.p += (i.price - i.cost) * i.qty; });
  const top = Object.entries(tp).sort((a, b) => b[1].q - a[1].q).slice(0, 5); const tc = {};
  os.forEach(o => { if (o.customer_name) { const k = o.customer_name + (o.phone ? ' · ' + o.phone : ''); const x = tc[k] ||= { n: 0, t: 0 }; x.n++; x.t += Number(o.total); } });
  const topc = Object.entries(tc).sort((a, b) => b[1].t - a[1].t).slice(0, 5); const low = lowList(); const nd = rng === 'today' ? 1 : rng === 'week' ? 7 : new Date().getDate(); const days = lastDays(os, nd);
  const B = (k, t) => `<button class="btn ${rng === k ? 'o' : 'l'}" onclick="setRng('${k}')">${t}</button>`;
  $('#main').innerHTML = `<div class="head"><div><h1>التقارير</h1><div class="sub">المبيعات والربح والمخزون</div></div><div class="seg">${B('month', 'الشهر ده')}${B('today', 'النهارده')}${B('week', 'أسبوع')}<button class="btn l" onclick="exportCsv()">تصدير Excel</button></div></div>
  <div class="cards"><div class="card"><div class="l">المبيعات</div><div class="v">${fmt(t.sales)}</div></div><div class="card"><div class="l">صافي الربح</div><div class="v g">${fmt(t.profit)}</div><div class="n">هامش ${num(t.sales ? Math.round(t.profit / t.sales * 100) : 0)}٪</div></div><div class="card"><div class="l">عدد الطلبات</div><div class="v">${num(t.n)}</div><div class="n">متوسط الطلب ${fmt(t.n ? t.sales / t.n : 0)}</div></div><div class="card"><div class="l">مرتجع</div><div class="v r">${num(ret.length)}</div><div class="n">${fmt(ret.reduce((a, o) => a + Number(o.total), 0))}</div></div></div>
  <div class="row"><div class="box grow"><h2>الأكتر مبيعاً</h2>${top.length ? `<table>${top.map(([n, x], i) => `<tr><td>${num(i + 1)}. ${esc(n)}</td><td>${num(x.q)} قطعة</td><td class="g">${fmt(x.p)}</td></tr>`).join('')}</table>` : '<div class="sub">مفيش بيانات</div>'}</div>
  <div class="box grow"><h2>أصناف بتخلص (اطلبها)</h2>${low.length ? `<table>${low.slice(0, 6).map(p => `<tr><td>${esc(p.name)}</td><td><span class="tag ${p.qty <= 0 ? 'out' : 'low'}">${num(p.qty)}</span></td></tr>`).join('')}</table>` : '<div class="sub">كله متوفر ✓</div>'}</div>
  <div class="box grow"><h2>أحسن العملاء</h2>${topc.length ? `<table>${topc.map(([n, x]) => `<tr><td>${esc(n)}</td><td>${num(x.n)} طلبات</td><td>${fmt(x.t)}</td></tr>`).join('')}</table>` : '<div class="sub">مفيش بيانات</div>'}</div></div>
  <div class="box"><h2>الربح اليومي</h2>${bars(days, 'profit', 'gr')}</div>`;
  window._rep = os;
}
window.setRng = k => { rng = k; route(); };
window.exportCsv = () => { const rows = [['رقم الطلب', 'التاريخ', 'العميل', 'الموبايل', 'الإجمالي', 'الربح', 'الحالة']].concat((window._rep || []).map(o => [o.num, new Date(o.created_at).toLocaleString('en-GB'), o.customer_name, o.phone, o.total, o.profit, STATUS[o.status][0]]));
  const csv = '\ufeff' + rows.map(r => r.map(v => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(',')).join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'تقرير-المبيعات.csv'; a.click(); };

/* ---------- account / change password ---------- */
const PW_MIN = 6;
function pwErr(m) {
  const s = String(m || '');
  if (/at least .* character|Password should be at least/i.test(s)) return `كلمة السر الجديدة قصيرة، لازم ${num(PW_MIN)} حروف على الأقل`;
  if (/different from the old|should be different/i.test(s)) return 'كلمة السر الجديدة لازم تكون مختلفة عن القديمة';
  if (/weak|should contain at least one character of each|pwned|leaked/i.test(s)) return 'كلمة السر ضعيفة، خليها أصعب شوية (حروف كبيرة وصغيرة وأرقام)';
  if (/Failed to fetch|NetworkError/i.test(s)) return 'مفيش نت أو السيرفر مش بيرد';
  if (/Auth session missing|not authenticated|JWT/i.test(s)) return 'الجلسة انتهت، اعمل خروج وادخل تاني';
  return 'مش قادر أغيّر كلمة السر دلوقتي، جرب تاني';
}
async function vAccount() {
  const u = state.user || {};
  const last = u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleString('en-GB') : null;
  $('#main').innerHTML = `<div class="head"><div><h1>الحساب</h1><div class="sub">بياناتك وتغيير كلمة السر</div></div></div>
  <div class="row">
    <div class="box grow"><h2>بيانات الحساب</h2>
      <table><tr><th>الإيميل</th><td dir="ltr" style="text-align:right">${esc(u.email || '')}</td></tr>
      <tr><th>الصلاحيات</th><td>صلاحيات كاملة · متزامن ✓</td></tr>
      ${last ? `<tr><th>آخر دخول</th><td dir="ltr" style="text-align:right">${esc(last)}</td></tr>` : ''}</table>
      <div class="sub" style="margin:12px 0 0">تغيير كلمة السر بيخص الحساب ده بس. لو دخلت من جهاز تاني هتحتاج كلمة السر الجديدة.</div>
    </div>
    <div class="box grow"><h2>تغيير كلمة السر</h2>
      <form id="pf">
        <label for="cp">كلمة السر الحالية</label>
        <input id="cp" type="password" autocomplete="current-password" required dir="ltr" style="text-align:right">
        <label for="np">كلمة السر الجديدة</label>
        <input id="np" type="password" autocomplete="new-password" required dir="ltr" style="text-align:right">
        <label for="n2">تأكيد كلمة السر الجديدة</label>
        <input id="n2" type="password" autocomplete="new-password" required dir="ltr" style="text-align:right">
        <div class="err" id="pe" role="status" aria-live="polite"></div>
        <button class="btn o" id="pb" type="submit" style="padding:12px;width:100%">حفظ كلمة السر الجديدة</button>
        <div class="sub" style="margin:10px 0 0;text-align:center">${num(PW_MIN)} حروف على الأقل · هتفضل داخل بالحساب بعد التغيير</div>
      </form>
    </div>
  </div>`;
  const show = (msg, ok) => { const el = $('#pe'); el.textContent = msg; el.style.color = ok ? 'var(--g)' : 'var(--r)'; };
  $('#pf').onsubmit = async e => {
    e.preventDefault();
    const cur = $('#cp').value, np = $('#np').value, n2 = $('#n2').value, btn = $('#pb');
    show('');
    if (np.length < PW_MIN) return show(`كلمة السر الجديدة قصيرة، لازم ${num(PW_MIN)} حروف على الأقل`);
    if (np !== n2) return show('كلمة السر الجديدة وتأكيدها مش زي بعض');
    if (np === cur) return show('كلمة السر الجديدة لازم تكون مختلفة عن الحالية');
    btn.disabled = true; btn.textContent = 'بيتحقق...';
    try {
      const r = await sb.auth.signInWithPassword({ email: u.email, password: cur });
      if (r.error) return show('كلمة السر الحالية غلط');
      const up = await sb.auth.updateUser({ password: np });
      if (up.error) return show(pwErr(up.error.message));
      $('#pf').reset();
      show('تم تغيير كلمة السر ✓ استخدم الجديدة في الدخول من المرة الجاية', true);
      toast('اتغيّرت كلمة السر ✓');
    } catch (err) {
      show(pwErr(err && err.message));
    } finally {
      btn.disabled = false; btn.textContent = 'حفظ كلمة السر الجديدة';
    }
  };
}

if (!window.__noBoot) boot();
