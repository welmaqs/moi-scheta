// Шифр AES-256-GCM. Ключ лежит только в файле данных на устройстве, в ящик уходит нечитаемое.
export const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
export const unb64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
const key = (k, how) => { if (!globalThis.crypto?.subtle) throw new Error('Шифрование недоступно'); const u = unb64(k || ''); if (u.length !== 32) throw new Error('Нет ключа'); return crypto.subtle.importKey('raw', u, 'AES-GCM', false, [how]); };
const mark = (what) => new TextEncoder().encode('moi-scheta/' + what);
export async function seal(k, what, data) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), u = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: mark(what) }, await key(k, 'encrypt'), u)), out = new Uint8Array(12 + c.length);
  out.set(iv); out.set(c, 12); return b64(out);
}
export async function unseal(k, what, text) {
  const u = unb64(text); if (u.length < 28) throw new Error('Пустая посылка');
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12), additionalData: mark(what) }, await key(k, 'decrypt'), u.subarray(12)));
}
export const unsealText = async (k, what, t) => new TextDecoder().decode(await unseal(k, what, t));
// Копия целиком: сначала сжимается, потом шифруется
async function pipe(u, s) { return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(s)).arrayBuffer()); }
export async function sealCopy(k, what, text) { let u = new TextEncoder().encode(text); if (typeof CompressionStream !== 'undefined') u = await pipe(u, new CompressionStream('gzip')); return seal(k, what, u); }
export async function unsealCopy(k, what, t) { let u = await unseal(k, what, t); if (u[0] === 0x1f && u[1] === 0x8b) u = await pipe(u, new DecompressionStream('gzip')); return new TextDecoder().decode(u); }
