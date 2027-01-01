// ---- Edit here ----
export const SITE_NAME = 'Mysite.com';
export const LOGO = '/favicon.png';
// Add your poster image links here (empty = demo images)
export const IMAGES = [
  'https://guglaa.com/img/20250130_120410-1024x1024.jpg',
  'https://guglaa.com/img/20250130_120829-1024x1024.jpg',
];
export const FEED_OPACITY_BOTTOM = 0.55;
export const FEED_OPACITY_TOP = 0.05;
export const BANNERS = [
  'linear-gradient(135deg,#880e4f,#c2410c)',
  'linear-gradient(135deg,#1e1b4b,#7c3aed)',
  'linear-gradient(135deg,#7c2d12,#f59e0b)',
  'linear-gradient(135deg,#0f172a,#0ea5e9)',
  'linear-gradient(135deg,#831843,#fb7185)',
  'linear-gradient(135deg,#111827,#374151)',
];
export const FONTS = ['font-poppins','font-playfair','font-meow','font-pacifico','font-quick'];
export const SHAPES = ['rounded-full','rounded-none','rounded-2xl'];
export const FILTERS = ['none','grayscale(100%)','sepia(80%)','contrast(150%)','hue-rotate(45deg)'];

// Apne WhatsApp Channel ka link yahan daalein (navbar ke WhatsApp icon par khulega)
export const WHATSAPP_CHANNEL_URL = 'https://whatsapp.com/channel/YOUR_CHANNEL_ID';

// ===== Brand / Support details (public pages par dikhengi) — apni asli details yahan daalein =====
export const BRAND_NAME = 'Posty';
export const SITE_DOMAIN = 'postbnao.com';
export const SUPPORT_EMAIL = 'support@postbnao.com';
export const LAST_UPDATED = '31 December 2026';

// ===== Video (.m3u8) proxy =====
// Cloudflare Worker ka URL (cloudflare/worker.js deploy karne par milta hai), jaise 'https://hls-proxy.aapka-naam.workers.dev'
// Sirf tab use hota hai jab video link seedha na chale. Khali ('') = proxy band.
export const HLS_PROXY_URL = '';

// Push notification ki PUBLIC key (npx web-push generate-vapid-keys). Khali = notification band
export const VAPID_PUBLIC_KEY = 'BLzAyxG7pFRQ8d7XHqmLgpS7KCvpClfZNUjlB3-CVLPaj1fpLyUZQ-FoB6KQ6ntnWqtX9mle_Il_anhb9iNNQQw';
