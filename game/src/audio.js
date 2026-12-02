// All sound is synthesized with WebAudio: no audio files, nothing to download. Short
// blips for pickups and hits, a rising arpeggio when a wave clears, a low drone for the
// boss, and a quiet pentatonic music loop that follows the wave's time of day.
export function createAudio() {
  let context = null;
  let master = null;
  let musicTimer = null;
  let muted = false;
  let step = 0;

  // The music walks a pentatonic scale; dusk and night shift it down a little.
  const SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24];
  const BASE = 220;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, seconds, type, volume, when = 0, slideTo = 0) {
    if (!ensure() || muted) return;
    const t0 = context.currentTime + when;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + seconds);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  function unlock() {
    if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    get muted() {
      return muted;
    },
    pickup(chain) {
      const n = Math.min(chain, 8);
      tone(520 * Math.pow(2, (n - 1) / 12), 0.14, 'sine', 0.22);
      tone(780 * Math.pow(2, (n - 1) / 12), 0.1, 'sine', 0.12, 0.03);
    },
    shoot() {
      tone(880, 0.06, 'square', 0.05, 0, 660);
    },
    hit() {
      tone(180, 0.25, 'sawtooth', 0.25, 0, 60);
      tone(90, 0.3, 'sine', 0.3, 0, 40);
    },
    enemyDown() {
      tone(340, 0.12, 'triangle', 0.18, 0, 120);
    },
    graze() {
      tone(1320, 0.07, 'sine', 0.1);
    },
    powerup() {
      tone(523, 0.1, 'sine', 0.2);
      tone(659, 0.1, 'sine', 0.2, 0.08);
      tone(784, 0.16, 'sine', 0.2, 0.16);
    },
    dash() {
      tone(300, 0.12, 'sine', 0.12, 0, 900);
    },
    waveClear() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.16, i * 0.09));
    },
    bossRoar() {
      tone(70, 0.7, 'sawtooth', 0.3, 0, 45);
      tone(110, 0.5, 'square', 0.12, 0.1, 55);
    },
    gameOver() {
      [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.18, i * 0.16));
    },
    startMusic(darkness) {
      if (musicTimer || !ensure()) return;
      const playStep = () => {
        if (muted) {
          step += 1;
          return;
        }
        const degree = SCALE[step % SCALE.length];
        const octave = step % 16 >= 8 ? 2 : 1;
        const freq = BASE * octave * Math.pow(2, degree / 12) * (1 - darkness * 0.12);
        tone(freq, 0.5, 'sine', 0.05);
        if (step % 4 === 0) tone(freq / 2, 0.9, 'triangle', 0.04);
        step += 1;
      };
      musicTimer = window.setInterval(playStep, 240);
    },
    stopMusic() {
      if (musicTimer) {
        window.clearInterval(musicTimer);
        musicTimer = null;
      }
    },
  };
}
