/**
 * Posty - Aesthetic Poster Maker (app.js)
 * Fully Fixed: Pro Pass Detection, Live Sync, Fast Gallery, and HD Export.
 */

// ==========================================
// 1. CONFIGURATION & CONSTANTS
// ==========================================
const SUPABASE_URL = "https://wlxnxamlsqezpjsdyrah.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_Tvq6grbkSIsG1Doh7Y7Txw_t_cFm7BK";
const DEFAULT_AVATAR = "https://api.dicebear.com/7.x/avataaars/svg?seed=Guest";

// Available Themes & Biz Styles
const BIZ_STYLES = ['bs-solid', 'bs-grad', 'bs-dark', 'bs-diag', 'bs-light', 'bs-split', 'bs-fade', 'bs-deep'];
const BIZ_COLORS = ['#065f46', '#1d4ed8', '#b91c1c', '#7c3aed', '#c2410c', '#111827'];

// ==========================================
// 2. GLOBAL STATE
// ==========================================
let sb = null;
let currentUser = null;
let isPro = false;
let proExpiryMs = 0;

let allPosters = [];
let currentCategory = 'All';
let currentPosterUrl = '';
let cropperInstance = null;
let currentCropTarget = null;
let pendingShareBlob = null;
let selectedPaidPlan = '90days';
let deferredInstallPrompt = null;

// User Profile State
let userState = {
  mode: "personal",
  name: "",
  extra: "",
  contact: "",
  pic: DEFAULT_AVATAR,
  business: {
    name: "",
    tagline: "",
    address: "",
    phone: "",
    logo: "",
    color: "#065f46",
    styleIndex: 0,
    logoSide: "right"
  },
  socials: {
    visible: true,
    insta: { val: "", visible: true },
    twitter: { val: "", visible: true },
    fb: { val: "", visible: true }
  },
  cardTheme: "theme-left",
  fontClass: "font-quicksand",
  textColor: "#ffffff",
  photoRing: "ring-white",
  cardLayout: "classic",
  profileSize: 80,
  cardOpacity: 80,
  watermark: true
};

// ==========================================
// 3. DATE & PRO PARSING ENGINE (CRITICAL BUG FIX)
// ==========================================
function parseExpiryMs(val) {
  if (!val) return 0;
  if (typeof val === 'number') {
    return val < 1e11 ? val * 1000 : val; // Handles seconds vs milliseconds
  }
  const num = Number(val);
  if (!isNaN(num) && num > 0) {
    return num < 1e11 ? num * 1000 : num;
  }
  const dt = new Date(val).getTime();
  return isNaN(dt) ? 0 : dt;
}

function checkUserProActive(val) {
  const ms = parseExpiryMs(val);
  return ms > Date.now();
}

// ==========================================
// 4. INITIALIZATION
// ==========================================
document.addEventListener('DOMContentLoaded', async () => {
  loadLocalState();

  // Initialize Supabase
  if (window.supabase) {
    sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    initAuthListeners();
  } else {
    updateProUI(false);
  }

  // Load Posters from DOM attribute
  const galleryEl = document.getElementById('gallery');
  if (galleryEl && galleryEl.dataset.posters) {
    try {
      allPosters = JSON.parse(galleryEl.dataset.posters);
    } catch (e) {
      allPosters = [];
    }
  }

  renderCategoriesBar();
  loadGallery('All');

  // Check setup modal for new users
  if (!userState.name && !localStorage.getItem('posty_setup_done')) {
    setTimeout(() => {
      document.getElementById('userDetailsModal')?.classList.remove('hidden');
    }, 1200);
  } else {
    document.getElementById('mainNav')?.classList.remove('hidden');
    document.getElementById('categoryBar')?.classList.remove('hidden');
    document.getElementById('mainContent')?.classList.remove('hidden');
  }

  // PWA Install Setup
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    document.getElementById('installBanner')?.classList.remove('hidden');
  });

  document.getElementById('installBtn')?.addEventListener('click', async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const { outcome } = await deferredInstallPrompt.userChoice;
      if (outcome === 'accepted') {
        document.getElementById('installBanner')?.classList.add('hidden');
      }
      deferredInstallPrompt = null;
    }
  });

  // Query parameter checks (e.g. ?openPricing=true)
  const q = new URLSearchParams(window.location.search);
  if (q.get('openPricing') === 'true') {
    setTimeout(openPricingModal, 400);
  }
});

