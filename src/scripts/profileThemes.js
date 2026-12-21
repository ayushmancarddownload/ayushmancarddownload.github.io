// src/scripts/profileThemes.js
// Vector Banner Shapes, Festival/Nature Themes & Smooth Fade-Blur Seam for Posty

export const BANNER_SHAPES = [
  { id: 'curve', label: 'Curve' },
  { id: 'pill', label: 'Pill' },
  { id: 'slant', label: 'Slant' },
  { id: 'arch', label: 'Arch' },
  { id: 'scallop', label: 'Scallop' },
  { id: 'ribbon', label: 'Ribbon' },
  { id: 'center', label: 'Center' },
  { id: 'square', label: 'Square' },
  { id: 'hexagon', label: 'Hexagon' },
];

export const BANNER_THEMES = [
  { id: 'diwali', label: 'Diwali' },
  { id: 'patang', label: 'Patang' },
  { id: 'mor-pankh', label: 'Mor Pankh' },
  { id: 'sardi', label: 'Sardi' },
  { id: 'holi', label: 'Holi' },
  { id: 'tiranga', label: 'Tiranga' },
  { id: 'galaxy', label: 'Galaxy' },
  { id: 'barish', label: 'Barish' },
  { id: 'marble', label: 'Marble' },
  { id: 'geometric', label: 'Geometric' },
  { id: 'lehar', label: 'Lehar' },
  { id: 'sakura', label: 'Sakura' },
  { id: 'none', label: 'Clean' },
];

export const BANNER_PALETTES = {
  espresso: { bg: '#2c180c', rgb: '44, 24, 12', accent: '#f5c451', sub: '#fcd34d', pillBg: '#fef7e6', pillText: '#2c180c' },
  emerald:  { bg: '#062c22', rgb: '6, 44, 34', accent: '#34d399', sub: '#a7f3d0', pillBg: '#ecfdf5', pillText: '#064e3b' },
  royal:    { bg: '#131b3a', rgb: '19, 27, 58', accent: '#fbbf24', sub: '#93c5fd', pillBg: '#eff6ff', pillText: '#1e3a8a' },
  maroon:   { bg: '#380d18', rgb: '56, 13, 24', accent: '#f5c451', sub: '#fda4af', pillBg: '#fff1f2', pillText: '#4c0519' },
  obsidian: { bg: '#111827', rgb: '17, 24, 39', accent: '#f5c451', sub: '#d1d5db', pillBg: '#f9fafb', pillText: '#111827' },
};

const STORAGE_KEY = 'postyBannerStyle';

function loadBannerState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        shape: parsed.shape || 'curve',
        theme: parsed.theme || 'diwali',
        palette: parsed.palette || 'espresso',
      };
    }
  } catch (e) {}
  return { shape: 'curve', theme: 'diwali', palette: 'espresso' };
}

let bannerState = loadBannerState();
let galleryObs = null;
let alignObs = null;
let isApplying = false;

function saveBannerState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bannerState));
  } catch (e) {}
}

function getAlignFromElement(el) {
  if (el.classList.contains('theme-center')) return 'center';
  if (el.classList.contains('theme-right')) return 'right';
  return 'left';
}

