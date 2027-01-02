import './limits.js';
import { showWelcome, showStreak } from './welcome.js';
import { isVideo, videoCard } from './video.js';
import { reshuffle } from './rotate.js';
import { settings, loadSettings, searchFilter, promote } from './extras.js';
import { orderFeed, markSeen, watchDwell } from './feedOrder.js';
window.refreshFeed = () => {
  reshuffle();
  loadFeed();
  document.getElementById('mainContent')?.scrollTo({ top: 0 });
};
import { cycleFeedBanner } from './banner.js';
import './tall.js';
import { fitTallImage } from './tallfit.js';
import { createBackendClient, ensureValidSession, getPlanExpiry, createRazorpayOrder, verifyRazorpayPayment, createRazorpaySubscription, verifyRazorpaySubscription, cancelRazorpaySubscription, getOfferStatus, createItemOrder, getOwned, readAuthRedirectError, FUNCTIONS_URL } from '../lib/backend.js';
import { SITE_LOGO_URL, FEED_OPACITY_BOTTOM, FEED_OPACITY_TOP, MY_GALLERY_IMAGES, ASSETS_BASE_URL } from '../data/posters.js';

// === 1. APNA SUPABASE URL & ANON KEY YAHAN DALEIN ===

const FREE_LAUNCH_MODE = false;

function captureReferralParam() {
  try {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref');
    if (ref && ref.length > 10) {
      localStorage.setItem('posty_ref', ref);
    }
  } catch (e) {}
}
captureReferralParam();

// Auto record daily streak on site visit
function maybeStreakPopup() {
  const test = new URLSearchParams(location.search).has('streakpop'); // test: ?streakpop=1
  const d = JSON.parse(localStorage.getItem('postyStreak')) || {};
  const today = new Date().toDateString();
  if (!test && (!(d.currentStreak >= 2) || localStorage.getItem('postyStreakPop') === today)) return;
  localStorage.setItem('postyStreakPop', today);
  showStreak(test ? 5 : d.currentStreak);
}

function recordDailyVisitStreak() {
  try {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

    const prev = new Date(now);
    prev.setDate(prev.getDate() - 1);
    const yesterday = `${prev.getFullYear()}-${pad(prev.getMonth() + 1)}-${pad(prev.getDate())}`;

    let data = { currentStreak: 1, bestStreak: 1, lastActiveDate: today, history: [today], unlockedAt: {} };
    const raw = localStorage.getItem('postyStreak');
    if (raw) data = { ...data, ...JSON.parse(raw) };

    if (data.lastActiveDate === today) {
      return;
    } else if (data.lastActiveDate === yesterday) {
      data.currentStreak = (data.currentStreak || 0) + 1;
      data.lastActiveDate = today;
      data.history = Array.isArray(data.history) ? [...new Set([...data.history, today])] : [today];
    } else {
      data.currentStreak = 1;
      data.lastActiveDate = today;
      data.history = Array.isArray(data.history) ? [...new Set([...data.history, today])] : [today];
    }

    if ((data.currentStreak || 1) > (data.bestStreak || 1)) {
      data.bestStreak = data.currentStreak;
    }

    data.unlockedAt = data.unlockedAt || {};
    const milestoneDays = [3, 7, 15, 30, 90, 180, 365];
    milestoneDays.forEach((days) => {
      const id = `streak_${days}`;
      if (data.currentStreak >= days && !data.unlockedAt[id]) {
        data.unlockedAt[id] = today;
      }
    });

    if (Array.isArray(data.history) && data.history.length > 60) {
      data.history = data.history.slice(-60);
    }

    localStorage.setItem('postyStreak', JSON.stringify(data));
  } catch (e) {}
}

let sb = null;
let currentAuthUser = null;
let userSubscription = { plan: 'free', proUntil: 0 };
let lastSubRefresh = 0;
let selectedPlanId = '90days';
let hideWatermark = false;

let cropper;
let deferredPrompt;
let activeEditId = null;
let allPosters = [];
let seenObserver = null;
let activeCategory = 'All';
let favoriteUrls = JSON.parse(localStorage.getItem('postyFavorites') || '[]');
let pendingShareFile = null;
let pendingUserAction = null;
let didHorizontalSwipe = false;

let user = {
  name: "Aesthetic Creator",
  extra: "Poster Artist",
  contact: "9876543210",
  pic: "https://api.dicebear.com/7.x/avataaars/svg?seed=Felix",
  logo: "",
  socials: {
    visible: true,
    insta: { val: "", visible: true },
    twitter: { val: "", visible: true },
    fb: { val: "", visible: true }
  }
};

window.__postyUser = () => user;
window.__postyIsPro = () => isProUser();
let currentOpacity = 0.5;
let currentBgIndex = 0;
let currentShapeIndex = 0;
let currentFilterIndex = 0;

// Bahar ki images nahi: code se bane gradient backgrounds
const profileBackgrounds = [
  ['#4c1d95', '#db2777'], ['#0f172a', '#0ea5e9'], ['#7c2d12', '#f59e0b'],
  ['#064e3b', '#10b981'], ['#831843', '#fb7185'], ['#1e1b4b', '#7c3aed']
].map(([a, b]) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000"><linearGradient id="g" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><rect width="1000" height="1000" fill="url(#g)"/></svg>`));

const SWIPE_STYLE_PRESETS = [
  { theme: 'theme-left', font: 'font-poppins', bg: profileBackgrounds[0] },
  { theme: 'theme-center', font: 'font-playfair', bg: profileBackgrounds[1] },
  { theme: 'theme-right', font: 'font-pacifico', bg: profileBackgrounds[2] },
  { theme: 'theme-left', font: 'font-quicksand', bg: profileBackgrounds[3] },
  { theme: 'theme-center', font: 'font-meow-script', bg: profileBackgrounds[4] },
  { theme: 'theme-right', font: 'font-poppins', bg: profileBackgrounds[5] },
  { theme: 'theme-center', font: 'font-quicksand', bg: profileBackgrounds[0] },
  { theme: 'theme-left', font: 'font-playfair', bg: profileBackgrounds[2] }
];

const profileShapes = ['rounded-full', 'rounded-none', 'rounded-2xl'];
const filters = ['', 'grayscale(100%)', 'sepia(80%)', 'contrast(150%)', 'hue-rotate(45deg)'];
const fonts = ['font-poppins', 'font-playfair', 'font-meow-script', 'font-pacifico', 'font-quicksand'];

function initSupabaseAuth() {
  const authErr = readAuthRedirectError();
  if (authErr) setTimeout(() => alert('Login nahi ho paya: ' + authErr + '\n\nDobara try karein. Phir bhi na ho to ye message support ko bhejein.'), 300);
  sb = createBackendClient();
  if (!sb) return;

  let lastHandledUid = null;
  sb.auth.onAuthStateChange((event, session) => {
    currentAuthUser = session?.user || null;
    updateAuthUI();

    if (!currentAuthUser) {
      if (event === 'SIGNED_OUT') { localStorage.removeItem('postyProUntil'); offerOk = true; }
      lastHandledUid = null;
      userSubscription = { plan: 'free', proUntil: 0 };
      updateProUI();
      return;
    }

    if (event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') return;
    const uid = currentAuthUser.id;
    const isNewUser = lastHandledUid !== uid;
    lastHandledUid = uid;

    setTimeout(async () => {
      await fetchUserSubscription(uid);
      if (!isNewUser) return;

      await claimPendingReferral(uid);
      await fetchUserSubscription(uid);

      const meta = currentAuthUser?.user_metadata || {};
      const cloudName = meta.custom_name || meta.full_name || meta.name || '';
      const cloudPic = meta.custom_pic || meta.avatar_url || meta.picture || '';

      if (!localStorage.getItem('aestheticUser') && (cloudName || cloudPic)) {
        if (cloudName) user.name = cloudName;
        if (cloudPic) user.pic = cloudPic;
        localStorage.setItem('aestheticUser', JSON.stringify(user));
        startApp();
        loadFeed();
      }

      if (pendingUserAction) {
        document.getElementById('userDetailsModal')?.classList.add('hidden');
        const action = pendingUserAction;
        pendingUserAction = null;
        action();
      }
    }, 0);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refreshSubscription();
  });
  window.addEventListener('focus', () => refreshSubscription());
  window.addEventListener('online', () => refreshSubscription(true));

  ensureValidSession(sb).then((session) => {
    if (session?.user) {
      currentAuthUser = session.user;
      updateAuthUI();
      refreshSubscription(true);
    }
  }).catch(() => {});
}

try { initSupabaseAuth(); } catch (e) { console.warn('Supabase init failed:', e); }

function safeRun(fn) {
  try {
    const r = fn();
    if (r && typeof r.catch === 'function') r.catch((e) => console.warn('Async step failed:', e));
  } catch (e) {
    console.warn('Boot step failed:', e);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  safeRun(recordDailyVisitStreak);
  safeRun(maybeStreakPopup);
  if (new URLSearchParams(location.search).has('welcome')) showWelcome(30); // test: ?welcome=1
  safeRun(setupPWA);

  const saved = localStorage.getItem('aestheticUser');
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed.socials && typeof parsed.socials.insta === 'string') {
        user = {
          ...parsed,
          socials: {
            visible: true,
            insta: { val: parsed.socials.insta, visible: true },
            twitter: { val: parsed.socials.twitter, visible: true },
            fb: { val: parsed.socials.fb, visible: true }
          }
        };
      } else {
        user = parsed;
      }
    } catch (e) {}
  }

  safeRun(() => { user = normalizeUser(user); });
  safeRun(startApp);
  safeRun(initSwipeGestureDetection);

  safeRun(() => {
    document.getElementById('profilePicInput')?.addEventListener('change', handleFileSelect);
    document.getElementById('updateProfilePicInput')?.addEventListener('change', handleFileSelect);
    document.getElementById('customPosterInput')?.addEventListener('change', handleCustomPosterUpload);
  });

  safeRun(async () => {
    try { await initPostersData(); } catch (e) { console.warn('Posters init failed:', e); }
    safeRun(renderCategories);
    safeRun(renderCategorySheet);
    safeRun(loadFeed);
  });
});

function normalizeUser(u) {
  const s = (u && u.socials) || {};
  const fix = (v) => (v && typeof v === 'object')
    ? { val: String(v.val ?? ''), visible: v.visible !== false }
    : { val: typeof v === 'string' ? v : '', visible: true };
  return {
    name: 'Aesthetic Creator',
    extra: 'Poster Artist',
    contact: '',
    pic: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Felix',
    logo: '',
    ...u,
    socials: { visible: s.visible !== false, insta: fix(s.insta), twitter: fix(s.twitter), fb: fix(s.fb) }
  };
}