// ==========================================
// 5. AUTHENTICATION & PRO SYNC
// ==========================================
async function initAuthListeners() {
  if (!sb) return;

  try {
    const { data: { session } } = await sb.auth.getSession();
    handleSessionUpdate(session?.user || null);
  } catch (err) {
    handleSessionUpdate(null);
  }

  sb.auth.onAuthStateChange(async (_event, session) => {
    handleSessionUpdate(session?.user || null);
  });
}

async function handleSessionUpdate(user) {
  currentUser = user;

  const loggedOutView = document.getElementById('loggedOutView');
  const loggedInView = document.getElementById('loggedInView');
  const authAvatar = document.getElementById('authUserAvatar');
  const authEmail = document.getElementById('authUserEmail');

  if (user) {
    loggedOutView?.classList.add('hidden');
    loggedInView?.classList.remove('hidden');

    if (authEmail) authEmail.textContent = user.email || 'User';
    if (authAvatar) {
      authAvatar.src = user.user_metadata?.custom_pic || user.user_metadata?.avatar_url || DEFAULT_AVATAR;
    }

    // Fetch live Pro Subscription from Supabase
    await syncUserSubscription(user.id);

    // Merge Google Metadata
    const meta = user.user_metadata || {};
    if (!userState.name && meta.full_name) userState.name = meta.full_name;
    if ((!userState.pic || userState.pic === DEFAULT_AVATAR) && (meta.avatar_url || meta.picture)) {
      userState.pic = meta.avatar_url || meta.picture;
    }
    saveLocalState();
  } else {
    loggedOutView?.classList.remove('hidden');
    loggedInView?.classList.add('hidden');

    // Local cached Pro check
    const localProExpiry = parseExpiryMs(localStorage.getItem('posty_pro_until'));
    updateProUI(localProExpiry > Date.now(), localProExpiry);
  }

  updateProfileViews();
}

async function syncUserSubscription(userId) {
  if (!sb || !userId) return;

  try {
    const { data, error } = await sb
      .from('subscriptions')
      .select('plan, pro_until')
      .eq('user_id', userId)
      .maybeSingle();

    if (!error && data) {
      proExpiryMs = parseExpiryMs(data.pro_until);
      isPro = proExpiryMs > Date.now();

      if (isPro) {
        localStorage.setItem('posty_is_pro', 'true');
        localStorage.setItem('posty_pro_until', String(proExpiryMs));
        localStorage.setItem('posty_plan', data.plan || 'pro');
      } else {
        localStorage.removeItem('posty_is_pro');
        localStorage.removeItem('posty_pro_until');
      }

      updateProUI(isPro, proExpiryMs, data.plan);
    } else {
      updateProUI(false, 0);
    }
  } catch (err) {
    console.warn("Subscription check failed:", err);
  }
}

function updateProUI(active, expiryMs = 0, planName = 'Free') {
  isPro = Boolean(active);

  // Navbar Badges
  const proBadge = document.getElementById('navProBadge');
  const proText = document.getElementById('navProText');
  const proDot = document.getElementById('navUserProDot');
  const authPlanStatus = document.getElementById('authPlanStatus');

  if (isPro) {
    if (proBadge) {
      proBadge.className = "bg-gradient-to-r from-emerald-500 to-teal-500 text-white px-3.5 py-1.5 rounded-full text-[11px] font-extrabold shadow-sm flex items-center gap-1.5 cursor-pointer";
    }
    if (proText) proText.textContent = "Pro Active ✨";
    if (proDot) proDot.classList.remove('hidden');
    if (authPlanStatus) {
      const days = Math.ceil((expiryMs - Date.now()) / (1000 * 60 * 60 * 24));
      authPlanStatus.textContent = `Pro Pass (${days} Din Bache Hain)`;
      authPlanStatus.className = "text-[10px] font-bold text-emerald-600";
    }

    // Hide Pro Crown locks on Editor Modal
    document.querySelectorAll('.pro-lock-badge').forEach(badge => {
      badge.style.display = 'none';
    });
  } else {
    if (proBadge) {
      proBadge.className = "bg-gradient-to-r from-amber-500 to-orange-500 text-white px-3.5 py-1.5 rounded-full text-[11px] font-extrabold shadow-sm flex items-center gap-1.5 cursor-pointer";
    }
    if (proText) proText.textContent = "Get Pro";
    if (proDot) proDot.classList.add('hidden');
    if (authPlanStatus) {
      authPlanStatus.textContent = "Free Plan";
      authPlanStatus.className = "text-[10px] font-bold text-amber-600";
    }

    document.querySelectorAll('.pro-lock-badge').forEach(badge => {
      badge.style.display = '';
    });
  }
}

