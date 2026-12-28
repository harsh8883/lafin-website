/* LA FIN website: menu, bag, cabinet, hour finder and the perfume pages.
   Prices, text and contact details live in store.js. */
(() => {
  "use strict";

  const S = window.LAFIN, G = window.LafinGlass, list = S.perfumes;
  const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const find = id => list.find(p => p.id === id);
  const rupees = n => "₹" + Number(n).toLocaleString("en-IN");
  const vars = p => `--juice:${p.colour.juice};--lit:${p.colour.lit};--deep:${p.colour.deep}`;
  const pic = (p, size = "") => `img/bottle-${p.image}${size}.webp`;
  const picForSize = (p, size, suffix = "-s") => size === 20 ? (p.image20 || `img/bottle-${p.image}-20.png`) : pic(p, suffix);
  const wa = text => `https://wa.me/${S.whatsapp}?text=${encodeURIComponent(text)}`;
  const hello = "Hello LA FIN, I have a question about your perfumes.";
  const use = (id, cls = "i") => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;

  /* Drawn once, used everywhere */
  document.body.insertAdjacentHTML("afterbegin", `<svg width="0" height="0" style="position:absolute" aria-hidden="true">
    <symbol id="lf" viewBox="173 14.5 170.5 160.5"><path fill="currentColor" d="M187 15.83L224.67 15.83L224.67 16.67C215.67 18 211 22 211 30.67L211 115.33L196 117.33L196 30.67C196 22 194 18 187 16.67ZM174.17 133.33C180.67 123.67 187.67 118 196.67 114.83C204 112.17 213.33 111.83 222.67 111.67C233.33 111.5 245 111.83 256.67 111.33C275 110.67 286 106.33 293.17 97.17C290 110.33 280.67 118.17 266.67 118.5C252.33 118.83 237.33 115.83 222.67 115.67C202 115.5 185.33 120.67 174.17 133.33ZM231.83 60.5L311.67 60.5L314.5 81.83C310.33 70 303.67 64.17 288.67 63.83L255.67 63.67L255.67 112.33L241 112.33L241 72.33C241 65.67 239 62.67 231.83 61.5ZM241 121.17L255.67 122.33L255.67 159.67C255.67 168.67 258.67 171.83 265.67 173L265.67 173.83L230.67 173.83L230.67 173C237.67 171.83 241 168.67 241 159.67Z"/><path class="star" fill="var(--star, currentColor)" d="M329.5 38.83C330.5 48.67 332.83 51 342.5 52C332.83 53 330.5 55.33 329.5 65.17C328.5 55.33 326.17 53 316.5 52C326.17 51 328.5 48.67 329.5 38.83Z"/></symbol>
    <symbol id="word" viewBox="26 185.8 421.5 51.6"><path fill="currentColor" fill-rule="evenodd" d="M26.25 187L33 187L33 233.25C45 233.25 57.5 233 68.5 231.75L67.75 236.5L26.25 236.5ZM102 236.5L132.25 186L135 186L166 236.5L158.25 236.5L148 220L115.75 220L105.75 236.5ZM117.75 216.75L146 216.75L131.75 194ZM260 187L301 187L301.5 191.75C295 190.5 285 190.25 266.75 190.25L266.75 209.5L295.25 209.5L295 212.75L266.75 212.75L266.75 236.5L260 236.5ZM343 187L349.75 187L349.75 236.5L343 236.5ZM394.75 186L443.5 226L443.5 187L447 187L447 237.25L398 197.5L398 236.5L394.75 236.5Z"/></symbol>
    <symbol id="i-wa" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></symbol>
    <symbol id="i-bag" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" d="M5 8.5h14l1 12H4zM8.5 11V7a3.5 3.5 0 017 0v4"/></symbol>
    <symbol id="i-track" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" d="M3 6.5h11v10H3zM14 10h3.6l3.4 3.6v2.9h-7zM7.5 18.5a2 2 0 110-4 2 2 0 010 4zm10 0a2 2 0 110-4 2 2 0 010 4z"/></symbol>
    <symbol id="i-menu" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M4 8.5h16M4 15.5h11"/></symbol>
    <symbol id="i-call" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" d="M5 4h4l1.6 4.4-2.3 1.7a12 12 0 005.6 5.6l1.7-2.3L20 15v4a1.6 1.6 0 01-1.7 1.6A15.6 15.6 0 013.4 5.7 1.6 1.6 0 015 4z"/></symbol>
    <symbol id="i-pin" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" d="M12 21s7-6.2 7-11.5A7 7 0 005 9.500C5 14.800 12 21 12 21zM12 12a2.500 2.500 0 100-5 2.500 2.500 0 000 5z"/></symbol>
    <symbol id="i-ig" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.700" d="M8 3.500h8A4.500 4.500 0 0120.500 8v8a4.500 4.500 0 01-4.500 4.500H8A4.500 4.500 0 013.500 16V8A4.500 4.500 0 018 3.500zM12 16a4 4 0 100-8 4 4 0 000 8zM17 7.100v.100"/></symbol>
    <symbol id="i-fb" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.700" stroke-linejoin="round" d="M14 21v-7h3l.6-3.500H14V8.300c0-1.100.5-1.900 2-1.900h1.700V3.300C17.300 3.200 16.300 3 15.200 3c-2.700 0-4.600 1.600-4.600 4.700v2.800H7.500V14h3.100v7z"/></symbol>
    <symbol id="i-yt" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.700" stroke-linejoin="round" d="M5 5.500h14A2.500 2.500 0 0121.500 8v8a2.500 2.500 0 01-2.500 2.500H5A2.500 2.500 0 012.500 16V8A2.500 2.500 0 015 5.500zM10 9l5 3-5 3z"/></symbol>
    <symbol id="i-gem" viewBox="0 0 48 48"><path d="M13 9h22l8 11-19 20L5 20zM5 20h38M13 9l5 11 6-11 6 11 5-11M18 20l6 20 6-20"/></symbol>
    <symbol id="i-mist" viewBox="0 0 48 48"><path d="M24 18a12.500 12.500 0 110 25 12.500 12.500 0 010-25zM19.500 18.500v-5h9v5M17.500 13.500h13M21 13.500V9h6v4.500M12.500 32c4-2.500 7 2.200 11.500 0s7.500-2 11.300-.2M31 11c3 0 5-1 6.500-3.200M38.500 9.500a3 3 0 100-6 3 3 0 000 6z"/></symbol>
    <symbol id="i-leaf" viewBox="0 0 48 48"><path d="M8 7c13 1 24 3 29.500 11.500 5 8 2.500 17.500-3 22.500-9 .8-18-1.500-22-9S9 15 8 7zM8 7c7 12.500 14 22 26.500 34"/></symbol>
  </svg>`);

  /* ---------- Sizes & Prices ---------- */
  const sizes = Array.isArray(S.sizes) && S.sizes.length ? S.sizes.map(Number) : [20, 50];
  const sizesText = sizes.map(s => `${s} ml`).join(" / ");
  const unitVal = (field, size) => field && typeof field === "object" ? (field[size] ?? null) : (size === 50 ? (field ?? null) : null);
  const unitPrice = (p, size) => unitVal(p.price, size) ?? unitVal(S.price, size);
  const unitMrp = (p, size) => unitVal(p.mrp, size) ?? unitVal(S.mrp, size);
  const liveStock = new Map(); // key "id::size" -> { stock, in_stock }
  const sizeState = (p, size) => {
    const live = liveStock.get(`${p.id}::${size}`);
    if (!live) return { inStock: !!p.inStock, stock: null };
    return { inStock: live.in_stock && live.stock > 0, stock: live.stock };
  };
  const anySizeInStock = p => sizes.some(s => sizeState(p, s).inStock);
  const pricedSizes = p => sizes.map(s => unitPrice(p, s)).filter(v => v != null && Number(v) > 0).map(Number);
  const bagKey = (id, size) => `${id}::${size}`;
  const parseKey = key => {
    const [id, rawSize] = String(key).split("::");
    const size = Number(rawSize);
    return { id, size: sizes.includes(size) ? size : (sizes.includes(50) ? 50 : sizes[0]) };
  };
  const price = p => {
    const vals = pricedSizes(p);
    if (!vals.length) return `<p class="price"><b>${sizesText}</b></p>`;
    const lo = Math.min(...vals), hi = Math.max(...vals);
    const label = lo === hi ? rupees(lo) : `From ${rupees(lo)}`;
    const oneSize = sizes.find(s => Number(unitPrice(p, s)) === lo);
    const mrpVal = lo === hi ? unitMrp(p, oneSize) : null;
    return `<p class="price"><b>${mrpVal ? `<s><span class="vh">MRP </span>${rupees(mrpVal)}</s>` : ""}${label}</b><span>${sizesText}</span></p>`;
  };
  const addButton = (p, cls) => {
    const avail = anySizeInStock(p);
    return `<button class="btn ${cls}" type="button" data-add="${p.id}" ${avail ? "" : "disabled"}>${avail ? "Add to bag" : "Sold out"}</button>`;
  };
  const stepper = (n, name, attr) => `<div class="qty" role="group" aria-label="Quantity of ${esc(name)}" ${attr}><button type="button" data-step="-1" aria-label="One less">−</button><output aria-live="polite">${n}</output><button type="button" data-step="1" aria-label="One more">+</button></div>`;

  /* ---------- Bag ---------- */
  const KEY = "lafin-bag";
  const normalizeBag = raw => {
    const next = {};
    if (!raw || typeof raw !== "object") return next;
    for (const [k, qty] of Object.entries(raw)) {
      const n = Number(qty);
      if (!(n > 0)) continue;
      const { id, size } = parseKey(k);
      if (!find(id)) continue;
      const nk = bagKey(id, size);
      next[nk] = Math.min((next[nk] || 0) + n, 20);
    }
    return next;
  };
  let bag = {};
  try { bag = normalizeBag(JSON.parse(localStorage.getItem(KEY)) || {}); } catch { bag = {}; }
  const count = () => Object.values(bag).reduce((a, b) => a + b, 0);
  const saveBag = () => {
    try { localStorage.setItem(KEY, JSON.stringify(bag)); } catch { /* private window: the bag lasts until the page closes */ }
  };
  const setBag = (key, n) => {
    if (n > 0) bag[key] = Math.min(n, 20); else delete bag[key];
    saveBag();
    drawBag();
  };

  const PAYMENT_LABELS = {
    upi: "UPI (GPay / PhonePe / Paytm)"
  };

  function order(extra = {}) {
    const rows = Object.entries(bag).map(([k, n]) => {
      const { id, size } = parseKey(k), p = find(id), pr = unitPrice(p, size);
      return `- ${p.name}, ${size} ml x ${n}${pr ? ` (${rupees(pr * n)})` : ""}`;
    });
    const priced = Object.keys(bag).every(k => { const { id, size } = parseKey(k); return !!unitPrice(find(id), size); });
    const total = Object.entries(bag).reduce((a, [k, n]) => { const { id, size } = parseKey(k); return a + (unitPrice(find(id), size) || 0) * n; }, 0);
    const payLabel = extra.payment ? (PAYMENT_LABELS[extra.payment] || extra.payment) : "";
    const lines = [
      extra.code ? `Hello LA FIN, I placed order ${extra.code}:` : "Hello LA FIN, I would like to order:",
      ...rows,
      priced ? `Total: ${rupees(total)}` : "Please tell me the price and delivery time.",
      payLabel ? `Payment method: ${payLabel}` : null,
      "",
      `My name: ${extra.name || ""}`,
      extra.phone ? `Phone: ${extra.phone}` : null,
      `Delivery address with PIN code: ${extra.address ? `${extra.address}${extra.pin ? `, PIN ${extra.pin}` : ""}` : ""}`,
      extra.notes ? `Note: ${extra.notes}` : null
    ].filter(v => v !== null);
    return { text: lines.join("\n"), priced, total };
  }
  const draft = { name: "", phone: "", address: "", pin: "", notes: "", payment: "upi" };
  const authDraft = { mode: "register", name: "", email: "", password: "", phone: "" };
  let currentCustomer = null;
  let customerChecked = false;
  let lastOrder = null;
  let backendOnline = location.protocol !== "file:";

  const dialogs = document.createElement("div");
  dialogs.innerHTML = `
    <dialog class="sheet glass" id="bag" aria-labelledby="bag-title">
      <div class="sheet__top"><h2 id="bag-title">Your bag</h2><button class="x" type="button" data-close aria-label="Close bag"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div>
      <div class="sheet__body" data-bag></div>
      <div class="sheet__foot" data-bagfoot></div>
    </dialog>
    <dialog class="picker glass" id="size-picker" aria-labelledby="size-title">
      <div data-size-body></div>
    </dialog>
    <dialog class="picker glass" id="upi-pay" aria-labelledby="upi-title">
      <div data-upi-body></div>
    </dialog>
    <dialog class="sheet sheet--left glass" id="menu" aria-labelledby="menu-title">
      <div class="sheet__top"><h2 id="menu-title">Perfumes</h2><button class="x" type="button" data-close aria-label="Close menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div>
      <div class="sheet__body">
        <div class="pick" style="margin-top:4px">${list.map(p => `<a href="${p.id}.html" style="${vars(p)}"><span class="line__pic"><img src="${pic(p, "-s")}" alt="" width="200" height="345"></span><span><b>${esc(p.name)}</b><span>${esc(p.when)}</span></span></a>`).join("")}</div>
        <div class="menu__more">
          <a href="track.html">Track my order</a>
          <a href="index.html#hour" data-close>Find your hour</a>
          <a href="index.html#bottle" data-close>The bottle</a>
          <a href="index.html#contact" data-close>Contact</a>
          <a data-wa href="#">${use("i-wa")}Message us on WhatsApp</a>
        </div>
      </div>
    </dialog>`;
  document.body.append(dialogs);
  const bagBox = $("#bag"), sizeBox = $("#size-picker"), upiBox = $("#upi-pay"), menuBox = $("#menu");
  const open = d => { if (!d.open) d.showModal ? d.showModal() : d.setAttribute("open", ""); };
  let pendingAdd = null;

  function openUpiModal(ord) {
    const amount = ord.total_amount;
    const upiId = (S.upiId || "").trim();
    const upiName = (S.upiName || S.name || "LA FIN Perfume").trim();
    const qrImg = (S.upiQrImage || "").trim();
    const upiLink = upiId
      ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(upiName)}${amount ? `&am=${encodeURIComponent(amount)}` : ""}&cu=INR&tn=${encodeURIComponent(`LA FIN ${ord.order_code}`)}`
      : "";
    const qrSection = qrImg
      ? `<div class="upi-qr"><img src="${esc(qrImg)}" alt="UPI payment QR code for ${esc(upiName)}"></div>`
      : (upiId
        ? `<div class="upi-qr upi-qr--text"><p>Scan with any UPI app or tap below to pay directly:</p><strong class="upi-id">${esc(upiId)}</strong></div>`
        : `<div class="upi-qr upi-qr--setup"><p><strong>UPI QR code not set yet.</strong></p><p>Add your real <code>upiId</code> or QR image (<code>upiQrImage</code>) in <code>js/store.js</code>.</p></div>`);

    const itemsSummary = (ord.items || []).map(it =>
      `<li><span>${esc(it.name)} · ${esc(it.size)} ml × ${esc(it.qty)}</span><b>${it.lineTotal !== null && it.lineTotal !== undefined ? rupees(it.lineTotal) : "TBD"}</b></li>`
    ).join("");

    const body = $("[data-upi-body]", upiBox);
    body.innerHTML = `
      <div class="picker__top picker__top--plain">
        <div class="picker__head">
          <h2 id="upi-title">Pay via UPI</h2>
          <p>Order <b>${esc(ord.order_code)}</b> saved successfully</p>
        </div>
        <button class="x" type="button" data-close aria-label="Close payment window"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button>
      </div>
      <div class="picker__body upi-body">
        ${amount !== null && amount !== undefined ? `<div class="upi-amount"><span>Amount to pay</span><b>${rupees(amount)}</b></div>` : ""}
        ${qrSection}
        ${upiId ? `<div class="upi-actions"><a class="btn btn--ink btn--wide" href="${esc(upiLink)}">Open UPI App (GPay / PhonePe / Paytm)</a><button type="button" class="btn btn--line btn--wide" data-copy-upi="${esc(upiId)}">Copy UPI ID: ${esc(upiId)}</button></div>` : ""}
        <ul class="upi-items">${itemsSummary}</ul>
        <form class="checkout" id="utr-form" data-code="${esc(ord.order_code)}" novalidate>
          <div class="checkout__err" data-utr-err role="alert" hidden></div>
          <div class="upi-ok" data-utr-ok role="status" hidden></div>
          <label class="upi-label">
            <span>Already paid? Enter UPI Transaction ID / UTR</span>
            <input type="text" name="utr" placeholder="12-digit UTR / Ref No." maxlength="32" required>
          </label>
          <button type="submit" class="btn btn--ink btn--wide" data-submit-utr>Confirm payment reference</button>
        </form>
        <a class="btn btn--line btn--wide" href="pay.html?code=${encodeURIComponent(ord.order_code)}">Open full QR payment page</a>
        <a class="btn btn--line btn--wide" href="track.html?code=${encodeURIComponent(ord.order_code)}">Track my order &amp; product status</a>
      </div>`;
    if (bagBox.open) bagBox.close();
    open(upiBox);
  }

  const sizeBottleImg = (p, size) => `<span class="size-opt__vis size-opt__vis--${size}" aria-hidden="true"><img src="${picForSize(p, size)}" alt="" decoding="async"></span>`;

  function openSizePicker(id, qty, sourceBtn) {
    const p = find(id);
    if (!p || !p.inStock) return;
    pendingAdd = { id, sourceBtn };
    sizeBox.style.cssText = vars(p);
    const body = $("[data-size-body]", sizeBox);
    body.innerHTML = `
      <div class="picker__top">
        <div class="line__pic"><img src="${pic(p, "-s")}" alt="" width="200" height="345"></div>
        <div class="picker__head">
          <h2 id="size-title">${esc(p.name)}</h2>
          <p>${esc(p.when)}</p>
        </div>
        <button class="x" type="button" data-close aria-label="Close size selection"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button>
      </div>
      <div class="picker__body">
        <p class="picker__label">Choose a size to add to your bag</p>
        <div class="size-grid" role="group" aria-label="Choose bottle size for ${esc(p.name)}">
          ${sizes.map(s => {
            const pr = unitPrice(p, s), mrp = unitMrp(p, s), st = sizeState(p, s);
            const priceHtml = pr
              ? `<span class="size-opt__price">${mrp ? `<s><span class="vh">MRP </span>${rupees(mrp)}</s>` : ""}${rupees(pr)}</span>`
              : `<span class="size-opt__price size-opt__price--soft">Price on WhatsApp</span>`;
            const stockNote = !st.inStock
              ? `<span class="size-opt__stock size-opt__stock--out">Sold out</span>`
              : (st.stock !== null && st.stock <= 5 ? `<span class="size-opt__stock size-opt__stock--low">Only ${st.stock} left</span>` : "");
            return `<button class="size-opt" type="button" data-size="${s}" data-for="${esc(p.id)}" ${st.inStock ? "" : "disabled"}>
              ${sizeBottleImg(p, s)}
              <b>${s}&nbsp;ml</b>
              ${priceHtml}
              ${stockNote}
              <span class="size-opt__cta">${st.inStock ? "Add" : "Sold out"}</span>
            </button>`;
          }).join("")}
        </div>
        <div class="picker__qty">
          <span>Quantity</span>
          ${stepper(clamp(qty || 1, 1, 20), p.name, "data-pick-size")}
        </div>
      </div>`;
    if (bagBox.open) bagBox.close();
    open(sizeBox);
    $("[data-size]", sizeBox)?.focus();
  }

  function drawBag() {
    const n = count();
    $$(".count").forEach(c => { if (c.textContent !== String(n)) { c.textContent = n; c.classList.remove("pop"); void c.offsetWidth; if (n) c.classList.add("pop"); } });
    $$("[data-openbag]").forEach(b => b.setAttribute("aria-label", `Open bag, ${n} ${n === 1 ? "perfume" : "perfumes"}`));
    const box = $("[data-bag]"), foot = $("[data-bagfoot]");
    if (!n) {
      const done = lastOrder
        ? `<div class="order-done" role="status"><strong>Order placed: ${esc(lastOrder.code)}</strong><p>Payment: UPI. Pay with QR code or check live order status anytime.</p><div class="order-done__btns"><button type="button" class="btn btn--ink btn--wide" data-reopen-upi>Show UPI QR code</button><a class="btn btn--line btn--wide" href="track.html?code=${encodeURIComponent(lastOrder.code)}">Track my order</a></div></div>`
        : "";
      box.innerHTML = `${done}<p>${lastOrder ? "Add more perfumes anytime." : "Nothing here yet. Pick one to start."}</p><div class="pick">${list.filter(p => anySizeInStock(p)).map(p => `<button type="button" data-add="${p.id}" style="${vars(p)}"><span class="line__pic"><img src="${pic(p, "-s")}" alt="" width="200" height="345"></span><span><b>${esc(p.name)}</b><span>${esc(p.when)}</span></span><span>Add</span></button>`).join("")}</div>`;
      foot.hidden = true; return;
    }
    box.innerHTML = Object.entries(bag).map(([k, q]) => {
      const { id, size } = parseKey(k), p = find(id), pr = unitPrice(p, size);
      return `<div class="line" style="${vars(p)}"><div class="line__pic"><img src="${picForSize(p, size)}" alt="" width="200" height="345"></div><div><h3>${esc(p.name)}</h3><p>${size} ml. ${esc(p.when)}</p></div>${pr ? `<p class="price"><b>${rupees(pr * q)}</b></p>` : "<span></span>"}${stepper(q, `${p.name} ${size} ml`, `data-line="${k}"`)}<button class="line__off" type="button" data-off="${k}">Remove</button></div>`;
    }).join("");
    const o = order();
    foot.hidden = false;
    if (backendOnline && !currentCustomer) {
      const isReg = authDraft.mode !== "login";
      foot.innerHTML = `
        ${o.priced ? `<div class="total"><span>Total</span><span>${rupees(o.total)}</span></div>` : ""}
        <div class="bag-auth">
          <div class="bag-auth__tabs" role="tablist" aria-label="Customer account">
            <button type="button" role="tab" class="bag-auth__tab${isReg ? " is-active" : ""}" data-auth-mode="register" aria-selected="${isReg}">Create account</button>
            <button type="button" role="tab" class="bag-auth__tab${!isReg ? " is-active" : ""}" data-auth-mode="login" aria-selected="${!isReg}">Sign in</button>
          </div>
          <p class="bag-auth__note">${isReg ? "Create your account carefully with your Gmail, 10-digit mobile, and a strong password." : "Sign in to continue to delivery details."}</p>
          <form class="checkout" id="bag-auth-form" novalidate>
            <div class="checkout__err" data-auth-err role="alert" hidden></div>
            ${isReg ? `<input type="text" name="auth_name" placeholder="Full name" autocomplete="name" value="${esc(authDraft.name)}" required>` : ""}
            <input type="email" name="auth_email" placeholder="${isReg ? "Gmail address (e.g. name@gmail.com)" : "Email address"}" autocomplete="email" value="${esc(authDraft.email)}" required>
            ${isReg ? `<input type="tel" name="auth_phone" placeholder="10-digit mobile number" inputmode="numeric" maxlength="10" autocomplete="tel-national" value="${esc(authDraft.phone)}" required>` : ""}
            <div class="bag-pw">
              <input type="password" name="auth_password" placeholder="${isReg ? "Create strong password" : "Password"}" autocomplete="${isReg ? "new-password" : "current-password"}" value="${esc(authDraft.password)}" required>
              <button type="button" data-toggle-bag-pw aria-label="Show password">Show</button>
            </div>
            ${isReg ? `<ul class="pw-rules" data-pw-rules aria-label="Password requirements">
              <li data-rule="len" class="${authDraft.password.length >= 8 ? "is-ok" : ""}">8+ characters</li>
              <li data-rule="up" class="${/[A-Z]/.test(authDraft.password) ? "is-ok" : ""}">Uppercase (A-Z)</li>
              <li data-rule="low" class="${/[a-z]/.test(authDraft.password) ? "is-ok" : ""}">Lowercase (a-z)</li>
              <li data-rule="num" class="${/\d/.test(authDraft.password) ? "is-ok" : ""}">Number (0-9)</li>
              <li data-rule="sym" class="${/[^A-Za-z0-9\s]/.test(authDraft.password) ? "is-ok" : ""}">Symbol (!@#$%)</li>
            </ul>` : ""}
            <button class="btn btn--ink btn--wide" type="submit" data-submit-auth>${isReg ? "Create account &amp; continue" : "Sign in &amp; continue"}</button>
          </form>
        </div>`;
      return;
    }
    foot.innerHTML = `
      ${o.priced ? `<div class="total"><span>Total</span><span>${rupees(o.total)}</span></div>` : ""}
      ${currentCustomer ? `<div class="bag-user"><span>Signed in as <b>${esc(currentCustomer.email)}</b></span><span class="bag-user__links"><a href="track.html">My orders</a><button type="button" data-customer-logout>Sign out</button></span></div>` : ""}
      <form class="checkout" id="checkout-form" novalidate>
        <div class="checkout__err" data-checkout-err role="alert" hidden></div>
        <div class="checkout__row">
          <input type="text" name="name" placeholder="Your name" autocomplete="name" value="${esc(draft.name)}" required>
          <input type="tel" name="phone" placeholder="Phone / WhatsApp" autocomplete="tel" value="${esc(draft.phone)}" required>
        </div>
        <input type="text" name="address" placeholder="Delivery address" autocomplete="street-address" value="${esc(draft.address)}" required>
        <div class="checkout__row">
          <input type="text" name="pin" placeholder="PIN code" inputmode="numeric" autocomplete="postal-code" value="${esc(draft.pin)}" required>
          <input type="text" name="notes" placeholder="Note (optional)" value="${esc(draft.notes)}">
        </div>
        <fieldset class="pay-pick">
          <legend>Payment method</legend>
          <div class="pay-opt is-on pay-opt--single">
            <b>UPI</b>
            <span>GPay / PhonePe / Paytm</span>
          </div>
          <p class="pay-note">${S.upiId ? `UPI ID: <b>${esc(S.upiId)}</b> — QR code opens right after you place your order.` : "The UPI QR payment window opens right after you place your order."}</p>
        </fieldset>
        <button class="btn btn--ink btn--wide" type="submit" data-submit-order>Place order &amp; show QR code</button>
      </form>
      <p>No WhatsApp redirect needed — track your order and delivery status on the site.</p>`;
  }

  /* ---------- Top bar ---------- */
  const home = document.body.dataset.page === "home";
  $("#site-top").outerHTML = `${S.announcement ? `<div class="notice">${esc(S.announcement)}</div>` : ""}
    <header class="bar glass" data-tone="light">
      <nav class="bar__links" aria-label="Main">
        <button type="button" data-openmenu aria-haspopup="dialog">Perfumes</button>
        <a href="${home ? "" : "index.html"}#hour">Find your hour</a>
        <a href="${home ? "" : "index.html"}#bottle">The bottle</a>
        <a href="${home ? "" : "index.html"}#contact">Contact</a>
      </nav>
      <button class="bar__menu" type="button" data-openmenu aria-haspopup="dialog" aria-label="Open menu" style="border:0;background:none;min-height:44px;align-items:center;border-radius:12px;padding:0 13px">${use("i-menu")}</button>
      <a class="bar__logo" href="${home ? "#top" : "index.html"}" aria-label="LA FIN Perfume, home"><svg class="lf" aria-hidden="true"><use href="#lf"/></svg><svg class="word" aria-hidden="true"><use href="#word"/></svg></a>
      <div class="bar__side">
        <a href="track.html" aria-label="Track your order" title="Track order">${use("i-track")}</a>
        <button type="button" data-openbag aria-haspopup="dialog">${use("i-bag")}<span class="t">Bag</span><span class="count">0</span></button>
      </div>
    </header>`;
  document.body.classList.toggle("has-notice", !!S.announcement);
  const bar = $(".bar");
  G?.lens(bar, { radius: 20, rim: 18, power: 22, blur: 9 });

  // The bar takes dark or light text from whatever is behind it.
  const stages = new Map();
  function toneBar() {
    let tone = "light";
    for (const el of $$(".stage, main > section[data-tone], .foot")) {
      const r = el.getBoundingClientRect();
      if (r.top <= 45 && r.bottom > 45) { tone = stages.has(el) ? stages.get(el) : el.dataset.tone || "light"; break; }
    }
    if (bar.dataset.tone !== tone) bar.dataset.tone = tone;
  }
  addEventListener("scroll", toneBar, { passive: true });
  const barFoot = () => bar.getBoundingClientRect().bottom + 12;

  /* ---------- Photo stages ---------- */
  const colours = (el, c) => { el.style.setProperty("--juice", c.juice); el.style.setProperty("--lit", c.lit); el.style.setProperty("--deep", c.deep); };
  const stone = { juice: "#f3e6cd", lit: "#fffaf0", deep: "#8a6a45", mix: 0.5, tone: "light" };
  const night = { juice: "#2c1007", lit: "#b4703a", deep: "#160603", mix: 0.56, tone: "dark" };
  const scene = p => ({ kind: "scene", photo: p.image, matte: "scene", text: p.big, colour: p.colour });

  const card = (p, i, link) => `<article class="card${link ? "" : " is-on"}" data-scene="${i}" data-id="${p.id}">
      <div class="card__top"><${link ? "h2" : "h1"} ${link ? "" : 'style="font-size:clamp(2.1rem,3vw,2.85rem)"'}>${esc(p.name)}</${link ? "h2" : "h1"}>${price(p)}</div>
      <p class="card__text">${esc(p.text)}</p>
      <div class="card__row" style="flex-wrap:nowrap">${stepper(1, p.name, "data-pick")}${addButton(p, p.colour.tone === "dark" ? "btn--label" : "btn--ink")}</div>
      ${link || !pricedSizes(p).length ? `<p class="card__end">${link ? `<a class="link" href="${p.id}.html">See it up close</a>` : `<span class="card__when">${esc(p.when)}</span>`}${pricedSizes(p).length ? "" : "<span>Price on WhatsApp</span>"}</p>` : ""}
    </article>`;

  // Without WebGL the photos simply cross-fade.
  function plainStage(root, scenes) {
    root.classList.add("no-glass");
    const pin = $(".stage__pin", root), canvas = $("canvas", root);
    const shots = scenes.map(s => {
      const im = new Image(); im.className = "stage__shot"; im.alt = ""; im.loading = "lazy";
      const set = () => { im.src = `img/${s.photo}-${innerWidth / innerHeight < 1.12 ? "tall" : "wide"}.webp`; }; set(); addEventListener("resize", set);
      canvas.before(im); return im;
    });
    return p => shots.forEach((im, i) => im.classList.toggle("is-on", i === Math.round(p)));
  }

  function mainStage(root) {
    const slab = $(".slab", root), hours = $(".hours", root), many = home;
    const scenes = many ? [{ kind: "hero", photo: "hero", matte: "hero", text: ["LA FIN"], colour: stone }, ...list.map(scene)] : [scene(find(document.body.dataset.id))];
    if (many) {
      slab.insertAdjacentHTML("beforeend", list.map((p, i) => card(p, i + 1, true)).join(""));
      root.style.setProperty("--steps", list.length);
      hours.innerHTML = list.map((p, i) => `<button type="button" data-go="${i + 1}" aria-label="${esc(p.wear)}: ${esc(p.name)}">${esc(p.wear)}</button>`).join("");
      const marks = list.map((p, i) => `<span class="stage__mark" id="${p.id}" style="top:calc((100% - 100lvh) * ${(i + 1) / list.length});scroll-margin-top:-96px"></span>`).join("");
      root.insertAdjacentHTML("afterbegin", marks);
    } else slab.innerHTML = card(find(document.body.dataset.id), 0, false);
    const cards = $$(".card", slab), last = scenes.length - 1;
    let shown = -1, swap = null;
    const frame = p => {
      const at = Math.round(p);
      cards.forEach((c, i) => {
        const far = p - i, o = last ? 1 - smooth(0.17, 0.4, Math.abs(far)) : 1, on = o > 0.02;
        if (c.classList.contains("is-on") !== on) c.classList.toggle("is-on", on);
        if (on) { c.style.opacity = o; c.style.transform = calm.matches || !last ? "" : `translateY(${(-far * 34).toFixed(1)}px)`; c.style.pointerEvents = o > 0.5 ? "" : "none"; }
      });
      if (hours) hours.classList.toggle("is-off", p < 0.45);
      if (hours) hours.style.setProperty("--at", p < 1 ? (p * 0.05).toFixed(4) : (0.05 + (p - 1) / Math.max(1, last - 1) * 0.95).toFixed(4));
      if (at !== shown) {
        shown = at; const c = scenes[at].colour;
        slab.dataset.tone = c.tone; colours(root, c); stages.set(root, c.tone);
        if (hours) { hours.dataset.tone = c.tone; $$("button", hours).forEach((b, i) => i + 1 === at ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current")); }
        swap?.(at); toneBar();
      }
    };
    const travel = () => root.offsetHeight - $(".stage__pin", root).offsetHeight;
    const start = root.getBoundingClientRect().top + scrollY;
    frame(last ? clamp((scrollY - start) / Math.max(1, travel()), 0, 1) * last : 0);
    const plain = () => {
      swap = plainStage(root, scenes); swap(shown);
      const go = () => frame(last ? clamp(-root.getBoundingClientRect().top / Math.max(1, travel()), 0, 1) * last : 0);
      addEventListener("scroll", go, { passive: true }); go();
    };
    if (!G || !new G.GlassStage(root, { scenes, top: barFoot, onframe: frame, onfail: plain }).start()) plain();
    window.lafinGo = i => scrollTo({ top: root.getBoundingClientRect().top + scrollY + travel() * i / Math.max(1, last), behavior: calm.matches ? "auto" : "smooth" });
  }

  const phoneLinks = () => S.phones.map(n => `<a href="tel:${n.replace(/[^+\d]/g, "")}">${esc(n)}</a>`).join("");
  const social = () => [["instagram", "i-ig", "Instagram"], ["facebook", "i-fb", "Facebook"], ["youtube", "i-yt", "YouTube"]].filter(([k]) => S[k]).map(([k, i, n]) => `<a href="${esc(S[k])}" target="_blank" rel="noopener" aria-label="${n}">${use(i)}</a>`).join("");
  const map = () => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(S.address.join(" "))}`;
  const footer = () => `<div class="foot__cols"><div>${list.map(p => `<a href="${p.id}.html">${esc(p.name)}</a>`).join("")}</div><div>${phoneLinks()}<a data-wa href="#">Order on WhatsApp</a><a href="${map()}" target="_blank" rel="noopener">Directions in Rajkot</a></div></div><div class="foot__end"><span>GST ${esc(S.gst)}</span><span class="foot__social">${social()}</span><span>© ${new Date().getFullYear()} LA FIN Perfume</span></div>`;

  function endStage(root) {
    $("[data-foot]", root).innerHTML = footer();
    stages.set(root, "dark"); colours(root, night);
    const scenes = [{ kind: "hero", photo: "hero", late: "night", matte: "hero", text: ["LA FIN"], colour: night }];
    if (!G) { root.classList.add("no-glass"); return; }
    let begun = false;
    new IntersectionObserver((e, io) => {
      if (!e[0].isIntersecting || begun) return; begun = true; io.disconnect();
      if (!new G.GlassStage(root, { scenes, top: barFoot, sunset: true }).start()) root.classList.add("no-glass");
    }, { rootMargin: "120% 0px" }).observe(root);
  }

  /* ---------- Cabinet ---------- */
  function cabinet(ul, items) {
    ul.style.setProperty("--n", items.length); ul.dataset.n = items.length;
    ul.innerHTML = items.map(p => `<li data-cell style="${vars(p)}">
      <a class="cell" href="${p.id}.html" tabindex="-1" aria-hidden="true" data-bottle="${pic(p)}" data-juice="${p.colour.juice}" data-lit="${p.colour.lit}" data-deep="${p.colour.deep}">
        <img src="${pic(p)}" width="680" height="1173" loading="lazy" alt=""><canvas aria-hidden="true"></canvas></a>
      <div class="tag"><div><h3><a href="${p.id}.html">${esc(p.name)}</a></h3><p class="tag__wear">${esc(p.when)}</p>${pricedSizes(p).length ? "" : `<p class="tag__wear">Price on WhatsApp</p>`}</div>${pricedSizes(p).length ? price(p) : ""}${addButton(p, "btn--ink")}</div></li>`).join("");
    if (!G) return;
    let begun = false;
    new IntersectionObserver((e, io) => { if (e[0].isIntersecting && !begun) { begun = true; io.disconnect(); new G.GlassDoors($$(".cell", ul)).start(); } }, { rootMargin: "60% 0px" }).observe(ul);
  }

  /* ---------- Find your hour ---------- */
  const SKY = [[5, "#86b6c8", "#f5cdb4"], [7.5, "#86c8d8", "#f3efdc"], [11, "#7cc4db", "#fbf3d6"], [12.5, "#b5dbe3", "#fff3d2"], [13.7, "#f0dcb4", "#fff0c8"], [15, "#efbd68", "#ffe8b2"], [16.8, "#ea9a4c", "#ffd18a"], [17.35, "#dc8450", "#f6bb86"], [17.95, "#7d3c5f", "#a8465c"], [18.8, "#4c2a6c", "#8d3862"], [19.8, "#33205c", "#6e2c5c"], [21, "#1f1030", "#54213a"], [24, "#120808", "#3b170c"], [27.5, "#101425", "#3a2330"], [29, "#86b6c8", "#f5cdb4"]];
  const mix = (a, b, t) => "#" + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");
  function hourFinder(root) {
    const range = $("input", root), dial = $(".dial", root), time = $(".dial__time", root), say = $(".answer", root), parts = $(".dial__parts", root);
    const A = +range.min, Z = +range.max, part = m => { let h = m / 60; if (h < 5) h += 24; return list.find(p => h >= p.hours[0] && h < p.hours[1]) || list[list.length - 1]; };
    const y = t => (1 - 2 * t) ** 2;
    parts.innerHTML = list.map(p => { const t = clamp(((p.hours[0] + p.hours[1]) / 2 * 60 - A) / (Z - A), 0.06, 0.94); return `<span data-p="${p.id}" style="left:${t * 100}%;top:${y(t) * 100}%">${esc(p.wear)}</span>`; }).join("");
    say.innerHTML = `<div class="answer__say"><h3></h3></div><div class="answer__pics">${list.map(p => `<img src="${pic(p)}" data-p="${p.id}" width="680" height="1173" loading="lazy" alt="">`).join("")}</div><div class="answer__do"></div>`;
    let now = null;
    const draw = () => {
      const m = +range.value, t = (m - A) / (Z - A), h = m / 60, p = part(m);
      const hh = Math.floor(h) % 24, label = `${hh % 12 || 12}:${String(m % 60).padStart(2, "0")} ${hh < 12 ? "am" : "pm"}`;
      dial.style.setProperty("--t", t); dial.style.setProperty("--y", y(t)); time.textContent = label;
      range.setAttribute("aria-valuetext", `${label}, ${p.name}`);
      let i = SKY.findIndex(s => s[0] > h); if (i < 1) i = SKY.length - 1;
      const [a, b] = [SKY[i - 1], SKY[i]], k = (h - a[0]) / (b[0] - a[0]);
      root.style.setProperty("--sky-a", mix(a[1], b[1], k)); root.style.setProperty("--sky-b", mix(a[2], b[2], k));
      const tone = h > 17.75 && h < 28.4 ? "dark" : "light"; if (root.dataset.tone !== tone) { root.dataset.tone = tone; toneBar(); }
      if (p !== now) {
        now = p; colours(root, p.colour);
        $("h3", say).textContent = p.name;
        $(".answer__do", say).innerHTML = `<p>${esc(p.text)}</p>${addButton(p, tone === "dark" ? "btn--label" : "btn--ink")}<a class="link" href="${p.id}.html">See it up close</a>`;
        $$("[data-p]", root).forEach(e => e.classList.toggle("is-on", e.dataset.p === p.id));
      }
      const b2 = $(".answer__do .btn", say); b2.classList.toggle("btn--label", tone === "dark"); b2.classList.toggle("btn--ink", tone !== "dark");
    };
    const d = new Date(); let m = d.getHours() * 60 + d.getMinutes(); if (m < A) m += 1440;
    range.value = clamp(Math.round(m / 10) * 10, A, Z);
    range.addEventListener("input", draw); draw();
  }

  /* ---------- Small pieces ---------- */
  $$("[data-claims]").forEach(ul => { ul.innerHTML = [["i-gem", "Premium fragrances", "Four perfumes, each with its own character."], ["i-mist", "Long lasting", "Made to stay on through your part of the day."], ["i-leaf", "IFRA compliant", "Within the safety standards of the International Fragrance Association."]].map(([i, b, t]) => `<li><svg aria-hidden="true"><use href="#${i}"/></svg><div><b>${b}</b><span>${t}</span></div></li>`).join(""); });
  $$("[data-label]").forEach(el => { el.innerHTML = `<svg class="lf" role="img" aria-label="LA FIN"><use href="#lf"/></svg><svg class="word" aria-hidden="true"><use href="#word"/></svg><p class="label__where">${S.address.map(esc).join("<br>")}</p><p class="label__phones">${phoneLinks()}</p><a class="link" href="${map()}" target="_blank" rel="noopener">Get directions</a><small>GST ${esc(S.gst)}</small>`; });
  $$("[data-tel]").forEach(a => { a.href = `tel:${S.phones[0].replace(/[^+\d]/g, "")}`; a.textContent = `Call ${S.phones[0]}`; });

  /* ---------- Perfume page ---------- */
  function loupe(el, p) {
    const img = $("img", el), lens = $(".loupe__glass", el), Z = 2.5;
    lens.style.backgroundImage = `url("${pic(p, "-l")}")`;
    const at = (x, y) => {
      const w = img.clientWidth, h = img.clientHeight, r = lens.offsetWidth / 2;
      x = clamp(x, -r * 0.2, w + r * 0.2); y = clamp(y, 0, h);
      lens.style.transform = `translate(${x}px, ${y}px)`;
      lens.style.backgroundSize = `${w * Z}px ${h * Z}px`;
      lens.style.backgroundPosition = `${r - x * Z}px ${r - y * Z}px`;
    };
    const rest = () => at(img.clientWidth * 0.76, img.clientHeight * 0.17);
    const move = e => { const b = img.getBoundingClientRect(); at(e.clientX - b.left, e.clientY - b.top - (e.pointerType === "touch" ? 70 : 0)); };
    el.addEventListener("pointermove", move); el.addEventListener("pointerdown", move);
    new ResizeObserver(rest).observe(img);
  }

  function perfumePage(p) {
    const up = $(".up"), dark = p.colour.tone === "dark", n = p.notes || {}, any = n.top || n.heart || n.base;
    colours(document.body, p.colour); up.dataset.tone = p.colour.tone;
    $("[data-close-up]").innerHTML = `
      <div class="loupe"><img src="${pic(p)}" width="680" height="1173" alt="${esc(p.name)} perfume bottle with gold cap and cream label"><span class="loupe__glass" aria-hidden="true"></span></div>
      <div class="up__text"><h2>${esc(p.name)}, up close</h2><p>Move the lens over the bottle to see the cap, the glass and the label.</p>
        <dl class="facts">
          <div><dt>Sizes</dt><dd>${sizes.map(s => `${s} ml`).join(", ")}</dd></div>
          <div><dt>Best worn</dt><dd>${esc(p.wear)}</dd></div>
          ${any ? `<div><dt>Top notes</dt><dd>${esc(n.top)}</dd></div><div><dt>Heart notes</dt><dd>${esc(n.heart)}</dd></div><div><dt>Base notes</dt><dd>${esc(n.base)}</dd></div>` : ""}
          <div><dt>Bottle</dt><dd>Heavy clear glass, knurled gold cap, paper label</dd></div>
          <div><dt>Standards</dt><dd>IFRA compliant</dd></div>
        </dl>
        <div class="card__row">${addButton(p, dark ? "btn--label" : "btn--ink")}<a class="btn btn--clear" href="${wa(`Hello LA FIN, I have a question about ${p.name}.`)}" target="_blank" rel="noopener">${use("i-wa")}Ask about it</a></div></div>`;
    loupe($(".loupe"), p);
    cabinet($("[data-cabinet]"), list.filter(q => q !== p));
    $("[data-foot]").innerHTML = footer();
    const bb = $(".buybar"); bb.dataset.tone = "light";
    const vals = pricedSizes(p);
    const bbNote = !vals.length ? sizesText : (Math.min(...vals) === Math.max(...vals) ? `${rupees(vals[0])}, ${sizesText}` : `From ${rupees(Math.min(...vals))} · ${sizesText}`);
    bb.innerHTML = `<div><b>${esc(p.name)}</b><span>${bbNote}</span></div>${stepper(1, p.name, "data-pick")}${addButton(p, "btn--ink")}`;
    // The sticky bar appears only when no other Add button for this perfume is on screen.
    const seen = new Map(), show = () => bb.classList.toggle("is-on", scrollY > innerHeight * 0.5 && ![...seen.values()].some(Boolean));
    const watch = new IntersectionObserver(es => { es.forEach(e => seen.set(e.target, e.isIntersecting)); show(); });
    [$(".slab"), $(".up .card__row"), $(".foot")].forEach(el => watch.observe(el));
    G?.lens(bb, { radius: 22, rim: 18, power: 20, blur: 9 });
  }

  /* ---------- Live inventory sync ---------- */
  function refreshPricesAndButtons() {
    $$("[data-add]").forEach(btn => {
      const p = find(btn.dataset.add);
      if (!p) return;
      const avail = anySizeInStock(p);
      btn.disabled = !avail;
      btn.textContent = avail ? "Add to bag" : "Sold out";
    });
    $$(".card[data-id]").forEach(c => {
      const p = find(c.dataset.id), slot = $(".price", c);
      if (p && slot) slot.outerHTML = price(p);
    });
    $$("[data-cabinet] li").forEach(li => {
      const btn = $("[data-add]", li), p = btn && find(btn.dataset.add);
      if (!p) return;
      const tag = $(".tag", li), oldPrice = $(".price", tag);
      if (pricedSizes(p).length && oldPrice) oldPrice.outerHTML = price(p);
    });
    const bb = $(".buybar");
    if (bb && document.body.dataset.id) {
      const p = find(document.body.dataset.id), sp = $(":scope > div:first-child span", bb);
      if (p && sp) {
        const vals = pricedSizes(p);
        sp.textContent = !vals.length ? sizesText : (Math.min(...vals) === Math.max(...vals) ? `${rupees(vals[0])}, ${sizesText}` : `From ${rupees(Math.min(...vals))} · ${sizesText}`);
      }
    }
    drawBag();
  }

  async function syncCatalog() {
    if (location.protocol === "file:") return;
    try {
      const res = await fetch("/api/catalog", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (!data.ok || !Array.isArray(data.items) || !data.items.length) return;
      backendOnline = true;
      for (const row of data.items) {
        const p = find(row.perfume_id);
        if (!p) continue;
        if (!p.price || typeof p.price !== "object") p.price = {};
        if (!p.mrp || typeof p.mrp !== "object") p.mrp = {};
        p.price[row.size_ml] = row.price;
        p.mrp[row.size_ml] = row.mrp;
        liveStock.set(`${row.perfume_id}::${row.size_ml}`, { stock: Number(row.stock), in_stock: !!row.in_stock });
      }
      list.forEach(p => { p.inStock = anySizeInStock(p); });
      refreshPricesAndButtons();
    } catch { /* Graceful fallback to store.js when offline or static-only */ }
  }

  async function syncCustomer() {
    if (location.protocol === "file:") return;
    try {
      const res = await fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store" });
      customerChecked = true;
      if (res.ok) {
        const data = await res.json();
        if (data.ok && data.customer) {
          currentCustomer = data.customer;
          if (!draft.name && data.customer.name) draft.name = data.customer.name;
          if (!draft.phone && data.customer.phone) draft.phone = data.customer.phone;
          drawBag();
        }
      } else if (res.status === 401) {
        currentCustomer = null;
        drawBag();
      } else if (res.status === 404 || res.status === 405) {
        backendOnline = false;
        drawBag();
      }
    } catch { /* offline */ }
  }

  /* ---------- Start ---------- */
  // If opened via VS Code Live Server (port 5500), redirect automatically to the running Wrangler Worker backend.
  if ((location.hostname === "127.0.0.1" || location.hostname === "localhost") && location.port === "5500") {
    fetch("http://127.0.0.1:8787/api/catalog", { mode: "no-cors", cache: "no-store" })
      .then(() => location.replace(`http://127.0.0.1:8787${location.pathname}${location.search}${location.hash}`))
      .catch(() => {});
  }
  if (home) {
    cabinet($("[data-cabinet]"), list);
    hourFinder($("#hour"));
    endStage($("#end"));
  } else perfumePage(find(document.body.dataset.id));
  mainStage($(".stage"));
  $$("[data-wa]").forEach(a => { a.href = wa(hello); a.target = "_blank"; a.rel = "noopener"; });
  drawBag(); toneBar();
  syncCatalog();
  syncCustomer();

  bagBox.addEventListener("input", e => {
    const inp = e.target;
    if (inp.name && inp.name in draft) draft[inp.name] = inp.value;
    else if (inp.name === "auth_name") authDraft.name = inp.value;
    else if (inp.name === "auth_email") authDraft.email = inp.value;
    else if (inp.name === "auth_password") {
      authDraft.password = inp.value;
      const rules = $("[data-pw-rules]", bagBox);
      if (rules) {
        const v = inp.value;
        $("[data-rule='len']", rules)?.classList.toggle("is-ok", v.length >= 8);
        $("[data-rule='up']", rules)?.classList.toggle("is-ok", /[A-Z]/.test(v));
        $("[data-rule='low']", rules)?.classList.toggle("is-ok", /[a-z]/.test(v));
        $("[data-rule='num']", rules)?.classList.toggle("is-ok", /\d/.test(v));
        $("[data-rule='sym']", rules)?.classList.toggle("is-ok", /[^A-Za-z0-9\s]/.test(v));
      }
    }
    else if (inp.name === "auth_phone") {
      const digits = inp.value.replace(/\D/g, "").slice(0, 10);
      if (inp.value !== digits) inp.value = digits;
      authDraft.phone = digits;
    }
  });

  bagBox.addEventListener("click", async e => {
    const tab = e.target.closest("[data-auth-mode]");
    if (tab) {
      authDraft.mode = tab.dataset.authMode;
      drawBag();
      return;
    }
    const pwToggle = e.target.closest("[data-toggle-bag-pw]");
    if (pwToggle) {
      const inp = pwToggle.previousElementSibling;
      const show = inp.type === "password";
      inp.type = show ? "text" : "password";
      pwToggle.textContent = show ? "Hide" : "Show";
      pwToggle.setAttribute("aria-label", show ? "Hide password" : "Show password");
      return;
    }
    const outBtn = e.target.closest("[data-customer-logout]");
    if (outBtn) {
      try { await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" }); } catch { /* ignore */ }
      currentCustomer = null;
      drawBag();
    }
  });

  upiBox.addEventListener("click", async e => {
    const copyBtn = e.target.closest("[data-copy-upi]");
    if (copyBtn) {
      try {
        await navigator.clipboard.writeText(copyBtn.dataset.copyUpi);
        const orig = copyBtn.textContent;
        copyBtn.textContent = "UPI ID copied!";
        setTimeout(() => { copyBtn.textContent = orig; }, 1800);
      } catch { /* ignore */ }
    }
  });

  upiBox.addEventListener("submit", async e => {
    const form = e.target.closest("#utr-form");
    if (!form) return;
    e.preventDefault();
    const errBox = $("[data-utr-err]", form);
    const okBox = $("[data-utr-ok]", form);
    const btn = $("[data-submit-utr]", form);
    errBox.hidden = true;
    okBox.hidden = true;

    const code = form.dataset.code;
    const utr = form.utr.value.trim();
    if (utr.replace(/[^A-Za-z0-9]/g, "").length < 6) {
      errBox.textContent = "Please enter a valid UPI Transaction ID / UTR (at least 6 characters).";
      errBox.hidden = false;
      return;
    }

    btn.disabled = true;
    btn.textContent = "Saving…";
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(code)}/payment`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ utr })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        errBox.textContent = data.error || "Could not save payment reference.";
        errBox.hidden = false;
      } else {
        okBox.textContent = `Payment reference saved (${data.utr}). We will verify and confirm your order soon.`;
        okBox.hidden = false;
        form.utr.value = data.utr;
        form.utr.disabled = true;
        btn.hidden = true;
      }
    } catch {
      errBox.textContent = "Network error. Please try again.";
      errBox.hidden = false;
    } finally {
      if (!btn.hidden) { btn.disabled = false; btn.textContent = "Confirm payment reference"; }
    }
  });

  let savedOrder = null;
  bagBox.addEventListener("submit", async e => {
    const authForm = e.target.closest("#bag-auth-form");
    if (authForm) {
      e.preventDefault();
      const errBox = $("[data-auth-err]", authForm);
      const btn = $("[data-submit-auth]", authForm);
      errBox.hidden = true;
      const isReg = authDraft.mode !== "login";
      const name = authDraft.name.trim();
      const email = authDraft.email.trim().toLowerCase();
      const password = authDraft.password;
      const phone = authDraft.phone.replace(/\D/g, "");

      if (isReg) {
        if (name.length < 2) { errBox.textContent = "Please enter your full name."; errBox.hidden = false; return; }
        const gmailLocal = email.endsWith("@gmail.com") ? email.slice(0, -10) : "";
        if (!/^[a-z0-9](?:[a-z0-9._%+-]*[a-z0-9])?@gmail\.com$/.test(email) || gmailLocal.length < 3 || gmailLocal.includes("..")) {
          errBox.textContent = "Please enter a valid Gmail address (e.g. yourname@gmail.com)."; errBox.hidden = false; return;
        }
        if (!/^\d{10}$/.test(phone)) {
          errBox.textContent = "Please enter a valid 10-digit mobile number."; errBox.hidden = false; return;
        }
        const missing = [];
        if (password.length < 8) missing.push("8+ characters");
        if (!/[A-Z]/.test(password)) missing.push("an uppercase letter");
        if (!/[a-z]/.test(password)) missing.push("a lowercase letter");
        if (!/\d/.test(password)) missing.push("a number");
        if (!/[^A-Za-z0-9\s]/.test(password)) missing.push("a special symbol");
        if (missing.length) {
          errBox.textContent = `Use a stronger password with ${missing.join(", ")}.`; errBox.hidden = false; return;
        }
      } else {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { errBox.textContent = "Please enter a valid email address."; errBox.hidden = false; return; }
        if (!password) { errBox.textContent = "Please enter your password."; errBox.hidden = false; return; }
      }

      btn.disabled = true;
      const orig = btn.innerHTML;
      btn.textContent = isReg ? "Creating account…" : "Signing in…";
      try {
        const res = await fetch(isReg ? "/api/auth/register" : "/api/auth/login", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(isReg ? { name, email, password, phone } : { email, password })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          errBox.textContent = data.error || `Could not continue (${res.status}).`;
          errBox.hidden = false;
          btn.disabled = false;
          btn.innerHTML = orig;
          return;
        }
        currentCustomer = data.customer;
        authDraft.password = "";
        if (!draft.name && data.customer.name) draft.name = data.customer.name;
        if (!draft.phone && data.customer.phone) draft.phone = data.customer.phone;
        drawBag();
      } catch {
        errBox.textContent = "Network error. Please try again.";
        errBox.hidden = false;
        btn.disabled = false;
        btn.innerHTML = orig;
      }
      return;
    }

    const form = e.target.closest("#checkout-form");
    if (!form) return;
    e.preventDefault();
    const errBox = $("[data-checkout-err]", form);
    const btn = $("[data-submit-order]", form);
    errBox.hidden = true;

    const name = draft.name.trim();
    const phone = draft.phone.trim();
    const address = draft.address.trim();
    const pin = draft.pin.trim();
    const notes = draft.notes.trim();
    const payment = "upi";

    if (name.length < 2) { errBox.textContent = "Please enter your name."; errBox.hidden = false; return; }
    if (phone.replace(/\D/g, "").length < 8) { errBox.textContent = "Please enter a valid phone number."; errBox.hidden = false; return; }
    if (address.length < 6) { errBox.textContent = "Please enter your delivery address."; errBox.hidden = false; return; }
    if (pin.replace(/\D/g, "").length < 4) { errBox.textContent = "Please enter a valid PIN code."; errBox.hidden = false; return; }

    const items = Object.entries(bag).map(([k, qty]) => {
      const { id, size } = parseKey(k);
      return { id, size, qty };
    });

    btn.disabled = true;
    const origText = btn.innerHTML;
    btn.textContent = "Saving order…";

    let createdOrder = null;
    if (backendOnline) {
      try {
        const res = await fetch("/api/orders", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, phone, address, pin, notes, payment_method: payment, items })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (res.status === 401) {
            currentCustomer = null;
            drawBag();
            return;
          }
          if (res.status === 400 || res.status === 409) {
            errBox.textContent = data.error || "Could not place order. Please check your bag.";
            errBox.hidden = false;
            btn.disabled = false;
            btn.innerHTML = origText;
            return;
          }
        } else if (data.ok && data.order) {
          createdOrder = data.order;
        }
      } catch {
        errBox.textContent = "Could not save your order. Please check your connection and try again.";
        errBox.hidden = false;
        btn.disabled = false;
        btn.innerHTML = origText;
        return;
      }
    }

    if (!createdOrder) {
      errBox.textContent = "Order service is unavailable right now. Please try again shortly.";
      errBox.hidden = false;
      btn.disabled = false;
      btn.innerHTML = origText;
      return;
    }

    savedOrder = createdOrder;
    lastOrder = { code: createdOrder.order_code, payment };
    bag = {};
    saveBag();
    drawBag();
    syncCatalog();
    openUpiModal(createdOrder);
  });

  document.addEventListener("click", e => {
    const t = e.target.closest("button, a, dialog"); if (!t) return;
    if (t.tagName === "DIALOG") { const r = t.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) t.close(); return; }
    const d = t.dataset;
    if ("reopenUpi" in d && savedOrder) openUpiModal(savedOrder);
    else if ("openbag" in d) open(bagBox);
    else if ("openmenu" in d) open(menuBox);
    else if ("close" in d) t.closest("dialog").close();
    else if (d.go) window.lafinGo?.(+d.go);
    else if (d.add) {
      lastOrder = null;
      const pick = t.parentElement.querySelector("[data-pick] output"), n = pick ? +pick.textContent : 1;
      openSizePicker(d.add, n, t);
    }
    else if (d.size) {
      const pick = $("[data-pick-size] output", sizeBox), n = pick ? +pick.textContent : 1;
      const key = bagKey(d.for, Number(d.size));
      setBag(key, (bag[key] || 0) + n);
      if (pendingAdd?.sourceBtn) {
        const srcBtn = pendingAdd.sourceBtn;
        const srcPick = srcBtn.parentElement?.querySelector("[data-pick] output");
        if (srcPick) srcPick.textContent = 1;
        srcBtn.classList.add("is-added");
        setTimeout(() => srcBtn.classList.remove("is-added"), 900);
      }
      pendingAdd = null;
      sizeBox.close();
      open(bagBox);
    }
    else if (d.off) { setBag(d.off, 0); $("[data-close]", bagBox).focus(); }
    else if (d.step) {
      const q = t.closest(".qty"), key = q.dataset.line, by = +d.step;
      if (key) { setBag(key, bag[key] + by); (q.isConnected ? null : $(`[data-line="${key}"] [data-step="${by}"]`, bagBox) || $("[data-close]", bagBox))?.focus(); }
      else { const o = $("output", q); o.textContent = clamp(+o.textContent + by, 1, 20); }
    }
  });
  addEventListener("storage", e => { if (e.key === KEY) { try { bag = normalizeBag(JSON.parse(e.newValue) || {}); } catch { bag = {}; } drawBag(); } });
})();
