// Video ko frame-by-frame banata hai (WebCodecs): fast GPU encoding, zero start/end stutter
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
  // prefetchProfile: 'network' se chunks pehle se fast load hote hain
  const input = new Input({
    source: new UrlSource(src, { prefetchProfile: 'network', maxCacheSize: 16 * 1024 * 1024 }),
    formats: [...HLS_FORMATS, ...ALL_FORMATS],
  });
  let conversion = null, cancelled = false;
  onCancel(() => { cancelled = true; conversion?.cancel(); });

  try {
    onProgress?.(0.03);
    const tracks = await input.getVideoTracks();
    const all = await Promise.all(
      tracks.map(async (t) => ({
        t,
        p: Math.min(await t.getDisplayWidth(), await t.getDisplayHeight()),
      }))
    );
    if (!all.length) throw new Error('video track nahi mila');

    const video = (all.filter((v) => v.p <= 720).sort((a, b) => b.p - a.p)[0] || all.sort((a, b) => a.p - b.p)[0]).t;
    onProgress?.(0.06);

    const [isLive, decodable, audio, dispW, dispH] = await Promise.all([
      video.isLive(),
      video.canDecode(),
      video.getPrimaryPairableAudioTrack(),
      video.getDisplayWidth(),
      video.getDisplayHeight(),
    ]);
    if (isLive) throw new Error('live stream');
    if (!decodable) throw new Error('video decode nahi ho sakti');

    const { W, H, vh, top, art } = layout(dispW, dispH);
    const outputFormat = new Mp4OutputFormat({ fastStart: 'in-memory' });

    // Saare heavy checks ek saath parallel chalayein (startup 4x tez!)
    // Sirf 8 packets se FPS check (60 ki jagah) -> seconds bachte hain
    const [canEncVid, canAac, stats, vStart, vDur, aStart, aDur] = await Promise.all([
      canEncodeVideo('avc', { width: W, height: H }),
      canEncodeAudio('aac').catch(() => false),
      video.computePacketStats(8).catch(() => null),
      video.getFirstTimestamp().catch(() => 0),
      video.computeDuration().catch(() => maxSec),
      audio ? audio.getFirstTimestamp().catch(() => 0) : Promise.resolve(0),
      audio ? audio.computeDuration().catch(() => maxSec) : Promise.resolve(maxSec),
    ]);
    if (!canEncVid) throw new Error('H.264 support nahi');

    const rawFps = stats?.averagePacketRate || 30;
    const targetFps = rawFps > 26.5 ? 30 : rawFps > 24.5 ? 25 : rawFps >= 20 ? 24 : 30;

    // Start & End ko Video aur Audio dono ke overlap par trim karein (shuru aur last ka freeze khatam!)
    const start = audio ? Math.max(vStart, aStart) : vStart;
    const vEnd = vStart + (isFinite(vDur) && vDur > 0 ? vDur : maxSec);
    const aEnd = audio && isFinite(aDur) && aDur > 0 ? aStart + aDur : vEnd;
    const rawEnd = Math.min(vEnd, aEnd, start + maxSec);
    const end = rawEnd - start > 1 ? rawEnd - 0.04 : rawEnd;
    const trim = end > start ? { start, end } : undefined;

    const fallbackAudioCodec = canAac
      ? 'aac'
      : await getFirstEncodableAudioCodec(outputFormat.getSupportedAudioCodecs()).catch(() => null);

    onProgress?.(0.1);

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
        bitrate: 2.5e6,
        keyFrameInterval: 1,
        forceTranscode: true,
        hardwareAcceleration: 'prefer-hardware', // Phone ke GPU se super-fast encoding
        frameRate: targetFps,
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
        if (t.codec === 'aac') return {};
        return fallbackAudioCodec ? { codec: fallbackAudioCodec } : { discard: true };
      },
      showWarnings: false,
    });

    if (cancelled) return null;
    if (!conversion.isValid || conversion.discardedTracks.some((d) => d.track.id === video.id)) {
      throw new Error('track support nahi');
    }

    // 10% se 100% smooth progress
    conversion.onProgress = (p) => onProgress?.(0.1 + p * 0.9);
    await conversion.execute();
    return cancelled ? null : new Blob([target.buffer], { type: 'video/mp4' });
  } catch (e) {
    if (cancelled) return null;
    throw e;
  } finally {
    input.dispose();
  }
}