// ==========================================
// 6. REQUIRE PRO GATEKEEPER
// ==========================================
function requirePro(callback) {
  // Check if Pro is active
  if (isPro || checkUserProActive(localStorage.getItem('posty_pro_until'))) {
    if (typeof callback === 'function') callback();
  } else {
    if (window.postyToast) {
      window.postyToast("👑 Yeh feature Pro Pass me unlocked hai!", 2500);
    }
    openPricingModal();
  }
}

// ==========================================
// 7. LOCAL STORAGE HANDLERS
// ==========================================
function loadLocalState() {
  const saved = localStorage.getItem('aestheticUser');
  if (saved) {
    try {
      userState = { ...userState, ...JSON.parse(saved) };
    } catch (e) {}
  }
  const cachedPro = localStorage.getItem('posty_pro_until');
  if (checkUserProActive(cachedPro)) {
    isPro = true;
    proExpiryMs = parseExpiryMs(cachedPro);
  }
}

function saveLocalState() {
  localStorage.setItem('aestheticUser', JSON.stringify(userState));
}

// ==========================================
// 8. GALLERY RENDERING & FILTERING
// ==========================================
function renderCategoriesBar() {
  const bar = document.getElementById('categoryBar');
  if (!bar) return;

  const categories = ['All', 'Favorites', ...new Set(allPosters.map(p => p.category).filter(Boolean))];

  bar.innerHTML = categories.map(cat => `
    <button onclick="filterCategory('${cat}')" id="cat-btn-${cat}" class="px-3.5 py-1 rounded-full text-xs font-bold transition-all whitespace-nowrap ${currentCategory === cat ? 'bg-emerald-500 text-white shadow-sm' : 'bg-white text-emerald-700 border border-emerald-100 hover:bg-emerald-50'}">
      ${cat === 'Favorites' ? '❤️ ' : ''}${cat}
    </button>
  `).join('');
}

function filterCategory(cat) {
  currentCategory = cat;
  renderCategoriesBar();
  loadGallery(cat);
  closeCategorySheet();
}

function loadGallery(cat) {
  const gallery = document.getElementById('gallery');
  const loader = document.getElementById('loadingGallery');
  if (!gallery) return;

  if (loader) loader.classList.add('hidden');

  let list = allPosters;
  if (cat === 'Favorites') {
    const favs = JSON.parse(localStorage.getItem('postyFavorites') || '[]');
    list = allPosters.filter(p => favs.includes(p.url));
  } else if (cat !== 'All') {
    list = allPosters.filter(p => p.category === cat);
  }

  if (list.length === 0) {
    gallery.innerHTML = `
      <div class="h-[70vh] flex flex-col items-center justify-center text-center p-6 text-emerald-800">
        <i class="far fa-folder-open text-4xl mb-2 text-emerald-300"></i>
        <p class="font-bold text-sm">Koi Poster Nahi Mila</p>
        <button onclick="filterCategory('All')" class="mt-3 px-4 py-1.5 bg-emerald-500 text-white rounded-full text-xs font-bold shadow">Sabhi Posters Dekhein</button>
      </div>
    `;
    return;
  }

  gallery.innerHTML = list.map(poster => createPosterCardHTML(poster)).join('');
}

