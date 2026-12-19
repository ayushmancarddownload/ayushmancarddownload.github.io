// ============================================================
// 1. SUPABASE CONFIGURATION (Apna real URL & Key yahan dalein)
// ============================================================
const SUPABASE_URL = "https://kdctpbmwqfmfrmtfvzqq.supabase.co"; // ⚠️ Apna real URL dalein
const SUPABASE_ANON_KEY = "sb_publishable_h1jrG1-_bvFzh5gAO1BLYw_X7FZl9c6";                // ⚠️ Apni real anon key dalein

let sbClient = null;
let currentAuthUser = null;
let isUserProActive = false;

// Page open hote hi LocalStorage se cached status read karo (Taaki instant unlock rahe)
try {
  const cachedUser = JSON.parse(localStorage.getItem('aestheticUser') || '{}');
  if (cachedUser.isPro) {
    isUserProActive = true;
  }
} catch (e) {}

// ============================================================
// 2. SUPABASE INITIALIZATION & SESSION SYNC
// ============================================================
async function initSupabaseAuthSync() {
  if (!window.supabase) {
    console.warn("Supabase SDK load nahi hua");
    return;
  }

  // Supabase client banayein
  sbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  window.supabaseClient = sbClient;

  // 1. Pehle se login session check karein
  try {
    const { data: { session } } = await sbClient.auth.getSession();
    await handleSessionUpdate(session);
  } catch (err) {
    console.error("Session fetch error:", err);
  }

  // 2. Live Auth State Listener (Login/Logout detect karne ke liye)
  sbClient.auth.onAuthStateChange(async (_event, session) => {
    await handleSessionUpdate(session);
  });
}

// Session aane par Pro status check aur UI update karne wala function
async function handleSessionUpdate(session) {
  currentAuthUser = session?.user || null;

  if (currentAuthUser) {
    // A. Pricing Modal me 'Google Login' card ko 'Logged In View' me badlo
    updateAuthUIInPricingModal(currentAuthUser);

    // B. Supabase 'subscriptions' table se check karo ki Pro active hai ya nahi
    try {
      const { data: sub, error } = await sbClient
        .from('subscriptions')
        .select('plan, pro_until')
        .eq('user_id', currentAuthUser.id)
        .maybeSingle();

      const now = Date.now();
      const proUntilMs = Number(sub?.pro_until || 0);

      if (proUntilMs > now) {
        // === USER PRO HAI ===
        isUserProActive = true;
        saveProStatusToLocal(true);
        applyProUI(true, proUntilMs);
      } else {
        // === USER FREE HAI YA EXPIRE HO GAYA ===
        isUserProActive = false;
        saveProStatusToLocal(false);
        applyProUI(false, 0);
      }
    } catch (err) {
      console.error("Subscription check error:", err);
    }
  } else {
    // User login nahi hai
    isUserProActive = false;
    saveProStatusToLocal(false);
    updateAuthUIInPricingModal(null);
    applyProUI(false, 0);
  }
}

// LocalStorage me Pro flag save karein taki page reload pe instant chale
function saveProStatusToLocal(isPro) {
  try {
    const localUser = JSON.parse(localStorage.getItem('aestheticUser') || '{}');
    localUser.isPro = isPro;
    localStorage.setItem('aestheticUser', JSON.stringify(localUser));
  } catch (e) {}
}

// ============================================================
// 3. UI UPDATES (Navbar, Modal aur Watermark)
// ============================================================
function updateAuthUIInPricingModal(user) {
  const loggedOutView = document.getElementById('loggedOutView');
  const loggedInView = document.getElementById('loggedInView');
  const emailEl = document.getElementById('authUserEmail');
  const avatarEl = document.getElementById('authUserAvatar');

  if (user) {
    if (loggedOutView) loggedOutView.classList.add('hidden');
    if (loggedInView) loggedInView.classList.remove('hidden');
    if (emailEl) emailEl.innerText = user.email || 'Google User';
    if (avatarEl) {
      avatarEl.src = user.user_metadata?.avatar_url || user.user_metadata?.picture || 'https://api.dicebear.com/7.x/avataaars/svg?seed=' + user.id;
    }
  } else {
    if (loggedOutView) loggedOutView.classList.remove('hidden');
    if (loggedInView) loggedInView.classList.add('hidden');
  }
}

function applyProUI(isPro, proUntilMs) {
  // 1. Navbar me "Get Pro" button ko "PRO PASS 👑" me badlo
  const navProBadge = document.getElementById('navProBadge');
  const navProText = document.getElementById('navProText');
  const authPlanStatus = document.getElementById('authPlanStatus');
  const watermarkEl = document.getElementById('editorWatermark');

  if (isPro) {
    if (navProText) navProText.innerText = "PRO PASS 👑";
    if (navProBadge) {
      navProBadge.className = "bg-gradient-to-r from-amber-500 to-rose-500 text-white px-3 py-1.5 rounded-full text-[11px] font-bold shadow-sm flex items-center gap-1";
    }
    if (authPlanStatus) {
      const daysLeft = Math.ceil((proUntilMs - Date.now()) / (1000 * 60 * 60 * 24));
      authPlanStatus.innerText = `Pro Active (${daysLeft} din)`;
      authPlanStatus.className = "text-[10px] font-bold text-emerald-600";
    }
    // Watermark hide kar do
    if (watermarkEl) watermarkEl.classList.add('hidden');
  } else {
    if (navProText) navProText.innerText = "Get Pro";
    if (authPlanStatus) {
      authPlanStatus.innerText = "Free Plan";
      authPlanStatus.className = "text-[10px] font-bold text-amber-600";
    }
    if (watermarkEl) watermarkEl.classList.remove('hidden');
  }
}

// ============================================================
// 4. UPDATED requirePro() FUNCTION
// ============================================================
window.requirePro = async function(callback) {
  // 1. Agar state pehle se Pro hai toh turant allow karo
  if (isUserProActive) {
    if (typeof callback === 'function') callback();
    return;
  }

  // 2. Agar state me Pro nahi mila, toh confirm karne ke liye live check karo
  if (sbClient) {
    try {
      const { data: { session } } = await sbClient.auth.getSession();
      if (session?.user) {
        const { data: sub } = await sbClient
          .from('subscriptions')
          .select('pro_until')
          .eq('user_id', session.user.id)
          .maybeSingle();

        if (Number(sub?.pro_until || 0) > Date.now()) {
          isUserProActive = true;
          saveProStatusToLocal(true);
          applyProUI(true, Number(sub.pro_until));
          if (typeof callback === 'function') callback();
          return;
        }
      }
    } catch (e) {}
  }

  // 3. Agar abhi bhi Pro nahi hai, tabhi Pricing Modal dikhao
  if (typeof window.openPricingModal === 'function') {
    window.openPricingModal();
  } else {
    const modal = document.getElementById('pricingModal');
    if (modal) modal.classList.remove('hidden');
  }
};

// ============================================================
// 5. GOOGLE LOGIN & LOGOUT HANDLERS (Modal ke buttons ke liye)
// ============================================================
window.loginWithGoogle = async function() {
  if (!sbClient) return;
  await sbClient.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin + window.location.pathname
    }
  });
};

window.logoutGoogle = async function() {
  if (!sbClient) return;
  await sbClient.auth.signOut();
  localStorage.removeItem('aestheticUser');
  window.location.reload();
};

// DOM Load hote hi Auth sync chalao
document.addEventListener('DOMContentLoaded', () => {
  initSupabaseAuthSync();
});
