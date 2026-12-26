/* LA FIN Perfume — Customer Order Tracking & UPI Payment Status */
(() => {
  "use strict";

  const S = window.LAFIN || {};
  const $ = (q, el = document) => el.querySelector(q);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const rupees = n => "₹" + Number(n).toLocaleString("en-IN");

  const PERFUME_META = {
    "aura-x": { img: "aura", lit: "#d5f6f4", juice: "#93dde0" },
    "victoria-sector": { img: "victoria", lit: "#ffe7a6", juice: "#f6bd3a" },
    "purple-oud": { img: "purple", lit: "#a47ad6", juice: "#43206f" },
    "choco-elixir": { img: "choco", lit: "#d9722c", juice: "#4a1607" }
  };
  const STEPS = [
    ["pending", "Order placed"],
    ["confirmed", "Confirmed"],
    ["shipped", "Shipped"],
    ["delivered", "Delivered"]
  ];
  const PAY_STATUS_LABEL = {
    pending: "Awaiting payment",
    submitted: "Payment verifying",
    paid: "Paid"
  };

  function formatDate(iso) {
    if (!iso) return "";
    const d = new Date(iso.includes("T") ? iso : iso.replace(" ", "T") + "Z");
    if (isNaN(d)) return iso;
    return d.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  }

  function renderOrderCard(o, canSubmitUtr = false) {
    const idx = STEPS.findIndex(([k]) => k === o.status);
    const timeline = o.status === "cancelled"
      ? `<div class="alert">This order has been cancelled.</div>`
      : `<div class="steps" aria-label="Delivery progress">
          ${STEPS.map(([, label], i) => {
            const cls = i < idx ? "is-done" : (i === idx ? "is-now" : "");
            return `<div class="step ${cls}"><span class="step__dot">${i < idx ? "✓" : i + 1}</span><span>${label}</span></div>`;
          }).join("")}
        </div>`;

    const locText = o.current_location || (
      o.status === "delivered" ? "Delivered to your address" :
      o.status === "shipped" ? "In transit" :
      o.status === "confirmed" ? "Preparing for dispatch (Rajkot)" :
      o.status === "cancelled" ? "Order cancelled" :
      "Order received — waiting for confirmation"
    );

    const itemsHtml = (o.items || []).map(it => {
      const meta = PERFUME_META[it.id] || { img: "aura", lit: "#fff6e6", juice: "#eadcc6" };
      const img = Number(it.size) === 20 ? `img/bottle-${meta.img}-20.png` : `img/bottle-${meta.img}-s.webp`;
      return `<div class="item" style="--lit:${meta.lit};--juice:${meta.juice}">
        <div class="item__pic"><img src="${img}" alt="" width="54" height="64"></div>
        <div><h3>${esc(it.name)}</h3><p>${esc(it.size)} ml × ${esc(it.qty)}</p></div>
        <b>${it.lineTotal !== null && it.lineTotal !== undefined ? rupees(it.lineTotal) : "TBD"}</b>
      </div>`;
    }).join("");

    const upiId = (S.upiId || "").trim();
    const qrImg = (S.upiQrImage || "").trim();
    const paySection = (canSubmitUtr && o.payment_status !== "paid" && o.status !== "cancelled")
      ? `${qrImg || upiId ? `<div class="qr-panel">
          ${qrImg ? `<img src="${esc(qrImg)}" alt="UPI payment QR code">` : ""}
          ${upiId ? `<p>UPI ID: <b>${esc(upiId)}</b></p>` : ""}
        </div>` : ""}
        <form class="utr-form" data-utr-order="${esc(o.order_code)}">
          <input type="text" name="utr" placeholder="Enter UPI Transaction ID / UTR" value="${esc(o.utr || "")}" maxlength="32" required>
          <button type="submit" class="btn btn--ink">${o.payment_status === "submitted" ? "Update UTR" : "Confirm payment"}</button>
        </form>
        <div class="ok-msg" data-utr-ok hidden></div>
        <div class="alert" data-utr-err hidden></div>`
      : "";

    return `
      <article class="order-card">
        <div class="order-card__top">
          <div class="order-code">
            <b>${esc(o.order_code)}</b>
            <span class="badge badge--${esc(o.status)}">${esc(o.status)}</span>
            <span class="badge badge--${esc(o.payment_status || "pending")}">${esc(PAY_STATUS_LABEL[o.payment_status] || "Awaiting payment")}</span>
          </div>
          <time>${esc(formatDate(o.created_at))}</time>
        </div>
        ${timeline}
        <div class="loc-box">
          <div><span>Current location</span><b>${esc(locText)}</b></div>
          <div><span>Courier</span><b>${esc(o.courier || "Will update on dispatch")}</b></div>
          <div><span>Tracking ID</span><b>${esc(o.tracking_id || "—")}</b></div>
        </div>
        <div class="items">${itemsHtml}</div>
        <div class="total"><span>Total (UPI)</span><span>${o.total_amount !== null ? rupees(o.total_amount) : "TBD"}</span></div>
        ${o.utr ? `<p style="font-size:.88rem;color:var(--ink-soft)">UPI Ref / UTR: <b>${esc(o.utr)}</b></p>` : ""}
        ${paySection}
      </article>`;
  }

  /* ---------- Lookup ---------- */
  $("#lookup-form").addEventListener("submit", async e => {
    e.preventDefault();
    const errBox = $("#lookup-err");
    const resSec = $("#result-section");
    const btn = $("#lookup-btn");
    errBox.hidden = true;
    resSec.hidden = true;

    const order_code = $("#lookup-code").value.trim().toUpperCase();
    const phone = $("#lookup-phone").value.trim();
    if (!order_code || phone.replace(/\D/g, "").length < 8) {
      errBox.textContent = "Please enter your order code and phone number.";
      errBox.hidden = false;
      return;
    }

    btn.disabled = true;
    btn.textContent = "Checking…";
    try {
      const res = await fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_code, phone })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        errBox.textContent = data.error || "Order not found.";
        errBox.hidden = false;
        return;
      }
      resSec.innerHTML = renderOrderCard(data.order, false);
      resSec.hidden = false;
    } catch {
      errBox.textContent = "Network error. Please try again.";
      errBox.hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = "Track order";
    }
  });

  /* ---------- Submit UTR on signed-in orders ---------- */
  $("#my-orders-list").addEventListener("submit", async e => {
    const form = e.target.closest("[data-utr-order]");
    if (!form) return;
    e.preventDefault();
    const card = form.closest(".order-card");
    const okBox = $("[data-utr-ok]", card);
    const errBox = $("[data-utr-err]", card);
    okBox.hidden = true;
    errBox.hidden = true;

    const code = form.dataset.utrOrder;
    const utr = form.utr.value.trim();
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(code)}/payment`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ utr })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        errBox.textContent = data.error || "Could not save UTR.";
        errBox.hidden = false;
        return;
      }
      okBox.textContent = `Saved payment reference (${data.utr}). We will verify shortly.`;
      okBox.hidden = false;
    } catch {
      errBox.textContent = "Network error. Please try again.";
      errBox.hidden = false;
    }
  });

  /* ---------- Boot ---------- */
  const params = new URLSearchParams(location.search);
  const codeParam = params.get("code");
  if (codeParam) $("#lookup-code").value = codeParam.toUpperCase();

  (async () => {
    try {
      const meRes = await fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store" });
      if (!meRes.ok) return;
      const me = await meRes.json();
      if (!me.ok || !me.customer) return;

      $("#user-badge").textContent = `Signed in as ${me.customer.email}`;
      if (!$("#lookup-phone").value && me.customer.phone) $("#lookup-phone").value = me.customer.phone;

      const ordRes = await fetch("/api/auth/orders", { credentials: "same-origin", cache: "no-store" });
      if (!ordRes.ok) return;
      const ordData = await ordRes.json();
      const orders = ordData.orders || [];
      if (orders.length) {
        $("#my-orders-list").innerHTML = orders.map(o => renderOrderCard(o, true)).join("");
        $("#my-orders-section").hidden = false;
      }
    } catch { /* ignore */ }
  })();
})();
