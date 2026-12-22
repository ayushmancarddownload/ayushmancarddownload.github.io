// LOGO BADALNA HAI? public/logo.jpg ko apni jpg se replace kar do (naam wahi "logo.jpg" rakhna). Bas.
const _base = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
export const SITE_LOGO_URL = `${_base}logo.jpg`;
// Posters / backgrounds jis DUSRE repo (GitHub Pages) me rakhe hain uska address.
// End me "/" zaroor rakhein. Khali ('') rakhoge to sirf is repo ke public/posters use honge.
export const ASSETS_BASE_URL = "https://postbnao.com/posty-assets/";
export const FEED_OPACITY_BOTTOM = 0.55;
export const FEED_OPACITY_TOP = 0.35;

// Photos ab dusre repo (posty-assets) se aati hain. Ye list sirf emergency backup hai.
export const MY_GALLERY_IMAGES = [
  // "https://example.com/poster1.jpg",
];
