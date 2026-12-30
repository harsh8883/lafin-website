// LA FIN Perfume — Cloudflare Worker backend
// Serves /api/* for catalog, orders, and authenticated admin operations.
// Static HTML/CSS/JS/images are served directly via env.ASSETS.

const PERFUMES = [
  { id: "aura-x", name: "Aura X", image: "aura", wear: "Morning" },
  { id: "victoria-sector", name: "Victoria Sector", image: "victoria", wear: "Afternoon" },
  { id: "purple-oud", name: "Purple Oud", image: "purple", wear: "Dusk" },
  { id: "choco-elixir", name: "Choco Elixir", image: "choco", wear: "Night" }
];
const PERFUME_MAP = new Map(PERFUMES.map(p => [p.id, p]));
const ALLOWED_SIZES = new Set([20, 50]);
const ALLOWED_STATUSES = new Set(["pending", "confirmed", "shipped", "delivered", "cancelled"]);
const ALLOWED_PAYMENTS = new Set(["upi"]);
const ALLOWED_PAYMENT_STATUSES = new Set(["pending", "submitted", "paid"]);
const SESSION_COOKIE = "lafin_session";
const CUSTOMER_COOKIE = "lafin_user";
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours (admin)
const CUSTOMER_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days (customer)
const PBKDF2_ITERATIONS = 100000;
const MAX_BODY_BYTES = 32 * 1024;
const enc = new TextEncoder();

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Vary": "Cookie",
      ...extraHeaders
    }
  });
}

function badRequest(msg) {
  return json({ ok: false, error: msg }, 400);
}

async function readJson(request) {
  const len = Number(request.headers.get("content-length") || 0);
  if (len > MAX_BODY_BYTES) throw new Error("BODY_TOO_LARGE");
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) throw new Error("BODY_TOO_LARGE");
  if (!text) return {};
  return JSON.parse(text);
}

function hexToBytes(hex) {
  if (typeof hex !== "string" || hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function bytesToHex(bytes) {
  return [...bytes].map(b => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function sha256Hex(input) {
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(input));
  return bytesToHex(new Uint8Array(digest));
}

async function hashPassword(password) {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const keyMaterial = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: PBKDF2_ITERATIONS },
    keyMaterial,
    32 * 8
  );
  return `pbkdf2$${PBKDF2_ITERATIONS}$${bytesToHex(salt)}$${bytesToHex(new Uint8Array(bits))}`;
}

async function verifyPassword(password, storedHash) {
  if (typeof password !== "string" || typeof storedHash !== "string") return false;
  const parts = storedHash.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;
  const iterations = Number(parts[1]);
  const salt = hexToBytes(parts[2]);
  const expected = hexToBytes(parts[3]);
  if (!iterations || iterations < 10000 || iterations > 100000 || !salt || !expected) return false;

  const keyMaterial = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    keyMaterial,
    expected.length * 8
  );
  return timingSafeEqual(new Uint8Array(bits), expected);
}

function parseCookies(header) {
  const map = {};
  if (!header) return map;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try { map[key] = decodeURIComponent(val); } catch { map[key] = val; }
  }
  return map;
}

