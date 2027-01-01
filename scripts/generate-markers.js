const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const ASSETS = path.join(__dirname, '..', 'assets', 'images');
const OUT_DIR = path.join(ASSETS, 'markers');
fs.mkdirSync(OUT_DIR, { recursive: true });

const SIZE = 96; // px, @3x-equivalent for a ~32pt marker
const categories = {
  restaurant: { color: '#B5562E', icon: 'categoryIcons/restaurant.svg' },
  cafe: { color: '#8C6D3F', icon: 'categoryIcons/cafe.svg' },
  museum: { color: '#5C7A8A', icon: 'categoryIcons/museum.svg' },
  park: { color: '#6B8754', icon: 'categoryIcons/park.svg' },
  market: { color: '#C4913A', icon: 'categoryIcons/market.svg' },
  bookstore: { color: '#934A78', icon: 'categoryIcons/bookstore.svg' },
};

// Custom tags (user-made categories) all use the generic tag icon, in one of a fixed set of
// colors — so their pins can be pre-generated too, as tag-<color>-*.png. Keep these in sync
// with TAG_COLORS in src/constants/tag-colors.ts.
const tagColors = {
  teal: '#2F7D7A',
  rose: '#B04F63',
  iris: '#6259A6',
  denim: '#3F6496',
  pine: '#3D6B4F',
  slate: '#5E6470',
};
for (const [key, color] of Object.entries(tagColors)) {
  categories[`tag-${key}`] = { color, icon: 'categoryIcons/tag.svg' };
}

// Simple rounded teardrop pin path in a 32x40 box.
function pinSvg({ fill, stroke, strokeWidth }) {
  return `
  <svg width="${SIZE}" height="${SIZE * 1.25}" viewBox="0 0 32 40" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M16 1 C24.28 1 31 7.72 31 16 C31 24 21 33.5 16.9 38.2 C16.4 38.8 15.6 38.8 15.1 38.2 C11 33.5 1 24 1 16 C1 7.72 7.72 1 16 1 Z"
      fill="${fill}"
      stroke="${stroke}"
      stroke-width="${strokeWidth}"
    />
  </svg>`;
}

async function tintedIconBuffer(svgPath, color, size) {
  const svg = fs.readFileSync(path.join(ASSETS, svgPath), 'utf8');
  const raw = await sharp(Buffer.from(svg)).resize(size, size).ensureAlpha().raw().toBuffer({
    resolveWithObject: true,
  });
  const { data, info } = raw;
  const [r, g, b] = [
    parseInt(color.slice(1, 3), 16),
    parseInt(color.slice(3, 5), 16),
    parseInt(color.slice(5, 7), 16),
  ];
  for (let i = 0; i < data.length; i += 4) {
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    // keep alpha (data[i+3]) as-is from the source glyph
  }
  return sharp(data, { raw: info }).png().toBuffer();
}

async function generate(name, config) {
  const iconSize = Math.round(SIZE * 0.4);
  // The pin's circular head has the same diameter as the canvas width (SIZE) and sits
  // flush at the top (see pinSvg's viewBox math), so its center is at y = SIZE / 2 —
  // not an arbitrary fraction of SIZE. Both offsets center the icon on that point.
  const iconOffset = {
    top: Math.round(SIZE / 2 - iconSize / 2),
    left: Math.round((SIZE - iconSize) / 2),
  };

  // Visited: solid filled pin, white icon.
  const filledPin = await sharp(
    Buffer.from(pinSvg({ fill: config.color, stroke: config.color, strokeWidth: 0 })),
  )
    .png()
    .toBuffer();
  const whiteIcon = await tintedIconBuffer(config.icon, '#FFFFFF', iconSize);
  await sharp(filledPin)
    .composite([{ input: whiteIcon, ...iconOffset }])
    .toFile(path.join(OUT_DIR, `${name}-visited.png`));

  // Not visited: white/hollow pin, colored outline + colored icon.
  const outlinePin = await sharp(
    Buffer.from(pinSvg({ fill: '#FFFFFF', stroke: config.color, strokeWidth: 3 })),
  )
    .png()
    .toBuffer();
  const coloredIcon = await tintedIconBuffer(config.icon, config.color, iconSize);
  await sharp(outlinePin)
    .composite([{ input: coloredIcon, ...iconOffset }])
    .toFile(path.join(OUT_DIR, `${name}-not-visited.png`));

  console.log(`generated markers for ${name}`);
}

// Cluster bubbles: when several saved places would overlap on screen, the map shows one
// of these with the count instead (see src/lib/cluster-places.ts). Apple-Maps-style round
// badge in the app's Primary accent with a white ring + number. Counts above 9 share "9+".
const CLUSTER_SIZE = 84; // px, @3x-equivalent for a ~28pt bubble
const CLUSTER_LABELS = ['2', '3', '4', '5', '6', '7', '8', '9', '9+'];

async function generateCluster(label) {
  const r = CLUSTER_SIZE / 2;
  const fontSize = label.length > 1 ? CLUSTER_SIZE * 0.36 : CLUSTER_SIZE * 0.44;
  const svg = `
  <svg width="${CLUSTER_SIZE}" height="${CLUSTER_SIZE}" viewBox="0 0 ${CLUSTER_SIZE} ${CLUSTER_SIZE}" xmlns="http://www.w3.org/2000/svg">
    <circle cx="${r}" cy="${r}" r="${r - 4}" fill="#2D4F52" stroke="#FFFFFF" stroke-width="6" />
    <text x="50%" y="50%" dy="0.35em" text-anchor="middle"
      font-family="Segoe UI, Helvetica, Arial, sans-serif" font-weight="700"
      font-size="${fontSize}" fill="#FFFFFF">${label}</text>
  </svg>`;
  const file = label === '9+' ? 'cluster-9plus.png' : `cluster-${label}.png`;
  await sharp(Buffer.from(svg)).png().toFile(path.join(OUT_DIR, file));
}

// Zoomed-out dots: when the map is zoomed far out, pins become small colored dots instead
// of icon teardrops (see place-map.tsx DOT_ZOOM) — a calmer overview, with the icons back
// once you zoom in. Visited = solid dot with a white ring; not visited = white dot with a
// colored ring, mirroring the filled/outline pins.
const DOT_SIZE = 42; // px, @3x-equivalent for a ~14pt dot

async function generateDots(name, config) {
  const r = DOT_SIZE / 2;
  const svg = (fill, stroke, strokeWidth) => `
  <svg width="${DOT_SIZE}" height="${DOT_SIZE}" viewBox="0 0 ${DOT_SIZE} ${DOT_SIZE}" xmlns="http://www.w3.org/2000/svg">
    <circle cx="${r}" cy="${r}" r="${r - strokeWidth / 2 - 1}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}" />
  </svg>`;
  await sharp(Buffer.from(svg(config.color, '#FFFFFF', 6)))
    .png()
    .toFile(path.join(OUT_DIR, `${name}-dot-visited.png`));
  await sharp(Buffer.from(svg('#FFFFFF', config.color, 8)))
    .png()
    .toFile(path.join(OUT_DIR, `${name}-dot-not-visited.png`));
}

(async () => {
  for (const [name, config] of Object.entries(categories)) {
    await generate(name, config);
    await generateDots(name, config);
  }
  for (const label of CLUSTER_LABELS) {
    await generateCluster(label);
  }
  console.log('generated cluster bubbles');
  console.log('done');
})();
