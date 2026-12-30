const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});

const basicAuth = (key, secret) => "Basic " + btoa(key + ":" + secret);

async function hmacHex(secret, message) {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return [...new Uint8Array(signature)].map(b => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function getProducts(env, request) {
  const url = new URL("/data/products.json", request.url);
  const response = await env.ASSETS.fetch(new Request(url));
  if (!response.ok) throw new Error("Store catalogue unavailable");
  return response.json();
}

async function createOrder(request, env) {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    return json({ error: "Payment gateway is not configured." }, 503);
  }

  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
  if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 30) {
    return json({ error: "Your bag is empty or invalid." }, 400);
  }

  const customer = body.customer || {};
  const required = ["name", "phone", "address", "city", "state", "pincode"];
  if (required.some(k => typeof customer[k] !== "string" || !customer[k].trim() || customer[k].length > 180)) {
    return json({ error: "Please provide complete delivery details." }, 400);
  }
  if (!/^[6-9]\d{9}$/.test(customer.phone.replace(/\D/g, "")) || !/^\d{6}$/.test(customer.pincode.trim())) {
    return json({ error: "Please check the mobile number and six-digit PIN code." }, 400);
  }

  const products = await getProducts(env, request);
  let subtotal = 0;
  const lineItems = [];

  for (const item of body.items) {
    const product = products.find(p => p.id === item.productId && p.active);
    const variant = product?.variants?.find(v => v.sku === item.variantSku);
    const qty = Number(item.quantity);
    if (!product || !variant || !Number.isInteger(qty) || qty < 1 || qty > 10) {
      return json({ error: "One or more cart items are invalid. Please refresh your bag." }, 400);
    }
    subtotal += Number(product.price) * qty;
    lineItems.push({ sku: variant.sku, name: product.name, size: variant.size, quantity: qty, unit_price: Number(product.price) });
  }

  const shipping = subtotal >= 1499 ? 0 : 79;
  const amount = subtotal + shipping;
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 500000) {
    return json({ error: "Order amount is outside the supported range." }, 400);
  }

  const orderPayload = {
    amount: amount * 100,
    currency: "INR",
    receipt: "FA-" + crypto.randomUUID().replace(/-/g, "").slice(0, 18),
    notes: {
      source: "fashionableandaaz.in",
      item_summary: lineItems.map(x => x.sku + "x" + x.quantity).join(",").slice(0, 250),
      subtotal_inr: String(subtotal),
      shipping_inr: String(shipping),
      customer_name: customer.name.trim().slice(0, 80),
      customer_phone: customer.phone.replace(/\D/g, "").slice(-10),
      delivery_address: customer.address.trim().slice(0, 180),
      delivery_city: customer.city.trim().slice(0, 80),
      delivery_state: customer.state.trim().slice(0, 80),
      delivery_pincode: customer.pincode.trim()
    }
  };

  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      "authorization": basicAuth(env.RAZORPAY_KEY_ID, env.RAZORPAY_KEY_SECRET),
      "content-type": "application/json"
    },
    body: JSON.stringify(orderPayload)
  });
  const result = await response.json();
  if (!response.ok) return json({ error: "Razorpay could not create the order.", details: result.error?.description || "Please try again." }, 502);

  return json({
    orderId: result.id,
    amount: result.amount,
    currency: result.currency,
    keyId: env.RAZORPAY_KEY_ID,
    subtotal,
    shipping,
    total: amount,
    items: lineItems
  });
}

async function verifyPayment(request, env) {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    return json({ error: "Payment gateway is not configured." }, 503);
  }
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = body || {};
  if (![razorpay_order_id, razorpay_payment_id, razorpay_signature].every(x => typeof x === "string" && x.length < 200)) {
    return json({ error: "Payment details are incomplete." }, 400);
  }

  const expected = await hmacHex(env.RAZORPAY_KEY_SECRET, razorpay_order_id + "|" + razorpay_payment_id);
  if (!safeEqual(expected, razorpay_signature)) return json({ verified: false, error: "Payment signature could not be verified." }, 400);

  const authHeaders = { "authorization": basicAuth(env.RAZORPAY_KEY_ID, env.RAZORPAY_KEY_SECRET) };
  const [paymentResponse, orderResponse] = await Promise.all([
    fetch("https://api.razorpay.com/v1/payments/" + encodeURIComponent(razorpay_payment_id), { headers: authHeaders }),
    fetch("https://api.razorpay.com/v1/orders/" + encodeURIComponent(razorpay_order_id), { headers: authHeaders })
  ]);
  const [payment, razorpayOrder] = await Promise.all([paymentResponse.json(), orderResponse.json()]);
  if (!paymentResponse.ok || !orderResponse.ok ||
      payment.order_id !== razorpay_order_id ||
      payment.status !== "captured" ||
      payment.amount !== razorpayOrder.amount ||
      payment.currency !== "INR" ||
      razorpayOrder.currency !== "INR") {
    return json({ verified: false, error: "Payment status or amount could not be confirmed against the Razorpay order." }, 409);
  }
  return json({
    verified: true,
    paymentId: payment.id,
    orderId: payment.order_id,
    status: payment.status,
    amount: payment.amount,
    currency: payment.currency
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "POST" && url.pathname === "/api/payments/create-order") {
      try { return await createOrder(request, env); }
      catch { return json({ error: "Unable to create payment order. Please try again." }, 500); }
    }
    if (request.method === "POST" && url.pathname === "/api/payments/verify") {
      try { return await verifyPayment(request, env); }
      catch { return json({ error: "Unable to verify payment. Please contact support before retrying." }, 500); }
    }
    return env.ASSETS.fetch(request);
  }
};
