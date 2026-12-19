// =====================================================================
// POSTY COMPLETE ENGINE (Photo + Niche Profile Patti + Pro Sync)
// =====================================================================
const SUPABASE_URL = "https://kdctpbmwqfmfrmtfvzqq.supabase.co"; 
const SUPABASE_ANON_KEY = "sb_publishable_h1jrG1-_bvFzh5gAO1BLYw_X7FZl9c6";

const DEFAULT_AVATAR = "https://api.dicebear.com/7.x/avataaars/svg?seed=Felix";

let sb = null;
let currentUser = null;
let isProUser = false;
let currentSelectedPlan = '90days';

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

document.addEventListener('DOMContentLoaded', async () => {
  loadLocalProfile();
  initSupabase();
  initGalleryAndUI();
  handlePaymentStatusParam();
});

// 1. Supabase Init
async function initSupabase() {
  if (!window.supabase) return;
  sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  window.supabaseClient = sb;

  try {
    const { data: { session } } = await sb.auth.getSession();
    await syncUserSession(session);
  } catch (e) {}

  sb.auth.onAuthStateChange(async (_event, session) => {
    await syncUserSession(session);
  });
}

// 2. Session Sync
async function syncUserSession(session) {
  currentUser = session?.user || null;

  if (currentUser) {
    document.getElementById('loggedOutView')?.classList.add('hidden');
    document.getElementById('loggedInView')?.classList.remove('hidden');
    
    const emailEl = document.getElementById('authUserEmail');
    if (emailEl) emailEl.innerText = currentUser.email;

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
    } catch (err) {}
  } else {
    document.getElementById('loggedOutView')?.classList.remove('hidden');
    document.getElementById('loggedInView')?.classList.add('hidden');
    isProUser = userState.isPro === true;
    updateProBadges(isProUser, 0);
  }
  saveLocalProfile();
  // Profile badalne par gallery refresh karo
  renderPosters(window._loadedPosters || []);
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

// 3. Gallery & Har Photo ke niche Profile Patti
function initGalleryAndUI() {
  const galleryEl = document.getElementById('gallery');
  document.getElementById('mainContent')?.classList.remove('hidden');
  document.getElementById('mainNav')?.classList.remove('hidden');
  document.getElementById('categoryBar')?.classList.remove('hidden');
  document.getElementById('loadingGallery')?.classList.add('hidden');

  let posters = [];
  try {
    posters = JSON.parse(galleryEl?.dataset?.posters || '[]');
  } catch (e) { posters = []; }
  window._loadedPosters = posters;

  const navUserPic = document.getElementById('navUserPic');
  if (navUserPic) navUserPic.src = userState.pic || DEFAULT_AVATAR;

  renderCategories(posters);
  renderPosters(posters);
}

function renderCategories(posters) {
  const bar = document.getElementById('categoryBar');
  if (!bar) return;
  const categories = ['All', ...new Set(posters.map(p => p.category || 'General'))];
  bar.innerHTML = categories.map(c => `
    <button onclick="filterCategory('${c}')" class="px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border border-emerald-100 bg-white text-emerald-700 hover:bg-emerald-50 transition">
      ${c}
    </button>
  `).join('');
}

