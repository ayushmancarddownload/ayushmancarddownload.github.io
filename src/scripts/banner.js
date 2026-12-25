import { exportVideoPoster } from './videoExport.js';

// ==========================================
// 1. LIMITS & BANNER CONFIGURATIONS (EXPORTED)
// ==========================================
export const LAYOUTS = ['classic', 'curve', 'center', 'old', 'overlay', 'pill', 'glass'];
export const STYLES = ['normal', 'bold', 'stylish', 'modern', 'minimal'];
export const feedData = [];

export const BANNER_COLORS = [
  '#000000', '#d81b60', '#10b981', '#f59e0b',
  '#3b82f6', '#8b5cf6', '#ef4444', '#1f2937'
];

export const BANNER_FONTS = [
  { label: 'Poppins', class: 'font-poppins' },
  { label: 'Playfair', class: 'font-playfair' },
  { label: 'Meow Script', class: 'font-meow-script' },
  { label: 'Pacifico', class: 'font-pacifico' },
  { label: 'Quicksand', class: 'font-quicksand' }
];

// Current Banner State
export const currentBannerState = {
  layout: 'classic',
  style: 'normal',
  color: '#000000',
  font: 'font-poppins',
  bgImage: null,
  opacity: 0.8,
  profileSize: 80
};

// ==========================================
// 2. CORE PAINT & FEED FUNCTIONS (EXPORTED)
// ==========================================
export function paint() {
  const overlay = document.getElementById('profileOverlay');
  if (!overlay) return;

  // Layout classes handle karein
  overlay.classList.remove('theme-left', 'theme-center', 'theme-right', 'card-style-overlay', 'card-style-pill', 'card-style-glass');
  
  if (currentBannerState.layout === 'center') {
    overlay.classList.add('theme-center');
  } else if (currentBannerState.layout === 'right') {
    overlay.classList.add('theme-right');
  } else if (currentBannerState.layout === 'overlay') {
    overlay.classList.add('card-style-overlay');
  } else if (currentBannerState.layout === 'pill') {
    overlay.classList.add('card-style-pill');
  } else if (currentBannerState.layout === 'glass') {
    overlay.classList.add('card-style-glass');
  } else {
    overlay.classList.add('theme-left');
  }

  // Background and opacity update
  if (currentBannerState.bgImage) {
    overlay.style.backgroundImage = `url("${currentBannerState.bgImage}")`;
    overlay.style.backgroundColor = 'transparent';
  } else {
    overlay.style.backgroundImage = 'none';
    const hex = currentBannerState.color;
    const r = parseInt(hex.slice(1, 3), 16) || 0;
    const g = parseInt(hex.slice(3, 5), 16) || 0;
    const b = parseInt(hex.slice(5, 7), 16) || 0;
    overlay.style.backgroundColor = `rgba(${r}, ${g}, ${b}, ${currentBannerState.opacity})`;
  }
}

export function drawFeed() {
  paint();
}

// ==========================================
// 3. UI CONTROLS & PANEL EVENT HANDLERS
// ==========================================
export function initBannerPanel() {
  const panel = document.getElementById('bannerPanel');
  if (!panel) return;

  const layoutBox = panel.querySelector('[data-list="layout"]');
  const fontBox = panel.querySelector('[data-list="font"]');
  const styleBox = panel.querySelector('[data-list="style"]');
  const colorBox = panel.querySelector('[data-list="color"]');

  if (layoutBox) {
    layoutBox.innerHTML = LAYOUTS.map(l => 
      `<button onclick="setCardLayout('${l}')" class="py-1.5 px-2 text-[9px] font-bold uppercase rounded-lg border border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-50">${l}</button>`
    ).join('');
  }

  if (fontBox) {
    fontBox.innerHTML = BANNER_FONTS.map(f => 
      `<button onclick="selectFont('${f.class}')" class="py-1.5 px-2 text-[9px] font-bold rounded-lg border border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-50 ${f.class}">${f.label}</button>`
    ).join('');
  }

  if (styleBox) {
    styleBox.innerHTML = STYLES.map(s => 
      `<button onclick="setBannerStyle('${s}')" class="py-1.5 px-2 text-[9px] font-bold uppercase rounded-lg border border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-50">${s}</button>`
    ).join('');
  }

  if (colorBox) {
    colorBox.innerHTML = BANNER_COLORS.map(c => 
      `<button onclick="setBannerColor('${c}')" class="w-full h-6 rounded-md border border-gray-300 shadow-sm" style="background-color: ${c}"></button>`
    ).join('');
  }
}

