// All sound is synthesized with WebAudio: no audio files, no network. A quiet
// pentatonic pad loops under the game, and short blips mark building, gathering
// and dawn. Nothing plays until the first user gesture; M mutes everything.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;
  let padTimer = null;

  function ensure() {
    if (context) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      context = new AC();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
    } catch {
      context = null;
    }
  }

  function tone(freq, seconds, type, volume, when = 0) {
    if (!context || muted) return;
    const start = context.currentTime + when;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  /** The first gesture unlocks audio and starts the pad. */
  function unlock() {
    ensure();
    if (!context) return;
    if (context.state === 'suspended') context.resume();
    if (padTimer !== null) return;
    const notes = [220, 261.63, 329.63, 392];
    let step = 0;
    padTimer = window.setInterval(() => {
      if (muted) return;
      tone(notes[step % notes.length], 2.4, 'sine', 0.05);
      tone(notes[(step + 2) % notes.length] / 2, 2.8, 'triangle', 0.03);
      step += 1;
    }, 2400);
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
    build() {
      tone(523.25, 0.18, 'triangle', 0.16);
      tone(659.25, 0.22, 'triangle', 0.14, 0.08);
    },
    gather() {
      tone(880, 0.08, 'sine', 0.08);
    },
    dawn() {
      tone(392, 0.3, 'sine', 0.1);
      tone(523.25, 0.4, 'sine', 0.08, 0.12);
    },
    error() {
      tone(160, 0.15, 'square', 0.06);
    },
  };
}