function createPosterCardHTML(poster) {
  const isFav = (JSON.parse(localStorage.getItem('postyFavorites') || '[]')).includes(poster.url);
  const isBiz = userState.mode === 'business';

  return `
    <div class="gallery-item">
      <div class="poster-capture-area shadow-2xl relative" onclick="openEditor('${poster.url}')">
        <img src="${poster.url}" class="main-img" alt="Poster" loading="lazy" />
        
        <!-- Live Personalized Preview Overlay -->
        <div class="poster-overlay-container ${userState.cardTheme}" style="background: linear-gradient(to top, rgba(0,0,0,0.85), rgba(0,0,0,0.65));">
          <div class="profile-group">
            <div class="profile-pic-container">
              <img src="${userState.pic || DEFAULT_AVATAR}" class="w-12 h-12 rounded-full ${userState.photoRing} object-cover" />
            </div>
            <div class="profile-text">
              <h3 class="modal-profile-name font-bold text-sm text-white drop-shadow">${isBiz ? (userState.business.name || 'Apna Business') : (userState.name || 'Aapka Naam')}</h3>
              <p class="text-[10px] text-white/90">${isBiz ? (userState.business.tagline || 'Services') : (userState.extra || 'Web Developer')}</p>
            </div>
          </div>
          <div class="social-group">
            <p class="text-[9px] text-white/90 font-medium">${userState.contact || ''}</p>
          </div>
        </div>
      </div>

      <!-- Action Area below poster -->
      <div class="poster-actions-area">
        <div class="flex items-center gap-3">
          <button onclick="event.stopPropagation(); toggleFavorite('${poster.url}', this)" class="w-8 h-8 rounded-full flex items-center justify-center text-sm ${isFav ? 'text-rose-500' : 'text-gray-400'} hover:bg-rose-50 transition">
            <i class="${isFav ? 'fas' : 'far'} fa-heart"></i>
          </button>
          <button onclick="event.stopPropagation(); openEditor('${poster.url}')" class="text-xs font-extrabold text-emerald-700 hover:text-emerald-900 flex items-center gap-1">
            <i class="fas fa-magic text-emerald-500"></i> Customize
          </button>
        </div>
        <div class="flex items-center gap-2">
          <button onclick="event.stopPropagation(); directQuickShare('${poster.url}')" class="w-8 h-8 rounded-full bg-emerald-50 text-[#25D366] flex items-center justify-center hover:scale-105 active:scale-95 transition" title="Share on WhatsApp">
            <i class="fab fa-whatsapp text-base"></i>
          </button>
          <button onclick="event.stopPropagation(); openEditor('${poster.url}')" class="bg-gradient-to-r from-emerald-500 to-teal-500 text-white px-3 py-1.5 rounded-full text-xs font-bold shadow-sm active:scale-95 transition">
            Download
          </button>
        </div>
      </div>
    </div>
  `;
}

function toggleFavorite(url, btn) {
  let favs = JSON.parse(localStorage.getItem('postyFavorites') || '[]');
  if (favs.includes(url)) {
    favs = favs.filter(u => u !== url);
    btn.innerHTML = '<i class="far fa-heart"></i>';
    btn.className = btn.className.replace('text-rose-500', 'text-gray-400');
  } else {
    favs.push(url);
    btn.innerHTML = '<i class="fas fa-heart"></i>';
    btn.className = btn.className.replace('text-gray-400', 'text-rose-500');
  }
  localStorage.setItem('postyFavorites', JSON.stringify(favs));
}

// ==========================================
// 9. POSTER EDITOR & CUSTOMIZATION
// ==========================================
function openEditor(posterUrl) {
  currentPosterUrl = posterUrl;
  const modal = document.getElementById('modal');
  const modalImg = document.getElementById('modalImage');
  const floatingBtns = document.getElementById('floatingButtonsContainer');

  if (modalImg) modalImg.src = posterUrl;
  if (modal) modal.classList.remove('hidden');
  if (floatingBtns) floatingBtns.classList.remove('hidden');

  updateEditorOverlay();
}

function closeModal() {
  document.getElementById('modal')?.classList.add('hidden');
  document.getElementById('floatingButtonsContainer')?.classList.add('hidden');
  closeAllPanels();
}

function updateEditorOverlay() {
  const isBiz = userState.mode === 'business';
  const nameEl = document.getElementById('modalProfileName');
  const extraEl = document.getElementById('modalProfileExtra');
  const contactEl = document.getElementById('modalProfileContact');
  const picEl = document.getElementById('modalProfilePic');
  const cardEl = document.getElementById('profileOverlay');
  const watermarkEl = document.getElementById('editorWatermark');
  const modeText = document.getElementById('modeChipText');

  if (modeText) modeText.textContent = isBiz ? 'Business' : 'Personal';

  if (isBiz) {
    if (nameEl) nameEl.textContent = userState.business.name || 'Business Name';
    if (extraEl) extraEl.textContent = userState.business.tagline || 'Our Services';
    if (contactEl) contactEl.textContent = userState.business.phone || userState.contact || '';
    if (picEl) picEl.src = userState.business.logo || userState.pic || DEFAULT_AVATAR;
  } else {
    if (nameEl) nameEl.textContent = userState.name || 'Your Name';
    if (extraEl) extraEl.textContent = userState.extra || 'Graphic Designer';
    if (contactEl) contactEl.textContent = userState.contact || '9876543210';
    if (picEl) picEl.src = userState.pic || DEFAULT_AVATAR;
  }

  // Ring & Styles
  if (picEl) {
    picEl.className = `w-16 h-16 rounded-full ${userState.photoRing} shadow-xl object-cover`;
    picEl.style.width = `${userState.profileSize}px`;
    picEl.style.height = `${userState.profileSize}px`;
  }

  // Theme & Layout
  if (cardEl) {
    cardEl.className = `poster-overlay-container ${userState.cardTheme} ${userState.cardLayout !== 'classic' ? 'card-style-' + userState.cardLayout : ''} ${userState.fontClass}`;
    cardEl.style.color = userState.textColor;
    const alpha = (userState.cardOpacity || 80) / 100;
    cardEl.style.background = `linear-gradient(to top, rgba(0,0,0,${alpha}), rgba(0,0,0,${alpha * 0.75}))`;
  }

  // Watermark
  if (watermarkEl) {
    watermarkEl.style.display = (userState.watermark && !isPro) ? 'block' : 'none';
  }

  renderSocialsInEditor();
}

