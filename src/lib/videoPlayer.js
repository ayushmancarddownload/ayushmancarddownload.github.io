import Hls from 'hls.js';

export const VIDEO_PROXY_ENDPOINT = "https://kdctpbmwqfmfrmtfvzqq.supabase.co/functions/v1/video-proxy";

let currentHlsInstance = null;

/**
 * Proxy URL generate karta hai agar Pinterest ya CORS restricted URL ho
 */
export function getProxiedMediaUrl(url) {
  if (!url) return '';
  if (url.includes('pinimg.com') || url.includes('.m3u8')) {
    return `${VIDEO_PROXY_ENDPOINT}?url=${encodeURIComponent(url)}`;
  }
  return url;
}

/**
 * Video ko element ke sath attach karta hai (HLS ya Direct MP4)
 */
export function loadVideoSource(videoEl, rawUrl) {
  if (!videoEl || !rawUrl) return;

  if (currentHlsInstance) {
    currentHlsInstance.destroy();
    currentHlsInstance = null;
  }

  const isHls = rawUrl.includes('.m3u8');
  const targetUrl = getProxiedMediaUrl(rawUrl);

  if (isHls) {
    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
      });
      currentHlsInstance = hls;

      hls.loadSource(targetUrl);
      hls.attachMedia(videoEl);

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        videoEl.play().catch(() => {
          videoEl.muted = true;
          videoEl.play();
        });
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
            hls.startLoad();
          } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
            hls.recoverMediaError();
          } else {
            hls.destroy();
          }
        }
      });
    } else if (videoEl.canPlayType('application/vnd.apple.mpegurl')) {
      // Safari / iOS Native HLS
      videoEl.src = targetUrl;
      videoEl.addEventListener('loadedmetadata', () => {
        videoEl.play().catch(() => {
          videoEl.muted = true;
          videoEl.play();
        });
      });
    }
  } else {
    // Normal MP4 file
    videoEl.src = targetUrl;
    videoEl.play().catch(() => {
      videoEl.muted = true;
      videoEl.play();
    });
  }
}

export function stopVideoPlayback(videoEl) {
  if (currentHlsInstance) {
    currentHlsInstance.destroy();
    currentHlsInstance = null;
  }
  if (videoEl) {
    videoEl.pause();
    videoEl.removeAttribute('src');
    videoEl.load();
  }
}