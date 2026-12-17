// GENERATED; publish with matching app files.
const RELEASE = {
  "version": "5.6.39",
  "files": {
    "Taylor-Troubleshooting.pdf": "c4b84b1698c5ce122fe4c65b6b43df1c05e5712dabcedfa61647b40d95519cab",
    "app.js": "95e477ab4d084cb6d5d1d5340b6b57c03696b852e68f45c3fa642cfacc8d8f75",
    "belt-tracking.js": "1906e0f2d16fc83c048cd29c16694c4dec031e57ffa8e2267e0e14450617cb34",
    "care-sync.js": "e182c23c83cd482c140fcdafae2fe596420886ab906cfae2dd2bd0ecfb393014",
    "catalog-migration.js": "f4cc82849d0c9389636fbdb8908fcab9906074f92a4980cfb09a6e5fe64bb50d",
    "catalog-ui.js": "f10e5e3006128dfc9fcfe1b66f45c5828f6a5bf9f2080a4d625eb20aeb609982",
    "chemistry.js": "0627c185e6bd18644a69ca3c99918bd6758106e59b60a44670fcde432ca653e3",
    "cleaning-schedule.js": "6e4726c5f487f4a2025f6379c5d6166b5f2942727b4c9572d2d2bb7e7b8f32c0",
    "contact-buttons.js": "be9a432396bf5502303fe71c464e0b3fb4ee74699144558345c3c73d5c5f101c",
    "contact.js": "be9a432396bf5502303fe71c464e0b3fb4ee74699144558345c3c73d5c5f101c",
    "customer-records.js": "1bb78e20a55765c7ef4f244eb6617f72ed97bab863eb8b91373fe9037bfbe541",
    "customer-resources.js": "b06080d064e93fa0496edb3157f6697cfb136834713609dd8f4c4c13230ac97b",
    "customer-setup.js": "b69f2c7f648e3e669f6831598cb4c3eee07bb105ebdffa041a68747ddb53f75f",
    "ensure-all-templates.js": "c9201dc242e68020c1383b62d7514b58ad59e3b73b5f939d1d3f765650266b25",
    "equipment-profile.js": "a6551be96ec9e528f2760d2186b88377078565345834dd42692d9ae8a1d4fd76",
    "facility-bootstrap.js": "88bc87076b239a2e1308a3a084c346adfa86faad3e594dd8194869c39f5a5378",
    "firebase-config.js": "81108590482d8c90e702461cdd8215b82c6378ca2b4272b5e4cbc0ebb5f76aed",
    "guided.js": "895fb56dce7cc0251098d79e55585185da47c772d78000ff5667e0f879816967",
    "home-summary.js": "d6ab9e191c705b570090285afe53cfb277ad828a662237d4ea24cea1fbd9a5ba",
    "icon.svg": "06e444c1d2a0ff0d7caa8dca515410297de76f35e5aeff968ae1e8d8965dabb1",
    "index.html": "e38d8bb599044c318e7e3807605dcc03a54345cbe1105986c2d46c0b7fb0f547",
    "maintenance-tracker.js": "10a5aa9a39253c379f163ccd93dd2626ff994059040497a013ffbc4f04de59bf",
    "maintenance.js": "fe63d2747a05868532e5a8688f18b00117c20982bf1f87c8cad3bf3383f60263",
    "manifest.json": "3de6c9a0f1f0fea494403b1eaceba380cab041f173f32d4f4b7952ad74c70dea",
    "manuals/manifest.json": "56cc998287d824f555599a0c149162fddf4152ff326620e1eea398604c34404e",
    "model-maintenance.js": "89bde450d1eba00d516b86dd025e1e03a35043afa4ea913ff646f1a100db9c84",
    "owner-manuals.js": "8187376c2ba4094ef3f5f25de67dc2a8f9df66adba175117b4c29553846dd242",
    "pool-resource-library.js": "fa39090354b8daebdf417219ff496d433fd171e730ee738679ac34f62dde4cde",
    "pools.js": "88938d3d5a37e7ebebfa3dc8c055e4a30ab0bfcfe399111c3d483622441df24e",
    "preset-catalog.js": "e4ac4b7a269ad1599f671166b888655689ad1084c5cfcc176ca3d2cd67cdba07",
    "resource-validation.js": "8fed8b57b963a012800f78e694ad49ed94865d862ea1f58005cd62695fb07620",
    "shared-care-ui.js": "81cb242228d012b26f8de25c99718f0c6be524d1716f1a478d49987bedc640af",
    "shock.js": "5e240296f9943d4655585964123cc191c4d08a649d1701b00fb28e95db687003",
    "stainless-care.js": "a453d5a6e163037b2b5d94cbb086642cd02dda2f401175c3fae0984594a4eef7",
    "storage.js": "d43a6baa5fc48b020b4a37f1cb97c36d795459fef01662e0109396862aea2f8b",
    "template-auth.js": "ac005a93a7cfb2fdfc9ec04d7baae2f266f1506804b0cfcc6a3acb2b77201f9a",
    "updates.js": "e63cd15c9589d499aa2c83fe79f3ef7692c0bcff8ca9b42e0015ce49c38c4e2e",
    "surface-care-guide.js": "a0e9e1b951e1feddd89b17b6db67bc6a0b49558ed449a9b37ac6b01400c9a83f"
  }
};
/* Included by prepare-release.py in sw.js; never register this file directly. */
const CACHE = 'chem-v' + RELEASE.version + '-' + self.registration.scope;
const assetURLs = new Map(Object.entries(RELEASE.files).map(([path, hash]) => [new URL(path, self.registration.scope).href, hash]));
const indexURL = new URL('index.html', self.registration.scope).href;
const hex = bytes => [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2,'0')).join('');
self.addEventListener('install', event => event.waitUntil((async () => {
  // Verify every core file before this worker can become waiting/active. A partial
  // deployment must never replace a complete installed release.
  const downloaded = await Promise.all([...assetURLs].map(async ([url, hash]) => {
    const response = await fetch(url, {cache:'no-store'});
    if (!response.ok || response.redirected || hex(await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer())) !== hash)
      throw Error('Release file missing or mismatched: ' + url);
    return [url, response];
  }));
  const cache = await caches.open(CACHE);
  await Promise.all(downloaded.map(([url, response]) => cache.put(url, response)));
  // Deliberately do not skipWaiting here.
})()));
self.addEventListener('message', event => {
  const port = event.ports[0];
  if (!port) return;
  if (event.data?.type === 'GET_VERSION') { port.postMessage({version:RELEASE.version}); return; }
  if (event.data?.type !== 'APPLY_UPDATE') return;
  event.waitUntil((async () => {
    const source = event.source;
    if (!source?.url?.startsWith(self.registration.scope)) {port.postMessage({ok:false}); return;}
    const windows = await self.clients.matchAll({type:'window', includeUncontrolled:true});
    if (windows.some(client => client.id !== source.id && client.url.startsWith(self.registration.scope))) {
      port.postMessage({ok:false, reason:'other-tabs'}); return;
    }
    await self.skipWaiting();
    port.postMessage({ok:true});
  })());
});
self.addEventListener('activate', event => event.waitUntil((async () => {
  // Only this app's scoped code caches. Never touch localStorage, IndexedDB,
  // Firebase data, unrelated origin caches, or unscoped legacy caches.
  for (const key of await caches.keys()) {
    if (key !== CACHE && key.startsWith('chem-v') && key.endsWith('-' + self.registration.scope)) await caches.delete(key);
  }
  // No claim(): the initial install must not take over an already loading page.
})()));
self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  // Version discovery and registration always go to the network. Firebase,
  // media, PDFs not listed in the release and other origins are not cached here.
  if (url.pathname.endsWith('/version.json') || url.pathname.endsWith('/sw.js')) {
    event.respondWith(fetch(request, {cache:'no-store'})); return;
  }
  const canonical = url.origin + url.pathname;
  const key = request.mode === 'navigate' && (canonical === self.registration.scope || canonical === indexURL) ? indexURL : canonical;
  if (!assetURLs.has(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE), cached = await cache.match(key);
    if (cached) return cached;
    // Browser eviction recovery must not mix a new published file into an old release.
    const response = await fetch(key, {cache:'no-store'});
    if (!response.ok || hex(await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer())) !== assetURLs.get(key))
      return new Response('This app version is incomplete. Reconnect and check for updates.', {status:503});
    await cache.put(key, response.clone()); return response;
  })());
});
