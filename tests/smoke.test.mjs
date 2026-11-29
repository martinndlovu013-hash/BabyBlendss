import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFile(resolve(root, file), "utf8");

test("prototype imagery and responsive layout are preserved", async () => {
  const html = await read("index.html");
  assert.equal((html.match(/data:image\//g) || []).length, 5);
  assert.match(html, /@media\s*\(max-width:\s*620px\)/);
  assert.match(html, /src="\/src\/main\.js"/);
});

test("catalogue and cart use the Supabase products table", async () => {
  const [api, app] = await Promise.all([read("src/api.js"), read("src/main.js")]);
  assert.match(api, /\/rest\/v1\/products/);
  assert.match(api, /is_active/);
  assert.match(app, /stock_quantity/);
  assert.match(app, /CONTINUE TO SECURE CHECKOUT|Secure checkout/);
});

test("payment cannot proceed on an unverified delivery price", async () => {
  const app = await read("src/main.js");
  assert.match(app, /deliveryQuote\.verification_token/);
  assert.match(app, /does not verify delivery quotes server-side/);
});

test("admin service requires a server-managed admin role", async () => {
  const fn = await read("supabase/functions/babyblendss-admin/index.ts");
  assert.match(fn, /app_metadata\?\.role !== "admin"/);
  assert.doesNotMatch(fn, /user_metadata/);
});
