// Video ko "record" nahi, frame-by-frame banata hai (WebCodecs): phone slow ho to bas zyada time lagta hai,
// video me atak nahi aati. Audio seedha copy hoti hai.
import {
  Input,
  Output,
  Conversion,
  UrlSource,
  ALL_FORMATS,
  HLS_FORMATS,
  Mp4OutputFormat,
  BufferTarget,
  canEncodeVideo,
  canEncodeAudio,
  getFirstEncodableAudioCodec,
} from 'mediabunny';

export async function renderVideo({ src, maxSec, layout, onProgress, onCancel }) {
  const input = new Input({ source: new UrlSource(src), formats: [...HLS_FORMATS, ...ALL_FORMATS] });
  let conversion = null, cancelled = false;
  onCancel(() => { cancelled = true; conversion?.cancel(); });

  try {
    // 720p tak ki sabse achhi quality
    const all = await Promise.all(
      (await input.getVideoTracks()).map(async (t) => ({
        t,
        p: Math.min(await t.getDisplayWidth(), await t.getDisplayHeight()),
      }))
    );
    if (!all.length) throw new Error('video track nahi mila');

    const video = (all.filter((v) => v.p <= 720).sort((a, b) => b.p - a.p)[0] || all.sort((a, b) => a.p - b.p)[0]).t;
    if (await video.isLive()) throw new Error('live stream');
    if (!(await video.canDecode())) throw new Error('video decode nahi ho sakti');

    const audio = await video.getPrimaryPairableAudioTrack();
    const { W, H, vh, top, art } = layout(await video.getDisplayWidth(), await video.getDisplayHeight());
    if (!(await canEncodeVideo('avc', { width: W, height: H }))) throw new Error('H.264 support nahi');

    // Frame rate hamesha standard Constant Frame Rate (24 / 25 / 30 FPS) par lock karein
    const stats = await video.computePacketStats(60).catch(() => null);
    const rawFps = stats?.averagePacketRate || 30;
    const targetFps = rawFps > 26.5 ? 30 : rawFps > 24.5 ? 25 : rawFps >= 20 ? 24 : 30;

    const start = await input.getFirstTimestamp();
    const totalDur = await input.computeDuration().catch(() => Infinity);
    const trim = totalDur > maxSec ? { start, end: start + maxSec } : undefined;

    const outputFormat = new Mp4OutputFormat({ fastStart: 'in-memory' });
    const canAac = await canEncodeAudio('aac').catch(() => false);
    const fallbackAudioCodec = canAac
      ? 'aac'
      : await getFirstEncodableAudioCodec(outputFormat.getSupportedAudioCodecs()).catch(() => null);

    const canvas = typeof OffscreenCanvas !== 'undefined'
      ? new OffscreenCanvas(W, H)
      : document.createElement('canvas');
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;
    const x = canvas.getContext('2d', { alpha: false });
    x.imageSmoothingEnabled = true;
    x.imageSmoothingQuality = 'high';

    const target = new BufferTarget();
    conversion = await Conversion.init({
      input,
      output: new Output({ format: outputFormat, target }),
      tracks: 'all',
      trim,
      video: (t) => (t.id !== video.id ? { discard: true } : {
        codec: 'avc',
        bitrate: 3e6,
        keyFrameInterval: 1, // Har 1 second me keyframe: mobile aur WhatsApp me bilkul smooth seek & play
        forceTranscode: true,
        frameRate: targetFps, // Hamesha fixed CFR
        processedWidth: W,
        processedHeight: H,
        process: (sample) => {
          x.fillStyle = '#000';
          x.fillRect(0, 0, W, H);
          sample.draw(x, 0, 0, W, vh);
          x.drawImage(art, 0, top);
          return canvas;
        },
      }),
      audio: (t) => {
        if (t.id !== audio?.id) return { discard: true };
        // Agar input audio pehle se AAC hai to transmux (seedha copy) karein — Linux/Firefox par bhi chalega!
        if (t.codec === 'aac') return {};
        return fallbackAudioCodec ? { codec: fallbackAudioCodec } : { discard: true };
      },
      showWarnings: false,
    });

    if (cancelled) return null;
    if (!conversion.isValid || conversion.discardedTracks.some((d) => d.track.id === video.id)) {
      throw new Error('track support nahi');
    }

    conversion.onProgress = onProgress;
    await conversion.execute();
    return cancelled ? null : new Blob([target.buffer], { type: 'video/mp4' });
  } catch (e) {
    if (cancelled) return null;
    throw e;
  } finally {
    input.dispose();
  }
}
