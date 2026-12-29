const SVG_NS = 'http://www.w3.org/2000/svg';

interface LeafShapeDef {
  blade: string;
  shade: string;
  veins: string;
}

/**
 * 5 lightweight asymmetrical botanical leaf silhouettes with subtle curl,
 * delicate central/lateral veins, and two-tone painterly blade shading.
 * Zero expensive filters, zero cartoon/emoji geometry.
 */
const LEAF_SHAPES: readonly LeafShapeDef[] = [
  // 0: Asymmetrical autumn broadleaf with soft S-curved tip
  {
    blade:
      'M6 25 C4 16 10 7 21 5 C24 4.5 26 4.8 27 4.2 C25.8 11 23 20.5 14 24.5 C10.5 26 7.8 26.2 6 25 Z',
    shade:
      'M6 25 C11 19 19 11 27 4.2 C25.8 11 23 20.5 14 24.5 C10.5 26 7.8 26.2 6 25 Z',
    veins:
      'M3.5 28.5 C6 25 14 16.5 25.2 6.4 M12.2 18.8 C10.5 15.8 10.6 13.6 11.4 11.8 M16.4 14.8 C18.8 15.1 20.8 14.6 22.1 13.4',
  },
  // 1: Slender curved woodland lance/willow leaf
  {
    blade:
      'M4 23 C8 14 15 8 27.5 6 C23.5 15 17 22 7.5 24.2 C5.8 24.6 4.5 24 4 23 Z',
    shade:
      'M4 23 C12 17 20 11 27.5 6 C23.5 15 17 22 7.5 24.2 C5.8 24.6 4.5 24 4 23 Z',
    veins:
      'M2.2 25.8 C8 20.5 17.5 13 25.8 7.5 M13.5 16.2 C12.4 13.8 12.8 12 13.7 10.8',
  },
  // 2: Gently cupped, tilted teardrop leaf
  {
    blade:
      'M9 26 C4.5 19.5 6.8 10.5 17.5 6 C22 4.2 24.2 4.5 25.2 5.4 C24.8 13.5 21 22.5 13.5 26.2 C11.5 27.2 9.8 26.9 9 26 Z',
    shade:
      'M9 26 C12.8 19 19 11.8 25.2 5.4 C24.8 13.5 21 22.5 13.5 26.2 C11.5 27.2 9.8 26.9 9 26 Z',
    veins:
      'M7.5 29 C10.5 23.2 17 14 23.8 6.8 M14 18.8 C11.6 17.2 10.5 15.2 10.2 13.2 M17.2 14.5 C19.5 14.6 21 13.8 22 12.5',
  },
  // 3: Softly contoured asymmetrical birch/alder leaf
  {
    blade:
      'M7.5 25.5 C5 20 6.5 13.5 10.5 9.8 C12.5 8 15.2 7.2 17.5 6.2 C20.5 5 23.5 4.8 25 4.5 C25 8.5 24 12.5 22.2 16 C20 20.4 15.8 24.8 10.5 26 C9.2 26.3 8.1 26.1 7.5 25.5 Z',
    shade:
      'M7.5 25.5 C12.5 19.5 19 11.8 25 4.5 C25 8.5 24 12.5 22.2 16 C20 20.4 15.8 24.8 10.5 26 C9.2 26.3 8.1 26.1 7.5 25.5 Z',
    veins:
      'M5 28.8 C9 23.5 16.5 14.8 23.6 6.4 M12.2 20 C10.4 17.2 9.9 15 10.3 13 M16.4 15.2 C18.8 15.4 20.6 14.5 21.8 13.1',
  },
  // 4: Wind-curled 3/4 profile woodland leaf
  {
    blade:
      'M5.5 21 C8.5 13 16 7.5 26.5 7.2 C24.5 11.8 21.5 16 17.5 18.8 C13.8 21.4 9 23.6 5.5 21 Z',
    shade:
      'M5.5 21 C11 18.8 17.8 14.8 26.5 7.2 C24.5 11.8 21.5 16 17.5 18.8 C13.8 21.4 9 23.6 5.5 21 Z',
    veins:
      'M3.2 22.2 C9 19 17.2 13.8 25 8.2 M13.8 15.8 C13.2 13.2 13.8 11.4 15 10',
  },
];

export function createLeafSvg(shapeIndex: number): SVGSVGElement {
  const def = LEAF_SHAPES[Math.abs(shapeIndex) % LEAF_SHAPES.length];

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 32 32');
  svg.setAttribute('class', 'leaf__svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');

  const blade = document.createElementNS(SVG_NS, 'path');
  blade.setAttribute('d', def.blade);
  blade.setAttribute('class', 'leaf__blade');

  const shade = document.createElementNS(SVG_NS, 'path');
  shade.setAttribute('d', def.shade);
  shade.setAttribute('class', 'leaf__shade');

  const vein = document.createElementNS(SVG_NS, 'path');
  vein.setAttribute('d', def.veins);
  vein.setAttribute('fill', 'none');
  vein.setAttribute('stroke-width', '0.9');
  vein.setAttribute('stroke-linecap', 'round');
  vein.setAttribute('class', 'leaf__vein');

  svg.appendChild(blade);
  svg.appendChild(shade);
  svg.appendChild(vein);

  return svg;
}
