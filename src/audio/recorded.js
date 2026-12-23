// Recordings as they are stored: 8 bits per sample, fine steps where it is quiet, one recording after the other. The peak of each is 1.
const STEPS = 63,
  CURVE = 255;
export const pack = x => {
  const peak = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  return Uint8Array.from(x, v => STEPS + 1 + Math.round((STEPS * Math.sign(v) * Math.log1p((CURVE * Math.abs(v)) / peak)) / Math.log1p(CURVE)));
};
/** gives back one recording by its name. `data` is base64 while developing and bytes in the release (see build.mjs) */
export function reader(data, names, lengthOf) {
  let bytes;
  const place = {};
  return name => {
    if (!bytes) {
      bytes = typeof data === 'string' ? Uint8Array.from(atob(data), c => c.charCodeAt(0)) : data;
      let at = 0;
      for (const n of names) {
        place[n] = at;
        at += lengthOf(n);
      }
    }
    return Float32Array.from(bytes.subarray(place[name], place[name] + lengthOf(name)), v => {
      const x = (v - STEPS - 1) / STEPS;
      return (Math.sign(x) * (Math.pow(CURVE + 1, Math.abs(x)) - 1)) / CURVE;
    });
  };
}
