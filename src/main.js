import { functionName, invokeFunction, isBackendConfigured, loadProducts } from "./api.js";
import { quoteLockerDelivery } from "./integrations/courier-guy.js";

const cart = new Map();
let productsBySlug = new Map();
let deliveryQuote = null;
const money = (cents) => new Intl.NumberFormat("en-ZA", {
  style: "currency", currency: "ZAR", maximumFractionDigits: 0,
}).format(cents / 100);

function statusBanner(message, kind = "info") {
  let banner = document.querySelector("[data-store-status]");
  if (!banner) {
    banner = document.createElement("p");
    banner.dataset.storeStatus = "";
    banner.setAttribute("role", "status");
    banner.style.cssText = "margin:0;padding:12px 5.5%;text-align:center;font-size:13px;background:#fff4f8;color:#533042";
    document.querySelector(".trust")?.after(banner);
  }
  banner.dataset.kind = kind;
  banner.textContent = message;
}

function cardSlug(card) {
  const name = card.querySelector("h3")?.textContent?.trim() || "";
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function renderProducts(products) {
  productsBySlug = new Map(products.map((product) => [product.slug, product]));
  for (const card of document.querySelectorAll(".product")) {
    const slug = cardSlug(card);
    const product = productsBySlug.get(slug);
    if (!product) {
      card.hidden = true;
      continue;
    }
    card.hidden = false;
    card.dataset.slug = slug;
    const price = card.querySelector(".buy-row strong");
    if (price) price.textContent = money(product.price_cents);
    const button = card.querySelector("button");
    if (!button) continue;
    button.removeAttribute("onclick");
    button.dataset.addProduct = slug;
    button.disabled = !isBackendConfigured || product.stock_quantity < 1;
    button.textContent = !isBackendConfigured ? "STORE SETUP IN PROGRESS" :
      product.stock_quantity < 1 ? "CURRENTLY UNAVAILABLE" : "ADD TO BAG";
    button.setAttribute("aria-label", `${button.textContent}: ${product.name}`);
  }
}

function renderCart() {
  const entries = [...cart.values()];
  const count = entries.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = entries.reduce((sum, item) => sum + item.product.price_cents * item.quantity, 0);
  const countNode = document.getElementById("count");
  const itemsNode = document.getElementById("cart-items");
  const subtotalNode = document.getElementById("subtotal");
  if (countNode) countNode.textContent = String(count);
  if (subtotalNode) subtotalNode.textContent = money(subtotal);
  if (!itemsNode) return;
  itemsNode.replaceChildren();
  if (!entries.length) {
    itemsNode.textContent = "Your bag is empty.";
    return;
  }
  for (const { product, quantity } of entries) {
    const row = document.createElement("div");
    row.className = "cart-line";
    const title = document.createElement("span");
    title.textContent = `${product.name} × ${quantity}`;
    const amount = document.createElement("strong");
    amount.textContent = money(product.price_cents * quantity);
    row.append(title, amount);
    itemsNode.append(row);
  }
}

function addProduct(slug) {
  const product = productsBySlug.get(slug);
  if (!product || product.stock_quantity < 1) return;
  const entry = cart.get(slug) || { product, quantity: 0 };
  if (entry.quantity >= Math.min(5, product.stock_quantity)) {
    statusBanner("That is the available quantity for this style.", "warning");
    return;
  }
  entry.quantity += 1;
  cart.set(slug, entry);
  renderCart();
  document.getElementById("drawer")?.classList.add("open");
}

function openCheckout() {
  if (!cart.size) {
    statusBanner("Add an available style to your bag before checkout.", "warning");
    return;
  }
  const modal = document.querySelector("[data-checkout-modal]");
  modal?.showModal();
}

function checkoutDialog() {
  const dialog = document.createElement("dialog");
  dialog.dataset.checkoutModal = "";
  dialog.className = "checkout-dialog";
  dialog.innerHTML = `<form method="dialog" class="checkout-form" novalidate>
    <button class="close" type="submit" aria-label="Close checkout">×</button>
    <span class="eyebrow">SECURE CHECKOUT</span><h2>Delivery details</h2>
    <p class="checkout-help">Choose your Courier Guy lockers to request a live delivery quote. Payment stays unavailable until the quote is verified.</p>
    <label>Full name<input name="customer_name" autocomplete="name" required minlength="2"></label>
    <label>Email (optional)<input name="customer_email" type="email" autocomplete="email"></label>
    <label>Mobile number<input name="customer_phone" type="tel" autocomplete="tel" required minlength="7"></label>
    <label>Collection locker code<input name="locker_from" required></label>
    <label>Delivery locker code<input name="locker_to" required></label>
    <p class="quote-result" data-quote-result role="status">Delivery pricing is not available until The Courier Guy credentials are configured.</p>
    <button class="checkout" type="button" data-quote>CHECK DELIVERY PRICE</button>
    <button class="checkout" type="submit" data-pay disabled>CONTINUE TO iKHOKHA</button>
    <p class="note">We only mark an order paid after iKhokha’s signed server callback is verified.</p>
  </form>`;
  document.body.append(dialog);
  const form = dialog.querySelector("form");
  const message = dialog.querySelector("[data-quote-result]");
  const pay = dialog.querySelector("[data-pay]");
  dialog.querySelector("[data-quote]").addEventListener("click", async () => {
    if (!form.reportValidity()) return;
    message.textContent = "Requesting a delivery quote…";
    pay.disabled = true;
    try {
      const parcels = [...cart.values()].map(({ product, quantity }) => ({
        parcel_description: product.name,
        quantity,
      }));
      deliveryQuote = await quoteLockerDelivery({
        fromLocker: form.elements.locker_from.value.trim(),
        toLocker: form.elements.locker_to.value.trim(),
        parcels,
      });
      message.textContent = `Verified delivery price: ${money(deliveryQuote.amount_cents)}.`;
      pay.disabled = false;
    } catch (error) {
      deliveryQuote = null;
      message.textContent = error.message.includes("Failed to fetch") || error.status === 404
        ? "Courier Guy pricing is not connected yet. No order or payment was created."
        : error.message;
    }
  });
  form.addEventListener("submit", async (event) => {
    if (event.submitter?.type === "submit" && event.submitter.dataset.pay === undefined) return;
    event.preventDefault();
    if (!deliveryQuote) return;
    pay.disabled = true;
    message.textContent = "Preparing secure payment…";
    try {
      const body = {
        customer_name: form.elements.customer_name.value.trim(),
        customer_email: form.elements.customer_email.value.trim(),
        customer_phone: form.elements.customer_phone.value.trim(),
        items: [...cart.values()].map(({ product, quantity }) => ({ slug: product.slug, quantity })),
        delivery_cents: deliveryQuote.amount_cents,
        locker_from: form.elements.locker_from.value.trim(),
        locker_to: form.elements.locker_to.value.trim(),
      };
      // Existing function doesn't validate a courier quote server-side. Keep the
      // payment call blocked until a trusted server-side quote token is supported.
      if (!deliveryQuote.verification_token) {
        throw new Error("Secure payment is not enabled: the current payment function does not verify delivery quotes server-side.");
      }
      const result = await invokeFunction(functionName("paymentsFunction", "babyblendss-payments"), body);
      if (!result.payment_url || !result.order_number) throw new Error("The payment function did not return a valid payment link.");
      window.location.assign(result.payment_url);
    } catch (error) {
      message.textContent = error.message;
      pay.disabled = false;
    }
  });
  return dialog;
}

window.toggleCart = () => document.getElementById("drawer")?.classList.toggle("open");
window.checkout = openCheckout;
document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-add-product]");
  if (button) addProduct(button.dataset.addProduct);
});

const oldCheckout = document.querySelector(".drawer .checkout");
if (oldCheckout) oldCheckout.textContent = "CONTINUE TO SECURE CHECKOUT";
const oldNote = document.querySelector(".drawer .note");
if (oldNote) oldNote.textContent = "Payments and courier pricing are activated only after their server-side integrations are verified.";

if (new URLSearchParams(location.search).has("order")) {
  statusBanner("Payment submitted. The order is confirmed only after iKhokha’s signed notification is verified.");
}

checkoutDialog();
renderCart();
if (!isBackendConfigured) {
  statusBanner("Store connection is being configured. Checkout is currently unavailable.", "warning");
} else {
  loadProducts().then(renderProducts).catch((error) => {
    statusBanner(error.message, "warning");
    for (const button of document.querySelectorAll(".product button")) button.disabled = true;
  });
}
