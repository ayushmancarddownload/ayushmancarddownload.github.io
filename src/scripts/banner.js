import { exportVideoPoster } from './videoExport.js';

// ===== Limits / Feed ke liye zaroori variables =====
export const LAYOUTS = ['curve', 'center', 'old', 'classic', 'overlay', 'pill', 'glass'];
export const STYLES = ['normal', 'bold', 'stylish', 'modern'];
export const feedData = [];

export function paint() {
  // Banner / Card redraw logic (agar aapka custom paint function hai to yahan rahega)
}

export function drawFeed() {
  // Feed render logic
}

// ===== Fixed Download Poster Function (Video + Image) =====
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
      // Normal Photo poster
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