function buildTopEdgeSVG(shape, align, bg, accent) {
  let fillPath = '';
  let strokePath = '';

  switch (shape) {
    case 'curve':
      fillPath = 'M0,18 Q100,36 200,18 T400,18 L400,44 L0,44 Z';
      strokePath = 'M0,18 Q100,36 200,18 T400,18';
      break;
    case 'slant':
      if (align === 'left') {
        fillPath = 'M0,10 L400,28 L400,44 L0,44 Z';
        strokePath = 'M0,10 L400,28';
      } else {
        fillPath = 'M0,28 L400,10 L400,44 L0,44 Z';
        strokePath = 'M0,28 L400,10';
      }
      break;
    case 'arch':
      if (align === 'center') {
        fillPath = 'M0,26 L122,26 C158,26 168,4 200,4 C232,4 242,26 278,26 L400,26 L400,44 L0,44 Z';
        strokePath = 'M0,26 L122,26 C158,26 168,4 200,4 C232,4 242,26 278,26 L400,26';
      } else if (align === 'right') {
        fillPath = 'M0,26 L265,26 C300,26 310,6 345,6 C380,6 390,26 400,26 L400,44 L0,44 Z';
        strokePath = 'M0,26 L265,26 C300,26 310,6 345,6 C380,6 390,26 400,26';
      } else {
        fillPath = 'M0,26 C12,26 22,6 56,6 C90,6 100,26 135,26 L400,26 L400,44 L0,44 Z';
        strokePath = 'M0,26 C12,26 22,6 56,6 C90,6 100,26 135,26 L400,26';
      }
      break;
    case 'scallop':
      fillPath =
        'M0,24 Q25,6 50,24 Q75,6 100,24 Q125,6 150,24 Q175,6 200,24 Q225,6 250,24 Q275,6 300,24 Q325,6 350,24 Q375,6 400,24 L400,44 L0,44 Z';
      strokePath =
        'M0,24 Q25,6 50,24 Q75,6 100,24 Q125,6 150,24 Q175,6 200,24 Q225,6 250,24 Q275,6 300,24 Q325,6 350,24 Q375,6 400,24';
      break;
    case 'hexagon':
      fillPath = 'M0,26 Q260,26 342,11 Q376,5 400,15 L400,44 L0,44 Z';
      strokePath = 'M0,26 Q260,26 342,11 Q376,5 400,15';
      break;
    case 'pill':
    case 'ribbon':
    case 'center':
    case 'square':
    default:
      fillPath = 'M0,24 L400,24 L400,44 L0,44 Z';
      strokePath = 'M0,24 L400,24';
      break;
  }

  return `
    <svg viewBox="0 0 400 44" preserveAspectRatio="none" class="w-full h-full block">
      <path d="${fillPath}" fill="${bg}" />
      <path d="${strokePath}" fill="none" stroke="${accent}" stroke-width="2.6" stroke-linecap="round" />
    </svg>
  `;
}

