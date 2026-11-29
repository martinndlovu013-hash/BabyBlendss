// Copy to config.js during deployment and supply the public publishable key.
// This key is intended for browser use; service-role and provider secrets are not.
window.BABYBLENDSS_CONFIG = Object.freeze({
  supabaseUrl: "https://twmzzgirnwyfcpiwaaqd.supabase.co",
  supabasePublishableKey: "",
  shippingFunction: "babyblendss-shipping",
  paymentsFunction: "babyblendss-payments",
});
