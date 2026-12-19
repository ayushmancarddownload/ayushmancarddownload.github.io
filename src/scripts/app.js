// =====================================================================
// POSTY COMPLETE CLIENT ENGINE (Gallery, Editor, Auth & Pro Sync)
// =====================================================================

// ⚠️ 1. SUPABASE CREDENTIALS (Apna real URL aur Anon Key yahan dalein)
const SUPABASE_URL = "https://kdctpbmwqfmfrmtfvzqq.supabase.co"; // Apna project URL check kar lein
const SUPABASE_ANON_KEY = "sb_publishable_h1jrG1-_bvFzh5gAO1BLYw_X7FZl9c6"; // Apni working anon key dalein

const DEFAULT_AVATAR = "https://api.dicebear.com/7.x/avataaars/svg?seed=Felix";

let sb = null;
let currentUser = null;
let isProUser = false;
let cropper = null;
let currentSelectedPlan = '90days';
let activeEditTarget = null;
let pendingShareBlob = null;

// User Profile State
let userState = {
  name: "Your Name",
  extra: "Poster Artist",
  contact: "9876543210",
  pic: DEFAULT_AVATAR,
  isPro: false,
  socials: {
    visible: true,
    insta: { val: "@insta", visible: true },
    twitter: { val: "@twitter", visible: true },
    fb: { val: "Facebook ID", visible: true }
  }
};

// =====================================================================
// INITIALIZATION ON DOM READY
// =====================================================================
document.addEventListener('DOMContentLoaded', async () => {
  loadLocalProfile();
  initSupabase();
  initGalleryAndUI();
  handlePaymentStatusParam();
});

// 1. Supabase Initialization & Realtime Auth Sync
async function initSupabase() {
  if (!window.supabase) return;
  sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  window.supabaseClient = sb;

  try {
    const { data: { session } } = await sb.auth.getSession();
    await syncUserSession(session);
  } catch (e) {
    console.warn("Session check error:", e);
  }

  sb.auth.onAuthStateChange(async (_event, session) => {
    await syncUserSession(session);
  });
}

// 2. Profile aur Pro Status Sync
async function syncUserSession(session) {
  currentUser = session?.user || null;

  if (currentUser) {
    // Pricing modal view update
    document.getElementById('loggedOutView')?.classList.add('hidden');
    document.getElementById('loggedInView')?.classList.remove('hidden');
    
    const emailEl = document.getElementById('authUserEmail');
    if (emailEl) emailEl.innerText = currentUser.email;

    const avatarEl = document.getElementById('authUserAvatar');
    if (avatarEl) {
      avatarEl.src = currentUser.user_metadata?.avatar_url || currentUser.user_metadata?.picture || DEFAULT_AVATAR;
    }

    // Supabase subscriptions table se check karo
    try {
      const { data: sub } = await sb
        .from('subscriptions')
        .select('pro_until, plan')
        .eq('user_id', currentUser.id)
        .maybeSingle();

      const proMs = Number(sub?.pro_until || 0);
      if (proMs > Date.now()) {
        isProUser = true;
        userState.isPro = true;
        updateProBadges(true, proMs);
      } else {
        isProUser = false;
        userState.isPro = false;
        updateProBadges(false, 0);
      }
    } catch (err) {
      console.warn("Sub query err:", err);
    }
  } else {
    document.getElementById('loggedOutView')?.classList.remove('hidden');
    document.getElementById('loggedInView')?.classList.add('hidden');
    isProUser = userState.isPro === true;
    updateProBadges(isProUser, 0);
  }

  saveLocalProfile();
}

function updateProBadges(isPro, proUntilMs) {
  const badge = document.getElementById('navProBadge');
  const text = document.getElementById('navProText');
  const planStatus = document.getElementById('authPlanStatus');
  const watermark = document.getElementById('editorWatermark');

  if (isPro) {
    if (text) text.innerText = "PRO PASS 👑";
    if (badge) badge.className = "bg-gradient-to-r from-amber-500 to-rose-500 text-white px-3 py-1.5 rounded-full text-[11px] font-bold shadow-sm flex items-center gap-1";
    if (planStatus) {
      const days = Math.ceil((proUntilMs - Date.now()) / (1000 * 60 * 60 * 24));
      planStatus.innerText = days > 0 ? `Pro Active (${days} din)` : "Pro Pass Active 👑";
      planStatus.className = "text-[10px] font-bold text-emerald-600";
    }
    if (watermark) watermark.classList.add('hidden');
  } else {
    if (text) text.innerText = "Get Pro";
    if (planStatus) {
      planStatus.innerText = "Free Plan";
      planStatus.className = "text-[10px] font-bold text-amber-600";
    }
    if (watermark) watermark.classList.remove('hidden');
  }
}