function buildCookie(name, token, isHttps, maxAgeSec) {
  const attrs = [
    `${name}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    `Max-Age=${maxAgeSec}`
  ];
  if (isHttps) attrs.push("Secure");
  return attrs.join("; ");
}

function sessionCookieHeader(token, isHttps, maxAgeSec) {
  return buildCookie(SESSION_COOKIE, token, isHttps, maxAgeSec);
}

function customerCookieHeader(token, isHttps, maxAgeSec) {
  return buildCookie(CUSTOMER_COOKIE, token, isHttps, maxAgeSec);
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 200;
}

async function getCustomerSession(request, env) {
  const token = parseCookies(request.headers.get("Cookie"))[CUSTOMER_COOKIE];
  if (!token || token.length < 32) return null;
  const tokenHash = await sha256Hex(token);
  const row = await env.DB
    .prepare(
      `SELECT cs.token_hash, cs.expires_at, c.id, c.name, c.email, c.phone, c.created_at
       FROM customer_sessions cs
       JOIN customers c ON c.id = cs.customer_id
       WHERE cs.token_hash = ?`
    )
    .bind(tokenHash)
    .first();
  if (!row) return null;
  if (Number(row.expires_at) <= Date.now()) {
    await env.DB.prepare("DELETE FROM customer_sessions WHERE token_hash = ?").bind(tokenHash).run();
    return null;
  }
  return row;
}

function formatCustomer(c) {
  return {
    id: Number(c.id),
    name: c.name,
    email: c.email,
    phone: c.phone || "",
    created_at: c.created_at
  };
}

function isSameOrigin(request, url) {
  const origin = request.headers.get("Origin");
  if (!origin) return true;
  return origin === url.origin;
}

function cleanStr(val, maxLen) {
  return String(val ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, maxLen);
}

function generateOrderCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let code = "LF-";
  for (const b of bytes) code += alphabet[b % alphabet.length];
  return code;
}

function ensureConfigured(env) {
  if (!env.DB) return "Database binding `DB` is not configured. Run `npx wrangler d1 create lafin-db` and update wrangler.jsonc.";
  return null;
}

function ensureAuthConfigured(env) {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD_HASH) {
    return "Admin credentials are not configured. Set ADMIN_EMAIL and ADMIN_PASSWORD_HASH using `npx wrangler secret put`.";
  }
  return null;
}

async function getSession(request, env) {
  const token = parseCookies(request.headers.get("Cookie"))[SESSION_COOKIE];
  if (!token || token.length < 32) return null;
  const tokenHash = await sha256Hex(token);
  const row = await env.DB
    .prepare("SELECT token_hash, admin_email, expires_at FROM admin_sessions WHERE token_hash = ?")
    .bind(tokenHash)
    .first();
  if (!row) return null;
  if (Number(row.expires_at) <= Date.now()) {
    await env.DB.prepare("DELETE FROM admin_sessions WHERE token_hash = ?").bind(tokenHash).run();
    return null;
  }
  return row;
}

async function requireAdmin(request, env) {
  const dbErr = ensureConfigured(env);
  if (dbErr) return { error: json({ ok: false, error: dbErr }, 500) };
  const session = await getSession(request, env);
  if (!session) return { error: json({ ok: false, error: "Please sign in to continue." }, 401) };
  return { session };
}

function enrichInventory(rows) {
  return rows.map(r => {
    const meta = PERFUME_MAP.get(r.perfume_id) || { name: r.perfume_id, image: "", wear: "" };
    return {
      perfume_id: r.perfume_id,
      name: meta.name,
      image: meta.image,
      wear: meta.wear,
      size_ml: Number(r.size_ml),
      price: r.price === null ? null : Number(r.price),
      mrp: r.mrp === null ? null : Number(r.mrp),
      stock: Number(r.stock),
      in_stock: Number(r.in_stock) === 1,
      updated_at: r.updated_at
    };
  });
}

function formatOrder(r) {
  let items = [];
  try { items = JSON.parse(r.items_json || "[]"); } catch { items = []; }
  return {
    id: Number(r.id),
    order_code: r.order_code,
    customer_id: r.customer_id === null || r.customer_id === undefined ? null : Number(r.customer_id),
    customer_email: r.customer_email || "",
    customer_name: r.customer_name,
    customer_phone: r.customer_phone,
    customer_address: r.customer_address,
    customer_pin: r.customer_pin,
    notes: r.notes || "",
    items,
    total_amount: r.total_amount === null ? null : Number(r.total_amount),
    payment_method: ALLOWED_PAYMENTS.has(r.payment_method) ? r.payment_method : "upi",
    payment_status: ALLOWED_PAYMENT_STATUSES.has(r.payment_status) ? r.payment_status : "pending",
    utr: r.utr || "",
    courier: r.courier || "",
    tracking_id: r.tracking_id || "",
    current_location: r.current_location || "",
    status: r.status,
    stock_restored: Number(r.stock_restored) === 1,
    created_at: r.created_at,
    updated_at: r.updated_at
  };
}

/* ---------- Customer auth routes ---------- */

async function createCustomerSession(env, customerId, url) {
  const rawBytes = new Uint8Array(32);
  crypto.getRandomValues(rawBytes);
  const token = bytesToHex(rawBytes);
  const tokenHash = await sha256Hex(token);
  const expiresAt = Date.now() + CUSTOMER_SESSION_TTL_MS;
  await env.DB.batch([
    env.DB.prepare("DELETE FROM customer_sessions WHERE expires_at <= ?").bind(Date.now()),
    env.DB.prepare("INSERT INTO customer_sessions (token_hash, customer_id, expires_at) VALUES (?, ?, ?)").bind(tokenHash, customerId, expiresAt)
  ]);
  return customerCookieHeader(token, url.protocol === "https:", CUSTOMER_SESSION_TTL_MS / 1000);
}

async function handleCustomerRegister(request, env, url) {
  const dbErr = ensureConfigured(env);
  if (dbErr) return json({ ok: false, error: dbErr }, 503);
  if (!isSameOrigin(request, url)) return json({ ok: false, error: "Forbidden origin." }, 403);

  let body;
  try { body = await readJson(request); } catch (e) {
    return badRequest(e.message === "BODY_TOO_LARGE" ? "Request too large." : "Invalid JSON body.");
  }

  const name = cleanStr(body.name, 100);
  const email = cleanStr(body.email, 200).toLowerCase();
  const phone = String(body.phone ?? "").replace(/\D/g, "");
  const password = String(body.password ?? "");

  if (name.length < 2) return badRequest("Please enter your full name.");
  const gmailLocal = email.endsWith("@gmail.com") ? email.slice(0, -10) : "";
  if (!/^[a-z0-9](?:[a-z0-9._%+-]*[a-z0-9])?@gmail\.com$/.test(email) || gmailLocal.length < 3 || gmailLocal.includes("..")) {
    return badRequest("Please enter a valid Gmail address (e.g. yourname@gmail.com).");
  }
  if (!/^\d{10}$/.test(phone)) {
    return badRequest("Please enter a valid 10-digit mobile number.");
  }
  if (password.length > 128) return badRequest("Password is too long.");
  const missing = [];
  if (password.length < 8) missing.push("8+ characters");
  if (!/[A-Z]/.test(password)) missing.push("an uppercase letter");
  if (!/[a-z]/.test(password)) missing.push("a lowercase letter");
  if (!/\d/.test(password)) missing.push("a number");
  if (!/[^A-Za-z0-9\s]/.test(password)) missing.push("a special symbol");
  if (missing.length) {
    return badRequest(`Use a stronger password with ${missing.join(", ")}.`);
  }

  const existing = await env.DB.prepare("SELECT id FROM customers WHERE email = ?").bind(email).first();
  if (existing) return json({ ok: false, error: "An account with this email already exists. Please sign in." }, 409);

  const passwordHash = await hashPassword(password);
  try {
    await env.DB
      .prepare("INSERT INTO customers (name, email, phone, password_hash) VALUES (?, ?, ?, ?)")
      .bind(name, email, phone, passwordHash)
      .run();
  } catch (err) {
    if (/UNIQUE/i.test(String(err?.message || ""))) {
      return json({ ok: false, error: "An account with this email already exists. Please sign in." }, 409);
    }
    throw err;
  }

  const customer = await env.DB
    .prepare("SELECT id, name, email, phone, created_at FROM customers WHERE email = ?")
    .bind(email)
    .first();
  const cookie = await createCustomerSession(env, customer.id, url);
  return json({ ok: true, customer: formatCustomer(customer) }, 201, { "Set-Cookie": cookie });
}

async function handleCustomerLogin(request, env, url) {
  const dbErr = ensureConfigured(env);
  if (dbErr) return json({ ok: false, error: dbErr }, 503);
  if (!isSameOrigin(request, url)) return json({ ok: false, error: "Forbidden origin." }, 403);

  let body;
  try { body = await readJson(request); } catch {
    return badRequest("Invalid request body.");
  }

  const email = cleanStr(body.email, 200).toLowerCase();
  const password = String(body.password ?? "");
  if (!email || !password) return badRequest("Enter both email and password.");

  const customer = await env.DB
    .prepare("SELECT id, name, email, phone, password_hash, created_at FROM customers WHERE email = ?")
    .bind(email)
    .first();

  if (!customer || !(await verifyPassword(password, customer.password_hash))) {
    await new Promise(r => setTimeout(r, 350));
    return json({ ok: false, error: "Invalid email or password." }, 401);
  }

  const cookie = await createCustomerSession(env, customer.id, url);
  return json({ ok: true, customer: formatCustomer(customer) }, 200, { "Set-Cookie": cookie });
}

async function handleCustomerLogout(request, env, url) {
  if (!isSameOrigin(request, url)) return json({ ok: false, error: "Forbidden origin." }, 403);
  const token = parseCookies(request.headers.get("Cookie"))[CUSTOMER_COOKIE];
  if (token && env.DB) {
    const tokenHash = await sha256Hex(token);
    await env.DB.prepare("DELETE FROM customer_sessions WHERE token_hash = ?").bind(tokenHash).run();
  }
  return json({ ok: true }, 200, { "Set-Cookie": customerCookieHeader("", url.protocol === "https:", 0) });
}

async function handleCustomerOrders(request, env) {
  const dbErr = ensureConfigured(env);
  if (dbErr) return json({ ok: false, error: dbErr }, 503);
  const session = await getCustomerSession(request, env);
  if (!session) return json({ ok: false, error: "Please sign in first." }, 401);
  const { results } = await env.DB
    .prepare("SELECT * FROM orders WHERE customer_id = ? ORDER BY id DESC LIMIT 50")
    .bind(session.id)
    .all();
  return json({ ok: true, orders: (results || []).map(formatOrder) });
}

/* ---------- Public routes ---------- */

async function handleCatalog(env) {
  const dbErr = ensureConfigured(env);
  if (dbErr) return json({ ok: false, error: dbErr }, 503);
  const { results } = await env.DB
    .prepare("SELECT perfume_id, size_ml, price, mrp, stock, in_stock, updated_at FROM inventory ORDER BY perfume_id, size_ml")
    .all();
  return json({ ok: true, items: enrichInventory(results || []) });
}

async function handleCreateOrder(request, env, url) {
  const dbErr = ensureConfigured(env);
  if (dbErr) return json({ ok: false, error: dbErr }, 503);
  if (!isSameOrigin(request, url)) return json({ ok: false, error: "Forbidden origin." }, 403);

  const customer = await getCustomerSession(request, env);
  if (!customer) {
    return json({ ok: false, error: "Please create an account or sign in before placing your order." }, 401);
  }

  let body;
  try { body = await readJson(request); } catch (e) {
    return badRequest(e.message === "BODY_TOO_LARGE" ? "Request too large." : "Invalid JSON body.");
  }

  const name = cleanStr(body.name || customer.name, 100);
  const phone = cleanStr(body.phone || customer.phone, 24).replace(/[^\d+\-\s()]/g, "");
  const address = cleanStr(body.address, 400);
  const pin = cleanStr(body.pin, 12).replace(/[^\dA-Za-z\s-]/g, "");
  const notes = cleanStr(body.notes, 300);
  const paymentMethod = cleanStr(body.payment_method, 24).toLowerCase() || "upi";

  if (name.length < 2) return badRequest("Please enter your name.");
  if (phone.replace(/\D/g, "").length < 8) return badRequest("Please enter a valid phone number.");
  if (address.length < 6) return badRequest("Please enter your delivery address.");
  if (pin.replace(/\D/g, "").length < 4) return badRequest("Please enter a valid PIN code.");
  if (!ALLOWED_PAYMENTS.has(paymentMethod)) return badRequest("Please choose a valid payment method.");

  if (!Array.isArray(body.items) || !body.items.length || body.items.length > 20) {
    return badRequest("Your bag is empty.");
  }

  // Deduplicate and validate requested items
  const merged = new Map();
  for (const raw of body.items) {
    const id = cleanStr(raw?.id, 40);
    const size = Number(raw?.size);
    const qty = Number(raw?.qty);
    if (!PERFUME_MAP.has(id) || !ALLOWED_SIZES.has(size) || !Number.isInteger(qty) || qty < 1 || qty > 20) {
      return badRequest("Invalid item in your bag.");
    }
    const key = `${id}::${size}`;
    merged.set(key, Math.min((merged.get(key) || 0) + qty, 20));
  }

  const { results: invRows } = await env.DB
    .prepare("SELECT perfume_id, size_ml, price, stock, in_stock FROM inventory")
    .all();
  const invMap = new Map((invRows || []).map(r => [`${r.perfume_id}::${r.size_ml}`, r]));

  const lineItems = [];
  const updateStmts = [];
  let allPriced = true;
  let totalAmount = 0;

  for (const [key, qty] of merged.entries()) {
    const [id, rawSize] = key.split("::");
    const size = Number(rawSize);
    const meta = PERFUME_MAP.get(id);
    const inv = invMap.get(key);
    if (!inv || Number(inv.in_stock) !== 1) {
      return json({ ok: false, error: `${meta.name} (${size} ml) is currently sold out.` }, 409);
    }
    if (Number(inv.stock) < qty) {
      const avail = Number(inv.stock);
      return json({
        ok: false,
        error: avail === 0
          ? `${meta.name} (${size} ml) is currently sold out.`
          : `Only ${avail} left of ${meta.name} (${size} ml).`
      }, 409);
    }

    const unitPrice = inv.price === null ? null : Number(inv.price);
    const lineTotal = unitPrice === null ? null : unitPrice * qty;
    if (unitPrice === null) allPriced = false;
    else totalAmount += lineTotal;

    lineItems.push({ id, name: meta.name, size, qty, unitPrice, lineTotal });

    // Decrement stock; CHECK (stock >= 0) rolls back the entire batch on concurrent oversell.
    updateStmts.push(
      env.DB
        .prepare("UPDATE inventory SET stock = stock - ?, in_stock = CASE WHEN stock - ? <= 0 THEN 0 ELSE in_stock END, updated_at = datetime('now') WHERE perfume_id = ? AND size_ml = ?")
        .bind(qty, qty, id, size)
    );
  }

  const orderCode = generateOrderCode();
  const finalTotal = allPriced ? totalAmount : null;
  const insertStmt = env.DB
    .prepare(
      `INSERT INTO orders (order_code, customer_id, customer_email, customer_name, customer_phone, customer_address, customer_pin, notes, items_json, total_amount, payment_method, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
    )
    .bind(orderCode, customer.id, customer.email, name, phone, address, pin, notes, JSON.stringify(lineItems), finalTotal, paymentMethod);
  const logPayStmt = env.DB
    .prepare(
      `INSERT INTO payment_events (order_id, order_code, customer_name, customer_email, amount, payment_method, event_type, old_status, new_status, utr, actor, note)
       SELECT id, order_code, customer_name, customer_email, total_amount, payment_method, 'order_created', '', 'pending', '', 'customer', 'Order placed — awaiting UPI payment'
       FROM orders WHERE order_code = ?`
    )
    .bind(orderCode);
  const syncPhoneStmt = phone
    ? [env.DB.prepare("UPDATE customers SET phone = ?, updated_at = datetime('now') WHERE id = ? AND (phone = '' OR phone IS NULL)").bind(phone, customer.id)]
    : [];

  try {
    await env.DB.batch([...updateStmts, insertStmt, logPayStmt, ...syncPhoneStmt]);
  } catch (err) {
    const msg = String(err?.message || "");
    if (/CHECK constraint|CONSTRAINT/i.test(msg)) {
      return json({ ok: false, error: "Stock changed while placing your order. Please refresh and try again." }, 409);
    }
    throw err;
  }

  return json({
    ok: true,
    order: {
      order_code: orderCode,
      items: lineItems,
      total_amount: finalTotal,
      payment_method: paymentMethod,
      payment_status: "pending",
      status: "pending"
    }
  }, 201);
}

async function handleSubmitPaymentRef(request, env, url, orderCodeRaw) {
  const dbErr = ensureConfigured(env);
  if (dbErr) return json({ ok: false, error: dbErr }, 503);
  if (!isSameOrigin(request, url)) return json({ ok: false, error: "Forbidden origin." }, 403);

  const customer = await getCustomerSession(request, env);
  if (!customer) return json({ ok: false, error: "Please sign in to submit payment details." }, 401);

  const orderCode = cleanStr(orderCodeRaw, 20).toUpperCase();
  let body;
  try { body = await readJson(request); } catch {
    return badRequest("Invalid JSON body.");
  }

  const utr = cleanStr(body.utr, 32).replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (utr.length < 6) return badRequest("Please enter a valid UPI Transaction ID / UTR (at least 6 characters).");

  const existing = await env.DB
    .prepare("SELECT id, customer_id, customer_name, customer_email, total_amount, payment_method, payment_status FROM orders WHERE order_code = ?")
    .bind(orderCode)
    .first();
  if (!existing || Number(existing.customer_id) !== Number(customer.id)) {
    return json({ ok: false, error: "Order not found." }, 404);
  }
  if (existing.payment_status === "paid") {
    return json({ ok: true, payment_status: "paid", utr });
  }

  await env.DB.batch([
    env.DB
      .prepare("UPDATE orders SET utr = ?, payment_status = 'submitted', updated_at = datetime('now') WHERE id = ?")
      .bind(utr, existing.id),
    env.DB
      .prepare(
        `INSERT INTO payment_events (order_id, order_code, customer_name, customer_email, amount, payment_method, event_type, old_status, new_status, utr, actor, note)
         VALUES (?, ?, ?, ?, ?, ?, 'utr_submitted', ?, 'submitted', ?, 'customer', 'Customer submitted UPI UTR reference')`
      )
      .bind(existing.id, orderCode, existing.customer_name || customer.name, existing.customer_email || customer.email, existing.total_amount, existing.payment_method || "upi", existing.payment_status || "pending", utr)
  ]);

  return json({ ok: true, payment_status: "submitted", utr });
}

async function handleTrackLookup(request, env, url) {
  const dbErr = ensureConfigured(env);
  if (dbErr) return json({ ok: false, error: dbErr }, 503);
  if (!isSameOrigin(request, url)) return json({ ok: false, error: "Forbidden origin." }, 403);

  let body;
  try { body = await readJson(request); } catch {
    return badRequest("Invalid JSON body.");
  }

  const orderCode = cleanStr(body.order_code, 20).toUpperCase();
  const phoneDigits = String(body.phone ?? "").replace(/\D/g, "").slice(-10);
  if (!orderCode || phoneDigits.length < 8) {
    return badRequest("Enter your order code and phone number.");
  }

  const row = await env.DB.prepare("SELECT * FROM orders WHERE UPPER(order_code) = ?").bind(orderCode).first();
  const storedDigits = String(row?.customer_phone || "").replace(/\D/g, "").slice(-10);
  if (!row || storedDigits !== phoneDigits) {
    await new Promise(r => setTimeout(r, 250));
    return json({ ok: false, error: "Order not found. Check your order code and phone number." }, 404);
  }

  const full = formatOrder(row);
  // Privacy: omit street address on unauthenticated lookup
  return json({
    ok: true,
    order: {
      order_code: full.order_code,
      items: full.items,
      total_amount: full.total_amount,
      payment_method: full.payment_method,
      payment_status: full.payment_status,
      utr: full.utr,
      status: full.status,
      courier: full.courier,
      tracking_id: full.tracking_id,
      current_location: full.current_location,
      customer_pin: full.customer_pin,
      created_at: full.created_at,
      updated_at: full.updated_at
    }
  });
}

/* ---------- Auth routes ---------- */

async function handleLogin(request, env, url) {
  const dbErr = ensureConfigured(env);
  if (dbErr) return json({ ok: false, error: dbErr }, 503);
  const authErr = ensureAuthConfigured(env);
  if (authErr) return json({ ok: false, error: authErr }, 503);
  if (!isSameOrigin(request, url)) return json({ ok: false, error: "Forbidden origin." }, 403);

  let body;
  try { body = await readJson(request); } catch {
    return badRequest("Invalid request body.");
  }

  const email = cleanStr(body.email, 200).toLowerCase();
  const password = String(body.password ?? "");
  if (!email || !password) return badRequest("Enter both email and password.");

  const expectedEmail = String(env.ADMIN_EMAIL).trim().toLowerCase();
  const emailMatch = timingSafeEqual(enc.encode(email.padEnd(200, "\0")), enc.encode(expectedEmail.padEnd(200, "\0")));
  const passMatch = await verifyPassword(password, env.ADMIN_PASSWORD_HASH);

  if (!emailMatch || !passMatch) {
    await new Promise(r => setTimeout(r, 350)); // Small delay slows brute-force attempts
    return json({ ok: false, error: "Invalid email or password." }, 401);
  }

  const rawBytes = new Uint8Array(32);
  crypto.getRandomValues(rawBytes);
  const token = bytesToHex(rawBytes);
  const tokenHash = await sha256Hex(token);
  const expiresAt = Date.now() + SESSION_TTL_MS;

  await env.DB.batch([
    env.DB.prepare("DELETE FROM admin_sessions WHERE expires_at <= ?").bind(Date.now()),
    env.DB.prepare("INSERT INTO admin_sessions (token_hash, admin_email, expires_at) VALUES (?, ?, ?)").bind(tokenHash, expectedEmail, expiresAt)
  ]);

  return json(
    { ok: true, email: expectedEmail },
    200,
    { "Set-Cookie": sessionCookieHeader(token, url.protocol === "https:", SESSION_TTL_MS / 1000) }
  );
}

async function handleLogout(request, env, url) {
  if (!isSameOrigin(request, url)) return json({ ok: false, error: "Forbidden origin." }, 403);
  const token = parseCookies(request.headers.get("Cookie"))[SESSION_COOKIE];
  if (token && env.DB) {
    const tokenHash = await sha256Hex(token);
    await env.DB.prepare("DELETE FROM admin_sessions WHERE token_hash = ?").bind(tokenHash).run();
  }
  return json({ ok: true }, 200, { "Set-Cookie": sessionCookieHeader("", url.protocol === "https:", 0) });
}

/* ---------- Protected admin routes ---------- */

async function handleOverview(env) {
  const [ordersRes, invRes, custRes] = await Promise.all([
    env.DB.prepare("SELECT status, total_amount FROM orders").all(),
    env.DB.prepare("SELECT stock, in_stock FROM inventory").all(),
    env.DB.prepare("SELECT COUNT(*) AS cnt FROM customers").first()
  ]);
  const orders = ordersRes.results || [];
  const inv = invRes.results || [];

  let revenue = 0;
  let pending = 0;
  for (const o of orders) {
    if (o.status === "pending") pending++;
    if (o.status !== "cancelled" && o.total_amount !== null) revenue += Number(o.total_amount);
  }
  let totalStock = 0;
  let lowStock = 0;
  let outOfStock = 0;
  for (const item of inv) {
    const s = Number(item.stock);
    totalStock += s;
    if (Number(item.in_stock) !== 1 || s === 0) outOfStock++;
    else if (s <= 5) lowStock++;
  }

  return json({
    ok: true,
    stats: {
      total_orders: orders.length,
      pending_orders: pending,
      revenue,
      total_stock: totalStock,
      low_stock: lowStock,
      out_of_stock: outOfStock,
      total_customers: Number(custRes?.cnt || 0)
    }
  });
}

async function handleListCustomers(env, url) {
  const q = cleanStr(url.searchParams.get("q"), 80).toLowerCase();
  let sql = `
    SELECT
      c.id, c.name, c.email, c.phone, c.created_at,
      COUNT(o.id) AS order_count,
      COALESCE(SUM(CASE WHEN o.status != 'cancelled' AND o.total_amount IS NOT NULL THEN o.total_amount ELSE 0 END), 0) AS total_spent
    FROM customers c
    LEFT JOIN orders o ON o.customer_id = c.id
  `;
  const params = [];
  if (q) {
    sql += " WHERE LOWER(c.name) LIKE ? OR LOWER(c.email) LIKE ? OR LOWER(c.phone) LIKE ?";
    const like = `%${q}%`;
    params.push(like, like, like);
  }
  sql += " GROUP BY c.id ORDER BY c.id DESC LIMIT 250";
  const { results } = await env.DB.prepare(sql).bind(...params).all();
  return json({
    ok: true,
    customers: (results || []).map(r => ({
      id: Number(r.id),
      name: r.name,
      email: r.email,
      phone: r.phone || "",
      created_at: r.created_at,
      order_count: Number(r.order_count || 0),
      total_spent: Number(r.total_spent || 0)
    }))
  });
}

async function handleUpdateInventory(request, env) {
  let body;
  try { body = await readJson(request); } catch {
    return badRequest("Invalid JSON body.");
  }

  const perfumeId = cleanStr(body.perfume_id, 40);
  const sizeMl = Number(body.size_ml);
  if (!PERFUME_MAP.has(perfumeId) || !ALLOWED_SIZES.has(sizeMl)) {
    return badRequest("Unknown perfume or size.");
  }

  const priceRaw = body.price === "" || body.price === null || body.price === undefined ? null : Number(body.price);
  const mrpRaw = body.mrp === "" || body.mrp === null || body.mrp === undefined ? null : Number(body.mrp);
  const stock = Number(body.stock);
  const inStock = body.in_stock ? 1 : 0;

  if (priceRaw !== null && (!Number.isFinite(priceRaw) || priceRaw < 0 || priceRaw > 1000000)) {
    return badRequest("Price must be a non-negative number or blank.");
  }
  if (mrpRaw !== null && (!Number.isFinite(mrpRaw) || mrpRaw < 0 || mrpRaw > 1000000)) {
    return badRequest("MRP must be a non-negative number or blank.");
  }
  if (!Number.isInteger(stock) || stock < 0 || stock > 100000) {
    return badRequest("Stock must be a whole number (0 or higher).");
  }

  const price = priceRaw === null ? null : Math.round(priceRaw);
  const mrp = mrpRaw === null ? null : Math.round(mrpRaw);

  await env.DB
    .prepare(
      `INSERT INTO inventory (perfume_id, size_ml, price, mrp, stock, in_stock, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(perfume_id, size_ml) DO UPDATE SET
         price = excluded.price,
         mrp = excluded.mrp,
         stock = excluded.stock,
         in_stock = excluded.in_stock,
         updated_at = datetime('now')`
    )
    .bind(perfumeId, sizeMl, price, mrp, stock, inStock)
    .run();

  const row = await env.DB
    .prepare("SELECT perfume_id, size_ml, price, mrp, stock, in_stock, updated_at FROM inventory WHERE perfume_id = ? AND size_ml = ?")
    .bind(perfumeId, sizeMl)
    .first();

  return json({ ok: true, item: enrichInventory([row])[0] });
}

async function handleListOrders(env, url) {
  const status = cleanStr(url.searchParams.get("status"), 20).toLowerCase();
  const q = cleanStr(url.searchParams.get("q"), 80).toLowerCase();

  let sql = "SELECT * FROM orders";
  const clauses = [];
  const params = [];

  if (status && status !== "all") {
    if (!ALLOWED_STATUSES.has(status)) return badRequest("Invalid status filter.");
    clauses.push("status = ?");
    params.push(status);
  }
  if (q) {
    clauses.push("(LOWER(order_code) LIKE ? OR LOWER(customer_name) LIKE ? OR LOWER(customer_phone) LIKE ? OR LOWER(customer_pin) LIKE ?)");
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }
  if (clauses.length) sql += " WHERE " + clauses.join(" AND ");
  sql += " ORDER BY id DESC LIMIT 250";

  const { results } = await env.DB.prepare(sql).bind(...params).all();
  return json({ ok: true, orders: (results || []).map(formatOrder) });
}

async function handleUpdateOrder(request, env, id) {
  const orderId = Number(id);
  if (!Number.isInteger(orderId) || orderId < 1) return badRequest("Invalid order ID.");

  let body;
  try { body = await readJson(request); } catch {
    return badRequest("Invalid JSON body.");
  }

  const existing = await env.DB.prepare("SELECT * FROM orders WHERE id = ?").bind(orderId).first();
  if (!existing) return json({ ok: false, error: "Order not found." }, 404);

  const nextStatus = body.status !== undefined ? cleanStr(body.status, 20).toLowerCase() : existing.status;
  if (!ALLOWED_STATUSES.has(nextStatus)) return badRequest("Invalid order status.");
  const nextPayStatus = body.payment_status !== undefined ? cleanStr(body.payment_status, 20).toLowerCase() : (existing.payment_status || "pending");
  if (!ALLOWED_PAYMENT_STATUSES.has(nextPayStatus)) return badRequest("Invalid payment status.");
  const nextNotes = body.notes !== undefined ? cleanStr(body.notes, 500) : existing.notes;
  const nextCourier = body.courier !== undefined ? cleanStr(body.courier, 80) : (existing.courier || "");
  const nextTrackingId = body.tracking_id !== undefined ? cleanStr(body.tracking_id, 80) : (existing.tracking_id || "");
  const nextLocation = body.current_location !== undefined ? cleanStr(body.current_location, 140) : (existing.current_location || "");
  const shouldRestore = body.restore_stock === true && nextStatus === "cancelled" && Number(existing.stock_restored) === 0;

  const stmts = [];
  if (shouldRestore) {
    let items = [];
    try { items = JSON.parse(existing.items_json || "[]"); } catch { items = []; }
    for (const it of items) {
      const qty = Number(it.qty);
      const size = Number(it.size);
      if (PERFUME_MAP.has(it.id) && ALLOWED_SIZES.has(size) && Number.isInteger(qty) && qty > 0) {
        stmts.push(
          env.DB
            .prepare("UPDATE inventory SET stock = stock + ?, in_stock = 1, updated_at = datetime('now') WHERE perfume_id = ? AND size_ml = ?")
            .bind(qty, it.id, size)
        );
      }
    }
    stmts.push(
      env.DB
        .prepare("UPDATE orders SET status = ?, payment_status = ?, notes = ?, courier = ?, tracking_id = ?, current_location = ?, stock_restored = 1, updated_at = datetime('now') WHERE id = ?")
        .bind(nextStatus, nextPayStatus, nextNotes, nextCourier, nextTrackingId, nextLocation, orderId)
    );
  } else {
    stmts.push(
      env.DB
        .prepare("UPDATE orders SET status = ?, payment_status = ?, notes = ?, courier = ?, tracking_id = ?, current_location = ?, updated_at = datetime('now') WHERE id = ?")
        .bind(nextStatus, nextPayStatus, nextNotes, nextCourier, nextTrackingId, nextLocation, orderId)
    );
  }

  const oldPayStatus = existing.payment_status || "pending";
  if (nextPayStatus !== oldPayStatus) {
    stmts.push(
      env.DB
        .prepare(
          `INSERT INTO payment_events (order_id, order_code, customer_name, customer_email, amount, payment_method, event_type, old_status, new_status, utr, actor, note)
           VALUES (?, ?, ?, ?, ?, ?, 'status_changed', ?, ?, ?, 'admin', ?)`
        )
        .bind(
          orderId,
          existing.order_code,
          existing.customer_name,
          existing.customer_email || "",
          existing.total_amount,
          existing.payment_method || "upi",
          oldPayStatus,
          nextPayStatus,
          existing.utr || "",
          nextPayStatus === "paid" ? "Payment verified & marked paid" : `Admin changed payment status to ${nextPayStatus}`
        )
    );
  }

  await env.DB.batch(stmts);
  const updated = await env.DB.prepare("SELECT * FROM orders WHERE id = ?").bind(orderId).first();
  return json({ ok: true, order: formatOrder(updated) });
}

async function handleListPayments(env, url) {
  const status = cleanStr(url.searchParams.get("status"), 20).toLowerCase();
  const q = cleanStr(url.searchParams.get("q"), 80).toLowerCase();

  const { results: allOrders } = await env.DB
    .prepare("SELECT id, order_code, customer_name, customer_email, customer_phone, total_amount, payment_method, payment_status, status, utr, created_at, updated_at FROM orders ORDER BY id DESC LIMIT 300")
    .all();

  const rows = allOrders || [];
  let collected = 0;
  let verifying = 0;
  let verifyingCount = 0;
  let awaiting = 0;
  let awaitingCount = 0;

  for (const o of rows) {
    if (o.status === "cancelled") continue;
    const amt = o.total_amount === null ? 0 : Number(o.total_amount);
    if (o.payment_status === "paid") collected += amt;
    else if (o.payment_status === "submitted") { verifying += amt; verifyingCount++; }
    else { awaiting += amt; awaitingCount++; }
  }

  const payments = rows
    .filter(o => {
      if (status && status !== "all") {
        if (!ALLOWED_PAYMENT_STATUSES.has(status)) return false;
        if ((o.payment_status || "pending") !== status) return false;
      }
      if (q) {
        const hay = `${o.order_code} ${o.customer_name} ${o.customer_email} ${o.customer_phone} ${o.utr}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .map(o => ({
      order_id: Number(o.id),
      order_code: o.order_code,
      customer_name: o.customer_name,
      customer_email: o.customer_email || "",
      customer_phone: o.customer_phone || "",
      total_amount: o.total_amount === null ? null : Number(o.total_amount),
      payment_method: ALLOWED_PAYMENTS.has(o.payment_method) ? o.payment_method : "upi",
      payment_status: ALLOWED_PAYMENT_STATUSES.has(o.payment_status) ? o.payment_status : "pending",
      order_status: o.status,
      utr: o.utr || "",
      created_at: o.created_at,
      updated_at: o.updated_at
    }));

  const { results: evRows } = await env.DB
    .prepare("SELECT id, order_id, order_code, customer_name, customer_email, amount, payment_method, event_type, old_status, new_status, utr, actor, note, created_at FROM payment_events ORDER BY id DESC LIMIT 200")
    .all();

  const events = (evRows || []).filter(ev => {
    if (status && status !== "all" && ALLOWED_PAYMENT_STATUSES.has(status) && ev.new_status !== status) return false;
    if (q) {
      const hay = `${ev.order_code} ${ev.customer_name} ${ev.customer_email} ${ev.utr} ${ev.note}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }).map(ev => ({
    id: Number(ev.id),
    order_id: Number(ev.order_id),
    order_code: ev.order_code,
    customer_name: ev.customer_name,
    customer_email: ev.customer_email,
    amount: ev.amount === null ? null : Number(ev.amount),
    payment_method: ev.payment_method || "upi",
    event_type: ev.event_type,
    old_status: ev.old_status || "",
    new_status: ev.new_status || "pending",
    utr: ev.utr || "",
    actor: ev.actor || "system",
    note: ev.note || "",
    created_at: ev.created_at
  }));

  return json({
    ok: true,
    summary: {
      collected,
      verifying,
      verifying_count: verifyingCount,
      awaiting,
      awaiting_count: awaitingCount,
      total_count: rows.length
    },
    payments,
    events
  });
}

async function handleDeleteOrder(env, id) {
  const orderId = Number(id);
  if (!Number.isInteger(orderId) || orderId < 1) return badRequest("Invalid order ID.");
  const existing = await env.DB.prepare("SELECT id FROM orders WHERE id = ?").bind(orderId).first();
  if (!existing) return json({ ok: false, error: "Order not found." }, 404);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM payment_events WHERE order_id = ?").bind(orderId),
    env.DB.prepare("DELETE FROM orders WHERE id = ?").bind(orderId)
  ]);
  return json({ ok: true });
}

