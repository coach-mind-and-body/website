/**
 * Artwork for seasonal campaign pages, drawn in code (no image files).
 * Ported unchanged from Lee Anne's original 12 Days of Christmas freebies page.
 */
type Look = [box: string, lid: string, pattern: string, ribbon: string, kind: string];

const svgURI = (s: string) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s);

const LOOKS: Look[] = [
  ["#3fb7b0","#52c7c0","#ffffff","#e23b4a","dots"],["#e8577e","#f06d91","#ffd56b","#1f7a5a","stripes"],["#1f7a5a","#2a8d6a","#f4c95d","#e23b4a","chevron"],
  ["#f4c95d","#f8d77c","#e8577e","#1f7a5a","plaid"],["#e23b4a","#ef5260","#ffffff","#f4c95d","stars"],["#5a9be0","#71acec","#ffffff","#e8577e","stripes"],
  ["#f7a8bd","#fbbccc","#e23b4a","#1f7a5a","dots"],["#2a8d6a","#38a07b","#e23b4a","#f4c95d","plaid"],["#c99a3b","#d8ad55","#fff4d6","#e23b4a","chevron"],
  ["#3fb7b0","#52c7c0","#e8577e","#f4c95d","stars"],["#e8577e","#f06d91","#ffffff","#3fb7b0","dots"],["#1f4f7a","#2a6396","#f4c95d","#e23b4a","stripes"]
];
function patternSVG(kind: string, c: string): string {
  if (kind === "dots") return `<pattern id="p" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="4" fill="${c}"/><circle cx="17" cy="17" r="4" fill="${c}"/></pattern>`;
  if (kind === "stripes") return `<pattern id="p" width="20" height="20" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="8" height="20" fill="${c}"/></pattern>`;
  if (kind === "chevron") return `<pattern id="p" width="28" height="20" patternUnits="userSpaceOnUse"><path d="M0 14 L7 6 L14 14 L21 6 L28 14" fill="none" stroke="${c}" stroke-width="4" stroke-linejoin="round"/></pattern>`;
  if (kind === "plaid") return `<pattern id="p" width="30" height="30" patternUnits="userSpaceOnUse"><rect x="0" y="10" width="30" height="8" fill="${c}" opacity=".55"/><rect x="10" y="0" width="8" height="30" fill="${c}" opacity=".55"/><rect x="24" y="0" width="2" height="30" fill="${c}"/><rect x="0" y="24" width="30" height="2" fill="${c}"/></pattern>`;
  return `<pattern id="p" width="34" height="34" patternUnits="userSpaceOnUse"><path d="M10 3l2.4 5 5.4.6-4 3.7 1.1 5.3L10 15l-4.9 2.6 1.1-5.3-4-3.7 5.4-.6z" fill="${c}"/><path d="M27 19l1.6 3.3 3.6.4-2.7 2.5.7 3.5L27 27l-3.2 1.7.7-3.5-2.7-2.5 3.6-.4z" fill="${c}"/></pattern>`;
}
function presentSVG([box, lid, pat, rib, kind]: Look, part?: "box" | "lid"): string {
  const defs = `<defs>${patternSVG(kind, pat)}<linearGradient id="sh" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient><linearGradient id="hl" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>`;
  const boxG = `<ellipse cx="100" cy="188" rx="74" ry="8" fill="#000" opacity=".12"/><rect x="32" y="88" width="136" height="96" rx="8" fill="${box}"/><rect x="32" y="88" width="136" height="96" rx="8" fill="url(#p)"/><rect x="100" y="88" width="68" height="96" rx="8" fill="url(#sh)"/><rect x="32" y="88" width="136" height="10" fill="#000" opacity=".12"/><rect x="90" y="88" width="20" height="96" fill="${rib}"/><rect x="104" y="88" width="6" height="96" fill="#000" opacity=".15"/>`;
  const lidG = `<rect x="24" y="66" width="152" height="30" rx="6" fill="${lid}"/><rect x="24" y="66" width="152" height="30" rx="6" fill="url(#p)"/><rect x="24" y="66" width="152" height="14" rx="6" fill="url(#hl)"/><rect x="90" y="66" width="20" height="30" fill="${rib}"/><rect x="104" y="66" width="6" height="30" fill="#000" opacity=".15"/>
<path d="M100 66 C78 34 46 36 52 56 C56 70 84 70 100 66Z" fill="${rib}"/><path d="M100 66 C122 34 154 36 148 56 C144 70 116 70 100 66Z" fill="${rib}"/><path d="M100 66 C84 50 66 46 62 54 C70 60 88 64 100 66Z" fill="#000" opacity=".15"/><path d="M100 66 C116 50 134 46 138 54 C130 60 112 64 100 66Z" fill="#000" opacity=".15"/>
<path d="M96 70 L82 98 L90 96 L94 104 Z" fill="${rib}"/><path d="M104 70 L118 98 L110 96 L106 104 Z" fill="${rib}"/><ellipse cx="100" cy="66" rx="11" ry="9" fill="${rib}"/><ellipse cx="97" cy="63" rx="4" ry="3" fill="#fff" opacity=".45"/>`;
  const body = part === "box" ? boxG : part === "lid" ? lidG : boxG + lidG;
  return svgURI(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${defs}${body}</svg>`);
}

function cane(x: number, y: number, rot: number, stripe: string): string {
  const d = "M0 46 V0 A11 11 0 0 1 22 0";
  return `<g transform="translate(${x} ${y}) rotate(${rot})"><path d="${d}" fill="none" stroke="#000" stroke-opacity=".1" stroke-width="8" stroke-linecap="round" transform="translate(1.5 1.5)"/><path d="${d}" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${stripe}" stroke-width="8" stroke-dasharray="5 6"/></g>`;
}
export const CANDY_CANE_BACKGROUND = svgURI(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240"><rect width="240" height="240" fill="#fff7f4"/>${cane(30,40,-20,"#e23b4a")}${cane(120,30,25,"#1f7a5a")}${cane(200,60,-35,"#e8577e")}${cane(60,140,30,"#3fb7b0")}${cane(150,130,-15,"#e23b4a")}${cane(210,180,20,"#1f7a5a")}${cane(20,215,-40,"#e8577e")}${cane(110,215,10,"#f4c95d")}<circle cx="90" cy="95" r="2.5" fill="#f4c95d"/><circle cx="185" cy="115" r="2" fill="#e8577e"/><circle cx="35" cy="110" r="2" fill="#3fb7b0"/><circle cx="165" cy="225" r="2.5" fill="#f4c95d"/></svg>`);
function reindeer(x: number, y: number, lead: boolean): string {
  return `<g transform="translate(${x} ${y})"><path d="M-14 6 l-8 16 M-6 8 l-4 16 M10 8 l6 15 M16 6 l10 13" stroke="#6b4226" stroke-width="4" stroke-linecap="round"/>
<ellipse cx="0" cy="0" rx="24" ry="12" fill="#9a6643"/><ellipse cx="-2" cy="4" rx="14" ry="6" fill="#c89c74"/><path d="M-24 -2 l-7 -5 l2 7z" fill="#f3e3cf"/>
<path d="M16 -6 L26 -20" stroke="#9a6643" stroke-width="10" stroke-linecap="round"/><ellipse cx="31" cy="-22" rx="10" ry="7" fill="#9a6643"/><ellipse cx="38" cy="-20" rx="6" ry="4.5" fill="#b07a54"/>
<circle cx="43" cy="-20" r="${lead ? 4.5 : 3}" fill="${lead ? "#e23b4a" : "#3a2418"}"/><circle cx="31" cy="-25" r="1.8" fill="#2b2226"/>
<path d="M27 -28 l-5 -12 M25 -34 l-7 -2 M31 -28 l3 -13 M33 -35 l7 -3" stroke="#6b4226" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M14 -10 h8" stroke="#c99a3b" stroke-width="4"/></g>`;
}
export const SLEIGH = svgURI(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 110">
<path d="M150 60 C110 58 90 50 60 48" stroke="#c99a3b" stroke-width="2.5" fill="none"/><path d="M150 64 C120 62 100 56 70 50" stroke="#c99a3b" stroke-width="2.5" fill="none"/>
${reindeer(180, 55, false)}${reindeer(245, 45, true)}
<g transform="translate(8 0)"><rect x="40" y="26" width="26" height="22" rx="3" fill="#3fb7b0"/><rect x="51" y="26" width="5" height="22" fill="#f4c95d"/><rect x="66" y="20" width="24" height="28" rx="3" fill="#e8577e"/><rect x="76" y="20" width="5" height="28" fill="#fff"/>
<path d="M20 44 h92 c10 0 14 -14 22 -14 c6 0 6 8 0 10 c-6 22 -18 32 -36 32 h-62 c-10 0 -16 -8 -16 -28z" fill="#e23b4a"/><path d="M22 52 h96" stroke="#f4c95d" stroke-width="3"/>
<path d="M14 88 h108 c14 0 20 -6 22 -14" stroke="#c99a3b" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M40 74 v14 M96 74 v14" stroke="#c99a3b" stroke-width="4"/></g></svg>`);

/** Present artwork for door N (1-based). Wraps around for campaigns longer than 12 days. */
export function presentFor(dayNumber: number, part?: "box" | "lid"): string {
  return presentSVG(LOOKS[(dayNumber - 1) % LOOKS.length], part);
}