// =====================================================================
// GALLERY, UN-HIDE SCREEN & FEED RENDERING
// =====================================================================
function initGalleryAndUI() {
  const galleryEl = document.getElementById('gallery');
  const mainContent = document.getElementById('mainContent');
  const mainNav = document.getElementById('mainNav');
  const categoryBar = document.getElementById('categoryBar');
  const loading = document.getElementById('loadingGallery');

  // Screen un-hide karo taaki blank screen na dikhe
  if (mainContent) mainContent.classList.remove('hidden');
  if (mainNav) mainNav.classList.remove('hidden');
  if (categoryBar) categoryBar.classList.remove('hidden');
  if (loading) loading.classList.add('hidden');

  let posters = [];
  try {
    posters = JSON.parse(galleryEl?.dataset?.posters || '[]');
  } catch (e) {
    posters = [];
  }

  // Update Nav user pic
  const navUserPic = document.getElementById('navUserPic');
  if (navUserPic) navUserPic.src = userState.pic || DEFAULT_AVATAR;

  // Render Category Pills
  renderCategories(posters);

  // Render Poster Items
  renderPosters(posters);
}

function renderCategories(posters) {
  const bar = document.getElementById('categoryBar');
  const cloud = document.getElementById('categoryCloud');
  if (!bar) return;

  const categories = ['All', ...new Set(posters.map(p => p.category || 'General'))];
  
  bar.innerHTML = categories.map(c => `
    <button onclick="filterCategory('${c}')" class="px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border border-emerald-100 bg-white text-emerald-700 hover:bg-emerald-50 transition">
      ${c}
    </button>
  `).join('');

  if (cloud) {
    cloud.innerHTML = categories.map(c => `
      <button onclick="filterCategory('${c}'); closeCategorySheet();" class="px-4 py-2 bg-emerald-50 text-emerald-700 rounded-2xl text-xs font-bold border border-emerald-100">
        ${c}
      </button>
    `).join('');
  }
}

function renderPosters(posters) {
  const galleryEl = document.getElementById('gallery');
  if (!galleryEl) return;

  if (posters.length === 0) {
    galleryEl.innerHTML = `<div class="p-10 text-center text-sm text-emerald-600 font-bold">Koi poster nahi mila. Apne posters add karein.</div>`;
    return;
  }

  galleryEl.innerHTML = posters.map((p, idx) => `
    <div class="gallery-item" data-category="${p.category || 'General'}">
      <div class="poster-capture-area shadow-2xl">
        <img src="${p.url || p.src}" class="main-img w-full" crossorigin="anonymous" loading="${idx === 0 ? 'eager' : 'lazy'}" />
      </div>
      <div class="poster-actions-area">
        <button onclick="openEditorModal('${p.url || p.src}')" class="flex-1 bg-gradient-to-r from-emerald-500 to-teal-500 text-white py-2.5 px-4 rounded-xl font-bold text-xs shadow-md active:scale-95 transition flex items-center justify-center gap-1.5">
          <i class="fas fa-edit"></i> Edit / Download
        </button>
      </div>
    </div>
  `).join('');
}

window.filterCategory = function(cat) {
  const items = document.querySelectorAll('.gallery-item');
  items.forEach(el => {
    if (cat === 'All' || el.dataset.category === cat) {
      el.classList.remove('hidden');
    } else {
      el.classList.add('hidden');
    }
  });
};

