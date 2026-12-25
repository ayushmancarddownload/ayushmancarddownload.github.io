// Top par import jodein:
import { exportVideoPoster } from './videoExport.js';

// Aapka downloadPoster function:
window.downloadPoster = async function(scale = 2, btn = null) {
  const originalBtnText = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner animate-spin mr-1"></i> Processing...';
  }

  try {
    const captureArea = document.getElementById('captureArea');
    const modalImage = document.getElementById('modalImage');
    const profileOverlay = document.getElementById('profileOverlay');
    
    // Check karein kya ye video poster hai (ya video tag captureArea me maujood hai)
    let videoEl = captureArea.querySelector('video');

    if (videoEl && videoEl.tagName === 'VIDEO') {
      // ===== VIDEO POSTER DOWNLOAD LOGIC =====
      if (btn) btn.innerHTML = '<i class="fas fa-spinner animate-spin mr-1"></i> 0%';

      const videoBlob = await exportVideoPoster({
        videoElement: videoEl,
        overlayElement: profileOverlay,
        onProgress: (percent) => {
          if (btn) btn.innerHTML = `<i class="fas fa-spinner animate-spin mr-1"></i> ${percent}%`;
        }
      });

      // Video Download trigger karein
      const url = URL.createObjectURL(videoBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `posty-video-${Date.now()}.mp4`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 2000);

    } else {
      // ===== NORMAL PHOTO POSTER DOWNLOAD LOGIC (Purana html2canvas) =====
      await window.loadLib('html2canvas');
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

    // Modal band karein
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