function buildTopDecorSVG(theme, align, accent) {
  if (!theme || theme === 'none') return '';

  const diya = (x, y, s = 1) => `
    <g transform="translate(${x},${y}) scale(${s})">
      <path d="M0,-12 C3,-6 4,-3 0,0 C-4,-3 -3,-6 0,-12 Z" fill="#fde047" />
      <path d="M0,-9 C1.8,-5 2,-3 0,-1 C-2,-3 -1.8,-5 0,-9 Z" fill="#fb923c" />
      <path d="M-10,2 Q0,11 10,2 Z" fill="#c25e18" stroke="#f5c451" stroke-width="1" />
    </g>`;

  const kite = (x, y, color, s = 1) => `
    <g transform="translate(${x},${y}) scale(${s})">
      <polygon points="0,-10 9,0 0,10 -9,0" fill="${color}" />
      <line x1="0" y1="-10" x2="0" y2="10" stroke="#fff" stroke-width="0.8" opacity="0.65" />
      <line x1="-9" y1="0" x2="9" y2="0" stroke="#fff" stroke-width="0.8" opacity="0.65" />
      <path d="M0,10 Q-4,16 1,21 Q5,25 0,30" fill="none" stroke="#fff" stroke-width="1.2" opacity="0.85" />
    </g>`;

  const feather = (x, y, s = 1) => `
    <g transform="translate(${x},${y}) scale(${s})">
      <line x1="0" y1="0" x2="0" y2="20" stroke="#f5c451" stroke-width="1.5" />
      <ellipse cx="0" cy="-2" rx="6" ry="8" fill="#ea8c32" opacity="0.9" />
      <ellipse cx="0" cy="-2" rx="4" ry="5.5" fill="#fde68a" />
      <circle cx="0" cy="-2" r="2.2" fill="#0f766e" />
    </g>`;

  const pine = (x, y, s = 1) => `
    <g transform="translate(${x},${y}) scale(${s})" fill="#ffffff">
      <polygon points="0,-14 7,-5 3,-5 9,3 4,3 11,12 -11,12 -4,3 -9,3 -3,-5 -7,-5" />
    </g>`;

  const flower = (x, y, s = 1) => `
    <g transform="translate(${x},${y}) scale(${s})">
      <circle cx="0" cy="-5" r="3.5" fill="#fda4af" />
      <circle cx="5" cy="-1.5" r="3.5" fill="#fbcfe8" />
      <circle cx="3" cy="4.5" r="3.5" fill="#fda4af" />
      <circle cx="-3" cy="4.5" r="3.5" fill="#fbcfe8" />
      <circle cx="-5" cy="-1.5" r="3.5" fill="#fda4af" />
      <circle cx="0" cy="0" r="2.3" fill="#fde047" />
    </g>`;

  let items = '';
  const bothSides = align === 'center';

  switch (theme) {
    case 'diwali':
      items = bothSides
        ? diya(24, 34, 0.75) + diya(52, 32, 0.9) + diya(84, 30, 1.05) + diya(116, 33, 0.85) +
          diya(284, 32, 0.95) + diya(318, 30, 1.05) + diya(350, 32, 0.9) + diya(378, 34, 0.75)
        : diya(265, 34, 0.95) + diya(298, 31, 1.05) + diya(332, 33, 0.95) + diya(365, 35, 0.8);
      break;
    case 'patang':
      items = bothSides
        ? kite(22, 24, '#f8fafc', 0.85) + kite(52, 20, '#fef3c7', 0.95) + kite(86, 17, '#fb923c', 1.1) + kite(120, 22, '#fbbf24', 0.85) +
          kite(280, 21, '#fbbf24', 0.95) + kite(314, 17, '#fb923c', 1.1) + kite(348, 20, '#fef3c7', 0.95) + kite(378, 24, '#f8fafc', 0.8)
        : kite(265, 22, '#fbbf24', 0.95) + kite(302, 17, '#fb923c', 1.1) + kite(338, 20, '#fef3c7', 0.95) + kite(372, 24, '#f8fafc', 0.8);
      break;
    case 'mor-pankh':
      items = bothSides
        ? feather(24, 24, 0.85) + feather(54, 22, 0.95) + feather(86, 20, 1.1) + feather(118, 24, 0.85) +
          feather(282, 24, 0.9) + feather(314, 20, 1.1) + feather(346, 22, 0.95) + feather(376, 24, 0.85)
        : feather(268, 24, 0.9) + feather(302, 20, 1.1) + feather(336, 22, 0.95) + feather(368, 24, 0.85);
      break;
    case 'sardi':
      items = bothSides
        ? pine(22, 31, 0.85) + pine(54, 31, 0.95) + pine(86, 31, 0.95) + pine(118, 31, 0.85) +
          pine(282, 31, 0.85) + pine(314, 31, 0.95) + pine(346, 31, 0.95) + pine(378, 31, 0.85)
        : pine(268, 31, 0.9) + pine(300, 31, 0.95) + pine(332, 31, 0.95) + pine(364, 31, 0.85);
      break;
    case 'holi':
      items = `
        <g opacity="0.9">
          <circle cx="252" cy="28" r="6" fill="#ec4899" />
          <circle cx="272" cy="22" r="9" fill="#fde047" />
          <circle cx="294" cy="30" r="7" fill="#38bdf8" />
          <circle cx="316" cy="23" r="10" fill="#fb923c" />
          <circle cx="340" cy="29" r="8" fill="#a855f7" />
          <circle cx="362" cy="24" r="6" fill="#4ade80" />
          <circle cx="380" cy="31" r="5" fill="#f43f5e" />
          ${bothSides ? '<circle cx="34" cy="28" r="7" fill="#ec4899"/><circle cx="62" cy="22" r="9" fill="#fde047"/><circle cx="92" cy="29" r="6" fill="#38bdf8"/>' : ''}
        </g>`;
      break;
    case 'tiranga':
      items = `
        <g transform="translate(260, 26)">
          <path d="M0,4 Q30,-2 60,4 T120,4" fill="none" stroke="#FF9933" stroke-width="4" stroke-linecap="round" />
          <path d="M0,8 Q30,2 60,8 T120,8" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" />
          <path d="M0,12 Q30,6 60,12 T120,12" fill="none" stroke="#138808" stroke-width="4" stroke-linecap="round" />
        </g>`;
      break;
    case 'galaxy':
      items = `
        <g fill="#fde68a">
          <path d="M265,16 L268,24 L276,27 L268,30 L265,38 L262,30 L254,27 L262,24 Z" />
          <path d="M305,12 L309,22 L319,26 L309,30 L305,40 L301,30 L291,26 L301,22 Z" />
          <path d="M348,18 L351,25 L358,28 L351,31 L348,38 L345,31 L338,28 L345,25 Z" />
          <circle cx="242" cy="20" r="2" fill="#fff" />
          <circle cx="330" cy="14" r="2" fill="#fff" />
          <circle cx="378" cy="22" r="2.2" fill="#fff" />
        </g>`;
      break;
    case 'barish':
      items = `
        <g stroke="#e0f2fe" stroke-width="1.6" stroke-linecap="round" fill="none">
          <line x1="255" y1="14" x2="249" y2="27" />
          <line x1="268" y1="18" x2="262" y2="31" />
          <line x1="292" y1="14" x2="286" y2="27" />
          <line x1="305" y1="18" x2="299" y2="31" />
          <line x1="329" y1="14" x2="323" y2="27" />
          <line x1="342" y1="18" x2="336" y2="31" />
          <line x1="366" y1="14" x2="360" y2="27" />
          <path d="M248,34 Q255,28 262,34" stroke="${accent}" />
          <path d="M286,34 Q293,28 300,34" stroke="${accent}" />
          <path d="M324,34 Q331,28 338,34" stroke="${accent}" />
          <path d="M358,34 Q365,28 372,34" stroke="${accent}" />
        </g>`;
      break;
    case 'marble':
      items = `
        <path d="M220,34 L250,24 L274,30 L306,18 L335,28 L368,20 L398,27"
              fill="none" stroke="#fef08a" stroke-width="1.5" opacity="0.85" />
        <path d="M262,27 L278,38 M315,22 L328,36" fill="none" stroke="${accent}" stroke-width="1" opacity="0.7" />`;
      break;
    case 'geometric':
      items = `
        <g>
          <polygon points="245,26 255,16 265,26 255,36" fill="#fb923c" />
          <polygon points="282,26 294,14 306,26 294,38" fill="#fdba74" />
          <polygon points="325,26 334,17 343,26 334,35" fill="#fef3c7" />
          <polygon points="362,26 369,19 376,26 369,33" fill="#ffffff" />
        </g>`;
      break;
    case 'lehar':
      items = `
        <path d="M235,28 Q250,16 265,28 T295,28 T325,28 T355,28 T385,28"
              fill="none" stroke="#fef3c7" stroke-width="2" stroke-linecap="round" />`;
      break;
    case 'sakura':
      items =
        flower(265, 26, 0.9) + flower(298, 24, 1.15) + flower(334, 26, 0.95) + flower(368, 27, 0.8) +
        (bothSides ? flower(34, 26, 0.85) + flower(68, 24, 1.05) + flower(104, 27, 0.85) : '');
      break;
  }

  return `<svg viewBox="0 0 400 56" preserveAspectRatio="xMidYMid meet" class="w-full h-full block">${items}</svg>`;
}

