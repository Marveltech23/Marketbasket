// @vitest-environment node
// Runs the real payment functions with a pretend Paystack and database.
import { createHmac } from 'node:crypto';
import path from 'node:path';
import { build } from 'esbuild';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Handler = (req: Request) => Promise<Response>;
const SECRET = 'sk_test_unit';
const ORDER = 'ord-abc123def456';
const REF = `FB-${ORDER}-0123456789abcdef`;

const rpc = vi.fn();
const userRpc = vi.fn();
const paystack = vi.fn();
let env: Record<string, string> = {};

const loadFunction = async (name: string): Promise<Handler> => {
  const out = await build({
    entryPoints: [path.resolve(__dirname, `../../supabase/functions/${name}/index.ts`)],
    bundle: true,
    write: false,
    format: 'iife',
    plugins: [
      {
        name: 'remote-stubs',
        setup(b) {
          b.onResolve({ filter: /^https:/ }, (a) => ({ path: a.path, namespace: 'remote' }));
          b.onLoad({ filter: /.*/, namespace: 'remote' }, () => ({
            contents: 'export const serve = (h) => { globals.handler = h; }; export const createClient = globals.createClient;',
          }));
        },
      },
    ],
  });
  const globals: { handler?: Handler; createClient: unknown } = {
    createClient: (_url: string, key: string) => ({ rpc: key === 'service' ? rpc : userRpc }),
  };
  const run = new Function('globals', 'Deno', 'fetch', out.outputFiles[0].text);
  run(globals, { env: { get: (k: string) => env[k] } }, paystack);
  return globals.handler!;
};

const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('https://x.test', { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) });

const paystackSays = (data: unknown, status = 200) =>
  paystack.mockResolvedValue(new Response(JSON.stringify({ status: status === 200, data }), { status }));

const recorded = () => rpc.mock.calls.filter(([name]) => name === 'record_verified_payment');

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  rpc.mockResolvedValue({ data: { ok: true }, error: null });
  env = { PAYSTACK_SECRET_KEY: SECRET, SUPABASE_URL: 'https://db.test', SUPABASE_SERVICE_ROLE_KEY: 'service', SUPABASE_ANON_KEY: 'anon' };
});

describe('verify-paystack', () => {
  it('records the amount Paystack reports, and only then says paid', async () => {
    paystackSays({ reference: REF, status: 'success', amount: 3630000, currency: 'NGN', fees: 64450 });
    const res = await (await loadFunction('verify-paystack'))(post({ orderId: ORDER, reference: REF, amount: 1 }));
    expect(await res.json()).toEqual({ status: 'paid' });
    expect(recorded()[0][1]).toMatchObject({ p_order_id: ORDER, p_amount_kobo: 3630000, p_provider: 'paystack' });
  });

  it('never records an unfinished, failed or foreign-currency payment', async () => {
    const verify = await loadFunction('verify-paystack');
    const ask = async () => (await verify(post({ orderId: ORDER, reference: REF }))).json();
    paystackSays({ reference: REF, status: 'abandoned' });
    expect(await ask()).toEqual({ status: 'pending' });
    paystackSays({ reference: REF, status: 'failed', gateway_response: 'Declined' });
    expect(await ask()).toEqual({ status: 'failed', error: 'Declined' });
    paystackSays({ reference: REF, status: 'success', amount: 3630000, currency: 'USD' });
    expect(await ask()).toEqual({ status: 'pending' });
    paystackSays({ reference: 'FB-ord-someoneelse-0123456789abcdef', status: 'success', amount: 1, currency: 'NGN' });
    expect(await ask()).toEqual({ status: 'pending' });
    paystack.mockRejectedValue(new Error('offline'));
    expect(await ask()).toEqual({ status: 'pending' });
    expect(recorded()).toHaveLength(0);
  });

  it("refuses to use one order's payment for another order", async () => {
    const res = await (await loadFunction('verify-paystack'))(post({ orderId: 'ord-zzzzzzzz', reference: REF }));
    expect(res.status).toBe(400);
    expect(paystack).not.toHaveBeenCalled();
  });

  it('passes on payments the database held for review', async () => {
    rpc.mockResolvedValue({ data: { review: true }, error: null });
    paystackSays({ reference: REF, status: 'success', amount: 100, currency: 'NGN' });
    const res = await (await loadFunction('verify-paystack'))(post({ orderId: ORDER, reference: REF }));
    expect((await res.json()).status).toBe('review');
  });
});

