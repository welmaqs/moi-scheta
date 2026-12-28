// Создано инструменты/собрать.mjs. Руками не править.
// Хранит приложение на устройстве, чтобы оно открывалось без интернета, и ставит обновления целиком.
const VERSION = '1.0.0';
const FILES = {
 "css/app.css": "4e39268f38b5c5ffa4f947df26667df1dc31c9eaf301db2002db7ba6049afb66",
 "fonts/doc-bold.ttf": "a99170c424cc1e76119fad49b2af5d6d67558dc9371922393808ffdaa34b687f",
 "fonts/doc-regular.ttf": "f6beb64528355729ea0eb80f701849bee1318970fafa605f33020ac382c4e34c",
 "fonts/golos.woff": "048e8fa35caa6e54f539c26ee8764020c5aeb7f159c939700037f4e12dbe6efb",
 "icons/icon-180.png": "0abbcab1819c7aef37295700fc09c02bc47822bfaddf74a471d5756ac515f06a",
 "icons/icon-192.png": "2131d02688cc3394a82c7509eaf9695439a43d5d6c19351565424034ef7efcdb",
 "icons/icon-512.png": "9a81a2e811fcf05d792cf158dce875ad54d823c4d48727a9eccdefdce60645a1",
 "icons/icon-mask-512.png": "a619003021eb55243e26d700f6e971518d1d204082f5e2460e65d258962e95c7",
 "index.html": "6826463a7911ee02be807627d6f5785236b15d6ae955dfb8fe94190230f62fdd",
 "js/actions.js": "7f2ecdcb5195d4ebf5aed3a15fdef1856c512ae46cea9577c7dd8e97e7236560",
 "js/app.js": "f54e2c3bfa64f4a84bf0c52f945572188fbe4def77fe55bdb133f46d6a52d953",
 "js/calc.js": "72cb44ba7e817dedf0b36cdbc2ae3fc255daff66205348319681c9c34a6d1b7a",
 "js/checks.js": "4f9da7f395ac50b6a9745039f4cf35be04c127eb5e4b7c1666e428f00206c01e",
 "js/crypt.js": "03d811da1a48242acb644c050122f762dca1668f1dd60835bd388bc001cc647f",
 "js/dates.js": "69b5373cb85b065ba06c2d7978919097ccea48e7e8fed03c48fd0f5be5cb88b9",
 "js/docmodel.js": "959a992f70aa8344d0a7be0cd2e25cf3601112c722284805cfde10ae63c0f204",
 "js/docx.js": "bb72dd7067c05f6b6c4a73232af80b1d3b311704d6dbddd0c8c80e239f80b429",
 "js/files.js": "44e9da3e404dec0b7b66fcf0f56cda89ba0164236cb1977160100e9267c971f0",
 "js/fontdata.js": "385199667627e6d4bb3493050830975d6b8e6a0c806ed0d09f4f9449adf7468b",
 "js/layout.js": "b48fedc30164f275b01df762e33a3e3a578286e1baf9acda4ce5a317c00c708a",
 "js/link.js": "d01ffabd982978b08088b4f72fedd5e2b40c1b2eb22274f71fbb5819902af2ce",
 "js/num.js": "e7279dc01991115d4a21a4dac39b94e380b82445fef404f72a6e1ea862419759",
 "js/pdf.js": "261043aac935261cbc6c251c857efbc90509b28ed228b902536ff641f9654c96",
 "js/pictures.js": "01e51d815e5d9950f399499d777d86ef9f3a137b05b1be2ae16f8b6245551d11",
 "js/screens/contact.js": "5a3f92548d2011bcf826819e6564acce66c018697afed631c24454ddc31a4d62",
 "js/screens/docs.js": "52e2a20a589e26edfa7d360f6d0af37de784b00750e719c2f5b032d6262ca4a6",
 "js/screens/gallery.js": "8657a61273eb803175cee15cb18c84fd3d37b9cf6f39b05ab09d8059c49ed49d",
 "js/screens/home.js": "c483baebba06f22a9ca29b65ac2729d7548aa91df5dea82b5b04e9423e9125cf",
 "js/screens/month.js": "99682972ccbcbf82e471d067a4db300832ce56030a40aa716a5cbe6216c4432b",
 "js/screens/more.js": "193743ffaf1dd1e0d5dfc79b160eb63fe6a9d4e5a9eba4c88bce74ce945ae38b",
 "js/sections.js": "95eb125ccf3129f199338063f60a45bebcc494d97d5d4dd67c4a5b39aeb228cb",
 "js/share.js": "40fa13f7a9ff85ef58b016d2a5ae4915e20e9b5053db6f7ccbb8766af2be9e17",
 "js/sky.js": "99f0ec2c35830afaeb8a84875a21f818da2fe6f37f081b548195805a3edb481f",
 "js/store.js": "8f0566edd4241921b3045319abf5dc8e4d16db427c88b9193972ee3e7d92234f",
 "js/template.js": "ba15e9438f61b3989afb8e918dae0acb4fe0c3b66638a700473ab9ba82ce9634",
 "js/theme.js": "ff98083a2d087ce2c02eb8a03def7b2c8627a1389213e349a4dcfdb0439f05f0",
 "js/ui.js": "c899019507103978d68b92778eb4a4717ebc58a616c76b246f9cb2e43ccab474",
 "js/whatsnew.js": "19515bc5406e36897a8e11f57b84a0e80791ad9786864db3663d5e826c09db94",
 "js/words.js": "710ccff755144dab3891db8c359b9268fabaecb885869fb8cf2402bf9c2e43f9",
 "js/xlsx.js": "14ae61ddea18beceea3e749fbfb47874867bbbd41f348885205e3902ea313f5e",
 "js/zip.js": "34bc0b1b54d519455641884f9b7bbe9ef6646fe1257b6e553157d059a0d902f0",
 "manifest.webmanifest": "11bd4d0d3c3f23ba8c209aca1cb7200636bff70efdd33e0a79bc711d1ffe3c92"
};
// Картины отдельно: обновление их не ждёт, а не загрузившаяся картина ничему не мешает
const PICS = {
 "img/derevya-v-snegu-s.webp": "23b2bbef4e490e2fb1696d0f79925c8741bd3545db0824d415fb83697fcb4ef9",
 "img/derevya-v-snegu-v.webp": "3211434e4a7c87b18f5125a2fe055d9cd8aefd88f09e9d978d665f8aa670c80b",
 "img/derevya-v-snegu.webp": "a0b0c18695042f2dcbb1cdbd007222f6d27bb4078420a955d599ae7f19241695",
 "img/dnepr-utrom-s.webp": "df9ea94ce95bb84c816478594235a73224e72bb4110211fc43760fa4575fc54a",
 "img/dnepr-utrom-v.webp": "f8e95281cddd06627b0f51dc9efeef1a77dc08f4a00f5742eaadb51ad9ece253",
 "img/dnepr-utrom.webp": "a9c94c7798cf1e863cb9e5dd32173a60982fa25b52602db1a7efb0fd01b20b90",
 "img/effekt-zakata-s.webp": "044b478625496ad94f16c7366647def0feec638c4b13407d1075f896b9e68c31",
 "img/effekt-zakata-v.webp": "1fbbe756cb47afdf5ebf95ba769f6c378e7bcabc220230e58a6d3e65671b9834",
 "img/effekt-zakata.webp": "c7f3aa8b154132ab0f4cb42990b0f657224a2758d5bce8eb3f8d447a0b75e235",
 "img/iney-s.webp": "3e2c46235857dff212cbac1fe3f70c3dac8ac7a191aeac45c7d5b59c7aa4d613",
 "img/iney-v.webp": "412556e3e11267a35ba69e91d98e830970dcb40f43be87228c30fdabdd440b43",
 "img/iney.webp": "00e23801bc6d0b32e767e8de8ad6591ca9bd16cc6e2b24654003b2fd4a5efb38",
 "img/lyzhniki-s.webp": "75a3d168cc5407abd03db61936c6e5c5961e697e6b97e0f9dbeee8552dc74fd3",
 "img/lyzhniki-v.webp": "925bb8654c9fe3d1e19f3f567793f399c6f051a6ba3e07064ec2d6d2246f2288",
 "img/lyzhniki.webp": "caf81f1980ab534e1af038684d689549759a4bc5c59d8ed5d636d087c571c9db",
 "img/mart-s.webp": "bb4d5d6ea7a481259c6244c50fd07783b89ffc31e45fcd1ea945b6a14ed1d20a",
 "img/mart-v.webp": "9788aec2e248b3aba9f3671abf8548e6855a3fd9b8cd7235fc8d5307bfff3299",
 "img/mart.webp": "f59092fefcd4adba459df041b86c8b61ef9763ca08880ed501800a802e647406",
 "img/maslenitsa-1916-s.webp": "f3493997fad1fc918434e71fcd232ad3d4420396a9e946c0c2f29ee56ea27742",
 "img/maslenitsa-1916-v.webp": "60189e18dc0eef2406384e74a006a610b29518cd43fe632f5739f2cc55faef20",
 "img/maslenitsa-1916.webp": "78d684e4bf0cb7a6e707caed471853f6aca0b6e3e32ddf9c832c45a441f96389",
 "img/maslenitsa-1919-s.webp": "ea451152e3a349282659c1b84b7771fc270034c434e4decc30ea3a5703b97b4d",
 "img/maslenitsa-1919-v.webp": "1bd51516be6d138c8947b45a11fddfbd50df799269ea5aee3528b2bf7b7722ad",
 "img/maslenitsa-1919.webp": "9d2654114496576114d47c3242fe5ca8f76dfb670c144b5b983573da7a8f2926",
 "img/melnitsy-s.webp": "b11e564198f9d439cd58cd8b72581e12dcd93ad551cbf3c24a3da4c7b9ff78e8",
 "img/melnitsy-v.webp": "0536c5206540f23e60bbb43cf023480fd3dc1612f56cad56ffb22cd1e7ef39f0",
 "img/melnitsy.webp": "3623cefa9d5ec65c083c0b670e241dd5d8aef81c86b40ef14e26f74fc198e005",
 "img/morskoy-peyzazh-s.webp": "b2255a9032cab2190675f920576a0e0be9b878beaf84ac86d7cb448e720dc279",
 "img/morskoy-peyzazh-v.webp": "9b25ae6ce5dccd188a79eb433163ac11a3091d5314b71e1fda875381d9b17bb9",
 "img/morskoy-peyzazh.webp": "2490bda886e569dc80751affbba38b08b6b424554bef2849ee0c1e0e6cd53871",
 "img/nachalo-vesny-s.webp": "e2e61563cd570fea140df52b098be1c641199d896a07a9a425a973ff54b8238f",
 "img/nachalo-vesny-v.webp": "4dfe9113bfb69258abac49185185d33606fc07f687749f03b2b0e2c1a7fbc70d",
 "img/nachalo-vesny.webp": "9ceb935d70597d5e21f9b0b26fe6b329d81a087efb4f0438aeec52bf5f7477b7",
 "img/nad-vechnym-pokoem-s.webp": "7bf4b91c9fe992429fca5b0a8721a32c50f5e0a2168eabb167fde3bd531c7d33",
 "img/nad-vechnym-pokoem-v.webp": "1fb02d8a8827aaade848ecadec5b19aaa5782ad09558647872accba1edec7c66",
 "img/nad-vechnym-pokoem.webp": "cda8d412fc68e5bf45a5b7ee3936d79fc0ed81d4a672199f461e0d0682e5e166",
 "img/oboz-s.webp": "126c91ca3086b8b0a9d84f2120d551ef7a99057825c4dd78a56c752c19553ab5",
 "img/oboz-v.webp": "781d83586493f7e4199826d15a5601ee7e87f804160e0280fa56148d89898742",
 "img/oboz.webp": "c04a0f0b9285d47aab84979c296ab557cc47fa56c7e6ff51974bc344c3bece2b",
 "img/polovodie-s.webp": "ab436bf9563f350fbc58e2306e4949089ad8edb0fe64ead373c26218a7a6b520",
 "img/polovodie-v.webp": "21673f7a1dd6682359fbc5b3384ff83f120e7f4a05a5eff7a80a0ebed61ead58",
 "img/polovodie.webp": "c475b10a4e1155dce5adf4e6610b9f7e9d8980eb8e5e8413a7b28a7819ee7966",
 "img/pyatna-luny-s.webp": "2c05a03bc997c11c5c6236882e8c505c47da159aa65ea3a5e32b9cd663f00874",
 "img/pyatna-luny-v.webp": "465eb15caebc5242c59e028fa0c4c97f0521ee64d94e39b3b51cea1f5af3b253",
 "img/pyatna-luny.webp": "b8a34d3104a8a8596e18c123132221519333da3ceb0147bdb5ef4fb53d1bc301",
 "img/pyatna-na-inee-s.webp": "39ad56e431ae49f069d92f3983a24bb84dc08c82ec0cada95fcbc56ae0d5bb64",
 "img/pyatna-na-inee-v.webp": "2e57a22b0de05efca1b565b3950ffb764fee8450490185ccd940178760b052b6",
 "img/pyatna-na-inee.webp": "2d1ad4cbf1d5acbd44438a533b757b4a8e598240bbadc7db21742fe4ba25a1a0",
 "img/rybaki-na-volge-s.webp": "233f2e56dd070868d17b2ff9d883830919a2685ca232dec6db626be9cf739bcd",
 "img/rybaki-na-volge-v.webp": "820c11aaf2fcdc7c56242464715ea2535dbfbcccf48dd0c991428885f277e112",
 "img/rybaki-na-volge.webp": "b95a6f0ff7cbcbe76936cf355a2f1c91b3ef56272806e2a487d9f6125657c406",
 "img/spokoynoe-more-s.webp": "759cf9ab6d7fcdff00c8e3ff94b9b1556eebb4211c377e5ad17c47f94f4f7546",
 "img/spokoynoe-more-v.webp": "8b2b460e99b805a77da2dbf01054096d7e9bd4503b2836cdb076b4eeba6ea95f",
 "img/spokoynoe-more.webp": "75fb4bc797f1691cbbdabe41c9736ff9912b7716ddbeda92ae6758b6e0aca24b",
 "img/sumerki-luna-s.webp": "b5fbdf12654a7a85901aaea999712b5161f21ee6fbd9bc28d8f184ce9095b451",
 "img/sumerki-luna-v.webp": "bc23784f113f9325801f379f79950c33227e971e36b0bb47813f4b169c714911",
 "img/sumerki-luna.webp": "b1a2ea551af63a3d09d05069d472d4cbfb5e1cc7c3e1631acb074e0d38af5312",
 "img/tihaya-obitel-s.webp": "f170cb974d5140ed9dc4c602039435fa71865f60374370d16c2c720d4b7565b1",
 "img/tihaya-obitel-v.webp": "cbe503d78a2503fe6901f81b9330ce4c7609526137dc0d956903b32880a47183",
 "img/tihaya-obitel.webp": "406148e446f3bb81c66209d33aece59a7ede7df6a29e31495db10d645e964364",
 "img/tumannoe-utro-s.webp": "1c986924120d5aed7af1293479f621866cc31eae3ef84a6eadd673dc7c418660",
 "img/tumannoe-utro-v.webp": "b32e9eb1aa2b830ddf12a951b5f373f9309d8a77666fe03ed9b43694d7e00c25",
 "img/tumannoe-utro.webp": "de66d71089f73189485e53386f66f6a418cb01a5ec8140f246fdd0076c346a89",
 "img/vecherniy-zvon-s.webp": "0c8afe2ea4554cb1c35038dc848cad23d7963fbaaafa6d91391dae0685a47496",
 "img/vecherniy-zvon-v.webp": "dc442b8a14789de7d821103637252aa7de62878588b0d8f8fafcc7ade97cc07f",
 "img/vecherniy-zvon.webp": "5bb6269650457b7d554d5d1a95560764af5c7e125c63a7c3169bb67c95ad55fa",
 "img/vesenniy-vecher-s.webp": "3e828d4078a469beb20903c0f645ef2980e09292e43e87b2fa7e0294c6d4548d",
 "img/vesenniy-vecher-v.webp": "2f44de48563d6c1381ee228b1fc42977b46b1f5ec002056c671d5cdab98ac9b0",
 "img/vesenniy-vecher.webp": "a84fa8658c987a40156e7a94f013749ba9c4b529ab1adab764de1e4812105e9a",
 "img/vesna-s.webp": "21d718b24917561e6e0c5560a1829c1fb244de8c6da9f92689794ea9edc5e3d3",
 "img/vesna-v.webp": "9e60add5b3b65efb56af94a1d642228a71aba97bcf031c6749c83de605024450",
 "img/vesna.webp": "00ae337749d36a5d813e85fdac7c664f036fb57e1edfabfbf78f0691a2451eb9",
 "img/zakat-na-more-s.webp": "aa5f0729899bab9b08d674565e0c46d5615522d473261229a1f48976a8f67f07",
 "img/zakat-na-more-v.webp": "687c70a965999825a1268c247bfa6a250e8f175a6839acc5e25b97c17c4a4ba5",
 "img/zakat-na-more.webp": "bf6f7375c7d675c378f94ed7d4f67b50d24f1cfdbe5a25bcbacca40ee20b212d",
 "img/zolotaya-osen-s.webp": "e0e6795f3511f1a6f561341df9b8549abe6440980b98083e47411eef28628a9c",
 "img/zolotaya-osen-v.webp": "0607e7dac8cb578d6f59af3985cf2a96dbe5d403deea787fb421995fa91f2946",
 "img/zolotaya-osen.webp": "f2d849d9e3166ef8125fb962692b8b4db1ee75c4445eb5c51a8de3079af01805"
};
const CACHE = 'moi-scheta-' + VERSION + '-bd5ae9d4', GALLERY = 'moi-scheta-gallery';