function buildBgPatternSVG(theme, accent) {
  if (!theme || theme === 'none') return '';

  switch (theme) {
    case 'diwali':
      return `
        <svg viewBox="0 0 400 100" preserveAspectRatio="none" class="w-full h-full">
          <g fill="${accent}" opacity="0.22">
            <path d="M30,86 Q45,98 60,86 Z M90,86 Q105,98 120,86 Z M170,86 Q185,98 200,86 Z M250,86 Q265,98 280,86 Z M330,86 Q345,98 360,86 Z" />
            <circle cx="45" cy="76" r="2.2"/><circle cx="105" cy="76" r="2.2"/><circle cx="265" cy="76" r="2.2"/><circle cx="345" cy="76" r="2.2"/>
            <circle cx="70" cy="24" r="1.3"/><circle cx="150" cy="36" r="1.5"/><circle cx="230" cy="20" r="1.3"/><circle cx="310" cy="35" r="1.5"/><circle cx="375" cy="22" r="1.2"/>
          </g>
        </svg>`;
    case 'mor-pankh':
      return `
        <svg viewBox="0 0 400 100" preserveAspectRatio="none" class="w-full h-full">
          <g fill="none" stroke="#ea8c32" opacity="0.22">
            <circle cx="55" cy="65" r="16" stroke-width="2"/><circle cx="55" cy="65" r="9" stroke-width="1.5"/>
            <circle cx="135" cy="72" r="14" stroke-width="2"/><circle cx="135" cy="72" r="7" stroke-width="1.5"/>
            <circle cx="285" cy="65" r="16" stroke-width="2"/><circle cx="285" cy="65" r="9" stroke-width="1.5"/>
            <circle cx="360" cy="72" r="14" stroke-width="2"/><circle cx="360" cy="72" r="7" stroke-width="1.5"/>
          </g>
        </svg>`;
    case 'sardi':
      return `
        <svg viewBox="0 0 400 100" preserveAspectRatio="none" class="w-full h-full">
          <g fill="#d97706" opacity="0.28">
            <polygon points="35,55 48,96 22,96"/><polygon points="85,52 99,96 71,96"/>
            <polygon points="150,58 162,96 138,96"/><polygon points="245,55 258,96 232,96"/>
            <polygon points="315,52 329,96 301,96"/><polygon points="370,58 382,96 358,96"/>
          </g>
          <g fill="#fff" opacity="0.2">
            <circle cx="60" cy="24" r="1.5"/><circle cx="195" cy="30" r="1.5"/><circle cx="280" cy="22" r="1.5"/><circle cx="345" cy="28" r="1.5"/>
          </g>
        </svg>`;
    case 'geometric':
      return `
        <svg viewBox="0 0 400 100" preserveAspectRatio="none" class="w-full h-full">
          <g fill="#c25e18" opacity="0.24">
            <polygon points="0,0 50,0 0,50"/><polygon points="50,0 100,0 50,50"/><polygon points="100,0 150,0 100,50"/>
            <polygon points="0,50 50,50 0,100"/><polygon points="50,50 100,50 50,100"/><polygon points="100,50 150,50 100,100"/>
            <polygon points="250,50 300,50 250,100"/><polygon points="300,50 350,50 300,100"/><polygon points="350,50 400,50 350,100"/>
          </g>
        </svg>`;
    case 'lehar':
      return `
        <svg viewBox="0 0 400 100" preserveAspectRatio="none" class="w-full h-full">
          <path d="M0,45 Q100,15 200,45 T400,45 L400,100 L0,100 Z" fill="#9a3412" opacity="0.22" />
          <path d="M0,72 Q120,42 240,72 T400,62 L400,100 L0,100 Z" fill="#c2410c" opacity="0.18" />
        </svg>`;
    case 'barish':
      return `
        <svg viewBox="0 0 400 100" preserveAspectRatio="none" class="w-full h-full">
          <g stroke="${accent}" stroke-width="1.2" opacity="0.22" stroke-dasharray="6 8">
            <line x1="30" y1="5" x2="10" y2="95"/><line x1="80" y1="5" x2="60" y2="95"/>
            <line x1="130" y1="5" x2="110" y2="95"/><line x1="180" y1="5" x2="160" y2="95"/>
            <line x1="250" y1="5" x2="230" y2="95"/><line x1="310" y1="5" x2="290" y2="95"/><line x1="370" y1="5" x2="350" y2="95"/>
          </g>
        </svg>`;
    case 'galaxy':
    case 'sakura':
    case 'holi':
      return `
        <svg viewBox="0 0 400 100" preserveAspectRatio="none" class="w-full h-full">
          <g fill="${theme === 'sakura' ? '#fda4af' : theme === 'holi' ? '#fb923c' : '#fde68a'}" opacity="0.25">
            <circle cx="40" cy="28" r="3"/><circle cx="110" cy="75" r="2.2"/><circle cx="185" cy="22" r="2.8"/>
            <circle cx="245" cy="80" r="3.5"/><circle cx="315" cy="26" r="2.5"/><circle cx="375" cy="72" r="3"/>
          </g>
        </svg>`;
    case 'marble':
      return `
        <svg viewBox="0 0 400 100" preserveAspectRatio="none" class="w-full h-full">
          <path d="M0,30 Q90,12 180,45 T400,25" fill="none" stroke="${accent}" stroke-width="1.2" opacity="0.22" />
          <path d="M0,78 Q130,52 250,82 T400,68" fill="none" stroke="${accent}" stroke-width="1" opacity="0.18" />
        </svg>`;
    case 'tiranga':
      return `
        <svg viewBox="0 0 400 100" preserveAspectRatio="none" class="w-full h-full">
          <rect x="0" y="0" width="400" height="22" fill="#FF9933" opacity="0.12" />
          <rect x="0" y="78" width="400" height="22" fill="#138808" opacity="0.14" />
        </svg>`;
    default:
      return '';
  }
}