// YAHAN PHOTO KE NICHE AAPKI ASLI PROFILE PATTI BANEGI
function renderPosters(posters) {
  const galleryEl = document.getElementById('gallery');
  if (!galleryEl) return;

  const soc = userState.socials || {};
  let socialsHtml = '';
  if (soc.visible) {
    if (soc.insta?.visible && soc.insta?.val) socialsHtml += `<span><i class="fab fa-instagram"></i> ${soc.insta.val}</span>`;
    if (soc.twitter?.visible && soc.twitter?.val) socialsHtml += `<span><i class="fab fa-twitter"></i> ${soc.twitter.val}</span>`;
    if (soc.fb?.visible && soc.fb?.val) socialsHtml += `<span><i class="fab fa-facebook-f"></i> ${soc.fb.val}</span>`;
  }

  galleryEl.innerHTML = posters.map((p, idx) => `
    <div class="gallery-item" data-category="${p.category || 'General'}">
      <div class="poster-capture-area shadow-2xl relative">
        <img src="${p.url || p.src}" class="main-img w-full block" crossorigin="anonymous" loading="${idx === 0 ? 'eager' : 'lazy'}" />
        
        <!-- YEH RHI PHOTO KE NICHE KI PROFILE PATTI -->
        <div class="poster-overlay-container theme-left" style="background: linear-gradient(to top, rgba(0,0,0,0.85), rgba(0,0,0,0.65));">
          <div class="profile-group">
            <div class="profile-pic-container relative">
              <img src="${userState.pic || DEFAULT_AVATAR}" class="w-14 h-14 rounded-full ring-2 ring-white shadow-xl object-cover" />
            </div>
            <div class="profile-text flex flex-col">
              <h3 class="modal-profile-name font-bold text-base drop-shadow-md text-white mb-0.5">${userState.name || 'Your Name'}</h3>
              <div class="details-block text-white/90">
                <div class="info-row">
                  <i class="fas fa-briefcase text-[10px]"></i>
                  <p class="text-[10px]">${userState.extra || 'Poster Artist'}</p>
                </div>
                <div class="info-row contact-wrapper">
                  <i class="fab fa-whatsapp text-xs text-emerald-400"></i>
                  <p class="text-[10px]">${userState.contact || '9876543210'}</p>
                </div>
              </div>
            </div>
          </div>

          <div class="social-media-section social-group text-white/80">
            <div class="social-inner-block flex flex-col gap-0.5 text-[9px] font-medium items-end">
              ${socialsHtml}
            </div>
          </div>
        </div>
      </div>

      <div class="poster-actions-area">
        <button onclick="openEditorModal('${p.url || p.src}')" class="flex-1 bg-gradient-to-r from-emerald-500 to-teal-500 text-white py-2.5 px-4 rounded-xl font-bold text-xs shadow-md active:scale-95 transition flex items-center justify-center gap-1.5">
          <i class="fas fa-edit"></i> Edit / Customize
        </button>
      </div>
    </div>
  `).join('');
}

window.filterCategory = function(cat) {
  document.querySelectorAll('.gallery-item').forEach(el => {
    el.classList.toggle('hidden', cat !== 'All' && el.dataset.category !== cat);
  });
};

// 4. Pro Check
window.requirePro = async function(callback) {
  if (isProUser || userState.isPro) {
    if (typeof callback === 'function') callback();
    return;
  }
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
  window.openPricingModal();
};

// 5. Editor Modal & Customizer
window.openEditorModal = function(imageSrc) {
  const modal = document.getElementById('modal');
  const modalImage = document.getElementById('modalImage');
  const floating = document.getElementById('floatingButtonsContainer');

  if (modalImage) modalImage.src = imageSrc;
  syncEditorWithUserState();

  modal?.classList.remove('hidden');
  floating?.classList.remove('hidden');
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
}

window.togglePanel = function(panelId) {
  document.getElementById(panelId)?.classList.toggle('hidden');
};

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
  if (area) area.className = area.className.replace(/font-\w+/g, '') + ' ' + fontClass;
  window.togglePanel('fontListPanel');
};

window.selectCustomFont = function(fontFamily) {
  const area = document.getElementById('captureArea');
  if (area) area.style.fontFamily = fontFamily;
  window.togglePanel('fontListPanel');
};

window.updateProfileSize = function(val) {
  const pic = document.getElementById('modalProfilePic');
  if (pic) { pic.style.width = val + 'px'; pic.style.height = val + 'px'; }
  const disp = document.getElementById('sizeValueDisplay');
  if (disp) disp.innerText = val + 'px';
};

window.updateCardOpacity = function(val) {
  const overlay = document.getElementById('profileOverlay');
  if (overlay) overlay.style.background = `linear-gradient(to top, rgba(0,0,0,${val/100}), rgba(0,0,0,${(val/100)*0.75}))`;
  const disp = document.getElementById('opacityValueDisplay');
  if (disp) disp.innerText = val + '%';
};