function renderSocialsInEditor() {
  const container = document.getElementById('socialsContainer');
  if (!container) return;

  const soc = userState.socials || {};
  if (!soc.visible) {
    container.innerHTML = '';
    return;
  }

  let html = '';
  if (soc.insta?.visible && soc.insta?.val) {
    html += `<div class="flex items-center gap-1"><i class="fab fa-instagram text-[10px]"></i><span>${soc.insta.val}</span></div>`;
  }
  if (soc.twitter?.visible && soc.twitter?.val) {
    html += `<div class="flex items-center gap-1"><i class="fab fa-twitter text-[10px]"></i><span>${soc.twitter.val}</span></div>`;
  }
  if (soc.fb?.visible && soc.fb?.val) {
    html += `<div class="flex items-center gap-1"><i class="fab fa-facebook-f text-[10px]"></i><span>${soc.fb.val}</span></div>`;
  }

  container.innerHTML = html;
}

// ==========================================
// 10. EDITOR ACTION BUTTONS
// ==========================================
function togglePanel(id) {
  const panel = document.getElementById(id);
  if (!panel) return;
  const isHidden = panel.classList.contains('hidden');
  closeAllPanels();
  if (isHidden) panel.classList.remove('hidden');
}

function closeAllPanels() {
  [
    'fontListPanel', 'alignmentPanel', 'proStylePanel', 'adjustmentsPanel',
    'quoteEditPanel', 'textEditPanel', 'socialsEditPanel', 'qualityPopup'
  ].forEach(id => document.getElementById(id)?.classList.add('hidden'));
}

function selectFont(cls) {
  userState.fontClass = cls;
  updateEditorOverlay();
  saveLocalState();
}

function selectCustomFont(family) {
  const card = document.getElementById('profileOverlay');
  if (card) card.style.fontFamily = `"${family}", sans-serif`;
}

function setTheme(theme) {
  userState.cardTheme = `theme-${theme}`;
  updateEditorOverlay();
  saveLocalState();
}

function setTextColor(color) {
  userState.textColor = color;
  updateEditorOverlay();
  saveLocalState();
}

function setPhotoRing(ring) {
  userState.photoRing = ring;
  updateEditorOverlay();
  saveLocalState();
}

function setCardLayout(layout) {
  userState.cardLayout = layout;
  updateEditorOverlay();
  saveLocalState();
}

function updateProfileSize(val) {
  userState.profileSize = Number(val);
  const disp = document.getElementById('sizeValueDisplay');
  if (disp) disp.textContent = `${val}px`;
  updateEditorOverlay();
  saveLocalState();
}

function updateCardOpacity(val) {
  userState.cardOpacity = Number(val);
  const disp = document.getElementById('opacityValueDisplay');
  if (disp) disp.textContent = `${val}%`;
  updateEditorOverlay();
  saveLocalState();
}

function toggleWatermark() {
  userState.watermark = !userState.watermark;
  updateEditorOverlay();
  saveLocalState();
  if (window.postyToast) {
    window.postyToast(userState.watermark ? "Watermark Enabled" : "Watermark Removed! ✨", 2000);
  }
}

function toggleProfileMode() {
  userState.mode = userState.mode === 'business' ? 'personal' : 'business';
  updateEditorOverlay();
  saveLocalState();
}

function cycleBizStyle() {
  const b = userState.business;
  b.styleIndex = ((b.styleIndex || 0) + 1) % BIZ_STYLES.length;
  updateEditorOverlay();
  saveLocalState();
}

