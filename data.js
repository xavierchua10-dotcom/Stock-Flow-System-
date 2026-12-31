// Shared data for every page. Saved on this device only.
const KEY = 'sfs-data-v1';
const SEED = {
  products: [
    {id:'CW', name:'Chicken wing 1kg', price:18},
    {id:'FB', name:'Fish ball 500g', price:12},
    {id:'FR', name:'Fries 2kg', price:12},
    {id:'NG', name:'Nuggets 1kg', price:16}
  ],
  batches: [
    {code:'CW-2703', product:'CW', expiry:'2027-03-31', qty:40, place:'A1'},
    {code:'FB-2702', product:'FB', expiry:'2027-02-28', qty:20, place:'B2'},
    {code:'FB-2706', product:'FB', expiry:'2027-06-30', qty:30, place:'B3'},
    {code:'FR-2705', product:'FR', expiry:'2027-05-31', qty:25, place:'C1'},
    {code:'NG-2704', product:'NG', expiry:'2027-04-30', qty:15, place:'C2'}
  ],
  customers: ['Kedai Ah Meng','Restoran Mei','Mini Market Siti'],
  suppliers: ['Ocean Frozen Supply','Farm Fresh Poultry'],
  orders: [
    {no:'SO-1001', customer:'Kedai Ah Meng', salesman:'Ben', status:'new', lines:[{product:'CW',qty:10},{product:'FB',qty:5},{product:'FR',qty:8}]}
  ],
  purchases: [], history: [], nextOrder: 1002, nextPurchase: 501
};

let db;
try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
db = db || structuredClone(SEED);

const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { alert('Could not save on this device.'); } };
// Reload saved data first, so another open tab is not overwritten
const refresh = () => { try { db = JSON.parse(localStorage.getItem(KEY)) || db; } catch (e) {} };
const resetData = () => { localStorage.removeItem(KEY); location.reload(); };

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today = () => new Date().toLocaleDateString('en-CA');
const nice = d => new Date(d + 'T00:00').toLocaleDateString('en-GB', {day:'numeric', month:'short', year:'numeric'});
const product = id => db.products.find(p => p.id === id);
const batch = code => db.batches.find(b => b.code === code);
const order = no => db.orders.find(o => o.no === no);
const rm = n => 'RM ' + n.toFixed(2);
function header(title, note) {
  $('top').innerHTML = (location.pathname.endsWith('index.html') || location.pathname.endsWith('/') ? '' : '<a href="index.html" aria-label="Back to home">&larr;</a>') +
    `<div><h1>${esc(title)}</h1>${note ? '<p>' + esc(note) + '</p>' : ''}</div>`;
}
function stepper(id, value, max) {
  return `<div class="stepper"><button type="button" class="step" data-step="${id}" data-d="-1" aria-label="One less">−</button>
    <input id="${id}" type="number" inputmode="numeric" min="0" ${max === undefined ? '' : 'max="' + max + '"'} step="1" value="${value}" aria-label="Quantity">
    <button type="button" class="step" data-step="${id}" data-d="1" aria-label="One more">+</button></div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-step]');
  if (!b) return;
  const input = $(b.dataset.step), max = input.max === '' ? Infinity : Number(input.max);
  input.value = Math.min(max, Math.max(0, Number(input.value || 0) + Number(b.dataset.d)));
  input.dispatchEvent(new Event('input'));
});
const options = list => list.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('');

function userName() { try { return localStorage.getItem('sfs-name') || 'Staff'; } catch (e) { return 'Staff'; } }
function log(ref, text) { db.history.unshift({at: new Date().toISOString(), who: userName(), ref, text}); }

// Stock not yet promised to an open order
function available(id, skipNo) {
  const stock = db.batches.filter(b => b.product === id && b.expiry >= today()).reduce((n, b) => n + b.qty, 0);
  const held = db.orders.filter(o => o.no !== skipNo && (o.status === 'new' || o.status === 'picked'))
    .flatMap(o => o.lines).filter(l => l.product === id).reduce((n, l) => n + l.qty, 0);
  return stock - held;
}

// Earliest expiry first
function allocate(o) {
  const held = {};
  db.orders.filter(x => x.no !== o.no && x.status === 'picked')
    .flatMap(x => x.picks).forEach(p => held[p.batch] = (held[p.batch] || 0) + p.qty);
  return o.lines.flatMap(l => {
    let need = l.qty;
    const picks = [];
    db.batches.filter(b => b.product === l.product && b.expiry >= today())
      .sort((a, b) => a.expiry.localeCompare(b.expiry))
      .forEach(b => {
        const take = Math.min(need, b.qty - (held[b.code] || 0));
        if (take > 0) { picks.push({product: l.product, batch: b.code, qty: take}); need -= take; }
      });
    return picks;
  });
}

// Side menu (only shown on wide screens)
const PAGES = [['index','Home'],['sales','Sales'],['picker','Picker'],['checker','Checker'],['invoice','Invoices'],['purchasing','Purchasing'],['receiving','Receiving'],['stock','Stock'],['history','History']];
const here = location.pathname.split('/').pop().replace('.html', '') || 'index';
const nav = document.createElement('nav');
nav.id = 'side';
nav.className = 'noprint';
nav.innerHTML = '<b>Stock Flow System</b>' + PAGES.map(([f, t]) => `<a href="${f}.html" ${f === here ? 'aria-current="page"' : ''}>${t}</a>`).join('');
document.body.prepend(nav);
const wide = matchMedia('(min-width: 1000px)');

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