function initSwipeGestureDetection() {
  const gallery = document.getElementById('gallery');
  if (!gallery) return;

  let startX = 0;
  let startY = 0;
  let startTime = 0;
  let targetCard = null;
  let isPointerDown = false;

  gallery.addEventListener('touchstart', (e) => {
    const card = e.target.closest('.poster-capture-area');
    if (!card) return;
    targetCard = card;
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    startTime = Date.now();
    didHorizontalSwipe = false;
  }, { passive: true });

  gallery.addEventListener('touchend', (e) => {
    if (!targetCard) return;
    const endX = e.changedTouches[0].clientX;
    const endY = e.changedTouches[0].clientY;
    handleSwipeEnd(startX, startY, endX, endY, startTime, targetCard);
    targetCard = null;
  }, { passive: true });

  gallery.addEventListener('mousedown', (e) => {
    const card = e.target.closest('.poster-capture-area');
    if (!card) return;
    targetCard = card;
    startX = e.clientX;
    startY = e.clientY;
    startTime = Date.now();
    isPointerDown = true;
    didHorizontalSwipe = false;
  });

  const resetPointer = () => { isPointerDown = false; targetCard = null; };
  gallery.addEventListener('mouseleave', resetPointer);
  gallery.addEventListener('touchcancel', resetPointer, { passive: true });

  gallery.addEventListener('mouseup', (e) => {
    if (!isPointerDown || !targetCard) return;
    isPointerDown = false;
    handleSwipeEnd(startX, startY, e.clientX, e.clientY, startTime, targetCard);
    targetCard = null;
  });
}

function handleSwipeEnd(sx, sy, ex, ey, st, card) {
  const diffX = ex - sx;
  const diffY = ey - sy;
  const elapsed = Date.now() - st;

  if (Math.abs(diffX) > 35 && Math.abs(diffX) > Math.abs(diffY) && elapsed < 600) {
    didHorizontalSwipe = true;
    const direction = diffX < 0 ? 'next' : 'prev';
    cycleFeedStyle(card, direction);
    setTimeout(() => { didHorizontalSwipe = false; }, 250);
  }
}

function cycleFeedStyle(card, direction) {
  if (cycleFeedBanner(card, direction)) { showSwipeFeedback(card, 'STYLE'); return; }
  let currentIndex = parseInt(card.dataset.styleIndex || '0', 10);
  if (direction === 'next') {
    currentIndex = (currentIndex + 1) % SWIPE_STYLE_PRESETS.length;
  } else {
    currentIndex = (currentIndex - 1 + SWIPE_STYLE_PRESETS.length) % SWIPE_STYLE_PRESETS.length;
  }
  card.dataset.styleIndex = currentIndex;

  const preset = SWIPE_STYLE_PRESETS[currentIndex];
  const overlay = card.querySelector('.poster-overlay-container');
  const textBlock = card.querySelector('.profile-text');

  if (overlay) {
    overlay.classList.add('swipe-animating');
    overlay.classList.remove('theme-left', 'theme-center', 'theme-right');
    overlay.classList.add(preset.theme);

    overlay.style.background = `linear-gradient(to top, rgba(0,0,0,${FEED_OPACITY_BOTTOM}), rgba(0,0,0,${FEED_OPACITY_TOP})), url('${preset.bg}')`;
    overlay.style.backgroundSize = 'cover';
    overlay.style.backgroundPosition = 'center';

    if (textBlock) {
      textBlock.classList.remove('font-poppins', 'font-playfair', 'font-meow-script', 'font-pacifico', 'font-quicksand');
      textBlock.classList.add(preset.font);
    }

    setTimeout(() => {
      overlay.classList.remove('swipe-animating');
    }, 150);
  }

  showSwipeFeedback(card, preset.theme.replace('theme-', '').toUpperCase());
}

function showSwipeFeedback(card, themeName) {
  let badge = card.querySelector('.swipe-feedback-badge');
  if (!badge) {
    badge = document.createElement('div');
    badge.className = 'swipe-feedback-badge absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-black/60 text-white text-[10px] font-bold px-3 py-1.5 rounded-full backdrop-blur-md pointer-events-none transition-all duration-300 opacity-0 z-40';
    card.appendChild(badge);
  }
  badge.innerHTML = `<i class="fas fa-magic text-yellow-300 mr-1"></i> ${themeName} Style`;
  badge.style.opacity = '1';
  badge.style.transform = 'translate(-50%, -50%) scale(1.05)';

  setTimeout(() => {
    badge.style.opacity = '0';
    badge.style.transform = 'translate(-50%, -50%) scale(0.95)';
  }, 650);
}

function hasProfileSetup() {
  const saved = localStorage.getItem('aestheticUser');
  return Boolean(saved || currentAuthUser);
}

function closeUserSetupModal() {
  pendingUserAction = null;
  document.getElementById('userDetailsModal')?.classList.add('hidden');
}

async function claimPendingReferral(myUid) {
  const referrerId = localStorage.getItem('posty_ref');
  if (!referrerId || referrerId === myUid) {
    if (referrerId === myUid) localStorage.removeItem('posty_ref');
    return;
  }

  try {
    const { data, error } = await sb.rpc('claim_referral', {
      referrer_uuid: referrerId
    });

    if (error) {
      if (error.message.includes('Already referred') || error.message.includes('not found') || error.message.includes('Self referral')) {
        localStorage.removeItem('posty_ref');
      }
    } else if (data) {
      if (data.success || data.error === 'Already referred') {
        localStorage.removeItem('posty_ref');
      }
    }
  } catch (e) {
    console.error('Referral network error:', e);
  }
}

async function fetchReferralCount(myUid) {
  if (!sb || !myUid) return;
  try {
    const { count, error } = await sb
      .from('referrals')
      .select('*', { count: 'exact', head: true })
      .eq('referrer_id', myUid);

    if (error) return;

    const total = count || 0;
    const textEl = document.getElementById('refCountText');
    const barEl = document.getElementById('refProgressBar');
    const statusMsg = document.getElementById('refStatusMsg');

    if (textEl) textEl.innerText = `${Math.min(total, 10)} / 10`;
    if (barEl) barEl.style.width = `${Math.min(100, (total / 10) * 100)}%`;

    const m1 = document.getElementById('milestone-box-1');
    const mb1 = document.getElementById('milestone-badge-1');
    if (total >= 2) {
      m1?.classList.add('bg-emerald-100', 'border-emerald-500');
      if (mb1) { mb1.innerText = '✅ UNLOCKED'; mb1.className = 'text-[8px] font-bold text-emerald-700 block mt-0.5'; }
    }

    const m2 = document.getElementById('milestone-box-2');
    const mb2 = document.getElementById('milestone-badge-2');
    if (total >= 5) {
      m2?.classList.add('bg-teal-100', 'border-teal-500');
      if (mb2) { mb2.innerText = '✅ UNLOCKED'; mb2.className = 'text-[8px] font-bold text-teal-700 block mt-0.5'; }
    }

    const m3 = document.getElementById('milestone-box-3');
    const mb3 = document.getElementById('milestone-badge-3');
    if (total >= 10) {
      m3?.classList.add('bg-amber-100', 'border-amber-500');
      if (mb3) { mb3.innerText = '✅ UNLOCKED'; mb3.className = 'text-[8px] font-bold text-amber-700 block mt-0.5'; }
    }

    if (statusMsg) {
      if (total < 2) statusMsg.innerText = `Sirf ${2 - total} dost aur invite karein -> 7 Din Pro Free!`;
      else if (total < 5) statusMsg.innerText = `Sirf ${5 - total} dost aur invite karein -> 30 Din Pro Free!`;
      else if (total < 10) statusMsg.innerText = `Sirf ${10 - total} dost aur invite karein -> 90 Din Pro Free!`;
      else statusMsg.innerText = `🎉 Mubarak ho! Saare 3 Free Pro Milestones Unlock Ho Gaye!`;
    }
  } catch (err) {
    console.error('Fetch referral count error:', err);
  }
}

async function shareReferralOnWhatsApp() {
  if (!currentAuthUser) {
    await loginWithGoogle();
    return;
  }
  const baseUrl = import.meta.env.BASE_URL.endsWith('/')
    ? import.meta.env.BASE_URL
    : `${import.meta.env.BASE_URL}/`;
  const refLink = `${window.location.origin}${baseUrl}?ref=${currentAuthUser.id}`;
  const msg = `Apni photo aur naam wala Good Morning, Bhakti & Festival Poster 5 second me FREE banayein! 👇✨\n\n${refLink}`;
  window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
}

async function fetchUserSubscription(userId) {
  if (!sb || !userId) return;
  lastSubRefresh = Date.now();
  const res = await getPlanExpiry(sb, userId);
  if (!res.ok) {
    console.warn('Profile fetch error:', res.error);
    return;
  }
  const until = res.until;
  userSubscription = { plan: until > Date.now() ? 'pro' : 'free', proUntil: until };
  updateProUI();
  maybeWelcome();
  loadOffer(); // ₹1 badge aur feed card
}

// Sirf naye account (24 ghante ke andar) par, ek hi baar, aur tabhi jab free Pro sach me mila ho
function maybeWelcome() {
  const u = currentAuthUser;
  const days = Math.ceil((userSubscription.proUntil - Date.now()) / 86400000);
  const key = `postyWelcome_${u?.id}`;
  if (!u || days < 25 || days > 31 || Date.now() - new Date(u.created_at) > 86400000 || localStorage.getItem(key)) return;
  localStorage.setItem(key, '1');
  showWelcome(days);
}

async function refreshSubscription(force = false) {
  if (!sb || !currentAuthUser) return;
  if (!force && Date.now() - lastSubRefresh < 15000) return;
  await fetchUserSubscription(currentAuthUser.id);
}

function isProUser() {
  if (FREE_LAUNCH_MODE) return true;
  return Boolean(currentAuthUser && userSubscription.proUntil > Date.now());
}

function requirePro(callback) {
  if (isProUser()) {
    callback();
  } else {
    openPricingModal();
  }
}