describe('paystack-webhook', () => {
  const body = JSON.stringify({ event: 'charge.success', data: { reference: REF, amount: 999 } });
  const sign = (text: string, key = SECRET) => createHmac('sha512', key).update(text).digest('hex');

  it('accepts only messages signed with our key, then checks with Paystack', async () => {
    const hook = await loadFunction('paystack-webhook');
    expect((await hook(post(body))).status).toBe(401);
    expect((await hook(post(body, { 'x-paystack-signature': sign(body, 'wrong') }))).status).toBe(401);
    expect((await hook(post(`${body} `, { 'x-paystack-signature': sign(body) }))).status).toBe(401);
    expect(paystack).not.toHaveBeenCalled();

    paystackSays({ reference: REF, status: 'success', amount: 3630000, currency: 'NGN' });
    expect((await hook(post(body, { 'x-paystack-signature': sign(body) }))).status).toBe(200);
    expect(recorded()[0][1].p_amount_kobo).toBe(3630000);
  });

  it('asks Paystack to try again when the database could not save the payment', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'down' } });
    paystackSays({ reference: REF, status: 'success', amount: 3630000, currency: 'NGN' });
    const res = await (await loadFunction('paystack-webhook'))(post(body, { 'x-paystack-signature': sign(body) }));
    expect(res.status).toBe(500);
  });
});

describe('paystack-init', () => {
  it("charges the database's amount and uses a reference Paystack allows", async () => {
    rpc.mockResolvedValue({ data: { ok: true, email: 'a@b.co', amountKobo: 3630000, orderNumber: 'MB-1' }, error: null });
    paystackSays({ authorization_url: 'https://checkout.paystack.com/abc', access_code: 'abc' });
    const init = await loadFunction('paystack-init');
    const res = await (await init(post({ orderId: ORDER, phone: '0803', email: 'a@b.co', channel: 'web', amount: 1 }))).json();
    const sent = JSON.parse(paystack.mock.calls[0][1].body);
    expect(sent.amount).toBe(3630000);
    // Paystack allows only letters, numbers and - . =
    expect(sent.reference).toMatch(/^[A-Za-z0-9.=-]+$/);
    expect(res).toMatchObject({ ok: true, reference: sent.reference, checkoutUrl: 'https://checkout.paystack.com/abc', testMode: true });
    expect(JSON.stringify(res)).not.toContain(SECRET);
  });

  it('stays off until a Paystack key is set', async () => {
    env.PAYSTACK_SECRET_KEY = '';
    const res = await (await loadFunction('paystack-init'))(post({ orderId: ORDER, phone: '0803', email: 'a@b.co' }));
    expect(res.status).toBe(503);
  });
});

describe('paystack-recheck', () => {
  it('works for the schedule key and the owner, and nobody else', async () => {
    const recheck = await loadFunction('paystack-recheck');
    userRpc.mockResolvedValue({ data: false });
    expect((await recheck(post({ reference: REF }))).status).toBe(401);
    rpc.mockResolvedValueOnce({ data: false });
    expect((await recheck(post({}, { 'x-recheck-key': 'guess' }))).status).toBe(401);
    expect(paystack).not.toHaveBeenCalled();

    userRpc.mockResolvedValue({ data: true });
    paystackSays({ reference: REF, status: 'success', amount: 3630000, currency: 'NGN' });
    expect((await (await recheck(post({ reference: REF }))).json()).status).toBe('paid');

    rpc.mockImplementation(async (name: string) =>
      name === 'check_recheck_key' ? { data: true } : name === 'list_payments_to_recheck' ? { data: [{ reference: REF }] } : { data: { ok: true }, error: null }
    );
    paystackSays({ reference: REF, status: 'success', amount: 3630000, currency: 'NGN' });
    expect(await (await recheck(post({}, { 'x-recheck-key': 'right' }))).json()).toEqual({ ok: true, counts: { paid: 1 } });
  });
});
