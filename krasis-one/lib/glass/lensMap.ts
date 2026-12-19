/**
 * Displacement map for a rounded-rect glass lens.
 * Neutral (128,128) in the middle; within the bezel the map samples *inward* along the surface
 * normal, so content behind the rim is magnified and bent — the lensing that defines Liquid Glass.
 */
export function lensMapDataURL(w: number, h: number, radius: number, bezel: number): string {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const img = ctx.createImageData(w, h);
  const r = Math.min(radius, w / 2, h / 2);
  const hx = w / 2 - r;
  const hy = h / 2 - r;
  for (let j = 0; j < h; j++) {
    const py = j + 0.5 - h / 2;
    for (let i = 0; i < w; i++) {
      const px = i + 0.5 - w / 2;
      const qx = Math.abs(px) - hx;
      const qy = Math.abs(py) - hy;
      const ox = Math.max(qx, 0);
      const oy = Math.max(qy, 0);
      const d = Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r; // signed distance, ≤ 0 inside
      const t = Math.min(1, Math.max(0, -d / bezel));
      let nx = 0;
      let ny = 0;
      if (qx > 0 && qy > 0) {
        const l = Math.hypot(ox, oy) || 1;
        nx = (ox / l) * Math.sign(px);
        ny = (oy / l) * Math.sign(py);
      } else if (qx > qy) nx = Math.sign(px);
      else ny = Math.sign(py);
      const s = 1 - t;
      const mag = s * s * (3 - 2 * s); // smoothstep: strongest at the rim, zero past the bezel
      const k = (j * w + i) * 4;
      img.data[k] = 128 - nx * mag * 127;
      img.data[k + 1] = 128 - ny * mag * 127;
      img.data[k + 2] = 128;
      img.data[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}