async function loginWithGoogle() {
  if (!sb) {
    alert("Pehle app.js me apna SUPABASE_URL aur SUPABASE_ANON_KEY daalein!");
    return;
  }
  const baseUrl = import.meta.env.BASE_URL.endsWith('/')
    ? import.meta.env.BASE_URL
    : `${import.meta.env.BASE_URL}/`;

  const { error } = await sb.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${window.location.origin}${baseUrl}` }
  });
  if (error) alert("Google Login error: " + error.message);
}

async function logoutGoogle() {
  if (sb) {
    await sb.auth.signOut();
    currentAuthUser = null;
    userSubscription = { plan: 'free', proUntil: 0 };
    updateAuthUI();
    updateProUI();
  }
}

function updateAuthUI() {
  const loggedOut = document.getElementById('loggedOutView');
  const loggedIn = document.getElementById('loggedInView');
  const setupBtn = document.getElementById('setupGoogleBtn');

  if (currentAuthUser) {
    const meta = currentAuthUser.user_metadata || {};
    loggedOut?.classList.add('hidden');
    loggedIn?.classList.remove('hidden');
    const avatar = document.getElementById('authUserAvatar');
    const email = document.getElementById('authUserEmail');
    if (avatar) avatar.src = meta.avatar_url || meta.picture || user.pic;
    if (email) email.innerText = currentAuthUser.email || meta.full_name || meta.name || "Google User";
    if (setupBtn) setupBtn.innerHTML = `<i class="fas fa-check-circle text-emerald-500"></i> Logged in as ${meta.full_name || meta.name || currentAuthUser.email}`;
  } else {
    loggedOut?.classList.remove('hidden');
    loggedIn?.classList.add('hidden');
  }
}

function updateProUI() {
  const badge = document.getElementById('navProBadge');
  const badgeText = document.getElementById('navProText');
  const planStatus = document.getElementById('authPlanStatus');
  const card = document.getElementById('proActiveCard');
  const BADGE_CLS = "bg-gradient-to-r from-amber-500 to-orange-500 text-white px-3 py-1.5 rounded-full text-[11px] font-bold shadow-sm hover:scale-105 transition flex items-center gap-1";

  const proActive = isProUser();
  window.__redrawFeed?.();
  paintOfferChip();
  document.querySelectorAll('.pro-mini').forEach(el => el.classList.toggle('hidden', !proActive));
  card?.classList.toggle('hidden', !proActive);
  if (proActive) {
    const daysLeft = Math.max(1, Math.ceil((userSubscription.proUntil - Date.now()) / (1000 * 60 * 60 * 24)));
    const endDate = new Date(userSubscription.proUntil).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    const d1 = document.getElementById('proDaysLeft'); if (d1) d1.innerText = `${daysLeft} din`;
    const d2 = document.getElementById('proEndDate'); if (d2) d2.innerText = endDate;
    if (badgeText) badgeText.innerText = `${daysLeft}d`;
    if (badge) badge.className = BADGE_CLS;
    if (planStatus) planStatus.innerText = `PRO ACTIVE • ${daysLeft} Days Left 👑`;
    document.querySelectorAll('.pro-lock-badge').forEach(el => el.classList.add('hidden'));
    document.querySelectorAll('.watermark-strip').forEach(el => el.classList.add('hidden'));
  } else {
    if (badgeText) badgeText.innerText = "Get Pro";
    if (badge) badge.className = BADGE_CLS;
    if (planStatus) planStatus.innerText = "Free Plan (Upgrade to Pro)";
    document.querySelectorAll('.pro-lock-badge').forEach(el => el.classList.remove('hidden'));
    document.querySelectorAll('.watermark-strip').forEach(el => el.classList.remove('hidden'));
    hideWatermark = false;
    document.getElementById('editorWatermark')?.classList.remove('hidden');
  }
}

function openPricingModal() {
  window.renderSamples?.();
  loadOffer();
  if (location.hash !== '#pro') history.pushState(null, '', '#pro');
  updateAuthUI();
  updateProUI();
  refreshSubscription(true);
  document.getElementById('pricingModal')?.classList.remove('hidden');
}

window.addEventListener('popstate', () => document.getElementById('pricingModal')?.classList.add('hidden'));
function closePricingModal() {
  if (location.hash === '#pro') history.replaceState(null, '', location.pathname);
  document.getElementById('pricingModal')?.classList.add('hidden');
}

function selectPlan(planId) {
  selectedPlanId = planId;
  const c30 = document.getElementById('plan-card-30days');
  const c90 = document.getElementById('plan-card-90days');
  const btnText = document.getElementById('payBtnText');
  const on = "cursor-pointer rounded-2xl p-3 border-2 border-amber-500 bg-amber-50/60 transition relative shadow-md";
  const off = "cursor-pointer rounded-2xl p-3 border-2 border-gray-200 bg-gray-50/50 transition relative";

  if (c30) c30.className = planId === '30days' ? on : off;
  if (c90) c90.className = planId === '90days' ? on : off;
  if (btnText) btnText.innerText = {
    '30days': 'Instant Buy: 30 Days Pass — ₹49',
    '90days': 'Instant Buy: 90 Days Pass — ₹199',
  }[planId];
}

function showToast(msg, ms = 4500) {
  let t = document.getElementById('postyToast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'postyToast';
    t.className = 'fixed left-1/2 -translate-x-1/2 bottom-24 z-[600] bg-emerald-900 text-white text-xs font-bold px-4 py-2.5 rounded-full shadow-xl max-w-[90vw] text-center transition-opacity duration-300';
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.style.opacity = '1';
  clearTimeout(t._h);
  t._h = setTimeout(() => { t.style.opacity = '0'; }, ms);
}

function cleanPhone(v) {
  const d = String(v || '').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '').replace(/^0(?=\d{10}$)/, '');
  if (!/^[6-9]\d{9}$/.test(d)) return '';
  if (d === '9876543210') return '';
  return d;
}

function askForPayPhone(showError) {
  const wrap = document.getElementById('payPhoneWrap');
  const err = document.getElementById('payPhoneError');
  wrap?.classList.remove('hidden');
  err?.classList.toggle('hidden', !showError);
  document.getElementById('payPhoneInput')?.focus();
}

let resetPayButton = null;
window.addEventListener('pageshow', () => resetPayButton?.());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') resetPayButton?.(); });
window.addEventListener('focus', () => resetPayButton?.());

// ---- Razorpay ----
let razorpayScript = null;
function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  return razorpayScript || (razorpayScript = new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = ok;
    s.onerror = () => { razorpayScript = null; s.remove(); fail(new Error('Razorpay load nahi hua, internet check karein.')); };
    document.head.appendChild(s);
  }));
}

async function startRazorpayPayment() {
  if (!currentAuthUser) { await loginWithGoogle(); return; }
  const btn = document.getElementById('payNowBtn');
  if (btn.disabled) return;
  const oldHtml = btn.innerHTML;
  const restore = () => { btn.innerHTML = oldHtml; btn.disabled = false; selectPlan(selectedPlanId); };
  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner animate-spin"></i> Opening Razorpay...';

  try {
    const [order] = await Promise.all([createRazorpayOrder(sb, selectedPlanId), loadRazorpay()]);
    const typed = cleanPhone(document.getElementById('payPhoneInput')?.value) || cleanPhone(user.contact);
    const meta = currentAuthUser.user_metadata || {};
    const rzp = new window.Razorpay({
      key: order.key_id,
      order_id: order.order_id,
      amount: order.amount,
      currency: order.currency,
      name: 'Posty Pro',
      description: order.description,
      prefill: { name: meta.full_name || meta.name || '', email: currentAuthUser.email || '', contact: typed },
      theme: { color: '#f97316' },
      modal: { ondismiss: () => { restore(); showToast('Payment cancel ho gaya.'); } },
      handler: async (response) => {
        showToast('Payment check ho raha hai...', 8000);
        try {
          await verifyRazorpayPayment(sb, response);
          await fetchUserSubscription(currentAuthUser.id);
          updateProUI();
          showToast('🎉 Badhai ho! Aapka Posty Pro Pass active ho gaya!', 7000);
        } catch (err) {
          alert('Payment verify nahi ho paya: ' + err.message + '\nPaisa kata ho to thodi der me page refresh karein. Payment ID: ' + response.razorpay_payment_id);
        }
        restore();
      },
    });
    rzp.on('payment.failed', (r) => showToast('Payment fail: ' + (r.error?.description || 'dobara try karein')));
    rzp.open();
  } catch (err) {
    restore();
    if (err.code === 'AUTH') { try { await sb.auth.signOut({ scope: 'local' }); } catch (e) {} alert(err.message); await loginWithGoogle(); return; }
    alert('Payment start nahi ho paya: ' + err.message);
  }
}

// ₹1 me 3 mahine + auto-pay
async function startTrialOffer(btn = document.getElementById('offerBtn')) {
  if (!currentAuthUser) { await loginWithGoogle(); return; }
  if (btn.disabled) return;
  const oldHtml = btn.innerHTML;
  const restore = () => { btn.innerHTML = oldHtml; btn.disabled = false; };
  btn.disabled = true;
  btn.innerHTML = 'Khul raha hai...';
  try {
    const [data] = await Promise.all([createRazorpaySubscription(sb), loadRazorpay()]);
    const rzp = new window.Razorpay({
      key: data.key_id,
      subscription_id: data.subscription_id,
      name: 'Posty Pro',
      description: '₹1 me 3 mahine, phir ₹209 har 3 mahine auto-pay',
      prefill: { email: currentAuthUser.email || '', contact: cleanPhone(document.getElementById('payPhoneInput')?.value) || cleanPhone(user.contact) },
      theme: { color: '#e11d48' },
      modal: { ondismiss: () => { restore(); showToast('Payment cancel ho gaya.'); } },
      handler: async (response) => {
        try {
          await verifyRazorpaySubscription(sb, response);
          await fetchUserSubscription(currentAuthUser.id);
          updateProUI();
          showToast('🎉 Badhai ho! 3 mahine ka Pro active ho gaya!', 7000);
        } catch (err) {
          alert('Verify nahi ho paya: ' + err.message + '\nPayment ID: ' + response.razorpay_payment_id);
        }
        restore();
      },
    });
    rzp.on('payment.failed', (r) => showToast('Payment fail: ' + (r.error?.description || 'dobara try karein')));
    closeOfferPopup();
    rzp.open();
  } catch (err) {
    restore();
    if (err.code === 'AUTH') { alert(err.message); await loginWithGoogle(); return; }
    alert(err.message);
  }
}

async function cancelAutoPay() {
  if (!currentAuthUser) { await loginWithGoogle(); return; }
  if (!confirm('Auto-pay band karein? Pro apni validity tak chalta rahega.')) return;
  try {
    await cancelRazorpaySubscription(sb);
    alert('Auto-pay band ho gaya. Ab koi paisa nahi katega.');
  } catch (err) {
    alert(err.message);
  }
}

// ---- Offer popup aur timer ----
// Bina timer: footer badge aur feed card tab tak, jab tak user kharid na le
let offerOk = true;
function paintOfferChip() {
  const show = offerOk && userSubscription.proUntil - Date.now() < 31 * 86400000;
  document.querySelectorAll('#offerChip, .offer-card').forEach((el) => el.classList.toggle('hidden', !show));
}
function hideOffer() {
  offerOk = false;
  paintOfferChip();
  document.getElementById('offerBtn')?.classList.add('hidden');
  document.querySelector('#offerBox .offer-main')?.classList.add('hidden');
  closeOfferPopup();
}
function offerCard() {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'offer-card';
  el.style.cssText = 'display:block;width:calc(100% - 24px);margin:12px;padding:20px;border-radius:20px;background:linear-gradient(135deg,#f59e0b,#e11d48);color:#fff;text-align:center;flex-shrink:0';
  el.innerHTML = '<div style="font-size:34px">👑</div><div style="font-size:22px;font-weight:800">सिर्फ ₹1 में PRO</div><div style="font-size:13px;margin:4px 0 12px">सभी प्रीमियम डिज़ाइन 3 महीने के लिए</div><span style="display:inline-block;background:#fff;color:#be123c;border-radius:99px;padding:8px 22px;font-weight:800">अभी अनलॉक करें →</span><div style="font-size:10px;margin-top:10px;opacity:.9">3 महीने बाद ₹209 हर 3 महीने (ऑटोपे), कभी भी बंद करें</div>';
  el.onclick = () => openPricingModal();
  return el;
}
// true = offer dikha sakte hain
async function loadOffer() {
  if (!currentAuthUser) return true; // login ke baad timer chalu hoga
  try {
    const s = await getOfferStatus(sb);
    if (!s.eligible) { hideOffer(); return false; }
    offerOk = true;
    paintOfferChip();
    return true;
  } catch { return false; }
}
function closeOfferPopup() { document.getElementById('offerPopup')?.classList.add('hidden'); }

let offerPopupBusy = false;
async function maybeShowOfferPopup() {
  if (document.getElementById('welcomePop')) return;
  const force = new URLSearchParams(location.search).has('offer'); // test ke liye ?offer=1
  if (settings.offerPopup === false && !force) return;
  if (offerPopupBusy || (!force && (isProUser() || localStorage.getItem('offerPopupDay') === new Date().toDateString()))) return;
  if (document.querySelector('[id$="Modal"]:not(.hidden)')) return;
  offerPopupBusy = true;
  if (await loadOffer()) {
    document.getElementById('offerPopup')?.classList.remove('hidden');
    localStorage.setItem('offerPopupDay', new Date().toDateString()); // din me ek baar
  }
  setTimeout(() => { offerPopupBusy = false; }, 60000);
}
// Feed me do screen jitna scroll hone par
document.addEventListener('scroll', (e) => {
  const el = e.target === document ? document.scrollingElement : e.target;
  if (el.closest?.('[id$="Modal"], #offerPopup')) return;
  if (el.scrollTop > window.innerHeight * 2) maybeShowOfferPopup();
}, { capture: true, passive: true });

// ---- Store ----
window.getOwnedItems = async () => {
  if (!currentAuthUser) return [];
  try { return (await getOwned(sb)).items; } catch { return undefined; }
};
window.buyStoreItem = async (itemId) => {
  if (!currentAuthUser) { await loginWithGoogle(); return false; }
  try {
    const [order] = await Promise.all([createItemOrder(sb, itemId), loadRazorpay()]);
    return await new Promise((done) => {
      const rzp = new window.Razorpay({
        key: order.key_id, order_id: order.order_id, amount: order.amount, currency: order.currency,
        name: 'Posty Store', description: order.description, prefill: { email: currentAuthUser.email || '' },
        modal: { ondismiss: () => done(false) },
        handler: async (res) => {
          try { await verifyRazorpayPayment(sb, res); showToast('🎉 Kharid liya!'); done(true); }
          catch (e) { alert(e.message + '\nPayment ID: ' + res.razorpay_payment_id); done(false); }
        },
      });
      rzp.on('payment.failed', (r) => showToast('Payment fail: ' + (r.error?.description || 'dobara try karein')));
      rzp.open();
    });
  } catch (e) { alert(e.message); return false; }
};

function toggleWatermark() {
  hideWatermark = !hideWatermark;
  const wm = document.getElementById('editorWatermark');
  if (wm) wm.classList.toggle('hidden', hideWatermark);
}

function setupPWA() {
  const baseUrl = import.meta.env.BASE_URL.endsWith('/')
    ? import.meta.env.BASE_URL
    : `${import.meta.env.BASE_URL}/`;

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register(`${baseUrl}sw.js`).catch(() => {});
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloaded || !navigator.serviceWorker.controller) return;
      reloaded = true;
      if (!document.getElementById('payNowBtn')?.disabled) location.reload();
    });
  }

  if (window.__bip) deferredPrompt = window.__bip;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    checkDisplayMode();
  });

  checkDisplayMode();

  document.getElementById('installBtn')?.addEventListener('click', async () => {
    if (deferredPrompt) {
      const p = deferredPrompt;
      deferredPrompt = window.__bip = null;
      p.prompt();
      await p.userChoice;
      checkDisplayMode();
    } else if (isAndroidInApp()) {
      location.href = `intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;end`;
    }
  });

  window.addEventListener('appinstalled', () => {
    document.getElementById('installBanner')?.classList.add('hidden');
  });
}

function isAndroidInApp() {
  return /Android/i.test(navigator.userAgent) && /FBAN|FBAV|Instagram|; wv\)/.test(navigator.userAgent);
}

function checkDisplayMode() {
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const banner = document.getElementById('installBanner');
  if (!banner) return;
  if (isStandalone || !(deferredPrompt || isAndroidInApp())) {
    banner.classList.add('hidden');
    banner.classList.remove('flex');
  } else {
    banner.classList.remove('hidden');
    banner.classList.add('flex');
  }
}

window.addEventListener('popstate', () => {
  const modal = document.getElementById('modal');
  if (modal && !modal.classList.contains('hidden')) hideModalUI();
});

function hideModalUI() {
  document.getElementById('modal')?.classList.add('hidden');
  document.getElementById('floatingButtonsContainer')?.classList.add('hidden');
  document.getElementById('bottom-nav')?.classList.remove('hidden');
  ['fontListPanel', 'alignmentPanel', 'adjustmentsPanel', 'proStylePanel', 'quoteEditPanel', 'qualityPopup', 'textEditPanel', 'socialsEditPanel', 'cropperModal', 'shareReadyModal'].forEach(p => {
    document.getElementById(p)?.classList.add('hidden');
  });
}

function handleFileSelect(event) {
  const file = event.target.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      // Badi photo chhoti karo, warna localStorage full hokar save fail hota hai
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 600 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        updateAppImage(c.toDataURL('image/png'));
      };
      img.onerror = () => alert('Ye photo open nahi hui. JPG ya PNG chunein.');
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }
  event.target.value = '';
}

function handleCustomPosterUpload(event) {
  const file = event.target.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = (e) => openEditor(e.target.result);
    reader.readAsDataURL(file);
  }
  event.target.value = '';
}

function updateAppImage(src) {
  user.pic = src;
  localStorage.setItem('aestheticUser', JSON.stringify(user));
  window.syncSavedUser(user);
  src = user.pic;
  ['modalProfilePic', 'previewProfilePic', 'navUserPic'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.src = src;
  });
  window.__redrawFeed?.();
}

function initManualCrop() { openCropper(user.pic); }

async function openCropper(imageSrc) {
  try { await window.loadLib('cropper'); } catch (e) { alert('Crop tool load nahi hua. Internet check karein.'); return; }
  const modal = document.getElementById('cropperModal');
  const image = document.getElementById('imageToCrop');
  if (image && modal) {
    image.src = imageSrc;
    modal.classList.remove('hidden');
    if (cropper) cropper.destroy();
    cropper = new window.Cropper(image, {
      aspectRatio: 1, viewMode: 1, dragMode: 'move', autoCropArea: 0.8,
      restore: false, guides: false, center: true, highlight: false,
      cropBoxMovable: false, cropBoxResizable: false, toggleDragModeOnDblclick: false,
      ready() { if (this.cropper) this.cropper.reset(); }
    });
  }
}

function cancelCrop() {
  const image = document.getElementById('imageToCrop');
  if (image && image.src) updateAppImage(image.src);
  document.getElementById('cropperModal')?.classList.add('hidden');
  if (cropper) { cropper.destroy(); cropper = null; }
}

function performCrop() {
  if (!cropper) return;
  const canvas = cropper.getCroppedCanvas({ width: 300, height: 300 });
  updateAppImage(canvas.toDataURL('image/png'));
  document.getElementById('cropperModal')?.classList.add('hidden');
  cropper.destroy();
  cropper = null;
}

function saveUserSetup() {
  const nameInput = document.getElementById('userNameInput');
  if (!nameInput || !nameInput.value.trim()) {
    alert("Kripya apna naam bharein!");
    return;
  }

  user.name = nameInput.value.trim();
  user.extra = document.getElementById('professionInput').value.trim() || "Digital Creator";
  user.contact = document.getElementById('mobileInput').value.trim() || "";

  const preview = document.getElementById('previewProfilePic');
  if (!user.pic && preview) user.pic = preview.src;

  const setupToggle = document.getElementById('setupSocialsToggle');
  const isSocialsVisible = setupToggle ? setupToggle.checked : true;

  user.socials = {
    visible: isSocialsVisible,
    insta: { val: document.getElementById('instaInput').value.trim(), visible: user.socials?.insta?.visible ?? true },
    twitter: { val: document.getElementById('twitterInput').value.trim(), visible: user.socials?.twitter?.visible ?? true },
    fb: { val: document.getElementById('fbInput').value.trim(), visible: user.socials?.fb?.visible ?? true }
  };

  localStorage.setItem('aestheticUser', JSON.stringify(user));
  window.syncSavedUser(user);
  document.getElementById('userDetailsModal')?.classList.add('hidden');
  startApp();
  loadFeed();

  if (pendingUserAction) {
    const action = pendingUserAction;
    pendingUserAction = null;
    action();
  }
}

function startApp() {
  document.getElementById('mainNav')?.classList.remove('hidden');
  document.getElementById('categoryBar')?.classList.remove('hidden');
  document.getElementById('mainContent')?.classList.remove('hidden');
  const navName = document.getElementById('navUserName');
  if (navName) navName.innerText = user.name;
  const navPic = document.getElementById('navUserPic');
  if (navPic) navPic.src = user.pic;
}

const APP_BASE = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`;
const MANIFEST_CACHE_KEY = 'postyManifestV2';

function defaultAssetsUsername() {
  try { return new URL(ASSETS_BASE_URL).hostname.split('.')[0]; } catch (e) { return ''; }
}

function repoBaseUrl(entry, username) {
  let b = String(entry || '').trim();
  if (!b) return '';
  if (!/^https?:\/\//i.test(b)) b = `https://${username}.github.io/${b.replace(/^\/+|\/+$/g, '')}/`;
  return b.endsWith('/') ? b : `${b}/`;
}

async function fetchJsonWithTimeout(url, ms = 7000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal, cache: 'no-cache' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function loadAllManifests() {
  let bases = [], links = [];
  try {
    const reg = await fetchJsonWithTimeout(`${APP_BASE}assets-repos.json`, 5000);
    const username = reg.username || defaultAssetsUsername();
    if (Array.isArray(reg.repos)) bases = reg.repos.map((r) => repoBaseUrl(r, username)).filter(Boolean);
    if (Array.isArray(reg.jsonLinks)) links = reg.jsonLinks.map((u) => String(u).trim()).filter((u) => /^https:\/\//i.test(u));
  } catch (e) {
    console.warn('assets-repos.json nahi mila, default repo use ho raha hai');
  }
  if (bases.length === 0 && ASSETS_BASE_URL) bases = [ASSETS_BASE_URL];
  bases = [...new Set([...bases, ...links])];

  let cache = {};
  try { cache = JSON.parse(localStorage.getItem(MANIFEST_CACHE_KEY) || '{}') || {}; } catch (e) {}

  const results = await Promise.all(bases.map(async (base) => {
    try {
      let manifest = await fetchJsonWithTimeout(links.includes(base) ? base : `${base}posters.json`);
      if (Array.isArray(manifest)) manifest = { posters: manifest };
      else if (manifest && !manifest.posters && !manifest.backgrounds) {
        manifest = { posters: Object.entries(manifest).flatMap(([category, list]) =>
          Array.isArray(list) ? list.map((e) => ({ url: typeof e === 'string' ? e : e?.url, category })) : []) };
      }
      cache[base] = manifest;
      return { base, manifest };
    } catch (e) {
      console.warn(`${base} load nahi hua:`, e.message || e);
      return cache[base] ? { base, manifest: cache[base] } : null;
    }
  }));

  for (const k of Object.keys(cache)) if (!bases.includes(k)) delete cache[k];
  try { localStorage.setItem(MANIFEST_CACHE_KEY, JSON.stringify(cache)); } catch (e) {}
  return results.filter(Boolean);
}

function directLink(u) {
  u = String(u).trim();
  let m = u.match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/(?:blob|raw)\/(.+)$/i);
  if (m) return `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3].replace(/\?raw=true$/, '')}`;
  m = u.match(/^https?:\/\/drive\.google\.com\/(?:file\/d\/|(?:open|uc)\?(?:.*&)?id=)([\w-]+)/i);
  if (m) return `https://lh3.googleusercontent.com/d/${m[1]}`;
  if (/^https?:\/\/(www\.)?dropbox\.com\//i.test(u)) return u.replace(/([?&])dl=0/, '$1raw=1');
  return u;
}

window.imgFallback = (img) => {
  const u = img.getAttribute('src');
  if (img.dataset.orig || !/^https?:/i.test(u) || new URL(u).origin === location.origin) return false;
  img.dataset.orig = u.split('#')[0];
  img.src = `https://images.weserv.nl/?url=${encodeURIComponent(img.dataset.orig)}`;
  return true;
};
const assetUrl = (u, base) => { const d = directLink(u); if (/^https?:\/\/i\.pinimg\.com\//i.test(d)) return `https://images.weserv.nl/?url=${encodeURIComponent(d)}`; return /^(https?:)?\/\//.test(d) ? d : new URL(d.replace(/^\//, ''), base).href; };

async function initPostersData() {
  const gallery = document.getElementById('gallery');
  if (!gallery) return;
  await loadSettings(loadFeed);
  let raw = [];
  try { raw = JSON.parse(gallery.dataset.posters || '[]'); } catch (e) {}

  const seen = new Set(raw.map((r) => (typeof r === 'string' ? r : r.url)));
  const backgrounds = [];
  for (const { base, manifest } of await loadAllManifests()) {
    for (const entry of manifest?.posters || []) {
      const p = typeof entry === 'string' ? { url: entry } : entry;
      if (!p || !p.url) continue;
      const url = assetUrl(p.url, base);
      if (!seen.has(url)) { raw.push({ url, category: p.category || 'Trending' }); seen.add(url); }
    }
    for (const bg of manifest?.backgrounds || []) backgrounds.push(assetUrl(bg, base));
  }
  if (backgrounds.length > 0) {
    profileBackgrounds.splice(0, profileBackgrounds.length, ...backgrounds);
    SWIPE_STYLE_PRESETS.forEach((preset, i) => { preset.bg = profileBackgrounds[i % profileBackgrounds.length]; });
  }

  if (raw.length > 0) {
    allPosters = raw.map(item => typeof item === 'string' ? { url: item, category: 'Trending' } : item);
  } else if (MY_GALLERY_IMAGES.length > 0) {
    allPosters = MY_GALLERY_IMAGES.map(url => ({ url, category: 'Trending' }));
  } else {
    allPosters = Array.from({ length: 15 }, (_, i) => ({
      url: `https://picsum.photos/id/${i + 60}/600/800`,
      category: i % 2 === 0 ? 'Motivation' : 'Trending'
    }));
  }
}

function escapeAttr(str) {
  return String(str).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function renderCategories() {
  const bar = document.getElementById('categoryBar');
  if (!bar) return;
  const cats = ['All', ...new Set(allPosters.map(p => p.category)), 'Favorites'];

  bar.innerHTML = cats.map(cat => {
    const isActive = cat === activeCategory;
    const classes = isActive
      ? 'bg-emerald-500 text-white shadow-sm'
      : 'bg-white text-emerald-700 border border-emerald-200 hover:bg-emerald-100';
    return `<button data-cat="${escapeAttr(cat)}" onclick="filterCategory(this.dataset.cat)" class="shrink-0 px-3.5 py-1 rounded-full text-xs font-bold whitespace-nowrap transition ${classes}">${cat === 'Favorites' ? '❤️ Saved' : cat}</button>`;
  }).join('');
}

function renderCategorySheet() {
  const cloud = document.getElementById('categoryCloud');
  if (!cloud) return;

  const cats = [...new Set(allPosters.map(p => p.category))].sort((a, b) => a.localeCompare(b));
  const tints = [
    'bg-emerald-50 text-emerald-700 border-emerald-200',
    'bg-teal-50 text-teal-700 border-teal-200',
    'bg-amber-50 text-amber-700 border-amber-200',
    'bg-rose-50 text-rose-700 border-rose-200',
    'bg-sky-50 text-sky-700 border-sky-200',
    'bg-violet-50 text-violet-700 border-violet-200'
  ];

  const pill = (cat, label, colors) => {
    const active = cat === activeCategory ? 'ring-2 ring-emerald-500 ring-offset-2' : '';
    return `<button data-cat="${escapeAttr(cat)}" onclick="pickCategoryFromSheet(this.dataset.cat)" class="rounded-full border text-sm font-bold px-4 py-2 transition active:scale-95 hover:-translate-y-0.5 ${colors} ${active}">${label}</button>`;
  };

  cloud.innerHTML =
    pill('All', '✨ All', 'bg-emerald-500 text-white border-emerald-500') +
    cats.map((cat, i) => pill(cat, cat, tints[i % tints.length])).join('') +
    pill('Favorites', '❤️ Saved', 'bg-white text-rose-500 border-rose-200');
}

function openCategorySheet() {
  renderCategorySheet();
  document.getElementById('categorySheet')?.classList.remove('translate-y-full');
  const bd = document.getElementById('categorySheetBackdrop');
  bd?.classList.remove('opacity-0', 'pointer-events-none');
}

function closeCategorySheet() {
  document.getElementById('categorySheet')?.classList.add('translate-y-full');
  const bd = document.getElementById('categorySheetBackdrop');
  bd?.classList.add('opacity-0', 'pointer-events-none');
}

function pickCategoryFromSheet(cat) {
  closeCategorySheet();
  filterCategory(cat);
}

function filterCategory(cat) {
  activeCategory = cat;
  renderCategories();
  loadFeed();
  document.getElementById('mainContent')?.scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleFavorite(url, btn) {
  if (favoriteUrls.includes(url)) {
    favoriteUrls = favoriteUrls.filter(u => u !== url);
    btn.innerHTML = '<i class="far fa-heart"></i>';
    btn.classList.remove('text-rose-500', 'bg-rose-50');
    btn.classList.add('text-emerald-600', 'bg-emerald-50');
  } else {
    favoriteUrls.push(url);
    btn.innerHTML = '<i class="fas fa-heart"></i>';
    btn.classList.remove('text-emerald-600', 'bg-emerald-50');
    btn.classList.add('text-rose-500', 'bg-rose-50');
  }
  localStorage.setItem('postyFavorites', JSON.stringify(favoriteUrls));
  if (activeCategory === 'Favorites') loadFeed();
}

let feedObserver = null;
function loadFeed() {
  const gallery = document.getElementById('gallery');
  if (!gallery) return;

  let filtered = allPosters;
  if (activeCategory === 'Favorites') {
    filtered = allPosters.filter(p => favoriteUrls.includes(p.url));
  } else if (activeCategory !== 'All') {
    filtered = allPosters.filter(p => p.category === activeCategory);
  }

  filtered = searchFilter(filtered);

  if (filtered.length === 0) {
    gallery.innerHTML = `
      <div class="h-screen flex flex-col items-center justify-center text-center px-6">
        <i class="far fa-heart text-4xl text-emerald-300 mb-3"></i>
        <p class="text-emerald-700 font-bold text-sm">${activeCategory === 'Favorites' ? 'Abhi koi poster saved nahi hai!' : 'Is category me abhi koi poster nahi hai!'}</p>
        <button onclick="filterCategory('All')" class="mt-3 bg-emerald-500 text-white px-4 py-2 rounded-xl text-xs font-bold">All Posters Dekhein</button>
      </div>`;
    document.getElementById('loadingGallery')?.classList.add('hidden');
    return;
  }

  const displayList = activeCategory === 'Favorites' ? [...filtered] : promote(orderFeed(filtered, activeCategory !== 'All'));
  // Image screen par sach me dikhe tabhi "dekhi hui" ginein
  seenObserver?.disconnect();
  seenObserver = 'IntersectionObserver' in window ? new IntersectionObserver((entries, obs) => {
    for (const e of entries) if (e.isIntersecting) { markSeen(e.target.dataset.seenUrl); obs.unobserve(e.target); }
  }, { threshold: 0.4 }) : null;

  gallery.innerHTML = '';
  feedObserver?.disconnect();

  const BATCH = 6;
  let rendered = 0;
  const sentinel = document.createElement('div');
  sentinel.className = 'feed-more';
  sentinel.innerHTML = '<div class="cute-emoji">🌸</div><div class="cute-dots"><span></span><span></span><span></span></div><p class="cute-text">Aur posters la rahe hain…</p>';
  gallery.appendChild(sentinel);

  const renderMore = () => {
    const end = Math.min(rendered + BATCH, displayList.length);
    const frag = document.createDocumentFragment();
    for (let index = rendered; index < end; index++) {
      const item = displayList[index];
      const div = document.createElement('div');
      div.className = 'gallery-item';
      div.id = `feed-item-${index}`;
      div.dataset.seenUrl = item.url;
      div.dataset.cat = item.category;
      watchDwell(div);
      if (activeCategory !== 'Favorites') seenObserver?.observe(div);
      div.innerHTML = getPosterHTML(item.url, item.category, index);
      fitTallImage(div);
      frag.appendChild(div);
      if (index % 8 === 3) frag.appendChild(offerCard());
    }
    gallery.insertBefore(frag, sentinel);
    rendered = end;
    paintOfferChip();
    if (rendered >= displayList.length) { feedObserver?.disconnect(); sentinel.remove(); }
  };
  renderMore();
  if (rendered < displayList.length && 'IntersectionObserver' in window) {
    feedObserver = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) renderMore();
    }, { rootMargin: '1400px 0px' });
    feedObserver.observe(sentinel);
  } else { while (rendered < displayList.length) renderMore(); }

  document.getElementById('loadingGallery')?.classList.add('hidden');
}

function getPosterHTML(url, category, index) {
  let socialsHTML = '';
  if (user.socials.visible) {
    const anyVisible = user.socials.insta.visible || user.socials.twitter.visible || user.socials.fb.visible;
    if (anyVisible) {
      socialsHTML += `<p class="text-[8px] font-bold opacity-80 uppercase tracking-widest mb-0.5 flex items-center gap-1">Follow Me</p><div class="social-inner-block flex flex-col gap-0.5 text-[9px] font-medium opacity-90">`;
      if (user.socials.insta.visible) {
        socialsHTML += `<div class="info-row"><i class="fab fa-instagram fw-icon ${!user.socials.insta.val ? 'opacity-60' : ''}"></i> ${user.socials.insta.val ? `<span>${escapeAttr(user.socials.insta.val)}</span>` : ''}</div>`;
      }
      if (user.socials.twitter.visible) {
        socialsHTML += `<div class="info-row"><i class="fab fa-twitter fw-icon ${!user.socials.twitter.val ? 'opacity-60' : ''}"></i> ${user.socials.twitter.val ? `<span>${escapeAttr(user.socials.twitter.val)}</span>` : ''}</div>`;
      }
      if (user.socials.fb.visible) {
        socialsHTML += `<div class="info-row"><i class="fab fa-facebook-f fw-icon ${!user.socials.fb.val ? 'opacity-60' : ''}"></i> ${user.socials.fb.val ? `<span>${escapeAttr(user.socials.fb.val)}</span>` : ''}</div>`;
      }
      socialsHTML += `</div>`;
    }
  }

  const isFav = favoriteUrls.includes(url);
  const defaultPreset = SWIPE_STYLE_PRESETS[index % SWIPE_STYLE_PRESETS.length];

  if (isVideo(url)) return videoCard(index, url, category, escapeAttr);

  return `
    <div class="poster-card-wrapper ig relative">
      <div class="ig-head">
        <span class="ig-ring"><img src="${escapeAttr(SITE_LOGO_URL)}" alt=""></span>
        <div><b>postbnao</b><small>${escapeAttr(category)}</small></div>
      </div>
      <div id="print-area-${index}" data-style-index="${index % SWIPE_STYLE_PRESETS.length}" class="poster-capture-area relative w-full" data-url="${escapeAttr(url)}" onclick="openEditor(this.dataset.url)">
        
        <div class="relative w-full h-full img-pending">
          <div class="img-loader capture-hide" aria-hidden="true">
            <div class="cute-emoji">🖼️</div>
            <div class="cute-dots"><span></span><span></span><span></span></div>
            <p class="cute-text">Poster aa raha hai…</p>
            <p class="cute-fail">Poster nahi aaya 😅 — dobara try ho raha hai</p>
          </div>
          <img src="${escapeAttr(url)}" ${index < 2 ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"'} decoding="async" onload="this.parentElement.classList.remove('img-pending','img-failed'); window.fitTall && fitTall(this)" onerror="if(window.imgFallback(this))return;if(!this.dataset.r||this.dataset.r<3){this.dataset.r=(+this.dataset.r||0)+1;var u=this.src.split('#')[0];setTimeout(()=>{this.src=u+(u.includes('?')?'&':'?')+'r='+this.dataset.r},1500*this.dataset.r)}else{this.parentElement.classList.add('img-failed')}" class="main-img w-full block" alt="${escapeAttr(category)}" crossorigin="anonymous">
          <button title="Pichhla style" onclick="event.stopPropagation(); cycleFeedStyle(this.closest('.poster-capture-area'), 'prev')" class="capture-hide style-arrow left-2"><i class="fas fa-chevron-left"></i></button>
          <button title="Agla style" onclick="event.stopPropagation(); cycleFeedStyle(this.closest('.poster-capture-area'), 'next')" class="capture-hide style-arrow right-2"><i class="fas fa-chevron-right"></i></button>

        </div>

        <div class="poster-overlay-container ${defaultPreset.theme}" style="background: linear-gradient(to top, rgba(0,0,0,${FEED_OPACITY_BOTTOM}), rgba(0,0,0,${FEED_OPACITY_TOP})), url('${defaultPreset.bg}');">
          <div class="profile-group">
            <div class="profile-pic-container shrink-0">
              <img src="${escapeAttr(user.pic)}" crossorigin="anonymous" class="w-14 h-14 rounded-full border-2 border-white/60 shadow-lg object-cover bg-white">
            </div>
            <div class="profile-text flex flex-col justify-center ${defaultPreset.font}">
              <h3 class="modal-profile-name font-bold text-lg leading-none drop-shadow-md mb-1">${escapeAttr(user.name)}</h3>
              <div class="details-block">
                <div class="info-row"><i class="fas fa-briefcase fw-icon"></i> ${escapeAttr(user.extra)}</div>
                <div class="info-row"><i class="fab fa-whatsapp fw-icon"></i> ${escapeAttr(user.contact)}</div>
              </div>
            </div>
          </div>
          <div class="social-group">${socialsHTML}</div>

          <div class="watermark-strip absolute bottom-1 left-0 right-0 text-center pointer-events-none ${isProUser() ? 'hidden' : ''}">
            <span class="text-[8px] font-quicksand font-semibold tracking-wider opacity-75">Made with postbnao.com</span>
          </div>
        </div>
      </div>

      <div class="action-bar poster-actions-area bg-white p-3 border-t border-gray-100 flex justify-between items-center mt-auto">
        <div class="flex items-center gap-1.5 text-emerald-600 text-xs font-bold italic cursor-pointer hover:underline" data-url="${escapeAttr(url)}" onclick="openEditor(this.dataset.url)">
          <i class="fas fa-magic"></i> Tap to Edit
        </div>
        <div class="flex gap-2">
          <button data-url="${escapeAttr(url)}" onclick="toggleFavorite(this.dataset.url, this)" class="${isFav ? 'text-rose-500 bg-rose-50' : 'text-emerald-600 bg-emerald-50'} p-2 rounded-full transition shadow-sm w-9 h-9 flex items-center justify-center">
            <i class="${isFav ? 'fas' : 'far'} fa-heart"></i>
          </button>
          <button onclick="shareFeedItem('print-area-${index}', this)" class="bg-[#25D366] text-white p-2 rounded-full hover:scale-105 transition shadow-sm w-9 h-9 flex items-center justify-center">
            <i class="fab fa-whatsapp"></i>
          </button>
          <button onclick="requirePro(() => downloadFeedItem('print-area-${index}', this))" class="relative bg-gradient-to-r from-emerald-500 to-teal-500 text-white p-2 rounded-full hover:scale-105 transition shadow-md min-w-9 h-9 px-3 gap-1 flex items-center justify-center">
            <i class="fas fa-download"></i><span class="text-[10px] font-extrabold tracking-wide">HD</span>
            <span class="pro-lock-badge absolute -top-1 -right-1 text-[8px]">👑</span>
          </button>
        </div>
      </div>
    </div>
  `;
}

async function downloadFeedItem(containerId, btn) {
  if (window.blockProDesign(containerId)) return;
  const captureTarget = document.getElementById(containerId);
  const originalIcon = btn.innerHTML;
  btn.innerHTML = '<i class="fas fa-spinner animate-spin"></i>';
  btn.disabled = true;
  try {
    const canvas = await capturePoster(captureTarget, {
      scale: 3, useCORS: true, allowTaint: false, backgroundColor: null,
      ignoreElements: (el) => el.classList?.contains('capture-hide'),
      onclone: (clonedDoc) => {
        const el = clonedDoc.getElementById(containerId);
        if (el) { el.style.borderRadius = '0'; el.style.border = 'none'; el.style.boxShadow = 'none'; }
      }
    });
    const link = document.createElement('a');
    link.download = `postbnao-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png', 1.0);
    link.click();
  } catch (err) {
    alert("Could not download image. Try opening editor.");
  } finally {
    btn.innerHTML = originalIcon;
    btn.disabled = false;
  }
}

function openShareReadyModal(file) {
  pendingShareFile = file;
  document.getElementById('shareReadyModal')?.classList.remove('hidden');
}

function closeShareReadyModal() {
  pendingShareFile = null;
  document.getElementById('shareReadyModal')?.classList.add('hidden');
}

async function triggerPendingShare() {
  if (!pendingShareFile) return;
  const file = pendingShareFile;
  closeShareReadyModal();
  try {
    await navigator.share({
      files: [file],
      title: 'Apne naam aur photo ke sath poster banayein!',
      text: 'Banayein apna poster: https://postbnao.com/' + (currentAuthUser ? `?ref=${currentAuthUser.id}` : '')
    });
  } catch (err) {
    if (err?.name !== 'AbortError') alert("Share cancelled ya browser supported nahi hai.");
  }
}

function shareScale(el) {
  const w = el?.offsetWidth || 400;
  return Math.min(3, Math.max(2.5, 1080 / w));
}

async function handleShareCanvas(canvas) {
  const flat = document.createElement('canvas');
  flat.width = canvas.width; flat.height = canvas.height;
  const fx = flat.getContext('2d'); fx.fillStyle = '#ffffff'; fx.fillRect(0, 0, flat.width, flat.height); fx.drawImage(canvas, 0, 0);
  canvas = flat;
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.95));
  if (!blob) throw new Error('Image generate nahi ho payi');

  const file = new File([blob], 'postbnao-poster.jpg', { type: 'image/jpeg' });

  if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
    try {
      await navigator.share({
        files: [file],
        title: 'Apne naam aur photo ke sath poster banayein!',
        text: 'Banayein apna poster: https://postbnao.com/' + (currentAuthUser ? `?ref=${currentAuthUser.id}` : '')
      });
    } catch (shareErr) {
      if (shareErr?.name === 'AbortError') return;
      if (shareErr?.name === 'NotAllowedError') {
        openShareReadyModal(file);
        return;
      }
      throw shareErr;
    }
  } else {
    const link = document.createElement('a');
    link.download = `postbnao-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png', 1.0);
    link.click();
    alert("Is browser par direct share support nahi hai, image download ho gayi hai!");
  }
}

async function shareFeedItem(containerId, btn) {
  if (window.blockProDesign(containerId)) return;
  if (!hasProfileSetup()) {
    pendingUserAction = () => shareFeedItem(containerId, btn);
    document.getElementById('userDetailsModal')?.classList.remove('hidden');
    return;
  }

  const captureTarget = document.getElementById(containerId);
  if (!captureTarget) return;

  const originalIcon = btn ? btn.innerHTML : '';
  if (btn) {
    btn.innerHTML = '<i class="fas fa-spinner animate-spin"></i>';
    btn.disabled = true;
    btn.classList.add('opacity-75', 'cursor-wait');
  }

  try {
    const canvas = await capturePoster(captureTarget, {
      scale: shareScale(captureTarget),
      useCORS: true,
      allowTaint: false,
      imageTimeout: 5000,
      backgroundColor: null,
      ignoreElements: (el) =>
        (el.classList?.contains('gallery-item') && !el.contains(captureTarget)) ||
        el.classList?.contains('capture-hide') ||
        el.classList?.contains('swipe-feedback-badge') ||
        ['modal', 'pricingModal', 'userDetailsModal', 'shareReadyModal'].includes(el.id),
      onclone: (clonedDoc) => {
        const el = clonedDoc.getElementById(containerId);
        if (el) {
          el.style.borderRadius = '0';
          el.style.border = 'none';
          el.style.boxShadow = 'none';
        }
      }
    });

    await handleShareCanvas(canvas);
  } catch (err) {
    console.error('Share error:', err);
    alert("Share karne me samasya aayi. Kripya Download button try karein.");
  } finally {
    if (btn) {
      btn.innerHTML = originalIcon;
      btn.disabled = false;
      btn.classList.remove('opacity-75', 'cursor-wait');
    }
  }
}

async function sharePoster(btn) {
  if (window.blockProDesign()) return;
  const captureArea = document.getElementById('captureArea');
  if (!captureArea) return;

  const originalIcon = btn ? btn.innerHTML : '';
  if (btn) {
    btn.innerHTML = '<i class="fas fa-spinner animate-spin text-xs"></i>';
    btn.disabled = true;
    btn.classList.add('opacity-75', 'cursor-wait');
  }

  try {
    const canvas = await capturePoster(captureArea, {
      scale: shareScale(captureArea),
      useCORS: true,
      allowTaint: false,
      imageTimeout: 5000,
      backgroundColor: null,
      ignoreElements: (el) =>
        el.id === 'mainContent' ||
        el.classList?.contains('capture-hide') ||
        ['pricingModal', 'userDetailsModal', 'shareReadyModal'].includes(el.id),
      onclone: (clonedDoc) => {
        clonedDoc.querySelectorAll('.capture-hide').forEach(el => el.style.display = 'none');
        const captureDiv = clonedDoc.getElementById('captureArea');
        if (captureDiv) {
          captureDiv.style.border = 'none';
          captureDiv.style.boxShadow = 'none';
          captureDiv.style.borderRadius = '0';
        }
      }
    });

    await handleShareCanvas(canvas);
  } catch (err) {
    console.error('Share error:', err);
    alert("Share karne me samasya aayi. Kripya Download button try karein.");
  } finally {
    if (btn) {
      btn.innerHTML = originalIcon;
      btn.disabled = false;
      btn.classList.remove('opacity-75', 'cursor-wait');
    }
  }
}

function adjustNameSize() {
  const nameEl = document.getElementById('modalProfileName');
  if (!nameEl) return;
  nameEl.style.fontSize = '20px';
  let currentSize = 20;
  while (nameEl.scrollWidth > nameEl.offsetWidth && currentSize > 10) {
    currentSize -= 0.5;
    nameEl.style.fontSize = `${currentSize}px`;
  }
}

function openEditor(src) {
  const proxied = [...document.querySelectorAll('img.main-img[data-orig]')].find((i) => i.dataset.orig === src);
  if (proxied) src = proxied.src;
  if (didHorizontalSwipe) {
    didHorizontalSwipe = false;
    return;
  }

  if (!hasProfileSetup()) {
    pendingUserAction = () => openEditor(src);
    document.getElementById('userDetailsModal')?.classList.remove('hidden');
    return;
  }

  const modal = document.getElementById('modal');
  document.getElementById('modalImage').src = src;
  document.getElementById('modalProfileName').innerText = user.name;
  document.getElementById('modalProfileExtra').innerText = user.extra;
  document.getElementById('modalProfileContact').innerText = user.contact;
  document.getElementById('modalProfilePic').src = user.pic;
  document.getElementById('posterQuoteBox')?.classList.add('hidden');
  if (!isProUser()) {
    hideWatermark = false;
    document.getElementById('editorWatermark')?.classList.remove('hidden');
  }

  renderSocials();

  const overlay = document.getElementById('profileOverlay');
  const currentTheme = overlay.classList.contains('theme-right') ? 'right' : overlay.classList.contains('theme-center') ? 'center' : 'left';
  setTheme(currentTheme);

  const logoImg = document.getElementById('userLogoImg');
  if (logoImg) logoImg.src = user.logo || SITE_LOGO_URL;

  changeProfileBackground();
  document.getElementById('cardOpacitySlider').value = currentOpacity * 100;
  document.getElementById('opacityValueDisplay').innerText = Math.round(currentOpacity * 100) + '%';

  modal.classList.remove('hidden');
  document.getElementById('floatingButtonsContainer').classList.remove('hidden');
  document.getElementById('bottom-nav').classList.add('hidden');
  setTimeout(adjustNameSize, 50);
  window.history.pushState({ editorOpen: true }, "");
}

function setTextColor(color) {
  const overlay = document.getElementById('profileOverlay');
  if (overlay) overlay.style.color = color;
}

function setPhotoRing(ringClass) {
  const pic = document.getElementById('modalProfilePic');
  if (!pic) return;
  pic.classList.remove('ring-white', 'ring-gold', 'ring-emerald', 'ring-pink', 'ring-none');
  pic.classList.add(ringClass);
}

function setCardLayout(layout) {
  const overlay = document.getElementById('profileOverlay');
  if (!overlay) return;
  overlay.classList.remove('card-style-overlay', 'card-style-pill', 'card-style-glass');
  if (layout === 'overlay') overlay.classList.add('card-style-overlay');
  if (layout === 'pill') overlay.classList.add('card-style-pill');
  if (layout === 'glass') overlay.classList.add('card-style-glass');
}

function openQuotePanel() {
  const currentQuote = document.getElementById('posterQuoteText')?.innerText || '';
  document.getElementById('quoteInput').value = currentQuote;
  togglePanel('quoteEditPanel');
}

function savePosterQuote() {
  const val = document.getElementById('quoteInput').value.trim();
  const box = document.getElementById('posterQuoteBox');
  const textEl = document.getElementById('posterQuoteText');
  if (val) {
    textEl.innerText = val;
    box.classList.remove('hidden');
  } else {
    box.classList.add('hidden');
  }
  document.getElementById('quoteEditPanel')?.classList.add('hidden');
}

function removePosterQuote() {
  document.getElementById('posterQuoteText').innerText = '';
  document.getElementById('posterQuoteBox')?.classList.add('hidden');
  document.getElementById('quoteEditPanel')?.classList.add('hidden');
}

function renderSocials() {
  const socialsContainer = document.getElementById('socialsContainer');
  const mainSection = document.querySelector('#profileOverlay .social-media-section');
  if (!mainSection) return;

  const anyVisible = user.socials.insta.visible || user.socials.twitter.visible || user.socials.fb.visible;
  if (!user.socials.visible || !anyVisible) {
    mainSection.classList.add('hidden');
    mainSection.style.display = 'none';
  } else {
    mainSection.classList.remove('hidden');
    mainSection.style.display = '';
  }

  let itemsHTML = `<div class="social-inner-block flex flex-col gap-0.5 text-[9px] font-medium opacity-90">`;
  [
    { icon: 'fab fa-instagram', data: user.socials?.insta },
    { icon: 'fab fa-twitter', data: user.socials?.twitter },
    { icon: 'fab fa-facebook-f', data: user.socials?.fb }
  ].forEach(p => {
    if (!p.data?.visible) return;
    itemsHTML += p.data.val
      ? `<div class="info-row"><i class="${p.icon} fw-icon"></i> <span>${escapeAttr(p.data.val)}</span></div>`
      : `<div class="info-row"><i class="${p.icon} opacity-60 fw-icon"></i></div>`;
  });
  itemsHTML += `</div>`;
  socialsContainer.innerHTML = itemsHTML;
}

function editSocials() {
  document.getElementById('editInstaInput').value = user.socials?.insta?.val || '';
  document.getElementById('editTwitterInput').value = user.socials?.twitter?.val || '';
  document.getElementById('editFbInput').value = user.socials?.fb?.val || '';
  updateToggleButton('editorSocialsToggle', user.socials.visible);
  updateToggleButton('btn-insta', user.socials.insta.visible);
  updateToggleButton('btn-twitter', user.socials.twitter.visible);
  updateToggleButton('btn-fb', user.socials.fb.visible);

  ['fontListPanel', 'alignmentPanel', 'adjustmentsPanel', 'proStylePanel', 'quoteEditPanel', 'qualityPopup', 'textEditPanel', 'bannerPanel'].forEach(p => document.getElementById(p)?.classList.add('hidden'));
  document.getElementById('socialsEditPanel')?.classList.remove('hidden');
}

function updateToggleButton(btnId, isVisible) {
  const btn = document.getElementById(btnId);
  if (!btn) return;
  const icon = btn.querySelector('i');
  if (isVisible) {
    icon.className = 'fas fa-eye';
    btn.classList.remove('text-red-400', 'border-red-100', 'bg-red-50');
    if (btnId !== 'editorSocialsToggle') btn.classList.add('text-emerald-400');
  } else {
    icon.className = 'fas fa-eye-slash';
    if (btnId !== 'editorSocialsToggle') {
      btn.classList.add('text-red-400', 'border-red-100', 'bg-red-50');
      btn.classList.remove('text-emerald-400');
    }
  }
}

function toggleEditorSocials() {
  user.socials.visible = !user.socials.visible;
  updateToggleButton('editorSocialsToggle', user.socials.visible);
  renderSocials();
}

function toggleEditorPlatform(platform) {
  user.socials[platform].visible = !user.socials[platform].visible;
  updateToggleButton(`btn-${platform}`, user.socials[platform].visible);
  renderSocials();
}

function saveSocials() {
  user.socials.insta.val = document.getElementById('editInstaInput').value;
  user.socials.twitter.val = document.getElementById('editTwitterInput').value;
  user.socials.fb.val = document.getElementById('editFbInput').value;
  localStorage.setItem('aestheticUser', JSON.stringify(user));
  renderSocials();
  document.getElementById('socialsEditPanel')?.classList.add('hidden');
}

function closeModal() {
  if (window.history.state?.editorOpen) window.history.back();
  else hideModalUI();
}

function togglePanel(id) {
  const panel = document.getElementById(id);
  const panels = ['fontListPanel', 'alignmentPanel', 'adjustmentsPanel', 'proStylePanel', 'quoteEditPanel', 'qualityPopup', 'textEditPanel', 'socialsEditPanel', 'bannerPanel'];
  if (panel && panel.classList.contains('hidden')) {
    panels.forEach(p => document.getElementById(p)?.classList.add('hidden'));
    panel.classList.remove('hidden');
  } else {
    panel?.classList.add('hidden');
  }
}

function selectFont(fontClass) {
  const target = document.querySelector('#modal .profile-text');
  if (!target) return;
  target.classList.remove('font-poppins', 'font-playfair', 'font-meow-script', 'font-pacifico', 'font-quicksand');
  target.style.fontFamily = '';
  target.classList.add(fontClass);
  setTimeout(adjustNameSize, 50);
}

async function selectCustomFont(family) {
  const target = document.querySelector('#modal .profile-text');
  if (!target || !family) return;
  target.classList.remove('font-poppins', 'font-playfair', 'font-meow-script', 'font-pacifico', 'font-quicksand');
  target.style.fontFamily = `"${family}", 'Quicksand', sans-serif`;
  try { await document.fonts.load(`16px "${family}"`, 'नमस्ते Aa'); } catch (e) {}
  setTimeout(adjustNameSize, 50);
}

async function capturePoster(el, options) {
  try { if (document.fonts?.ready) await document.fonts.ready; } catch (e) {}
  await window.loadLib('html2canvas');
  const restoreBanner = window.__bannerHiRes?.(el) || (() => {});
  try { return await window.html2canvas(el, options); } finally { restoreBanner(); }
}

function setTheme(alignment) {
  const overlay = document.getElementById('profileOverlay');
  overlay.classList.remove('theme-left', 'theme-right', 'theme-center');
  overlay.classList.add('theme-' + alignment);
  setTimeout(adjustNameSize, 50);
}

function updateProfileSize(val) {
  const pic = document.getElementById('modalProfilePic');
  pic.style.width = val + 'px';
  pic.style.height = val + 'px';
  document.getElementById('sizeValueDisplay').innerText = val + 'px';
}

function updateCardOpacity(val) {
  currentOpacity = val / 100;
  document.getElementById('opacityValueDisplay').innerText = val + '%';
  const overlay = document.getElementById('profileOverlay');
  overlay.style.background = `linear-gradient(to top, rgba(0,0,0,${currentOpacity}), rgba(0,0,0,${currentOpacity * 0.6})), url('${profileBackgrounds[currentBgIndex]}')`;
  overlay.style.backgroundSize = 'cover';
  overlay.style.backgroundPosition = 'center';
}

function changeProfileShape() {
  currentShapeIndex = (currentShapeIndex + 1) % profileShapes.length;
  const pic = document.getElementById('modalProfilePic');
  pic.classList.remove('rounded-full', 'rounded-none', 'rounded-2xl');
  pic.classList.add(profileShapes[currentShapeIndex]);
}

function applyFilter() {
  currentFilterIndex = (currentFilterIndex + 1) % filters.length;
  document.getElementById('modalImage').style.filter = filters[currentFilterIndex];
}

function changeProfileBackground() {
  currentBgIndex = (currentBgIndex + 1) % profileBackgrounds.length;
  const overlay = document.getElementById('profileOverlay');
  overlay.style.background = `linear-gradient(to top, rgba(0,0,0,${currentOpacity}), rgba(0,0,0,${currentOpacity * 0.6})), url('${profileBackgrounds[currentBgIndex]}')`;
  overlay.style.backgroundSize = 'cover';
  overlay.style.backgroundPosition = 'center';
}

async function downloadPoster(scale, btn) {
  if (window.blockProDesign()) return;
  const originalText = btn.innerHTML;
  const originalClass = btn.className;
  btn.innerHTML = '<i class="fas fa-spinner animate-spin"></i> Saving...';
  btn.classList.add('opacity-75', 'cursor-wait');
  btn.disabled = true;

  try {
    const canvas = await capturePoster(document.getElementById('captureArea'), {
      scale, useCORS: true, allowTaint: false, backgroundColor: null,
      onclone: (clonedDoc) => {
        clonedDoc.querySelectorAll('.capture-hide').forEach(el => el.style.display = 'none');
        const captureDiv = clonedDoc.getElementById('captureArea');
        if (captureDiv) { captureDiv.style.border = 'none'; captureDiv.style.boxShadow = 'none'; captureDiv.style.borderRadius = '0'; }
      }
    });
    const link = document.createElement('a');
    link.download = `postbnao-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png', 1.0);
    link.click();

    btn.innerHTML = '<i class="fas fa-check"></i> Saved!';
    setTimeout(() => {
      togglePanel('qualityPopup');
      btn.innerHTML = originalText;
      btn.className = originalClass;
      btn.disabled = false;
    }, 1000);
  } catch (err) {
    btn.innerHTML = '<i class="fas fa-times"></i> Error';
    setTimeout(() => { btn.innerHTML = originalText; btn.className = originalClass; btn.disabled = false; }, 2000);
  }
}

function editProfileText(id) {
  activeEditId = id;
  const input = document.getElementById('textEditInput');
  input.value = document.getElementById(id).innerText;
  document.getElementById('textEditPanel').classList.remove('hidden');
  input.focus();
}

function saveProfileText() {
  if (activeEditId) document.getElementById(activeEditId).innerText = document.getElementById('textEditInput').value;
  document.getElementById('textEditPanel').classList.add('hidden');
  if (activeEditId === 'modalProfileName') adjustNameSize();
}

function showDownloadOptions() { togglePanel('qualityPopup'); }

Object.assign(window, {
  initManualCrop, saveUserSetup, closeModal, togglePanel,
  selectFont, setTheme, updateProfileSize, updateCardOpacity, editProfileText,
  editSocials, saveProfileText, toggleEditorSocials, toggleEditorPlatform, saveSocials,
  cancelCrop, performCrop, showDownloadOptions, sharePoster, changeProfileShape,
  applyFilter, changeProfileBackground, downloadPoster, openEditor,
  shareFeedItem, downloadFeedItem, filterCategory, toggleFavorite,
  setTextColor, setPhotoRing, setCardLayout, openQuotePanel, savePosterQuote, removePosterQuote,
  isProUser, requirePro, loginWithGoogle, logoutGoogle, openPricingModal,
  closePricingModal, selectPlan, startRazorpayPayment, startTrialOffer, cancelAutoPay, closeOfferPopup, toggleWatermark, shareReferralOnWhatsApp,
  triggerPendingShare, closeShareReadyModal, closeUserSetupModal,
  selectCustomFont, cycleFeedStyle, openCategorySheet, closeCategorySheet, pickCategoryFromSheet
});

document.addEventListener('DOMContentLoaded', () => {
  const params = new URLSearchParams(window.location.search);
  const cat = params.get('cat');
  const wantPricing = params.get('openPricing') === 'true';
  if (!cat && !wantPricing) return;
  setTimeout(() => {
    if (cat) filterCategory(cat);
    if (wantPricing) openPricingModal();
    window.history.replaceState({}, document.title, window.location.pathname);
  }, 350);
});

// Niche scroll karne par header hide, upar scroll karne par show
document.addEventListener('DOMContentLoaded', () => {
  const mainEl = document.getElementById('mainContent');
  if (!mainEl) return;
  let lastY = 0;
  let ticking = false;

  mainEl.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = mainEl.scrollTop;
      const diff = y - lastY;
      const atBottom = y + mainEl.clientHeight >= mainEl.scrollHeight - 15;

      if (y <= 35) {
        document.body.classList.remove('header-hidden');
        lastY = y;
      } else if (diff > 10 && y > 60) {
        document.body.classList.add('header-hidden');
        lastY = y;
      } else if (diff < -10 && !atBottom) {
        document.body.classList.remove('header-hidden');
        lastY = y;
      }
      ticking = false;
    });
  }, { passive: true });
});
