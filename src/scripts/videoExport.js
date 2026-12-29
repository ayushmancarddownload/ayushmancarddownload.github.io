import { Output, Mp4OutputFormat, BufferTarget, CanvasSource } from 'mediabunny';

/**
 * Video ko frame-by-frame exact time par seek karke paint hone ka wait karta hai
 */
function seekVideoToTime(video, targetTime) {
  return new Promise((resolve) => {
    // Agar video pehle se hi lagbhag usi time par hai
    if (Math.abs(video.currentTime - targetTime) < 0.01) {
      return resolve();
    }

    let isResolved = false;
    const cleanup = () => {
      video.removeEventListener('seeked', onSeeked);
      clearTimeout(timeout);
    };

    const onSeeked = () => {
      if (isResolved) return;
      isResolved = true;
      cleanup();
      // Modern browsers me frame actually draw hone ka wait karta hai
      if ('requestVideoFrameCallback' in video) {
        video.requestVideoFrameCallback(() => resolve());
      } else {
        setTimeout(resolve, 20);
      }
    };

    // Stalling se bachne ke liye safety timeout
    const timeout = setTimeout(() => {
      if (!isResolved) {
        isResolved = true;
        cleanup();
        resolve();
      }
    }, 600);

    video.addEventListener('seeked', onSeeked);
    video.currentTime = targetTime;
  });
}

/**
 * Smooth 30 FPS MP4 Video Poster Generator
 */
export async function exportVideoPoster({ videoElement, overlayElement, onProgress }) {
  if (!videoElement) throw new Error("Video element nahi mila!");

  // 1. Video dimensions ko strictly even numbers (divisible by 2) banayein (H.264 requirement)
  let width = videoElement.videoWidth || videoElement.clientWidth || 720;
  let height = videoElement.videoHeight || videoElement.clientHeight || 1280;
  width = Math.floor(width / 2) * 2;
  height = Math.floor(height / 2) * 2;

  // Max resolution limit taaki mobile par smoothly render ho sake
  if (width > 1080) {
    const ratio = height / width;
    width = 1080;
    height = Math.floor((width * ratio) / 2) * 2;
  }

  // 2. Offscreen Rendering Canvas banayein
  const renderCanvas = document.createElement('canvas');
  renderCanvas.width = width;
  renderCanvas.height = height;
  const ctx = renderCanvas.getContext('2d', { alpha: false, desynchronized: true });

  // 3. User ke Profile Overlay (Naam, Photo, Socials) ko SIRF EK BAAR Render karein (Performance Fix)
  let overlayCanvas = null;
  if (overlayElement && window.html2canvas) {
    overlayCanvas = await window.html2canvas(overlayElement, {
      backgroundColor: null,
      scale: width / overlayElement.offsetWidth, // Perfect sharpness
      useCORS: true,
      logging: false
    });
  }

  // 4. Mediabunny MP4 Output Setup (Hardware Accelerated H.264 / AVC)
  const FPS = 30;
  const duration = Math.min(videoElement.duration || 10, 15); // Max 15 seconds poster loop
  const totalFrames = Math.floor(duration * FPS);

  const bufferTarget = new BufferTarget();
  const output = new Output({
    format: new Mp4OutputFormat(),
    target: bufferTarget,
  });

  const videoSource = new CanvasSource(renderCanvas, {
    codec: 'avc', // Universal playback (WhatsApp, iPhone, Android har jagah smooth)
    bitrate: 3_500_000, // 3.5 Mbps HD quality
  });

  // frameRate: 30 lock karne se jitter aur stutter poori tarah khatam ho jata hai
  await output.addVideoTrack(videoSource, {
    frameRate: FPS,
  });

  await output.start();

  // Video ko pause rakhein processing ke dauran
  videoElement.pause();

  const overlayH = overlayCanvas ? (overlayCanvas.height * (width / overlayCanvas.width)) : 0;
  const overlayY = height - overlayH;

  // 5. Frame-by-Frame Rendering Loop
  for (let i = 0; i < totalFrames; i++) {
    const timestampInSeconds = i / FPS;

    // Await exact video seek
    await seekVideoToTime(videoElement, timestampInSeconds);

    // Canvas par frame draw karein
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(videoElement, 0, 0, width, height);

    // Overlay (Badge / Name / Watermark) draw karein
    if (overlayCanvas) {
      ctx.drawImage(overlayCanvas, 0, overlayY, width, overlayH);
    }

    // Fixed frame duration ke saath encode karein
    await videoSource.add(timestampInSeconds, 1 / FPS);

    if (onProgress) {
      onProgress(Math.round(((i + 1) / totalFrames) * 100));
    }
  }

  // 6. Finalize karein
  await videoSource.close();
  await output.finalize();

  const videoBlob = new Blob([bufferTarget.buffer], { type: 'video/mp4' });
  return videoBlob;
}