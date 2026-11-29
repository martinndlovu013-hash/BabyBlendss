import { functionName, invokeFunction } from "../api.js";

// The browser only talks to a server-side integration. Never place ShipLogic / TCG
// credentials here. The server must return the provider's quote ID and amount.
export async function quoteLockerDelivery({ fromLocker, toLocker, parcels }) {
  const name = functionName("shippingFunction", "babyblendss-shipping");
  const quote = await invokeFunction(name, {
    action: "quote",
    service: "locker-to-locker",
    from_locker: fromLocker,
    to_locker: toLocker,
    parcels,
  });
  if (!quote.quote_id || !Number.isInteger(quote.amount_cents) || quote.amount_cents < 0) {
    throw new Error("The delivery service returned an unverified quote.");
  }
  return quote;
}

export async function createShipment(orderNumber, quoteId) {
  return invokeFunction(functionName("shippingFunction", "babyblendss-shipping"), {
    action: "create-shipment",
    order_number: orderNumber,
    quote_id: quoteId,
  });
}

export async function trackShipment(trackingNumber) {
  return invokeFunction(functionName("shippingFunction", "babyblendss-shipping"), {
    action: "track",
    tracking_number: trackingNumber,
  });
}
