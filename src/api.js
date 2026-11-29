const config = window.BABYBLENDSS_CONFIG ?? {};

export const isBackendConfigured = Boolean(
  config.supabaseUrl && config.supabasePublishableKey,
);

function backendHeaders(extra = {}) {
  if (!isBackendConfigured) throw new Error("Store connection is not configured.");
  return {
    apikey: config.supabasePublishableKey,
    Authorization: `Bearer ${config.supabasePublishableKey}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

export async function loadProducts() {
  const url = new URL(`${config.supabaseUrl}/rest/v1/products`);
  url.search = new URLSearchParams({
    select: "id,slug,name,subtitle,description,price_cents,currency,image_path,stock_quantity,is_active",
    is_active: "eq.true",
    order: "name.asc",
  });
  const response = await fetch(url, { headers: backendHeaders() });
  if (!response.ok) throw new Error("The product catalogue could not be loaded.");
  return response.json();
}

export async function invokeFunction(name, body) {
  const response = await fetch(`${config.supabaseUrl}/functions/v1/${name}`, {
    method: "POST",
    headers: backendHeaders(),
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.error || "The request could not be completed.");
    error.status = response.status;
    throw error;
  }
  return result;
}

export const functionName = (key, fallback) => config[key] || fallback;