window.editProfileText = function(targetId) {
  const val = prompt("Naya text likhein:", document.getElementById(targetId)?.innerText);
  if (val !== null && val.trim()) {
    const el = document.getElementById(targetId);
    if (el) el.innerText = val.trim();
    if (targetId === 'modalProfileName') userState.name = val.trim();
    if (targetId === 'modalProfileExtra') userState.extra = val.trim();
    if (targetId === 'modalProfileContact') userState.contact = val.trim();
    saveLocalProfile();
    renderPosters(window._loadedPosters || []);
  }
};

window.openQuotePanel = function() { window.togglePanel('quoteEditPanel'); };
window.savePosterQuote = function() {
  const text = document.getElementById('quoteInput')?.value;
  const box = document.getElementById('posterQuoteBox');
  const p = document.getElementById('posterQuoteText');
  if (text && box && p) { p.innerText = text; box.classList.remove('hidden'); }
  window.togglePanel('quoteEditPanel');
};
window.removePosterQuote = function() {
  document.getElementById('posterQuoteBox')?.classList.add('hidden');
  window.togglePanel('quoteEditPanel');
};

window.toggleWatermark = function() {
  document.getElementById('editorWatermark')?.classList.toggle('hidden');
};

// 6. Download & Share
window.showDownloadOptions = function() { window.togglePanel('qualityPopup'); };
window.downloadPoster = async function(scale = 2, btn) {
  if (btn) btn.disabled = true;
  const capture = document.getElementById('captureArea');
  if (!capture || !window.html2canvas) return;

  if (isProUser || userState.isPro) {
    document.getElementById('editorWatermark')?.classList.add('hidden');
  }

  try {
    const canvas = await window.html2canvas(capture, { scale: scale, useCORS: true, backgroundColor: null });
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
      const file = new File([blob], 'poster.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: 'Poster' }).catch(() => {});
      } else {
        window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent('Check out my poster: postbnao.com')}`, '_blank');
      }
    });
  } catch (err) {
    alert("Share error: " + err.message);
  } finally {
    if (btn) btn.disabled = false;
  }
};

// 7. Modals & Payments
window.openPricingModal = function() { document.getElementById('pricingModal')?.classList.remove('hidden'); };
window.closePricingModal = function() { document.getElementById('pricingModal')?.classList.add('hidden'); };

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
    alert("Pehle Google se login karein!");
    window.location.href = '/login?next=/';
    return;
  }
  const phone = document.getElementById('payPhoneInput')?.value.trim();
  if (!phone || !/^[6-9]\d{9}$/.test(phone)) {
    document.getElementById('payPhoneError')?.classList.remove('hidden');
    return;
  }
  const payBtn = document.getElementById('payNowBtn');
  payBtn.disabled = true;
  payBtn.innerHTML = `<i class="fas fa-spinner animate-spin"></i> Connecting...`;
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
      throw new Error(data?.message || "Failed");
    }
  } catch (err) {
    alert("Payment Error: " + err.message);
  } finally {
    payBtn.disabled = false;
    payBtn.innerHTML = `Instant Buy`;
  }
};

function handlePaymentStatusParam() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('payment_status') === 'Credit') {
    alert("🎉 Pro Pass Active ho gaya hai!");
    history.replaceState({}, document.title, window.location.pathname);
  }
}

window.loginWithGoogle = async function() {
  window.location.href = '/login?next=/';
};

window.logoutGoogle = async function() {
  if (sb) await sb.auth.signOut();
  localStorage.removeItem('aestheticUser');
  window.location.reload();
};

function loadLocalProfile() {
  const saved = localStorage.getItem('aestheticUser');
  if (saved) {
    try { userState = { ...userState, ...JSON.parse(saved) }; } catch (e) {}
  }
  isProUser = userState.isPro === true;
}

function saveLocalProfile() {
  localStorage.setItem('aestheticUser', JSON.stringify(userState));
}

window.openCategorySheet = function() {
  document.getElementById('categorySheet')?.classList.remove('translate-y-full');
  document.getElementById('categorySheetBackdrop')?.classList.remove('opacity-0', 'pointer-events-none');
};
window.closeCategorySheet = function() {
  document.getElementById('categorySheet')?.classList.add('translate-y-full');
  document.getElementById('categorySheetBackdrop')?.classList.add('opacity-0', 'pointer-events-none');
};