// =====================================================================
// PRO PROTECTION GATEWAY (requirePro)
// =====================================================================
window.requirePro = async function(callback) {
  // 1. Agar Pro active hai toh bina roke chalao
  if (isProUser || userState.isPro) {
    if (typeof callback === 'function') callback();
    return;
  }

  // 2. Agar state false thi toh ek baar Supabase se verify kar lo
  if (sb) {
    const { data: { session } } = await sb.auth.getSession();
    if (session?.user) {
      const { data: sub } = await sb.from('subscriptions').select('pro_until').eq('user_id', session.user.id).maybeSingle();
      if (Number(sub?.pro_until || 0) > Date.now()) {
        isProUser = true;
        userState.isPro = true;
        saveLocalProfile();
        updateProBadges(true, Number(sub.pro_until));
        if (typeof callback === 'function') callback();
        return;
      }
    }
  }

  // 3. User Pro nahi hai, Pricing Modal kholo
  window.openPricingModal();
};

// =====================================================================
// EDITOR MODAL LOGIC (Canvas, Customization, Fonts & Frames)
// =====================================================================
window.openEditorModal = function(imageSrc) {
  const modal = document.getElementById('modal');
  const modalImage = document.getElementById('modalImage');
  const floating = document.getElementById('floatingButtonsContainer');

  if (modalImage) modalImage.src = imageSrc;
  syncEditorWithUserState();

  if (modal) modal.classList.remove('hidden');
  if (floating) floating.classList.remove('hidden');
};

window.closeModal = function() {
  document.getElementById('modal')?.classList.add('hidden');
  document.getElementById('floatingButtonsContainer')?.classList.add('hidden');
};

function syncEditorWithUserState() {
  const nameEl = document.getElementById('modalProfileName');
  const extraEl = document.getElementById('modalProfileExtra');
  const contactEl = document.getElementById('modalProfileContact');
  const picEl = document.getElementById('modalProfilePic');

  if (nameEl) nameEl.innerText = userState.name || "Your Name";
  if (extraEl) extraEl.innerText = userState.extra || "Poster Artist";
  if (contactEl) contactEl.innerText = userState.contact || "9876543210";
  if (picEl) picEl.src = userState.pic || DEFAULT_AVATAR;

  renderEditorSocials();
}

function renderEditorSocials() {
  const container = document.getElementById('socialsContainer');
  if (!container) return;

  const soc = userState.socials || {};
  if (!soc.visible) {
    container.innerHTML = '';
    return;
  }

  let html = '';
  if (soc.insta?.visible && soc.insta?.val) html += `<span><i class="fab fa-instagram"></i> ${soc.insta.val}</span>`;
  if (soc.twitter?.visible && soc.twitter?.val) html += `<span><i class="fab fa-twitter"></i> ${soc.twitter.val}</span>`;
  if (soc.fb?.visible && soc.fb?.val) html += `<span><i class="fab fa-facebook-f"></i> ${soc.fb.val}</span>`;
  container.innerHTML = html;
}

// Panel Toggles
window.togglePanel = function(panelId) {
  const p = document.getElementById(panelId);
  if (!p) return;
  p.classList.toggle('hidden');
};

// Styling functions
window.setTextColor = function(c) {
  const name = document.getElementById('modalProfileName');
  const extra = document.getElementById('modalProfileExtra');
  if (name) name.style.color = c;
  if (extra) extra.style.color = c;
};

window.setPhotoRing = function(ringClass) {
  const img = document.getElementById('modalProfilePic');
  if (!img) return;
  img.className = img.className.replace(/ring-\w+/g, '') + ' ' + ringClass;
};

window.setCardLayout = function(layout) {
  const overlay = document.getElementById('profileOverlay');
  if (!overlay) return;
  overlay.className = overlay.className.replace(/card-style-\w+/g, '');
  if (layout !== 'classic') overlay.classList.add(`card-style-${layout}`);
};

window.setTheme = function(align) {
  const overlay = document.getElementById('profileOverlay');
  if (!overlay) return;
  overlay.className = overlay.className.replace(/theme-\w+/g, '') + ` theme-${align}`;
};

window.selectFont = function(fontClass) {
  const area = document.getElementById('captureArea');
  if (area) {
    area.className = area.className.replace(/font-\w+/g, '') + ' ' + fontClass;
  }
  window.togglePanel('fontListPanel');
};

window.selectCustomFont = function(fontFamily) {
  const area = document.getElementById('captureArea');
  if (area) area.style.fontFamily = fontFamily;
  window.togglePanel('fontListPanel');
};

window.updateProfileSize = function(val) {
  const pic = document.getElementById('modalProfilePic');
  if (pic) {
    pic.style.width = val + 'px';
    pic.style.height = val + 'px';
  }
  const disp = document.getElementById('sizeValueDisplay');
  if (disp) disp.innerText = val + 'px';
};