export function applyBannerStyle(container, force = false) {
  if (!container) return;

  const { shape, theme, palette } = bannerState;
  const pal = BANNER_PALETTES[palette] || BANNER_PALETTES.espresso;
  const align = getAlignFromElement(container);
  const sig = `${shape}|${theme}|${palette}|${align}`;

  // Loop protection: agar same theme already laga hai to kuch mat karo
  if (!force && container.dataset.bannerSig === sig && container.querySelector(':scope > .banner-top-edge')) {
    return;
  }
  container.dataset.bannerSig = sig;

  container.style.setProperty('--banner-bg', pal.bg);
  container.style.setProperty('--banner-bg-rgb', pal.rgb);
  container.style.setProperty('--banner-accent', pal.accent);
  container.style.setProperty('--banner-sub', pal.sub);
  container.style.setProperty('--banner-pill-bg', pal.pillBg);
  container.style.setProperty('--banner-pill-text', pal.pillText);

  if (!container.style.backgroundImage || container.style.backgroundImage.includes('linear-gradient')) {
    container.style.background = pal.bg;
  }

  BANNER_SHAPES.forEach((s) => container.classList.remove(`banner-shape-${s.id}`));
  BANNER_THEMES.forEach((t) => container.classList.remove(`banner-theme-${t.id}`));
  container.classList.add('has-banner-theme', `banner-shape-${shape}`, `banner-theme-${theme}`);

  const ensureLayer = (cls) => {
    let el = container.querySelector(`:scope > .${cls}`);
    if (!el) {
      el = document.createElement('div');
      el.className = cls;
      el.setAttribute('aria-hidden', 'true');
      container.prepend(el);
    }
    return el;
  };

  ensureLayer('banner-pill-card');
  ensureLayer('banner-seam-blur');
  ensureLayer('banner-seam-fade');
  const bgPat = ensureLayer('banner-bg-pattern');
  const topEdge = ensureLayer('banner-top-edge');
  const decor = ensureLayer('banner-decor-strip');

  bgPat.innerHTML = buildBgPatternSVG(theme, pal.accent);
  topEdge.innerHTML = buildTopEdgeSVG(shape, align, pal.bg, pal.accent);
  decor.innerHTML = buildTopDecorSVG(theme, align, pal.accent);

  const picWrap = container.querySelector('.profile-pic-container');
  if (picWrap) {
    let hexSvg = picWrap.querySelector('.hex-frame-svg');
    if (shape === 'hexagon') {
      if (!hexSvg) {
        hexSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        hexSvg.setAttribute('viewBox', '0 0 100 100');
        hexSvg.setAttribute('class', 'hex-frame-svg');
        hexSvg.setAttribute('aria-hidden', 'true');
        hexSvg.innerHTML = `<polygon points="50,2.5 94.5,26.5 94.5,73.5 50,97.5 5.5,73.5 5.5,26.5" fill="none" stroke="var(--banner-accent, #f5c451)" stroke-width="5.5" stroke-linejoin="round" />`;
        picWrap.appendChild(hexSvg);
      }
    } else if (hexSvg) {
      hexSvg.remove();
    }
  }
}

