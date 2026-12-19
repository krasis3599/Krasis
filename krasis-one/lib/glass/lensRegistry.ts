import { lensMapDataURL } from "./lensMap";

const SVG_NS = "http://www.w3.org/2000/svg";
let host: SVGSVGElement | null = null;
const made = new Set<string>();

function ensureHost(): SVGSVGElement {
  if (host && host.isConnected) return host;
  host = document.createElementNS(SVG_NS, "svg");
  host.setAttribute("aria-hidden", "true");
  host.setAttribute("width", "0");
  host.setAttribute("height", "0");
  host.style.cssText = "position:absolute;width:0;height:0;pointer-events:none";
  document.body.appendChild(host);
  return host;
}

/** Returns the id of a lens filter sized for (w,h,radius), creating it on first use. */
export function lensFilterId(w: number, h: number, radius: number, strength: number): string {
  const W = Math.max(8, Math.round(w / 4) * 4);
  const H = Math.max(8, Math.round(h / 4) * 4);
  const R = Math.round(Math.min(radius, W / 2, H / 2));
  const bezel = Math.max(6, Math.min(28, Math.min(W, H) * 0.32));
  const scale = Math.round(Math.min(48, Math.min(W, H) * 0.42) * strength);
  const id = `k1lens-${W}x${H}r${R}s${scale}`;
  if (made.has(id)) return id;
  const svg = ensureHost();
  const f = document.createElementNS(SVG_NS, "filter");
  f.id = id;
  f.setAttribute("x", "0");
  f.setAttribute("y", "0");
  f.setAttribute("width", String(W));
  f.setAttribute("height", String(H));
  f.setAttribute("filterUnits", "userSpaceOnUse");
  f.setAttribute("primitiveUnits", "userSpaceOnUse");
  f.setAttribute("color-interpolation-filters", "sRGB");
  const im = document.createElementNS(SVG_NS, "feImage");
  im.setAttribute("href", lensMapDataURL(W, H, R, bezel));
  im.setAttribute("x", "0");
  im.setAttribute("y", "0");
  im.setAttribute("width", String(W));
  im.setAttribute("height", String(H));
  im.setAttribute("preserveAspectRatio", "none");
  im.setAttribute("result", "map");
  const dm = document.createElementNS(SVG_NS, "feDisplacementMap");
  dm.setAttribute("in", "SourceGraphic");
  dm.setAttribute("in2", "map");
  dm.setAttribute("scale", String(scale));
  dm.setAttribute("xChannelSelector", "R");
  dm.setAttribute("yChannelSelector", "G");
  f.append(im, dm);
  svg.appendChild(f);
  made.add(id);
  return id;
}
