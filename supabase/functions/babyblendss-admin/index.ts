import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...cors, "Content-Type": "application/json" },
});

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return reply({ error: "Method not allowed" }, 405);

  const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return reply({ error: "Sign in required" }, 401);
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return reply({ error: "Admin service is not configured" }, 503);

  const supabase = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { data: userResult, error: authError } = await supabase.auth.getUser(token);
  if (authError || userResult.user?.app_metadata?.role !== "admin") return reply({ error: "Admin access required" }, 403);

  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return reply({ error: "Invalid request" }, 400); }
  const action = body.action;
  if (action === "overview") return reply({ ok: true });

  if (action === "products") {
    const { data, error } = await supabase.from("products").select("id,slug,name,price_cents,stock_quantity,is_active,updated_at").order("name");
    if (error) return reply({ error: "Could not load products" }, 500);
    return reply({ rows: data });
  }
  if (action === "orders") {
    const { data, error } = await supabase.from("orders").select("id,order_number,customer_name,total_cents,payment_status,status,created_at").order("created_at", { ascending: false }).limit(100);
    if (error) return reply({ error: "Could not load orders" }, 500);
    return reply({ rows: data });
  }
  if (action === "shipments") {
    const { data, error } = await supabase.from("shipments").select("id,order_id,tracking_number,status,shipping_cents,updated_at").order("updated_at", { ascending: false }).limit(100);
    if (error) return reply({ error: "Could not load shipments" }, 500);
    return reply({ rows: data });
  }
  if (action === "update-stock") {
    const id = typeof body.id === "string" ? body.id : "";
    const quantity = body.stock_quantity;
    if (!id || !Number.isInteger(quantity) || (quantity as number) < 0) return reply({ error: "Invalid stock update" }, 400);
    const { error } = await supabase.from("products").update({ stock_quantity: quantity, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) return reply({ error: "Stock update failed" }, 500);
    return reply({ ok: true });
  }
  return reply({ error: "Unsupported admin action" }, 400);
});