function pauseObservers() {
  if (galleryObs) galleryObs.disconnect();
  if (alignObs) alignObs.disconnect();
}

function resumeObservers() {
  const gallery = document.getElementById('gallery');
  if (galleryObs && gallery) {
    galleryObs.observe(gallery, { childList: true });
  }
  const profileOverlay = document.getElementById('profileOverlay');
  if (alignObs && profileOverlay) {
    alignObs.observe(profileOverlay, { attributes: true, attributeFilter: ['class'] });
  }
}

export function applyBannerToAll(force = false) {
  if (isApplying) return;
  isApplying = true;
  pauseObservers();
  try {
    document.querySelectorAll('.poster-overlay-container').forEach((el) => applyBannerStyle(el, force));
    syncPanelActiveButtons();
  } finally {
    isApplying = false;
    resumeObservers();
  }
}

function syncPanelActiveButtons() {
  document.querySelectorAll('[data-banner-shape]').forEach((btn) => {
    btn.classList.toggle('banner-opt-active', btn.dataset.bannerShape === bannerState.shape);
  });
  document.querySelectorAll('[data-banner-theme]').forEach((btn) => {
    btn.classList.toggle('banner-opt-active', btn.dataset.bannerTheme === bannerState.theme);
  });
  document.querySelectorAll('[data-banner-palette]').forEach((btn) => {
    const active = btn.dataset.bannerPalette === bannerState.palette;
    btn.classList.toggle('ring-2', active);
    btn.classList.toggle('ring-emerald-500', active);
    btn.classList.toggle('scale-110', active);
  });
}

