/**
 * Client-side utilities for local image compression (safe for localStorage),
 * hashtag constellation extraction, and synthesized Web Audio meditation sounds.
 */

export const MAX_IMAGE_FILE_BYTES = 10 * 1024 * 1024;
export const ALLOWED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);
const MAX_IMAGE_DIMENSION = 16_000;

export async function compressImageFile(
  file: File,
  maxSize = 640,
  quality = 0.78
): Promise<string> {
  if (!ALLOWED_IMAGE_MIMES.has(file.type.toLowerCase())) {
    throw new Error('Use a PNG, JPG, WebP, or GIF image.');
  }
  if (file.size <= 0 || file.size > MAX_IMAGE_FILE_BYTES) {
    throw new Error('Image must be smaller than 10 MB.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image.'));
    reader.readAsDataURL(file);
  });

  if (!/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,/i.test(dataUrl)) {
    throw new Error('Invalid image file.');
  }

  return new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      if (
        img.width <= 0 ||
        img.height <= 0 ||
        img.width > MAX_IMAGE_DIMENSION ||
        img.height > MAX_IMAGE_DIMENSION
      ) {
        reject(new Error('Image dimensions are unsupported.'));
        return;
      }
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Could not process image.'));
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => reject(new Error('Could not decode image.'));
    img.src = dataUrl;
  });
}

export function extractHashtags(text: string): string[] {
  const matches = (text || '').match(/#[a-zA-Z0-9_]+/g) || [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const m of matches) {
    const clean = m.slice(1).toLowerCase();
    if (!seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

class MeditationAudioEngine {
  private ctx: AudioContext | null = null;
  private ambientGain: GainNode | null = null;
  private ambientNodes: AudioNode[] = [];

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) this.ctx = new AudioCtx();
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playBell(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const harmonics = [
      { freq: 396, gain: 0.16, dur: 4.2 },
      { freq: 792, gain: 0.06, dur: 3.1 },
      { freq: 1188, gain: 0.03, dur: 2.2 },
    ];
    for (const h of harmonics) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(h.freq, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(h.gain, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + h.dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + h.dur + 0.1);
    }
  }

  public startAmbient(): void {
    this.stopAmbient();
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(0.055, now + 1.8);
    master.connect(ctx.destination);

    // Gentle filtered warm noise (soft rain / breath bed)
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 2.4;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);

    // Subtle warm drone harmonic
    const drone = ctx.createOscillator();
    const droneGain = ctx.createGain();
    drone.type = 'sine';
    drone.frequency.setValueAtTime(174, now);
    droneGain.gain.setValueAtTime(0.14, now);

    noise.connect(filter);
    filter.connect(master);
    drone.connect(droneGain);
    droneGain.connect(master);

    noise.start(now);
    drone.start(now);

    this.ambientGain = master;
    this.ambientNodes = [noise, filter, drone, droneGain];
  }

  public stopAmbient(): void {
    if (this.ctx && this.ambientGain) {
      const now = this.ctx.currentTime;
      const g = this.ambientGain;
      const nodes = this.ambientNodes;
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), now);
      g.gain.linearRampToValueAtTime(0.0001, now + 0.45);
      window.setTimeout(() => {
        nodes.forEach((n) => {
          try {
            if ('stop' in n && typeof (n as AudioScheduledSourceNode).stop === 'function') {
              (n as AudioScheduledSourceNode).stop();
            }
            n.disconnect();
          } catch {
            // Ignore already stopped
          }
        });
        try {
          g.disconnect();
        } catch {
          // Ignore
        }
      }, 500);
    }
    this.ambientGain = null;
    this.ambientNodes = [];
  }
}

export const meditationAudio = new MeditationAudioEngine();
