/* LA FIN Perfume — Admin Panel logic
   All authentication, inventory, and orders live in the Cloudflare Worker + D1 API.
   No passwords or secrets are ever stored in client-side code. */
(() => {
  "use strict";

  const $ = (q, el = document) => el.querySelector(q);
  const $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const rupees = n => "₹" + Number(n).toLocaleString("en-IN");

  const PALETTES = {
    "aura-x": { lit: "#d5f6f4", juice: "#93dde0" },
    "victoria-sector": { lit: "#ffe7a6", juice: "#f6bd3a" },
    "purple-oud": { lit: "#a47ad6", juice: "#43206f" },
    "choco-elixir": { lit: "#d9722c", juice: "#4a1607" }
  };
  const STATUSES = ["pending", "confirmed", "shipped", "delivered", "cancelled"];
  const PAY_LABELS = { upi: "UPI" };
  const PAY_STATUSES = [
    ["pending", "Awaiting payment"],
    ["submitted", "UTR submitted"],
    ["paid", "Paid"]
  ];
  const PAY_STATUS_MAP = Object.fromEntries(PAY_STATUSES);

  const state = {
    email: "",
    status: "all",
    query: "",
    payStatus: "all",
    payQuery: "",
    customerQuery: "",
    orders: [],
    payments: [],
    paymentEvents: [],
    paymentSummary: null,
    customers: [],
    inventory: [],
    tab: "orders"
  };

  let toastTimer = null;
  function toast(msg, isErr = false) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.toggle("is-err", isErr);
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3200);
  }

  async function api(path, opts = {}) {
    const res = await fetch(path, {
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", ...(opts.headers || {}) },
      ...opts
    });
    let data = {};
    try { data = await res.json(); } catch { data = {}; }
    if (!res.ok) {
      const fallback = res.status === 405 || res.status === 404
        ? `Wrong URL (${location.origin}) — this server does not run the backend API (HTTP ${res.status}).`
        : `Request failed (${res.status})`;
      const err = new Error(data.error || fallback);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  const LIVE_ADMIN_URL = "https://lafin-website.dhamechaharsh1.workers.dev/admin";

  function showAuth(msg = "", showLiveLink = false) {
    $("#boot").hidden = true;
    $("#dash-view").hidden = true;
    $("#auth-view").hidden = false;
    const errBox = $("#login-error");
    if (msg) {
      if (showLiveLink) {
        errBox.innerHTML = `${esc(msg)} <a href="${LIVE_ADMIN_URL}" style="color:inherit;text-decoration:underline;font-weight:700">Open live Admin Panel →</a>`;
      } else {
        errBox.textContent = msg;
      }
      errBox.hidden = false;
    } else errBox.hidden = true;
    $("#login-email").focus();
  }

  async function showDash(email) {
    state.email = email;
    $("#admin-email").textContent = email;
    $("#boot").hidden = true;
    $("#auth-view").hidden = true;
    $("#dash-view").hidden = false;
    await refreshAll();
  }

  function formatDate(iso) {
    if (!iso) return "";
    const d = new Date(iso.includes("T") ? iso : iso.replace(" ", "T") + "Z");
    if (isNaN(d)) return iso;
    return d.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  }

  function renderStats(stats) {
    $("#kpi-orders").textContent = stats.total_orders;
    $("#kpi-pending").textContent = stats.pending_orders;
    $("#kpi-revenue").textContent = rupees(stats.revenue);
    $("#kpi-customers").textContent = stats.total_customers ?? 0;
    $("#kpi-stock").textContent = stats.total_stock;
    $("#kpi-alerts").textContent = stats.low_stock + stats.out_of_stock;
  }

  function renderCustomers() {
    const box = $("#customers-list");
    if (!state.customers.length) {
      box.innerHTML = `<div class="empty">No registered customers yet. Customers who create an account in the bag will appear here.</div>`;
      return;
    }
    const total = state.customers.length;
    box.innerHTML = state.customers.map((c, idx) => {
      const displayNo = total - idx; // Oldest customer is #1, newest is #N (never leaves gaps after deletions)
      const waPhone = String(c.phone || "").replace(/\D/g, "");
      return `
        <article class="cust-card">
          <div class="cust-card__top">
            <div>
              <h3>${esc(c.name)}</h3>
              <p>${esc(c.email)}</p>
            </div>
            <span class="badge badge--confirmed">#${displayNo}</span>
          </div>
          <div class="cust-card__meta">
            <span><b>Phone:</b> ${c.phone ? esc(c.phone) : "—"}</span>
            <span><b>Joined:</b> ${esc(formatDate(c.created_at))}</span>
            <span><b>Orders:</b> ${c.order_count}</span>
            <span><b>Total spent:</b> ${rupees(c.total_spent)}</span>
          </div>
          <div class="cust-card__foot">
            <div class="order__links">
              <a href="mailto:${esc(c.email)}">Email</a>
              ${waPhone ? `<a href="tel:${esc(waPhone)}">Call</a><a href="https://wa.me/${esc(waPhone.length === 10 ? "91" + waPhone : waPhone)}" target="_blank" rel="noopener">WhatsApp</a>` : ""}
            </div>
            <button type="button" class="btn btn--danger btn--sm" data-del-customer="${c.id}" data-cust-email="${esc(c.email)}">Delete</button>
          </div>
        </article>`;
    }).join("");
  }

  function renderOrders() {
    const box = $("#orders-list");
    if (!state.orders.length) {
      box.innerHTML = `<div class="empty">No orders found${state.status !== "all" ? ` with status "${esc(state.status)}"` : ""}. Orders placed on the storefront will appear here automatically.</div>`;
      return;
    }
    box.innerHTML = state.orders.map(o => {
      const waPhone = String(o.customer_phone || "").replace(/\D/g, "");
      const waText = encodeURIComponent(`Hello ${o.customer_name}, regarding your LA FIN order ${o.order_code} (${o.status}).`);
      const itemsHtml = (o.items || []).map(it => {
        const line = it.lineTotal !== null && it.lineTotal !== undefined ? rupees(it.lineTotal) : "TBD";
        return `<li><span>${esc(it.name)} · ${esc(it.size)} ml × ${esc(it.qty)}</span><b>${line}</b></li>`;
      }).join("");
      const canRestore = o.status !== "cancelled" && !o.stock_restored;
      return `
        <article class="order" data-order-id="${o.id}">
          <div class="order__top">
            <div class="order__code">
              <b>${esc(o.order_code)}</b>
              <span class="badge badge--${esc(o.status)}">${esc(o.status)}</span>
              <span class="badge badge--pay">${esc(PAY_LABELS[o.payment_method] || "UPI")}</span>
              <span class="badge badge--pay-${esc(o.payment_status || "pending")}">${esc(PAY_STATUS_MAP[o.payment_status] || "Awaiting payment")}</span>
              <time>${esc(formatDate(o.created_at))}</time>
            </div>
            <div class="order__code">
              ${o.stock_restored ? `<span class="badge badge--confirmed">Stock restored</span>` : ""}
            </div>
          </div>
          <div class="order__grid">
            <div class="order__block order__customer">
              <h3>Customer</h3>
              <b>${esc(o.customer_name)}</b>
              ${o.customer_email ? `<p>${esc(o.customer_email)}</p>` : ""}
              <p>${esc(o.customer_phone)}</p>
              <p>${esc(o.customer_address)}</p>
              <p>PIN: ${esc(o.customer_pin)}</p>
              <div class="order__links">
                <a href="tel:${esc(waPhone)}">Call</a>
                ${waPhone ? `<a href="https://wa.me/${esc(waPhone.length === 10 ? "91" + waPhone : waPhone)}?text=${waText}" target="_blank" rel="noopener">WhatsApp</a>` : ""}
              </div>
            </div>
            <div class="order__block">
              <h3>Items</h3>
              <ul class="order__items">${itemsHtml}</ul>
              <div class="order__total">
                <span>Total</span>
                <span>${o.total_amount !== null ? rupees(o.total_amount) : "Price on WhatsApp"}</span>
              </div>
              ${o.utr ? `<p class="order__utr">UTR: <b>${esc(o.utr)}</b></p>` : ""}
              ${o.current_location || o.courier || o.tracking_id ? `<p class="order__track-meta">${o.current_location ? `<b>${esc(o.current_location)}</b>` : ""}${o.courier ? ` · ${esc(o.courier)}` : ""}${o.tracking_id ? ` (${esc(o.tracking_id)})` : ""}</p>` : ""}
            </div>
            <div class="order__block order__controls">
              <h3>Manage</h3>
              <select data-field="status" aria-label="Order status for ${esc(o.order_code)}">
                ${STATUSES.map(s => `<option value="${s}"${o.status === s ? " selected" : ""}>${s[0].toUpperCase() + s.slice(1)}</option>`).join("")}
              </select>
              <select data-field="payment_status" aria-label="Payment status for ${esc(o.order_code)}">
                ${PAY_STATUSES.map(([val, label]) => `<option value="${val}"${(o.payment_status || "pending") === val ? " selected" : ""}>Payment: ${label}</option>`).join("")}
              </select>
              <input type="text" data-field="current_location" placeholder="Current location (e.g. Rajkot Hub)" value="${esc(o.current_location || "")}">
              <div class="order__track-row">
                <input type="text" data-field="courier" placeholder="Courier" value="${esc(o.courier || "")}">
                <input type="text" data-field="tracking_id" placeholder="Tracking ID" value="${esc(o.tracking_id || "")}">
              </div>
              <textarea data-field="notes" placeholder="Internal notes (courier, payment…)">${esc(o.notes)}</textarea>
              ${canRestore ? `<label class="restore-check" data-restore-wrap hidden><input type="checkbox" data-field="restore"> Restore bottle stock on cancel</label>` : ""}
              <div class="order__btns">
                <button type="button" class="btn btn--ink btn--sm" data-save-order="${o.id}">Save</button>
                <button type="button" class="btn btn--danger btn--sm" data-del-order="${o.id}" data-code="${esc(o.order_code)}">Delete</button>
              </div>
            </div>
          </div>
        </article>`;
    }).join("");
  }

  function stockBadge(item) {
    if (!item.in_stock || item.stock === 0) return `<span class="badge badge--cancelled">Out of stock</span>`;
    if (item.stock <= 5) return `<span class="badge badge--pending">Low stock</span>`;
    return `<span class="badge badge--delivered">In stock</span>`;
  }

  function renderInventory() {
    const box = $("#inventory-list");
    if (!state.inventory.length) {
      box.innerHTML = `<div class="empty">No inventory rows found. Run the D1 migration (<code>migrations/0001_init.sql</code>) to seed your perfumes.</div>`;
      return;
    }
    box.innerHTML = state.inventory.map(item => {
      const pal = PALETTES[item.perfume_id] || { lit: "#fff6e6", juice: "#eadcc6" };
      const img = item.size_ml === 20 ? `img/bottle-${item.image}-20.png` : `img/bottle-${item.image}-s.webp`;
      const key = `${item.perfume_id}::${item.size_ml}`;
      return `
        <article class="inv-card" data-inv-key="${esc(key)}" data-id="${esc(item.perfume_id)}" data-size="${item.size_ml}" style="--lit:${pal.lit};--juice:${pal.juice}">
          <div class="inv-card__top">
            <div class="inv-pic"><img src="${img}" alt="" width="62" height="76"></div>
            <div>
              <h3>${esc(item.name)}</h3>
              <p>${item.size_ml} ml · ${esc(item.wear)}</p>
            </div>
            ${stockBadge(item)}
          </div>
          <div class="inv-fields">
            <label class="inv-field">
              <span>Price (₹)</span>
              <input type="number" min="0" step="1" data-f="price" placeholder="WhatsApp" value="${item.price ?? ""}">
            </label>
            <label class="inv-field">
              <span>MRP (₹)</span>
              <input type="number" min="0" step="1" data-f="mrp" placeholder="Optional" value="${item.mrp ?? ""}">
            </label>
            <label class="inv-field">
              <span>Stock qty</span>
              <span class="inv-stock-wrap">
                <button type="button" data-inv-step="-1" aria-label="Decrease stock">−</button>
                <input type="number" min="0" step="1" data-f="stock" value="${item.stock}">
                <button type="button" data-inv-step="1" aria-label="Increase stock">+</button>
              </span>
            </label>
          </div>
          <div class="inv-foot">
            <label class="switch">
              <input type="checkbox" data-f="in_stock"${item.in_stock ? " checked" : ""}>
              <span>Available to buy</span>
            </label>
            <button type="button" class="btn btn--ink btn--sm" data-save-inv>Save changes</button>
          </div>
        </article>`;
    }).join("");
  }

  async function loadOverview() {
    const res = await api("/api/admin/overview");
    renderStats(res.stats);
  }

  async function loadOrders() {
    const params = new URLSearchParams();
    if (state.status !== "all") params.set("status", state.status);
    if (state.query.trim()) params.set("q", state.query.trim());
    const res = await api(`/api/admin/orders?${params.toString()}`);
    state.orders = res.orders || [];
    renderOrders();
  }

  async function loadInventory() {
    const res = await api("/api/admin/inventory");
    state.inventory = res.items || [];
    renderInventory();
  }

  const EVENT_LABELS = {
    order_created: "Order created",
    utr_submitted: "UTR submitted",
    status_changed: "Status updated"
  };

  function renderPayments() {
    const s = state.paymentSummary || { collected: 0, verifying: 0, verifying_count: 0, awaiting: 0, awaiting_count: 0 };
    $("#pay-collected").textContent = rupees(s.collected);
    $("#pay-verifying").textContent = rupees(s.verifying);
    $("#pay-verifying-cnt").textContent = `${s.verifying_count} ${s.verifying_count === 1 ? "order" : "orders"}`;
    $("#pay-awaiting").textContent = rupees(s.awaiting);
    $("#pay-awaiting-cnt").textContent = `${s.awaiting_count} ${s.awaiting_count === 1 ? "order" : "orders"}`;

    const listBox = $("#payments-list");
    if (!state.payments.length) {
      listBox.innerHTML = `<div class="empty">No payment records found${state.payStatus !== "all" ? ` for "${esc(PAY_STATUS_MAP[state.payStatus] || state.payStatus)}"` : ""}.</div>`;
    } else {
      listBox.innerHTML = state.payments.map(p => {
        const cancelled = p.order_status === "cancelled";
        const actionBtn = cancelled
          ? `<span class="badge badge--cancelled">Order cancelled</span>`
          : (p.payment_status === "paid"
            ? `<button type="button" class="btn btn--line btn--sm" data-set-pay="pending" data-pay-order="${p.order_id}">Mark awaiting</button>`
            : `<button type="button" class="btn btn--ink btn--sm" data-set-pay="paid" data-pay-order="${p.order_id}">Mark paid</button>`);
        return `
          <article class="pay-row">
            <div class="pay-row__main">
              <div class="pay-row__title">
                <b>${esc(p.order_code)}</b>
                <span class="badge badge--pay-status badge--pay-${esc(p.payment_status)}">${esc(PAY_STATUS_MAP[p.payment_status] || p.payment_status)}</span>
                <span class="badge badge--pay">${esc(PAY_LABELS[p.payment_method] || "UPI")}</span>
              </div>
              <p class="pay-row__cust">${esc(p.customer_name)}${p.customer_email ? ` · ${esc(p.customer_email)}` : ""}${p.customer_phone ? ` · ${esc(p.customer_phone)}` : ""}</p>
              <p class="pay-row__meta">
                <span>UTR: <b>${p.utr ? esc(p.utr) : "Not submitted"}</b></span>
                <span>Updated: ${esc(formatDate(p.updated_at))}</span>
              </p>
            </div>
            <div class="pay-row__side">
              <b class="pay-row__amt">${p.total_amount !== null ? rupees(p.total_amount) : "TBD"}</b>
              ${actionBtn}
            </div>
          </article>`;
      }).join("");
    }

    const evBox = $("#payment-events");
    if (!state.paymentEvents.length) {
      evBox.innerHTML = `<div class="empty">No payment activity logged yet.</div>`;
      return;
    }
    evBox.innerHTML = state.paymentEvents.map(ev => `
      <div class="ev-row">
        <span class="ev-dot ev-dot--${esc(ev.new_status)}"></span>
        <div class="ev-body">
          <div class="ev-top">
            <b>${esc(ev.order_code)}</b>
            <span>${esc(EVENT_LABELS[ev.event_type] || ev.event_type)}</span>
            <span class="badge badge--pay-${esc(ev.new_status)}">${esc(PAY_STATUS_MAP[ev.new_status] || ev.new_status)}</span>
            ${ev.amount !== null ? `<span class="ev-amt">${rupees(ev.amount)}</span>` : ""}
          </div>
          <p class="ev-note">${esc(ev.note || "")}${ev.utr ? ` · UTR: <b>${esc(ev.utr)}</b>` : ""} · by <b>${esc(ev.actor)}</b>${ev.customer_name ? ` · ${esc(ev.customer_name)}` : ""}</p>
        </div>
        <time class="ev-time">${esc(formatDate(ev.created_at))}</time>
      </div>`).join("");
  }

  async function loadPayments() {
    const params = new URLSearchParams();
    if (state.payStatus !== "all") params.set("status", state.payStatus);
    if (state.payQuery.trim()) params.set("q", state.payQuery.trim());
    const res = await api(`/api/admin/payments?${params.toString()}`);
    state.paymentSummary = res.summary || null;
    state.payments = res.payments || [];
    state.paymentEvents = res.events || [];
    renderPayments();
  }

  async function loadCustomers() {
    const params = new URLSearchParams();
    if (state.customerQuery.trim()) params.set("q", state.customerQuery.trim());
    const res = await api(`/api/admin/customers?${params.toString()}`);
    state.customers = res.customers || [];
    renderCustomers();
  }

  async function refreshAll() {
    try {
      await Promise.all([loadOverview(), loadOrders(), loadPayments(), loadCustomers(), loadInventory()]);
    } catch (err) {
      if (err.status === 401) { showAuth("Your session expired. Please sign in again."); return; }
      toast(err.message, true);
    }
  }

  /* ---------- Events ---------- */
  $("#toggle-pw").addEventListener("click", () => {
    const inp = $("#login-password");
    const show = inp.type === "password";
    inp.type = show ? "text" : "password";
    $("#toggle-pw").textContent = show ? "Hide" : "Show";
    $("#toggle-pw").setAttribute("aria-label", show ? "Hide password" : "Show password");
  });

  $("#login-form").addEventListener("submit", async e => {
    e.preventDefault();
    const errBox = $("#login-error");
    errBox.hidden = true;
    const btn = $("#login-btn");
    const email = $("#login-email").value.trim();
    const password = $("#login-password").value;
    if (!email || !password) {
      errBox.textContent = "Please enter both email and password.";
      errBox.hidden = false;
      return;
    }
    btn.disabled = true;
    btn.textContent = "Signing in…";
    try {
      const res = await api("/api/admin/login", {
        method: "POST",
        body: JSON.stringify({ email, password })
      });
      $("#login-password").value = "";
      await showDash(res.email);
    } catch (err) {
      errBox.textContent = err.message;
      errBox.hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = "Sign in";
    }
  });

  $("#logout-btn").addEventListener("click", async () => {
    try { await api("/api/admin/logout", { method: "POST" }); } catch { /* ignore */ }
    showAuth();
  });

  $("#refresh-btn").addEventListener("click", async () => {
    await refreshAll();
    toast("Data refreshed");
  });

  function switchTab(tab) {
    state.tab = tab;
    const map = {
      orders: ["tab-orders", "panel-orders"],
      payments: ["tab-payments", "panel-payments"],
      customers: ["tab-customers", "panel-customers"],
      inventory: ["tab-inventory", "panel-inventory"]
    };
    for (const [k, [tid, pid]] of Object.entries(map)) {
      const on = k === tab;
      $("#" + tid).classList.toggle("is-active", on);
      $("#" + tid).setAttribute("aria-selected", String(on));
      $("#" + pid).hidden = !on;
    }
  }
  $("#tab-orders").addEventListener("click", () => switchTab("orders"));
  $("#tab-payments").addEventListener("click", () => switchTab("payments"));
  $("#tab-customers").addEventListener("click", () => switchTab("customers"));
  $("#tab-inventory").addEventListener("click", () => switchTab("inventory"));

  $("#pay-pills").addEventListener("click", async e => {
    const btn = e.target.closest("[data-pay-status]");
    if (!btn) return;
    state.payStatus = btn.dataset.payStatus;
    $$("[data-pay-status]", $("#pay-pills")).forEach(b => b.classList.toggle("is-active", b === btn));
    try { await loadPayments(); } catch (err) { toast(err.message, true); }
  });

  let paySearchTimer = null;
  $("#pay-search").addEventListener("input", e => {
    state.payQuery = e.target.value;
    clearTimeout(paySearchTimer);
    paySearchTimer = setTimeout(() => { loadPayments().catch(err => toast(err.message, true)); }, 260);
  });

  $("#payments-list").addEventListener("click", async e => {
    const btn = e.target.closest("[data-set-pay]");
    if (!btn) return;
    const orderId = btn.dataset.payOrder;
    const nextStatus = btn.dataset.setPay;
    btn.disabled = true;
    try {
      await api(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        body: JSON.stringify({ payment_status: nextStatus })
      });
      await Promise.all([loadOverview(), loadPayments(), loadOrders()]);
      toast(nextStatus === "paid" ? "Marked as paid" : "Marked as awaiting payment");
    } catch (err) {
      if (err.status === 401) showAuth("Session expired. Please sign in again.");
      else toast(err.message, true);
      btn.disabled = false;
    }
  });

  $("#kpis").addEventListener("click", async e => {
    const card = e.target.closest("[data-jump-tab]");
    if (!card) return;
    const targetTab = card.dataset.jumpTab;
    switchTab(targetTab);
    if (card.dataset.jumpStatus) {
      state.status = card.dataset.jumpStatus;
      $$("[data-status]", $("#status-pills")).forEach(b => b.classList.toggle("is-active", b.dataset.status === state.status));
      try { await loadOrders(); } catch (err) { toast(err.message, true); }
    }
    const panel = $("#panel-" + targetTab);
    panel?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  let custSearchTimer = null;
  $("#customer-search").addEventListener("input", e => {
    state.customerQuery = e.target.value;
    clearTimeout(custSearchTimer);
    custSearchTimer = setTimeout(() => { loadCustomers().catch(err => toast(err.message, true)); }, 260);
  });

  $("#customers-list").addEventListener("click", async e => {
    const delBtn = e.target.closest("[data-del-customer]");
    if (!delBtn) return;
    const id = delBtn.dataset.delCustomer;
    const email = delBtn.dataset.custEmail;
    if (!confirm(`Permanently delete customer account ${email}? This signs them out and removes them from the database. Existing order history is kept.`)) return;
    delBtn.disabled = true;
    try {
      await api(`/api/admin/customers/${id}`, { method: "DELETE" });
      await Promise.all([loadOverview(), loadCustomers(), loadOrders()]);
      toast(`Deleted ${email}`);
    } catch (err) {
      if (err.status === 401) showAuth("Session expired. Please sign in again.");
      else toast(err.message, true);
      delBtn.disabled = false;
    }
  });

  $("#status-pills").addEventListener("click", async e => {
    const btn = e.target.closest("[data-status]");
    if (!btn) return;
    state.status = btn.dataset.status;
    $$("[data-status]", $("#status-pills")).forEach(b => b.classList.toggle("is-active", b === btn));
    try { await loadOrders(); } catch (err) { toast(err.message, true); }
  });

  let searchTimer = null;
  $("#order-search").addEventListener("input", e => {
    state.query = e.target.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { loadOrders().catch(err => toast(err.message, true)); }, 260);
  });

  $("#orders-list").addEventListener("change", e => {
    if (e.target.dataset.field === "status") {
      const card = e.target.closest("[data-order-id]");
      const wrap = $("[data-restore-wrap]", card);
      if (wrap) wrap.hidden = e.target.value !== "cancelled";
    }
  });

  $("#orders-list").addEventListener("click", async e => {
    const saveBtn = e.target.closest("[data-save-order]");
    if (saveBtn) {
      const card = saveBtn.closest("[data-order-id]");
      const id = saveBtn.dataset.saveOrder;
      const status = $("[data-field='status']", card).value;
      const payment_status = $("[data-field='payment_status']", card).value;
      const current_location = $("[data-field='current_location']", card).value;
      const courier = $("[data-field='courier']", card).value;
      const tracking_id = $("[data-field='tracking_id']", card).value;
      const notes = $("[data-field='notes']", card).value;
      const restore = $("[data-field='restore']", card)?.checked === true;
      saveBtn.disabled = true;
      try {
        await api(`/api/admin/orders/${id}`, {
          method: "PATCH",
          body: JSON.stringify({ status, payment_status, current_location, courier, tracking_id, notes, restore_stock: restore })
        });
        await Promise.all([loadOverview(), loadOrders(), loadPayments(), restore ? loadInventory() : Promise.resolve()]);
        toast(restore && status === "cancelled" ? "Order cancelled and stock restored" : "Order updated");
      } catch (err) {
        if (err.status === 401) showAuth("Session expired. Please sign in again.");
        else toast(err.message, true);
      } finally {
        saveBtn.disabled = false;
      }
      return;
    }

    const delBtn = e.target.closest("[data-del-order]");
    if (delBtn) {
      const id = delBtn.dataset.delOrder;
      const code = delBtn.dataset.code;
      if (!confirm(`Permanently delete order ${code}?`)) return;
      delBtn.disabled = true;
      try {
        await api(`/api/admin/orders/${id}`, { method: "DELETE" });
        await Promise.all([loadOverview(), loadOrders()]);
        toast(`Deleted ${code}`);
      } catch (err) {
        toast(err.message, true);
        delBtn.disabled = false;
      }
    }
  });

  $("#inventory-list").addEventListener("click", async e => {
    const stepBtn = e.target.closest("[data-inv-step]");
    if (stepBtn) {
      const card = stepBtn.closest("[data-inv-key]");
      const inp = $("[data-f='stock']", card);
      const next = Math.max(0, (parseInt(inp.value, 10) || 0) + Number(stepBtn.dataset.invStep));
      inp.value = next;
      return;
    }

    const saveBtn = e.target.closest("[data-save-inv]");
    if (!saveBtn) return;
    const card = saveBtn.closest("[data-inv-key]");
    const payload = {
      perfume_id: card.dataset.id,
      size_ml: Number(card.dataset.size),
      price: $("[data-f='price']", card).value.trim() === "" ? null : Number($("[data-f='price']", card).value),
      mrp: $("[data-f='mrp']", card).value.trim() === "" ? null : Number($("[data-f='mrp']", card).value),
      stock: Number($("[data-f='stock']", card).value),
      in_stock: $("[data-f='in_stock']", card).checked
    };
    saveBtn.disabled = true;
    try {
      await api("/api/admin/inventory", { method: "PUT", body: JSON.stringify(payload) });
      await Promise.all([loadOverview(), loadInventory()]);
      toast("Inventory saved");
    } catch (err) {
      if (err.status === 401) showAuth("Session expired. Please sign in again.");
      else toast(err.message, true);
    } finally {
      saveBtn.disabled = false;
    }
  });

  /* ---------- Boot ---------- */
  (async () => {
    // If opened via VS Code Live Server (port 5500), redirect automatically to the running Wrangler Worker backend.
    if ((location.hostname === "127.0.0.1" || location.hostname === "localhost") && location.port === "5500") {
      try {
        await fetch("http://127.0.0.1:8787/api/catalog", { mode: "no-cors", cache: "no-store" });
        location.replace(`http://127.0.0.1:8787${location.pathname}${location.search}${location.hash}`);
        return;
      } catch {
        // Local Wrangler server is not running; fall through to standard error handling.
      }
    }
    try {
      const me = await api("/api/admin/me");
      await showDash(me.email);
    } catch (err) {
      if (err.status === 401) showAuth();
      else if (err.status === 404 || err.status === 405) showAuth(err.message, true);
      else showAuth(err.message.includes("Failed to fetch")
        ? "Cannot reach /api/admin/me."
        : err.message, err.message.includes("Failed to fetch"));
    }
  })();
})();
