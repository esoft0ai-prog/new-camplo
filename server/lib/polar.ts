/**
 * Polar.sh checkout (ADL D-NEW-15). With POLAR_ACCESS_TOKEN + a product id (POLAR_PRODUCT_ID_<PLAN> or
 * POLAR_PRODUCT_ID) a checkout session is created through the Polar API; POLAR_CHECKOUT_URL_<PLAN> static links
 * remain as a fallback. The `tenant_id` / `plan` metadata comes back on the webhook, which applies the plan.
 */
import { config } from './config.js';
import { platform } from './platform.js';

export async function createCheckout(o: { plan: string; email: string; tenantId: string }): Promise<string | null> {
  const b = (await platform()).billing;
  const product = b.provider === 'bachs' ? b.bachsProductIds[o.plan as keyof typeof b.bachsProductIds] : b.productIds[o.plan as keyof typeof b.productIds];
  if (b.provider === 'bachs') {
    if (!b.bachsApiKey || !product) return null;
    const r = await fetch(`${b.bachsApiUrl}/v1/checkout-sessions`, {
      method: 'POST', headers: { Authorization: `Bearer ${b.bachsApiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ product_cart: [{ product_id: product, quantity: 1 }], customer: { email: o.email }, billing_currency: 'USD',
        metadata: { tenant_id: o.tenantId, plan: o.plan }, success_url: `${config.appUrl}/#/pending`, cancel_url: `${config.appUrl}/#/pricing` }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) throw new Error(`Bachs checkout failed (${r.status})`);
    return ((await r.json()) as { checkout_url?: string }).checkout_url ?? null;
  }
  if (b.provider === 'nowpayments') {
    if (!b.nowPaymentsApiKey) return null;
    const price = (await platform()).pricing.plans[o.plan as 'starter' | 'growth' | 'watchtower' | 'agency']?.price;
    if (!price || price < 1) throw new Error('NOWPayments requires a plan price of at least $1.');
    const r = await fetch(`${b.nowPaymentsApiUrl}/v1/invoice`, {
      method: 'POST', headers: { 'x-api-key': b.nowPaymentsApiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ price_amount: price, price_currency: 'usd', order_id: `${o.tenantId}:${o.plan}`, order_description: `Camplo ${o.plan} monthly plan`,
        ipn_callback_url: `${config.appUrl}/api/nowpayments/webhook`, success_url: `${config.appUrl}/#/pending`, cancel_url: `${config.appUrl}/#/pricing` }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) throw new Error(`NOWPayments invoice failed (${r.status})`);
    return ((await r.json()) as { invoice_url?: string }).invoice_url ?? null;
  }
  if (b.polarAccessToken && product) {
    const res = await fetch(`${b.polarApiUrl}/v1/checkouts/`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${b.polarAccessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        products: [product], customer_email: o.email,
        metadata: { tenant_id: o.tenantId, plan: o.plan },
        success_url: `${config.appUrl}/#/pending`,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Polar checkout failed (${res.status})`);
    const j = (await res.json()) as { url?: string };
    if (j.url) return j.url;
  }
  const url = b.checkoutUrls[o.plan as keyof typeof b.checkoutUrls];
  return url ? `${url}?customer_email=${encodeURIComponent(o.email)}&metadata[tenant_id]=${o.tenantId}&metadata[plan]=${o.plan}` : null;
}

/** Map a Polar product back to a plan: configured product ids first, then metadata, then the product name. */
export async function planForProduct(productId: string | undefined, metadataPlan: string | undefined, productName: string | undefined) {
  const billing = (await platform()).billing;
  const ids = billing.provider === 'bachs' ? billing.bachsProductIds : billing.productIds;
  for (const p of ['starter', 'growth', 'watchtower', 'agency'] as const) {
    if (productId && ids[p] === productId) return p;
  }
  const m = (metadataPlan ?? '').toLowerCase();
  if (['starter', 'growth', 'watchtower', 'agency'].includes(m)) return m as 'starter' | 'growth' | 'watchtower' | 'agency';
  const n = (productName ?? '').toLowerCase();
  return n.includes('watchtower') ? 'watchtower' : n.includes('growth') ? 'growth' : n.includes('agency') ? 'agency' : n.includes('starter') ? 'starter' : null;
}

/** Super Admin "test connection": a read-only call proving the token (and organization) are valid. */
export async function testPolar(): Promise<{ ok: boolean; error?: string }> {
  const b = (await platform()).billing;
  if (b.provider === 'bachs') {
    if (!b.bachsApiKey) return { ok: false, error: 'No Bachs API key set.' };
    try { const r = await fetch(`${b.bachsApiUrl}/v1/products?limit=1`, { headers: { Authorization: `Bearer ${b.bachsApiKey}` }, signal: AbortSignal.timeout(10_000) }); return r.ok ? { ok: true } : { ok: false, error: `Bachs answered ${r.status}` }; }
    catch (e) { return { ok: false, error: (e as Error).message }; }
  }
  if (b.provider === 'nowpayments') {
    if (!b.nowPaymentsApiKey) return { ok: false, error: 'No NOWPayments API key set.' };
    try { const r = await fetch(`${b.nowPaymentsApiUrl}/v1/status`, { headers: { 'x-api-key': b.nowPaymentsApiKey }, signal: AbortSignal.timeout(10_000) }); return r.ok ? { ok: true } : { ok: false, error: `NOWPayments answered ${r.status}` }; }
    catch (e) { return { ok: false, error: (e as Error).message }; }
  }
  if (!b.polarAccessToken) return { ok: false, error: 'No Polar access token set.' };
  try {
    const q = b.polarOrganizationId ? `?organization_id=${encodeURIComponent(b.polarOrganizationId)}&limit=1` : '?limit=1';
    const r = await fetch(`${b.polarApiUrl}/v1/products/${q}`, { headers: { Authorization: `Bearer ${b.polarAccessToken}` }, signal: AbortSignal.timeout(10_000) });
    return r.ok ? { ok: true } : { ok: false, error: `Polar answered ${r.status}` };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/** Switch an existing Polar subscription to another plan's product (Polar prorates and sends subscription.updated). */
export async function changeSubscriptionPlan(subscriptionId: string, plan: string): Promise<boolean> {
  const b = (await platform()).billing;
  const product = b.productIds[plan as keyof typeof b.productIds];
  if (!b.polarAccessToken || !product) return false;
  try {
    const r = await fetch(`${b.polarApiUrl}/v1/subscriptions/${encodeURIComponent(subscriptionId)}`, {
      method: 'PATCH', headers: { Authorization: `Bearer ${b.polarAccessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ product_id: product }), signal: AbortSignal.timeout(10_000),
    });
    return r.ok;
  } catch {
    return false;
  }
}