function toggleBizLogoSide() {
  const b = userState.business;
  b.logoSide = b.logoSide === 'left' ? 'right' : 'left';
  updateEditorOverlay();
  saveLocalState();
}

// Quote Helpers
function openQuotePanel() {
  const qBox = document.getElementById('quoteInput');
  const text = document.getElementById('posterQuoteText')?.textContent || '';
  if (qBox) qBox.value = text;
  togglePanel('quoteEditPanel');
}

function savePosterQuote() {
  const text = document.getElementById('quoteInput')?.value.trim();
  const box = document.getElementById('posterQuoteBox');
  const p = document.getElementById('posterQuoteText');
  if (text) {
    if (p) p.textContent = text;
    if (box) box.classList.remove('hidden');
  } else {
    removePosterQuote();
  }
  closeAllPanels();
}

function removePosterQuote() {
  document.getElementById('posterQuoteBox')?.classList.add('hidden');
  closeAllPanels();
}

// Text Editing inside Editor
let currentEditingId = null;
function editProfileText(elementId) {
  currentEditingId = elementId;
  const currentVal = document.getElementById(elementId)?.textContent || '';
  const input = document.getElementById('textEditInput');
  if (input) input.value = currentVal;
  togglePanel('textEditPanel');
}

function saveProfileText() {
  const val = document.getElementById('textEditInput')?.value.trim();
  if (currentEditingId && val) {
    if (currentEditingId === 'modalProfileName') {
      if (userState.mode === 'business') userState.business.name = val;
      else userState.name = val;
    } else if (currentEditingId === 'modalProfileExtra') {
      if (userState.mode === 'business') userState.business.tagline = val;
      else userState.extra = val;
    } else if (currentEditingId === 'modalProfileContact') {
      userState.contact = val;
    }
    updateEditorOverlay();
    saveLocalState();
  }
  closeAllPanels();
}

// ==========================================
// 11. EXPORT & HD DOWNLOAD ENGINE
// ==========================================
function showDownloadOptions() {
  togglePanel('qualityPopup');
}

