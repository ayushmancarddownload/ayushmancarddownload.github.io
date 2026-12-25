// Video ko frame-by-frame banata hai (WebCodecs): hardware fail ho to auto software-decoder retry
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
  let cancelled = false;
  let activeConversion = null;
  onCancel(() => { cancelled = true; activeConversion?.cancel(); });

  async function attempt(hwMode) {
    const input = new Input({ source: new UrlSource(src), formats: [...HLS_FORMATS, ...ALL_FORMATS] });
    try {
      onProgress?.(0.04);
      const all = await Promise.all(
        (await input.getVideoTracks()).map(async (t) => ({
          t,
          p: Math.min(await t.getDisplayWidth(), await t.getDisplayHeight()),
        }))
      );
      if (!all.length) throw new Error('video track nahi mila');

      const video = (all.filter((v) => v.p <= 720).sort((a, b) => b.p - a.p)[0] || all.sort((a, b) => a.p - b.p)[0]).t;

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

      const [canEncVid, canAac, stats, start, metaDur] = await Promise.all([
        canEncodeVideo('avc', { width: W, height: H }),
        canEncodeAudio('aac').catch(() => false),
        video.computePacketStats(10).catch(() => null),
        input.getFirstTimestamp().catch(() => 0),
        video.getDurationFromMetadata({ skipLiveWait: true }).catch(() => null),
      ]);
      if (!canEncVid) throw new Error('H.264 support nahi');

      const rawFps = stats?.averagePacketRate || 30;
      const targetFps = rawFps > 26.5 ? 30 : rawFps > 24.5 ? 25 : rawFps >= 20 ? 24 : 30;
      const trim = !metaDur || metaDur > maxSec ? { start, end: start + maxSec } : undefined;

      const fallbackAudioCodec = canAac
        ? 'aac'
        : await getFirstEncodableAudioCodec(outputFormat.getSupportedAudioCodecs()).catch(() => null);

      onProgress?.(0.1);

      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const x = canvas.getContext('2d', { alpha: false });
      const target = new BufferTarget();

      const videoOpts = {
        codec: 'avc',
        bitrate: 3e6,
        keyFrameInterval: 1,
        forceTranscode: true,
        frameRate: targetFps,
        processedWidth: W,
        processedHeight: H,
        process: (sample) => {
          sample.draw(x, 0, 0, W, vh);
          x.drawImage(art, 0, top);
          return canvas;
        },
      };
      if (hwMode) videoOpts.hardwareAcceleration = hwMode;

      const conversion = await Conversion.init({
        input,
        output: new Output({ format: outputFormat, target }),
        tracks: 'all',
        trim,
        video: (t) => (t.id !== video.id ? { discard: true } : videoOpts),
        audio: (t) => {
          if (t.id !== audio?.id) return { discard: true };
          if (t.codec === 'aac') return {};
          return fallbackAudioCodec ? { codec: fallbackAudioCodec } : { discard: true };
        },
        showWarnings: false,
      });
      activeConversion = conversion;

      if (cancelled) return null;
      if (!conversion.isValid || conversion.discardedTracks.some((d) => d.track.id === video.id)) {
        throw new Error('track support nahi');
      }

      window.__vInfo = `${hwMode || 'auto'} | fps:${rawFps.toFixed(1)}->${targetFps} audio:${audio?.codec || 'none'} ${W}x${H}`;
      conversion.onProgress = (p) => onProgress?.(0.1 + p * 0.9);
      await conversion.execute();
      return cancelled ? null : new Blob([target.buffer], { type: 'video/mp4' });
    } finally {
      input.dispose();
    }
  }

  try {
    return await attempt(null);
  } catch (e) {
    if (cancelled) return null;
    // Chrome/Android hardware decoder 'Decoding error.' de to software decoder se dobara try karein
    if (/decoding/i.test(e?.message || '')) {
      return await attempt('prefer-software');
    }
    throw e;
  }
}
