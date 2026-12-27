// Läuft im Service Worker mit. Einmaliger Umstieg: Früher lagen hier Videos („gebaerden“), jetzt
// Bilderbögen. Offene Seiten sofort auf die neue Version bringen, alten Speicher freigeben.
self.addEventListener('activate', e => e.waitUntil((async () => {
  if (!(await caches.has('gebaerden'))) return
  await self.clients.claim()
  await caches.delete('gebaerden')
  // Nicht darauf warten: Die Seite lädt erst, wenn dieses „activate“ fertig ist.
  for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {})
})()))