const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
async function take(path, sum) {
  const r = await fetch('./' + path, { cache: 'reload' });
  if (!r.ok) throw new Error(path + ' ' + r.status);
  const body = await r.arrayBuffer();
  if (hex(await crypto.subtle.digest('SHA-256', body)) !== sum) throw new Error('Не сошлась сумма: ' + path);
  return new Response(body, { headers: { 'Content-Type': r.headers.get('Content-Type') || 'application/octet-stream', 'X-Sum': sum } });
}

// Каждый файл сверяется с контрольной суммой. Не сошлось хоть у одного: обновление не ставится, работает прежняя версия.
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  try { await Promise.all(Object.entries(FILES).map(async ([path, sum]) => cache.put('./' + path, await take(path, sum)))); } catch (err) { await caches.delete(CACHE); throw err; }
  if (!self.registration.active) await self.skipWaiting();
})()));

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('moi-scheta-') && k !== CACHE && k !== GALLERY) await caches.delete(k);
  const g = await caches.open(GALLERY); for (const q of await g.keys()) if (!PICS[new URL(q.url).pathname.split('/').slice(-2).join('/')]) await g.delete(q);
  await self.clients.claim();
})()));

async function pic(path) {
  const g = await caches.open(GALLERY), sum = PICS[path], hit = await g.match('./' + path);
  if (hit && hit.headers.get('X-Sum') === sum) return hit;
  try { const r = await take(path, sum); await g.put('./' + path, r.clone()).catch(() => {}); return r; } catch (err) { if (hit) return hit; throw err; }
}
self.addEventListener('message', (e) => {
  if (e.data === 'go') self.skipWaiting();
  if (e.data?.pics) e.waitUntil((async () => { for (const x of e.data.pics) { const p = x.replace('./', ''); if (PICS[p]) await pic(p).catch(() => {}); } })());
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url), scope = self.registration.scope;
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(scope)) return;
  const path = url.href.slice(scope.length).split(/[?#]/)[0];
  if (PICS[path]) { e.respondWith(pic(path).catch(() => Response.error())); return; }
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = e.request.mode === 'navigate' ? await cache.match('./index.html') : await cache.match(e.request, { ignoreSearch: true });
    return hit || fetch(e.request);
  })());
});
