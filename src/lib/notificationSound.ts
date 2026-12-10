/**
 * Notification Audio Synthesizer & Tone Manager
 * 
 * Generates pristine studio-quality audio alerts via the standard Web Audio API
 * without external audio files, eliminating 404s, CORS, or loading delays.
 */

export interface NotificationToneOption {
  id: string;
  name: string;
  description: string;
  iconName?: string;
}

export const NOTIFICATION_TONES: NotificationToneOption[] = [
  {
    id: 'chime',
    name: 'Harmonic Chime (Default)',
    description: 'Pleasant 3-note ascending melody',
  },
  {
    id: 'bell',
    name: 'Desk Bell',
    description: 'Crisp, crystal metallic resonance',
  },
  {
    id: 'ping',
    name: 'Modern Ping',
    description: 'Swift, clean digital notification blip',
  },
  {
    id: 'pop',
    name: 'Bubble Pop',
    description: 'Soft and playful acoustic pop',
  },
  {
    id: 'marimba',
    name: 'Warm Marimba',
    description: 'Natural wooden acoustic chime pair',
  },
  {
    id: 'harp',
    name: 'Crystal Harp',
    description: 'Elegant arpeggiated 4-note cascade',
  },
  {
    id: 'pulse',
    name: 'Tech Pulse',
    description: 'Futuristic dual-frequency pulse',
  },
  {
    id: 'none',
    name: 'Silent (Mute)',
    description: 'Display notification alerts without audio',
  },
];

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!audioCtx) {
      const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtxClass) {
        audioCtx = new AudioCtxClass();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch (e) {
    console.warn('AudioContext not available:', e);
    return null;
  }
}

/**
 * Play a synthesized tone by name
 */
export function playNotificationTone(toneId?: string | null, customVolume = 0.5): void {
  const tone = (toneId || 'chime').toLowerCase().trim();

  // If user muted notifications
  if (tone === 'none' || tone === 'mute' || tone === 'silent') {
    return;
  }

  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(customVolume, now);
  masterGain.connect(ctx.destination);

  try {
    switch (tone) {
      case 'bell': {
        // Metallic bell with rich harmonics
        const frequencies = [880, 1760, 2640];
        const weights = [0.6, 0.25, 0.15];

        frequencies.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = idx === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(freq, now);

          gain.gain.setValueAtTime(weights[idx], now);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);

          osc.connect(gain);
          gain.connect(masterGain);

          osc.start(now);
          osc.stop(now + 0.9);
        });
        break;
      }

      case 'ping': {
        // High-tech crisp blip (1046.5 Hz = C6)
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1046.5, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.2);

        gain.gain.setValueAtTime(0.8, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);

        osc.connect(gain);
        gain.connect(masterGain);

        osc.start(now);
        osc.stop(now + 0.36);
        break;
      }

      case 'pop': {
        // Playful bubble pop (pitch drop from 680 to 220Hz)
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(680, now);
        osc.frequency.exponentialRampToValueAtTime(220, now + 0.09);

        gain.gain.setValueAtTime(0.9, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

        osc.connect(gain);
        gain.connect(masterGain);

        osc.start(now);
        osc.stop(now + 0.15);
        break;
      }

      case 'marimba': {
        // Warm two-tap marimba (A4 = 440, D5 = 587.33)
        const notes = [
          { freq: 440, time: 0, dur: 0.22 },
          { freq: 587.33, time: 0.08, dur: 0.35 },
        ];

        notes.forEach(({ freq, time, dur }) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + time);

          gain.gain.setValueAtTime(0, now + time);
          gain.gain.linearRampToValueAtTime(0.7, now + time + 0.01);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + time + dur);

          osc.connect(gain);
          gain.connect(masterGain);

          osc.start(now + time);
          osc.stop(now + time + dur + 0.02);
        });
        break;
      }

      case 'harp': {
        // 4-note crystalline harp arpeggio (C5 -> E5 -> G5 -> B5)
        const notes = [
          { freq: 523.25, time: 0.00 },
          { freq: 659.25, time: 0.07 },
          { freq: 783.99, time: 0.14 },
          { freq: 987.77, time: 0.21 },
        ];

        notes.forEach(({ freq, time }) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + time);

          gain.gain.setValueAtTime(0, now + time);
          gain.gain.linearRampToValueAtTime(0.55, now + time + 0.01);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + time + 0.45);

          osc.connect(gain);
          gain.connect(masterGain);

          osc.start(now + time);
          osc.stop(now + time + 0.48);
        });
        break;
      }

      case 'pulse': {
        // Futuristic radar pulse
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(740, now);
        osc.frequency.setValueAtTime(920, now + 0.1);

        gain.gain.setValueAtTime(0.6, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

        osc.connect(gain);
        gain.connect(masterGain);

        osc.start(now);
        osc.stop(now + 0.3);
        break;
      }

      case 'chime':
      default: {
        // Ascending harmonic 3-note chime (C5 -> E5 -> G5)
        const notes = [
          { freq: 523.25, time: 0.00, dur: 0.25 },
          { freq: 659.25, time: 0.09, dur: 0.28 },
          { freq: 783.99, time: 0.18, dur: 0.48 },
        ];

        notes.forEach(({ freq, time, dur }) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + time);

          gain.gain.setValueAtTime(0, now + time);
          gain.gain.linearRampToValueAtTime(0.65, now + time + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + time + dur);

          osc.connect(gain);
          gain.connect(masterGain);

          osc.start(now + time);
          osc.stop(now + time + dur + 0.02);
        });
        break;
      }
    }
  } catch (err) {
    console.warn('Error playing notification tone:', err);
  }
}
