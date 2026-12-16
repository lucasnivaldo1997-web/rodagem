// Service worker simples: só deixa o app instalável e mostra um aviso quando estiver sem internet.
// Não guarda dados: tudo vem sempre do banco, para não mostrar valores velhos.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => new Response(
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="font-family:sans-serif;background:#0a2540;color:#fff;display:grid;place-items:center;height:100vh;margin:0;text-align:center"><div><h2>Sem internet</h2><p>Conecte-se e tente de novo.</p></div>',
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
});
