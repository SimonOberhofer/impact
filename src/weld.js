import * as THREE from 'three';

/**
 * Gives every corner that several triangles share its place only once. Only corners that are the same to the last bit count, so the picture
 * stays exactly what it was, but the graphics card works out a soldier or a weapon with a third of the effort.
 */
export function weld(g) {
  if (g.index) return g;
  const list = Object.entries(g.attributes),
    n = g.attributes.position.count,
    // all attributes as whole numbers of 32 bits, corner by corner
    views = list.map(([, a]) => {
      const flat = a.array.BYTES_PER_ELEMENT === 4 ? a.array : new Float32Array(a.array);
      return [new Uint32Array(flat.buffer, flat.byteOffset, flat.length), a.itemSize];
    }),
    size = 2 ** Math.ceil(Math.log2(n * 2)),
    table = new Int32Array(size).fill(-1),
    index = new Uint32Array(n),
    first = [];
  const same = (i, j) => {
    for (const [v, s] of views) for (let k = 0; k < s; k++) if (v[i * s + k] !== v[j * s + k]) return false;
    return true;
  };
  for (let i = 0; i < n; i++) {
    let h = 17;
    for (const [v, s] of views) for (let k = 0; k < s; k++) h = Math.imul(h ^ v[i * s + k], 0x5bd1e995) ^ (h >>> 13);
    h = (h ^ (h >>> 15)) & (size - 1);
    while (table[h] >= 0 && !same(i, first[table[h]])) h = (h + 1) & (size - 1);
    if (table[h] < 0) {
      table[h] = first.length;
      first.push(i);
    }
    index[i] = table[h];
  }
  for (const [name, a] of list) {
    const s = a.itemSize,
      out = new a.array.constructor(first.length * s);
    for (let i = 0; i < first.length; i++) for (let k = 0; k < s; k++) out[i * s + k] = a.array[first[i] * s + k];
    g.setAttribute(name, new THREE.BufferAttribute(out, s, a.normalized));
  }
  g.setIndex(new THREE.BufferAttribute(first.length > 65535 ? index : new Uint16Array(index), 1));
  return g;
}