// Window global helper functions
window.setCardLayout = function(layout) {
  currentBannerState.layout = layout;
  paint();
};

window.setBannerStyle = function(style) {
  currentBannerState.style = style;
  paint();
};

window.setBannerColor = function(color) {
  currentBannerState.color = color;
  currentBannerState.bgImage = null;
  paint();
};

window.selectFont = function(fontClass) {
  const profileText = document.querySelector('.profile-text');
  if (profileText) {
    BANNER_FONTS.forEach(f => profileText.classList.remove(f.class));
    profileText.classList.add(fontClass);
  }
};

window.setTheme = function(align) {
  currentBannerState.layout = align;
  paint();
};

window.setTextColor = function(color) {
  const overlay = document.getElementById('profileOverlay');
  if (overlay) overlay.style.color = color;
};

window.setPhotoRing = function(ringClass) {
  const pic = document.getElementById('modalProfilePic');
  if (pic) {
    pic.classList.remove('ring-white', 'ring-gold', 'ring-emerald', 'ring-pink', 'ring-none');
    pic.classList.add(ringClass);
  }
};

window.updateProfileSize = function(size) {
  const pic = document.getElementById('modalProfilePic');
  const display = document.getElementById('sizeValueDisplay');
  if (pic) {
    pic.style.width = `${size}px`;
    pic.style.height = `${size}px`;
  }
  if (display) display.innerText = `${size}px`;
};

window.updateCardOpacity = function(opacityPercent) {
  currentBannerState.opacity = opacityPercent / 100;
  const display = document.getElementById('opacityValueDisplay');
  if (display) display.innerText = `${opacityPercent}%`;
  paint();
};

window.changeProfileBackground = function() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.onchange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (evt) => {
        currentBannerState.bgImage = evt.target.result;
        paint();
      };
      reader.readAsDataURL(file);
    }
  };
  input.click();
};

window.toggleWatermark = function() {
  const wm = document.getElementById('editorWatermark');
  if (wm) {
    wm.classList.toggle('hidden');
  }
};

window.togglePanel = function(panelId) {
  const p = document.getElementById(panelId);
  if (p) p.classList.toggle('hidden');
};

// ==========================================
// 4. FIXED VIDEO & PHOTO DOWNLOAD LOGIC
// ==========================================
window.downloadPoster = async function(scale = 2, btn = null) {
  const originalBtnText = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner animate-spin mr-1"></i> Processing...';
  }

  try {
    const captureArea = document.getElementById('captureArea');
    const profileOverlay = document.getElementById('profileOverlay');
    
    // Check karein kya video poster hai
    const videoEl = captureArea ? captureArea.querySelector('video') : null;

    if (videoEl && videoEl.tagName === 'VIDEO') {
      // ===== Video Poster Export (Mediabunny 30 FPS Fix) =====
      if (btn) btn.innerHTML = '<i class="fas fa-spinner animate-spin mr-1"></i> 0%';

      const videoBlob = await exportVideoPoster({
        videoElement: videoEl,
        overlayElement: profileOverlay,
        onProgress: (percent) => {
          if (btn) btn.innerHTML = `<i class="fas fa-spinner animate-spin mr-1"></i> ${percent}%`;
        }
      });

      const url = URL.createObjectURL(videoBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `posty-video-${Date.now()}.mp4`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 2000);

    } else {
      // ===== Photo Poster Export =====
      if (window.loadLib) await window.loadLib('html2canvas');
      const canvas = await html2canvas(captureArea, {
        scale: scale,
        useCORS: true,
        allowTaint: true,
        logging: false
      });

      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/jpeg', 0.95);
      a.download = `posty-${Date.now()}.jpg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }

    if (typeof window.togglePanel === 'function') {
      window.togglePanel('qualityPopup');
    }
  } catch (err) {
    console.error("Download Error:", err);
    alert("Export me problem aayi: " + (err.message || err));
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = originalBtnText;
    }
  }
};

// Initialize on DOM Ready
document.addEventListener('DOMContentLoaded', () => {
  initBannerPanel();
  paint();
});
