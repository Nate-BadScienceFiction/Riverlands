// Brief, synthesized feedback for the trail game. Audio is opt-in per session.
export function createTrailAudio() {
  let context = null;
  let output = null;
  let noise = null;
  let enabled = false;
  const activeSources = new Set();

  function stop() {
    for (const source of activeSources) {
      try { source.stop(); } catch { /* Already ended. */ }
    }
    activeSources.clear();
  }

  function enable(value) {
    enabled = Boolean(value);
    if (!enabled) {
      stop();
      return false;
    }

    try {
      if (!context) {
        const AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!AudioContext) {
          enabled = false;
          return false;
        }
        const audioContext = new AudioContext();
        const masterGain = audioContext.createGain();
        masterGain.gain.value = 0.35;
        masterGain.connect(audioContext.destination);
        context = audioContext;
        output = masterGain;
      }
      if (context.state === 'suspended') context.resume().catch(() => {});
      return true;
    } catch {
      enabled = false;
      return false;
    }
  }

  function schedule(source, time, duration, volume, input = source) {
    const envelope = context.createGain();
    input.connect(envelope);
    envelope.connect(output);
    const attack = Math.min(0.025, duration / 4);
    envelope.gain.setValueAtTime(0.0001, time);
    envelope.gain.exponentialRampToValueAtTime(volume, time + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    activeSources.add(source);
    source.onended = () => {
      activeSources.delete(source);
      source.disconnect();
      if (input !== source) input.disconnect();
      envelope.disconnect();
    };
    source.start(time);
    source.stop(time + duration + 0.01);
  }

  function note(time, frequency, duration, volume = 0.13, type = 'sine') {
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    schedule(oscillator, time, duration, volume);
  }

  function rustle(time, duration, volume, cutoff) {
    if (!noise) {
      const length = Math.ceil(context.sampleRate * 0.5);
      noise = context.createBuffer(1, length, context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < length; i++) samples[i] = Math.random() * 2 - 1;
    }
    const source = context.createBufferSource();
    source.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    source.connect(filter);
    schedule(source, time, duration, volume, filter);
  }

  function melody(time, frequencies, spacing, duration, volume = 0.13) {
    frequencies.forEach((frequency, i) => {
      note(time + i * spacing, frequency, duration, volume, 'triangle');
    });
  }

  function play(cue) {
    if (!enabled || !context || context.state === 'closed') return;
    const time = context.currentTime + 0.015;

    switch (cue) {
      case 'select':
        note(time, 659.25, 0.10, 0.08);
        break;
      case 'deal':
        rustle(time, 0.11, 0.12, 1700);
        note(time + 0.04, 392, 0.14, 0.08);
        break;
      case 'start':
        melody(time, [293.66, 392, 587.33], 0.12, 0.25);
        break;
      case 'step':
        rustle(time, 0.16, 0.16, 720);
        note(time, 98, 0.11, 0.065);
        break;
      case 'kick':
        rustle(time, 0.47, 0.13, 1600);
        melody(time, [392, 587.33, 783.99], 0.07, 0.20, 0.085);
        break;
      case 'spend':
        rustle(time, 0.17, 0.14, 2100);
        break;
      case 'gain':
        melody(time, [523.25, 659.25, 783.99], 0.09, 0.22, 0.09);
        break;
      case 'loss':
        melody(time, [392, 329.63, 293.66], 0.11, 0.23, 0.09);
        break;
      case 'camp':
        note(time, 261.63, 0.41, 0.10);
        note(time + 0.06, 392, 0.36, 0.09);
        note(time + 0.17, 523.25, 0.29, 0.075);
        break;
      case 'win':
        melody(time, [392, 523.25, 659.25, 783.99], 0.10, 0.29);
        break;
      case 'finish':
        melody(time, [523.25, 659.25, 783.99, 1046.5], 0.15, 0.43, 0.12);
        note(time + 0.45, 523.25, 0.45, 0.09);
        break;
    }
  }

  return { enable, play, stop };
}