async function handleDeleteCustomer(env, id) {
  const customerId = Number(id);
  if (!Number.isInteger(customerId) || customerId < 1) return badRequest("Invalid customer ID.");
  const existing = await env.DB.prepare("SELECT id, email FROM customers WHERE id = ?").bind(customerId).first();
  if (!existing) return json({ ok: false, error: "Customer not found." }, 404);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM customer_sessions WHERE customer_id = ?").bind(customerId),
    env.DB.prepare("UPDATE orders SET customer_id = NULL WHERE customer_id = ?").bind(customerId),
    env.DB.prepare("DELETE FROM customers WHERE id = ?").bind(customerId)
  ]);
  return json({ ok: true });
}

/* ---------- Main router ---------- */

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method.toUpperCase();

    if (!path.startsWith("/api/")) {
      return env.ASSETS.fetch(request);
    }

    try {
      // Public API
      if (path === "/api/catalog" && method === "GET") return await handleCatalog(env);
      if (path === "/api/orders" && method === "POST") return await handleCreateOrder(request, env, url);
      if (path === "/api/track" && method === "POST") return await handleTrackLookup(request, env, url);

      const payMatch = path.match(/^\/api\/orders\/([A-Za-z0-9-]+)\/payment$/);
      if (payMatch && method === "POST") return await handleSubmitPaymentRef(request, env, url, payMatch[1]);

      // Customer Auth API
      if (path === "/api/auth/register" && method === "POST") return await handleCustomerRegister(request, env, url);
      if (path === "/api/auth/login" && method === "POST") return await handleCustomerLogin(request, env, url);
      if (path === "/api/auth/logout" && method === "POST") return await handleCustomerLogout(request, env, url);
      if (path === "/api/auth/me" && method === "GET") {
        const dbErr = ensureConfigured(env);
        if (dbErr) return json({ ok: false, error: dbErr }, 503);
        const c = await getCustomerSession(request, env);
        if (!c) return json({ ok: false, error: "Not signed in." }, 401);
        return json({ ok: true, customer: formatCustomer(c) });
      }
      if (path === "/api/auth/orders" && method === "GET") return await handleCustomerOrders(request, env);

      // Auth API (Admin)
      if (path === "/api/admin/login" && method === "POST") return await handleLogin(request, env, url);
      if (path === "/api/admin/logout" && method === "POST") return await handleLogout(request, env, url);

      // Protected Admin API
      if (path.startsWith("/api/admin/")) {
        if (method !== "GET" && !isSameOrigin(request, url)) {
          return json({ ok: false, error: "Forbidden origin." }, 403);
        }
        const auth = await requireAdmin(request, env);
        if (auth.error) return auth.error;

        if (path === "/api/admin/me" && method === "GET") {
          return json({ ok: true, email: auth.session.admin_email });
        }
        if (path === "/api/admin/overview" && method === "GET") return await handleOverview(env);
        if (path === "/api/admin/payments" && method === "GET") return await handleListPayments(env, url);
        if (path === "/api/admin/customers" && method === "GET") return await handleListCustomers(env, url);
        if (path === "/api/admin/inventory" && method === "GET") return await handleCatalog(env);
        if (path === "/api/admin/inventory" && method === "PUT") return await handleUpdateInventory(request, env);
        if (path === "/api/admin/orders" && method === "GET") return await handleListOrders(env, url);

        const orderMatch = path.match(/^\/api\/admin\/orders\/(\d+)$/);
        if (orderMatch) {
          if (method === "PATCH") return await handleUpdateOrder(request, env, orderMatch[1]);
          if (method === "DELETE") return await handleDeleteOrder(env, orderMatch[1]);
        }

        const custMatch = path.match(/^\/api\/admin\/customers\/(\d+)$/);
        if (custMatch && method === "DELETE") {
          return await handleDeleteCustomer(env, custMatch[1]);
        }
      }

      return json({ ok: false, error: "Not found." }, 404);
    } catch (err) {
      console.error("Worker error:", err);
      return json({ ok: false, error: "Server error. Please try again." }, 500);
    }
  }
};