window.updateCardOpacity = function(val) {
  const overlay = document.getElementById('profileOverlay');
  if (overlay) {
    overlay.style.background = `linear-gradient(to top, rgba(0,0,0,${val/100}), rgba(0,0,0,${(val/100)*0.75}))`;
  }
  const disp = document.getElementById('opacityValueDisplay');
  if (disp) disp.innerText = val + '%';
};

// =====================================================================
// TEXT & QUOTE EDITORS
// =====================================================================
window.editProfileText = function(targetId) {
  activeEditTarget = targetId;
  const panel = document.getElementById('textEditPanel');
  const input = document.getElementById('textEditInput');
  const target = document.getElementById(targetId);

  if (panel && input && target) {
    input.value = target.innerText;
    panel.classList.remove('hidden');
    input.focus();
  }
};

window.saveProfileText = function() {
  const input = document.getElementById('textEditInput');
  if (activeEditTarget && input) {
    const el = document.getElementById(activeEditTarget);
    if (el) el.innerText = input.value;

    if (activeEditTarget === 'modalProfileName') userState.name = input.value;
    if (activeEditTarget === 'modalProfileExtra') userState.extra = input.value;
    if (activeEditTarget === 'modalProfileContact') userState.contact = input.value;

    saveLocalProfile();
  }
  document.getElementById('textEditPanel')?.classList.add('hidden');
};

window.openQuotePanel = function() {
  window.togglePanel('quoteEditPanel');
};

window.savePosterQuote = function() {
  const text = document.getElementById('quoteInput')?.value;
  const box = document.getElementById('posterQuoteBox');
  const p = document.getElementById('posterQuoteText');
  if (text && box && p) {
    p.innerText = text;
    box.classList.remove('hidden');
  }
  window.togglePanel('quoteEditPanel');
};

window.removePosterQuote = function() {
  document.getElementById('posterQuoteBox')?.classList.add('hidden');
  window.togglePanel('quoteEditPanel');
};

window.toggleWatermark = function() {
  const wm = document.getElementById('editorWatermark');
  if (wm) wm.classList.toggle('hidden');
};

// =====================================================================
// DOWNLOAD & SHARE SYSTEM
// =====================================================================
window.showDownloadOptions = function() {
  window.togglePanel('qualityPopup');
};

window.downloadPoster = async function(scale = 2, btn) {
  if (btn) btn.disabled = true;
  const capture = document.getElementById('captureArea');
  if (!capture || !window.html2canvas) return;

  // Pro user ka watermark hide
  if (isProUser || userState.isPro) {
    document.getElementById('editorWatermark')?.classList.add('hidden');
  }

  try {
    const canvas = await window.html2canvas(capture, {
      scale: scale,
      useCORS: true,
      allowTaint: false,
      backgroundColor: null
    });

    const link = document.createElement('a');
    link.download = `Posty-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  } catch (err) {
    alert("Download error: " + err.message);
  } finally {
    if (btn) btn.disabled = false;
    document.getElementById('qualityPopup')?.classList.add('hidden');
  }
};

window.sharePoster = async function(btn) {
  if (btn) btn.disabled = true;
  const capture = document.getElementById('captureArea');
  if (!capture || !window.html2canvas) return;

  try {
    const canvas = await window.html2canvas(capture, { scale: 2, useCORS: true });
    canvas.toBlob((blob) => {
      pendingShareBlob = blob;
      document.getElementById('shareReadyModal')?.classList.remove('hidden');
    });
  } catch (err) {
    alert("Share error: " + err.message);
  } finally {
    if (btn) btn.disabled = false;
  }
};

window.triggerPendingShare = async function() {
  if (!pendingShareBlob) return;
  const file = new File([pendingShareBlob], 'poster.png', { type: 'image/png' });

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: 'Posty Poster',
        text: 'Maine ye sundar poster banaya hai!'
      });
    } catch (e) {}
  } else {
    // WhatsApp fallback
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent('Check out my poster made with postbnao.com')}`, '_blank');
  }
  window.closeShareReadyModal();
};

window.closeShareReadyModal = function() {
  document.getElementById('shareReadyModal')?.classList.add('hidden');
};

