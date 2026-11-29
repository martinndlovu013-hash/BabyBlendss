const config = window.BABYBLENDSS_CONFIG || {};
let accessToken = "";
let activeTab = "orders";
const loginSection = document.querySelector("[data-login]");
const dashboard = document.querySelector("[data-dashboard]");
const statusNode = document.querySelector("[data-admin-status]");
const panel = document.querySelector("[data-panel]");

function headers(token = accessToken) {
  if (!config.supabaseUrl || !config.supabasePublishableKey) throw new Error("Admin API configuration is missing.");
  return { apikey: config.supabasePublishableKey, Authorization: `Bearer ${token || config.supabasePublishableKey}`, "Content-Type": "application/json" };
}

async function request(url, options = {}, token = accessToken) {
  const response = await fetch(url, { ...options, headers: { ...headers(token), ...options.headers } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Admin request failed.");
  return data;
}

async function adminAction(action, data = {}) {
  return request(`${config.supabaseUrl}/functions/v1/babyblendss-admin`, { method: "POST", body: JSON.stringify({ action, ...data }) });
}

document.querySelector("[data-login-form]").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const status = document.querySelector("[data-login-status]");
  status.textContent = "Signing in…";
  try {
    const result = await request(`${config.supabaseUrl}/auth/v1/token?grant_type=password`, {
      method: "POST", body: JSON.stringify({ email: form.elements.email.value, password: form.elements.password.value }),
    }, config.supabasePublishableKey);
    accessToken = result.access_token;
    await adminAction("overview");
    loginSection.hidden = true;
    dashboard.hidden = false;
    await loadTab(activeTab);
  } catch (error) {
    accessToken = "";
    status.textContent = error.message;
  }
});

async function loadTab(tab) {
  activeTab = tab;
  panel.replaceChildren();
  statusNode.textContent = "Loading…";
  try {
    const { rows = [] } = await adminAction(tab);
    const columns = tab === "products" ? ["name", "price_cents", "stock_quantity", "is_active"] :
      tab === "orders" ? ["order_number", "customer_name", "total_cents", "payment_status", "status"] :
      ["order_id", "tracking_number", "status", "shipping_cents"];
    panel.append(renderTable(columns, rows, tab));
    statusNode.textContent = `${rows.length} ${tab} loaded.`;
  } catch (error) {
    statusNode.textContent = error.message;
  }
}

function renderTable(columns, rows, tab) {
  const wrapper = document.createElement("div"); wrapper.className = "card";
  if (!rows.length) { wrapper.textContent = `No ${tab} to show.`; return wrapper; }
  const table = document.createElement("table");
  const head = document.createElement("tr");
  for (const column of [...columns, "Actions"]) { const th = document.createElement("th"); th.textContent = column.replaceAll("_", " "); head.append(th); }
  const thead = document.createElement("thead"); thead.append(head); table.append(thead);
  const tbody = document.createElement("tbody");
  for (const row of rows) {
    const tr = document.createElement("tr");
    for (const column of columns) { const td = document.createElement("td"); td.textContent = row[column] == null ? "—" : String(row[column]); tr.append(td); }
    const actions = document.createElement("td");
    if (tab === "products") {
      const stock = document.createElement("input"); stock.type = "number"; stock.min = "0"; stock.value = row.stock_quantity; stock.setAttribute("aria-label", `Stock for ${row.name}`);
      const save = document.createElement("button"); save.textContent = "Save stock";
      save.addEventListener("click", async () => { save.disabled = true; try { await adminAction("update-stock", { id: row.id, stock_quantity: Number(stock.value) }); await loadTab(tab); } catch (e) { statusNode.textContent = e.message; save.disabled = false; } });
      actions.append(stock, save);
    }
    tr.append(actions); tbody.append(tr);
  }
  table.append(tbody); wrapper.append(table); return wrapper;
}

document.querySelectorAll("[data-tab]").forEach((button) => button.addEventListener("click", () => loadTab(button.dataset.tab)));
document.querySelector("[data-sign-out]").addEventListener("click", () => { accessToken = ""; dashboard.hidden = true; loginSection.hidden = false; });
