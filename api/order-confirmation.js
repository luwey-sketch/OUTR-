const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const orderNumberPattern = /^OUTR-[A-Z0-9-]{4,48}$/;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function formatPrice(value) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
}

function parseOrder(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const { orderNumber, customer, items, total } = body;
  if (
    typeof orderNumber !== "string" ||
    !orderNumberPattern.test(orderNumber) ||
    !customer ||
    typeof customer.name !== "string" ||
    customer.name.trim().length < 1 ||
    customer.name.length > 100 ||
    typeof customer.email !== "string" ||
    customer.email.length > 254 ||
    !emailPattern.test(customer.email) ||
    !Array.isArray(items) ||
    items.length < 1 ||
    items.length > 30 ||
    !Number.isFinite(total)
  ) {
    return null;
  }

  const validItems = items.every((item) =>
    item &&
    typeof item.name === "string" &&
    item.name.trim().length > 0 &&
    item.name.length <= 100 &&
    Number.isFinite(item.price) &&
    item.price >= 0 &&
    item.price <= 99999 &&
    Number.isInteger(item.quantity) &&
    item.quantity >= 1 &&
    item.quantity <= 99
  );
  if (!validItems) return null;

  const calculatedTotal = Math.round(items.reduce((sum, item) => sum + item.price * item.quantity, 0) * 100) / 100;
  const normalizedTotal = Math.round(total * 100) / 100;
  if (normalizedTotal !== calculatedTotal) return null;

  return {
    orderNumber,
    name: customer.name.trim(),
    email: customer.email.trim(),
    items,
    total: normalizedTotal
  };
}

function createEmail(order) {
  const lines = order.items.map((item) =>
    `${item.quantity} × ${item.name} — ${formatPrice(item.price)} each`
  );
  const text = [
    `Hi ${order.name},`,
    "",
    "Thank you for shopping with OUTR. We have received your order.",
    `Order number: ${order.orderNumber}`,
    "",
    "Order details:",
    ...lines,
    "",
    `Order total: ${formatPrice(order.total)}`,
    "",
    "This email confirms receipt of your order details. No payment has been collected.",
    "",
    "Thank you,",
    "OUTR."
  ].join("\n");
  const itemsHtml = order.items.map((item) =>
    `<li>${item.quantity} × ${escapeHtml(item.name)} — ${formatPrice(item.price)} each</li>`
  ).join("");
  const html = [
    `<p>Hi ${escapeHtml(order.name)},</p>`,
    "<p>Thank you for shopping with OUTR. We have received your order.</p>",
    `<p><strong>Order number:</strong> ${escapeHtml(order.orderNumber)}</p>`,
    `<p><strong>Order details:</strong></p><ul>${itemsHtml}</ul>`,
    `<p><strong>Order total:</strong> ${formatPrice(order.total)}</p>`,
    "<p>This email confirms receipt of your order details. No payment has been collected.</p>",
    "<p>Thank you,<br>OUTR.</p>"
  ].join("");
  return {
    subject: `OUTR. order received — ${order.orderNumber}`,
    text,
    html
  };
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const contentType = String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") {
    return res.status(415).json({ error: "Send the order as JSON." });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.OUTR_FROM_EMAIL;
  if (!apiKey || !from) {
    return res.status(503).json({ error: "Order email isn't configured yet." });
  }

  const order = parseOrder(req.body);
  if (!order) {
    return res.status(400).json({ error: "Order details are invalid." });
  }

  const message = createEmail(order);
  let resendResponse;
  try {
    resendResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": order.orderNumber
      },
      body: JSON.stringify({
        from,
        to: [order.email],
        subject: message.subject,
        text: message.text,
        html: message.html
      })
    });
  } catch (error) {
    console.error("Resend request failed.", error);
    return res.status(502).json({ error: "Confirmation email couldn't be sent." });
  }

  if (!resendResponse.ok) {
    console.error("Resend rejected the order confirmation.", resendResponse.status);
    return res.status(502).json({ error: "Confirmation email couldn't be sent." });
  }

  return res.status(200).json({ sent: true });
};