// =====================================================================
// PRICING MODAL & INSTAMOJO PAYMENT
// =====================================================================
window.openPricingModal = function() {
  document.getElementById('pricingModal')?.classList.remove('hidden');
};

window.closePricingModal = function() {
  document.getElementById('pricingModal')?.classList.add('hidden');
};

window.selectPlan = function(planKey) {
  currentSelectedPlan = planKey;
  const p30 = document.getElementById('plan-card-30days');
  const p90 = document.getElementById('plan-card-90days');
  const payText = document.getElementById('payBtnText');

  if (planKey === '30days') {
    p30?.classList.add('border-amber-500', 'bg-amber-50/60');
    p90?.classList.remove('border-amber-500', 'bg-amber-50/60');
    if (payText) payText.innerText = "Instant Buy: 30 Days Pass — ₹49";
  } else {
    p90?.classList.add('border-amber-500', 'bg-amber-50/60');
    p30?.classList.remove('border-amber-500', 'bg-amber-50/60');
    if (payText) payText.innerText = "Instant Buy: 90 Days Pass — ₹99";
  }
};

window.onPayPhoneInput = function(input) {
  const clean = input.value.replace(/\D/g, '').slice(0, 10);
  input.value = clean;
  const ok = document.getElementById('payPhoneOk');
  const err = document.getElementById('payPhoneError');
  const isValid = /^[6-9]\d{9}$/.test(clean);

  if (ok) ok.classList.toggle('hidden', !isValid);
  if (err && clean.length === 10) err.classList.toggle('hidden', isValid);
};

window.startInstamojoPayment = async function() {
  if (!currentUser) {
    alert("Kripya pehle Google se sign in karein taaki Pro Pass aapke account me save ho sake!");
    window.loginWithGoogle();
    return;
  }

  const phone = document.getElementById('payPhoneInput')?.value.trim();
  if (!phone || !/^[6-9]\d{9}$/.test(phone)) {
    document.getElementById('payPhoneError')?.classList.remove('hidden');
    return;
  }

  const payBtn = document.getElementById('payNowBtn');
  const oldText = payBtn.innerHTML;
  payBtn.disabled = true;
  payBtn.innerHTML = `<i class="fas fa-spinner animate-spin"></i> Connecting to Instamojo...`;

  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/create-instamojo-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        planId: currentSelectedPlan,
        phone: phone,
        userId: currentUser.id,
        email: currentUser.email,
        userName: userState.name
      })
    });

    const data = await res.json();
    if (data?.longurl) {
      window.location.href = data.longurl;
    } else {
      throw new Error(data?.message || "Payment request create nahi ho payi.");
    }
  } catch (err) {
    alert("Payment error: " + err.message);
  } finally {
    payBtn.disabled = false;
    payBtn.innerHTML = oldText;
  }
};

function handlePaymentStatusParam() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('payment_status') === 'Credit') {
    alert("🎉 Badhai ho! Aapka Posty Pro Pass activate ho gaya hai 👑!");
    history.replaceState({}, document.title, window.location.pathname);
  }
}

// =====================================================================
// AUTH & STORAGE HELPERS
// =====================================================================
window.loginWithGoogle = async function() {
  if (!sb) return;
  await sb.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin + window.location.pathname }
  });
};

window.logoutGoogle = async function() {
  if (!sb) return;
  await sb.auth.signOut();
  localStorage.removeItem('aestheticUser');
  window.location.reload();
};

function loadLocalProfile() {
  const saved = localStorage.getItem('aestheticUser');
  if (saved) {
    try {
      userState = { ...userState, ...JSON.parse(saved) };
    } catch (e) {}
  }
  isProUser = userState.isPro === true;
}

function saveLocalProfile() {
  localStorage.setItem('aestheticUser', JSON.stringify(userState));
}

// Category Bottom Sheet
window.openCategorySheet = function() {
  document.getElementById('categorySheet')?.classList.remove('translate-y-full');
  document.getElementById('categorySheetBackdrop')?.classList.remove('opacity-0', 'pointer-events-none');
};

window.closeCategorySheet = function() {
  document.getElementById('categorySheet')?.classList.add('translate-y-full');
  document.getElementById('categorySheetBackdrop')?.classList.add('opacity-0', 'pointer-events-none');
};
