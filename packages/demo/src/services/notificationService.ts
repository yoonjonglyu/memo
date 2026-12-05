declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}

let sharedAudioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext ?? window.webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioContext) {
    try {
      sharedAudioContext = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (sharedAudioContext.state === 'suspended') {
    sharedAudioContext.resume().catch(() => {});
  }
  return sharedAudioContext;
}

export function unlockTimerAudio(): void {
  getAudioContext();
}

/**
 * Plays a short Tetris-inspired 4-note arcade chime using Web Audio API.
 */
export function playTimerDoneChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
  const start = ctx.currentTime;

  notes.forEach((freq, idx) => {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, start + idx * 0.11);

      gain.gain.setValueAtTime(0.001, start + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.08, start + idx * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        start + idx * 0.11 + 0.14
      );

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start + idx * 0.11);
      osc.stop(start + idx * 0.11 + 0.15);
    } catch {
      // Ignore audio scheduling errors in restricted contexts
    }
  });
}

export async function requestTimerNotificationPermission(): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission === 'default') {
    try {
      await Notification.requestPermission();
    } catch {
      // Ignore permission prompt errors
    }
  }
}

export function notifyTimerComplete(label: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    new Notification('MemoFlow Focus Complete', {
      body: `${label || 'Focus Sprint'} timer finished!`,
    });
  } catch {
    // Ignore environments where Notification constructor is restricted (e.g. Android WebView)
  }
}
