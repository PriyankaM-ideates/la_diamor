(function () {
  'use strict';
  var KEY = 'ld_cart_v1';
  var D = { products: [], settings: { freeShippingOver: 30, shippingFee: 3.8 } };
  var cart = read(), subs = [], drawer, veil, lastFocus;

  function slug(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function pence(n) { return Math.round((Number(n) || 0) * 100); }
  function money(p) { return '£' + (p / 100).toFixed(2); }
  function read() { try { var c = JSON.parse(localStorage.getItem(KEY)); return c && typeof c === 'object' ? c : {}; } catch (e) { return {}; } }
  function write() { try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch (e) {} }
  function product(id) { return D.products.filter(function (p) { return p.id === id; })[0]; }
  function lines() {
    return Object.keys(cart).map(function (id) {
      var p = product(id); return p && p.available !== false ? { p: p, qty: cart[id] } : null;
    }).filter(Boolean);
  }
  function totals() {
    var sub = 0, n = 0, free = pence(D.settings.freeShippingOver);
    lines().forEach(function (l) { sub += pence(l.p.price) * l.qty; n += l.qty; });
    var ship = n === 0 ? 0 : (sub >= free ? 0 : pence(D.settings.shippingFee));
    return { sub: sub, ship: ship, total: sub + ship, count: n, toFree: Math.max(0, free - sub) };
  }
  function shipNote() {
    var f = Number(D.settings.freeShippingOver), fee = Number(D.settings.shippingFee);
    return 'Free delivery on orders over £' + (f % 1 ? f.toFixed(2) : f) + '. Otherwise £' + fee.toFixed(2) + '.';
  }
  function change() { write(); render(); subs.forEach(function (f) { f(); }); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function build() {
    veil = el('div'); veil.id = 'veil'; veil.hidden = true;
    drawer = el('aside'); drawer.id = 'cart'; drawer.setAttribute('role', 'dialog'); drawer.setAttribute('aria-modal', 'true'); drawer.setAttribute('aria-labelledby', 'cart-title');
    drawer.innerHTML = '<header><h2 id="cart-title">Your basket</h2><button class="x" type="button" aria-label="Close basket">&times;</button></header><div class="lines"></div><div class="sum"></div>';
    document.body.appendChild(veil); document.body.appendChild(drawer);
    veil.addEventListener('click', close);
    drawer.querySelector('.x').addEventListener('click', close);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && drawer.classList.contains('open')) close(); });
    document.querySelectorAll('[data-cart-open]').forEach(function (b) { b.addEventListener('click', open); });
  }
  function open() { lastFocus = document.activeElement; veil.hidden = false; drawer.classList.add('open'); drawer.querySelector('.x').focus(); }
  function close() { veil.hidden = true; drawer.classList.remove('open'); if (lastFocus) lastFocus.focus(); }

  function render() {
    var t = totals();
    document.querySelectorAll('[data-cart-count]').forEach(function (b) { b.textContent = t.count; b.hidden = t.count === 0; });
    if (!drawer) return;
    var box = drawer.querySelector('.lines'), sum = drawer.querySelector('.sum'), ls = lines();
    box.textContent = ''; sum.textContent = '';
    if (!ls.length) { box.appendChild(el('p', 'empty', 'Your basket is empty.')); return; }
    ls.forEach(function (l) {
      var row = el('div', 'line'), img = el('img'), mid = el('div'), name = el('b', null, l.p.name), pr = el('small', null, money(pence(l.p.price)) + ' each');
      img.src = l.p.image || ''; img.alt = ''; img.width = 64; img.height = 64;
      var q = el('div', 'qty'), minus = el('button', null, '−'), n = el('span', null, String(l.qty)), plus = el('button', null, '+'), rm = el('button', 'rm', 'Remove');
      minus.type = plus.type = rm.type = 'button'; minus.setAttribute('aria-label', 'One less ' + l.p.name); plus.setAttribute('aria-label', 'One more ' + l.p.name);
      minus.onclick = function () { set(l.p.id, l.qty - 1); }; plus.onclick = function () { set(l.p.id, l.qty + 1); }; rm.onclick = function () { set(l.p.id, 0); };
      q.append(minus, n, plus, rm); mid.append(name, pr, q);
      row.append(img, mid, el('b', null, money(pence(l.p.price) * l.qty))); box.appendChild(row);
    });
    var r1 = el('div', 'row'); r1.append(el('span', null, 'Subtotal'), el('span', null, money(t.sub)));
    var r2 = el('div', 'row'); r2.append(el('span', null, 'Delivery'), el('span', null, t.ship ? money(t.ship) : 'Free'));
    var r3 = el('div', 'row t'); r3.append(el('span', null, 'Total'), el('span', null, money(t.total)));
    var hint = el('p', 'hint', t.toFree > 0 ? 'Add ' + money(t.toFree) + ' more for free delivery.' : 'You have free delivery.');
    var go = el('a', 'btn solid', 'Checkout'); go.href = 'checkout.html';
    sum.append(r1, r2, r3, hint, go);
  }
  function add(id, n) { set(id, (cart[id] || 0) + (n || 1)); open(); }
  function set(id, q) { q = Math.max(0, Math.min(99, parseInt(q, 10) || 0)); if (q) cart[id] = q; else delete cart[id]; change(); }
  function clear() { cart = {}; change(); }

  var ready = Promise.all([
    fetch('data/products.json').then(function (r) { return r.json(); }),
    fetch('data/settings.json').then(function (r) { return r.json(); })
  ]).then(function (res) {
    D.products = (res[0] || []).map(function (p) { p.id = p.id || slug(p.name); p.price = Number(p.price) || 0; return p; });
    var s = res[1] || {}; D.settings = { freeShippingOver: Number(s.freeShippingOver) || 30, shippingFee: isNaN(Number(s.shippingFee)) ? 3.8 : Number(s.shippingFee), whatsappNumber: String(s.whatsappNumber || '').replace(/\D/g, ''), orderEmail: s.orderEmail || '', formEndpoint: s.formEndpoint || '' };
    document.querySelectorAll('[data-ship-note]').forEach(function (n) { n.textContent = shipNote(); });
    if (D.settings.whatsappNumber) document.querySelectorAll('[data-wa]').forEach(function (a) { a.href = 'https://wa.me/' + D.settings.whatsappNumber + '?text=' + encodeURIComponent(a.dataset.wa); });
    render(); return D;
  }).catch(function () { render(); return D; });

  build(); render();
  window.LD = { ready: ready, data: D, add: add, set: set, clear: clear, lines: lines, totals: totals, money: money, pence: pence, onChange: function (f) { subs.push(f); }, qty: function (id) { return cart[id] || 0; } };
})();