async function downloadPoster(scale = 2, btn = null) {
  const capture = document.getElementById('captureArea');
  if (!capture) return;

  const oldHtml = btn ? btn.innerHTML : '';
  if (btn) {
    btn.innerHTML = '<i class="fas fa-spinner animate-spin"></i> Generating...';
    btn.disabled = true;
  }

  try {
    await window.postyLoadLib('html2canvas');

    // Hide interface items during capture
    document.querySelectorAll('.capture-hide').forEach(el => el.style.display = 'none');

    const canvas = await window.html2canvas(capture, {
      scale: scale,
      useCORS: true,
      allowTaint: true,
      backgroundColor: null
    });

    // Restore hidden items
    document.querySelectorAll('.capture-hide').forEach(el => el.style.display = '');

    const link = document.createElement('a');
    link.download = `posty-poster-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png', 0.95);
    link.click();

    closeAllPanels();
    if (window.postyToast) window.postyToast("Poster Saved to Gallery! ✨", 3000);
  } catch (err) {
    alert("Export failed: " + err.message);
  } finally {
    if (btn) {
      btn.innerHTML = oldHtml;
      btn.disabled = false;
    }
  }
}

// ==========================================
// 12. WHATSAPP SHARING
// ==========================================
async function sharePoster(btn) {
  const capture = document.getElementById('captureArea');
  if (!capture) return;

  const oldHtml = btn ? btn.innerHTML : '';
  if (btn) {
    btn.innerHTML = '<i class="fas fa-spinner animate-spin"></i>';
    btn.disabled = true;
  }

  try {
    await window.postyLoadLib('html2canvas');
    document.querySelectorAll('.capture-hide').forEach(el => el.style.display = 'none');

    const canvas = await window.html2canvas(capture, { scale: 2, useCORS: true, backgroundColor: null });
    document.querySelectorAll('.capture-hide').forEach(el => el.style.display = '');

    canvas.toBlob(async (blob) => {
      if (blob && navigator.canShare && navigator.canShare({ files: [new File([blob], 'poster.png', { type: 'image/png' })] })) {
        const file = new File([blob], 'poster.png', { type: 'image/png' });
        await navigator.share({
          files: [file],
          title: 'Posty Poster',
          text: 'Made with postbnao.com ✨'
        });
      } else {
        // Fallback: Open WhatsApp with website link
        const text = encodeURIComponent("Check out my poster made on https://postbnao.com");
        window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
      }
    }, 'image/png');
  } catch (e) {
    console.warn("Share failed:", e);
  } finally {
    if (btn) {
      btn.innerHTML = oldHtml;
      btn.disabled = false;
    }
  }
}

function directQuickShare(url) {
  const text = encodeURIComponent(`Maine ye poster banaya hai: ${window.location.origin}`);
  window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
}

// ==========================================
// 13. PRICING & PAYMENT MODAL
// ==========================================
function openPricingModal() {
  document.getElementById('pricingModal')?.classList.remove('hidden');
}

function closePricingModal() {
  document.getElementById('pricingModal')?.classList.add('hidden');
}

function selectPlan(plan) {
  selectedPaidPlan = plan;
  const c30 = document.getElementById('plan-card-30days');
  const c90 = document.getElementById('plan-card-90days');
  const btnText = document.getElementById('payBtnText');

  if (plan === '30days') {
    if (c30) c30.className = "cursor-pointer rounded-2xl p-3.5 border-2 border-amber-500 bg-amber-50/60 shadow-md relative";
    if (c90) c90.className = "cursor-pointer rounded-2xl p-3.5 border-2 border-gray-200 bg-gray-50/50 relative";
    if (btnText) btnText.textContent = "Instant Buy: Monthly Pass — ₹49";
  } else {
    if (c90) c90.className = "cursor-pointer rounded-2xl p-3.5 border-2 border-amber-500 bg-amber-50/60 shadow-md relative";
    if (c30) c30.className = "cursor-pointer rounded-2xl p-3.5 border-2 border-gray-200 bg-gray-50/50 relative";
    if (btnText) btnText.textContent = "Instant Buy: 90 Days Pass — ₹99";
  }
}

function onPayPhoneInput(input) {
  const val = input.value.replace(/\D/g, '').slice(0, 10);
  input.value = val;
  const ok = /^[6-9]\d{9}$/.test(val);
  document.getElementById('payPhoneOk')?.classList.toggle('hidden', !ok);
  document.getElementById('payPhoneError')?.classList.toggle('hidden', ok || val.length === 0);
}

function startInstamojoPayment() {
  const phone = document.getElementById('payPhoneInput')?.value.trim();
  if (!/^[6-9]\d{9}$/.test(phone)) {
    document.getElementById('payPhoneError')?.classList.remove('hidden');
    alert("Kripya sahi 10-digit mobile number daalein!");
    return;
  }

  // Generate UPI Payment Link or Payment Gateway
  const amount = selectedPaidPlan === '30days' ? '49' : '99';
  const upiId = "postbnao@upi"; // Replace with your UPI ID if needed
  const upiUrl = `upi://pay?pa=${upiId}&pn=PostyPro&am=${amount}&cu=INR&tn=${encodeURIComponent('Posty Pro ' + selectedPaidPlan)}`;

  if (/Android|iPhone/i.test(navigator.userAgent)) {
    window.location.href = upiUrl;
  } else {
    alert(`Please pay ₹${amount} via UPI to: ${upiId}\nPhone: ${phone}\nAur screenshot support ko bhejein.`);
  }
}

function shareReferralOnWhatsApp() {
  const refCode = currentUser?.id ? currentUser.id.slice(0, 8) : 'FREEPRO';
  const url = `${window.location.origin}/?ref=${refCode}`;
  const text = encodeURIComponent(`Bhai, is link se Posty par free poster banao aur bina watermark ke download karo: ${url}`);
  window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
}

// ==========================================
// 14. CATEGORY BOTTOM SHEET
// ==========================================
function openCategorySheet() {
  const cloud = document.getElementById('categoryCloud');
  const sheet = document.getElementById('categorySheet');
  const backdrop = document.getElementById('categorySheetBackdrop');

  if (cloud) {
    const cats = ['All', 'Favorites', ...new Set(allPosters.map(p => p.category).filter(Boolean))];
    cloud.innerHTML = cats.map(c => `
      <button onclick="filterCategory('${c}')" class="px-4 py-2 rounded-2xl text-xs font-bold border border-emerald-100 ${currentCategory === c ? 'bg-emerald-500 text-white shadow' : 'bg-emerald-50 text-emerald-800'}">
        ${c}
      </button>
    `).join('');
  }

  backdrop?.classList.remove('opacity-0', 'pointer-events-none');
  sheet?.classList.remove('translate-y-full');
}

function closeCategorySheet() {
  const sheet = document.getElementById('categorySheet');
  const backdrop = document.getElementById('categorySheetBackdrop');
  backdrop?.classList.add('opacity-0', 'pointer-events-none');
  sheet?.classList.add('translate-y-full');
}

// ==========================================
// 15. SETUP MODAL HANDLERS
// ==========================================
function saveUserSetup() {
  const name = document.getElementById('userNameInput')?.value.trim();
  if (!name) {
    alert("Kripya apna naam bharein!");
    return;
  }
  userState.name = name;
  userState.extra = document.getElementById('professionInput')?.value.trim() || 'Poster Artist';
  userState.contact = document.getElementById('mobileInput')?.value.trim() || '';

  const pic = document.getElementById('previewProfilePic')?.src;
  if (pic) userState.pic = pic;

  userState.socials = {
    visible: document.getElementById('setupSocialsToggle')?.checked !== false,
    insta: { val: document.getElementById('instaInput')?.value.trim(), visible: true },
    twitter: { val: document.getElementById('twitterInput')?.value.trim(), visible: true },
    fb: { val: document.getElementById('fbInput')?.value.trim(), visible: true }
  };

  saveLocalState();
  localStorage.setItem('posty_setup_done', 'true');

  document.getElementById('userDetailsModal')?.classList.add('hidden');
  document.getElementById('mainNav')?.classList.remove('hidden');
  document.getElementById('categoryBar')?.classList.remove('hidden');
  document.getElementById('mainContent')?.classList.remove('hidden');

  loadGallery(currentCategory);
}

function closeUserSetupModal() {
  document.getElementById('userDetailsModal')?.classList.add('hidden');
  document.getElementById('mainNav')?.classList.remove('hidden');
  document.getElementById('categoryBar')?.classList.remove('hidden');
  document.getElementById('mainContent')?.classList.remove('hidden');
}

function updateProfileViews() {
  const navPic = document.getElementById('navUserPic');
  if (navPic) navPic.src = userState.pic || DEFAULT_AVATAR;
}

// Login Modal
async function loginWithGoogle() {
  if (!sb) return;
  if (window.postyLogin && window.postyLogin(sb)) return;
  await sb.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin }
  });
}