export function setBannerShape(shape) {
  bannerState.shape = shape;
  saveBannerState();
  applyBannerToAll(true);
}

export function setBannerTheme(theme) {
  bannerState.theme = theme;
  saveBannerState();
  applyBannerToAll(true);
}

export function setBannerPalette(palette) {
  bannerState.palette = palette;
  saveBannerState();
  applyBannerToAll(true);
}

window.BANNER_SHAPES = BANNER_SHAPES;
window.BANNER_THEMES = BANNER_THEMES;
window.setBannerShape = setBannerShape;
window.setBannerTheme = setBannerTheme;
window.setBannerPalette = setBannerPalette;
window.applyBannerStyle = applyBannerStyle;
window.applyBannerToAll = applyBannerToAll;

document.addEventListener('DOMContentLoaded', () => {
  const gallery = document.getElementById('gallery');
  const profileOverlay = document.getElementById('profileOverlay');

  if (gallery && window.MutationObserver) {
    // Sirf direct children (naye poster cards) dekho — subtree: false se koi loop nahi hoga
    galleryObs = new MutationObserver(() => applyBannerToAll(false));
  }

  if (profileOverlay && window.MutationObserver) {
    let lastAlign = getAlignFromElement(profileOverlay);
    alignObs = new MutationObserver(() => {
      if (isApplying) return;
      const next = getAlignFromElement(profileOverlay);
      if (next !== lastAlign) {
        lastAlign = next;
        applyBannerToAll(true);
      }
    });
  }

  applyBannerToAll(false);

  // Card Darkness (#cardOpacitySlider) ke saath theme background & fade seam sync
  const opacitySlider = document.getElementById('cardOpacitySlider');
  if (opacitySlider && profileOverlay) {
    opacitySlider.addEventListener('input', (e) => {
      const alpha = Math.max(0.15, Math.min(1, Number(e.target.value) / 100));
      setTimeout(() => {
        const pal = BANNER_PALETTES[bannerState.palette] || BANNER_PALETTES.espresso;
        const rgba = `rgba(${pal.rgb}, ${alpha})`;
        profileOverlay.style.setProperty('--banner-bg', rgba);
        profileOverlay.style.background = rgba;
        const topPath = profileOverlay.querySelector('.banner-top-edge path');
        if (topPath) topPath.setAttribute('fill', rgba);
      }, 0);
    });
  }
});
