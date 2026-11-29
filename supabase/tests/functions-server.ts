/**
 * Test-only stand-in for the Supabase Edge Runtime: loads every function in ../functions and
 * serves them on one port as /<name> (the test gateway maps /functions/v1/<name> here).
 */
type Handler = (req: Request) => Response | Promise<Response>;
const handlers: Record<string, Handler> = {};
const realServe = Deno.serve.bind(Deno);
let current = '';
// each function calls Deno.serve(handler) when imported — capture the handler instead
Object.defineProperty(Deno, 'serve', {
  configurable: true,
  writable: true,
  value: (h: Handler) => {
    handlers[current] = h;
    return { finished: Promise.resolve(), shutdown: async () => {}, ref() {}, unref() {}, addr: null };
  },
});
for (const name of ['admin-create-seller', 'push']) {
  current = name;
  await import(`../functions/${name}/index.ts`);
}
const port = Number(Deno.env.get('FUNCTIONS_PORT') ?? 54330);
realServe({ port, hostname: '0.0.0.0' }, (req) => {
  const name = new URL(req.url).pathname.split('/').filter(Boolean)[0] ?? '';
  const h = handlers[name];
  return h ? h(req) : new Response('not found', { status: 404 });
});