async function logoutGoogle() {
  if (sb) await sb.auth.signOut();
  localStorage.removeItem('aestheticUser');
  localStorage.removeItem('posty_is_pro');
  localStorage.removeItem('posty_pro_until');
  window.location.reload();
}

// ==========================================
// 16. EXPOSE FUNCTIONS TO WINDOW
// ==========================================
window.filterCategory = filterCategory;
window.openEditor = openEditor;
window.closeModal = closeModal;
window.togglePanel = togglePanel;
window.selectFont = selectFont;
window.selectCustomFont = selectCustomFont;
window.setTheme = setTheme;
window.setTextColor = setTextColor;
window.setPhotoRing = setPhotoRing;
window.setCardLayout = setCardLayout;
window.updateProfileSize = updateProfileSize;
window.updateCardOpacity = updateCardOpacity;
window.toggleWatermark = toggleWatermark;
window.toggleProfileMode = toggleProfileMode;
window.cycleBizStyle = cycleBizStyle;
window.toggleBizLogoSide = toggleBizLogoSide;
window.openQuotePanel = openQuotePanel;
window.savePosterQuote = savePosterQuote;
window.removePosterQuote = removePosterQuote;
window.editProfileText = editProfileText;
window.saveProfileText = saveProfileText;
window.requirePro = requirePro;
window.showDownloadOptions = showDownloadOptions;
window.downloadPoster = downloadPoster;
window.sharePoster = sharePoster;
window.directQuickShare = directQuickShare;
window.openPricingModal = openPricingModal;
window.closePricingModal = closePricingModal;
window.selectPlan = selectPlan;
window.onPayPhoneInput = onPayPhoneInput;
window.startInstamojoPayment = startInstamojoPayment;
window.shareReferralOnWhatsApp = shareReferralOnWhatsApp;
window.openCategorySheet = openCategorySheet;
window.closeCategorySheet = closeCategorySheet;
window.saveUserSetup = saveUserSetup;
window.closeUserSetupModal = closeUserSetupModal;
window.loginWithGoogle = loginWithGoogle;
window.logoutGoogle = logoutGoogle;
window.toggleFavorite = toggleFavorite;
