import { useEffect, useRef, useState, useCallback } from "react";

export function useAmbientSoundscape() {
  const [isPlayingAmbient, setIsPlayingAmbient] = useState<boolean>(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const oscillatorsRef = useRef<OscillatorNode[]>([]);

  const stopAmbient = useCallback(() => {
    try {
      for (const osc of oscillatorsRef.current) {
        osc.stop();
        osc.disconnect();
      }
      oscillatorsRef.current = [];
      if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
        void audioCtxRef.current.close();
      }
    } catch {
      // Ignore
    }
    audioCtxRef.current = null;
    gainNodeRef.current = null;
    setIsPlayingAmbient(false);
  }, []);

  const startAmbient = useCallback(() => {
    if (isPlayingAmbient) {
      stopAmbient();
      return;
    }

    try {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AudioContextClass();
      audioCtxRef.current = ctx;

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.01, ctx.currentTime);
      masterGain.gain.exponentialRampToValueAtTime(0.045, ctx.currentTime + 3);
      masterGain.connect(ctx.destination);
      gainNodeRef.current = masterGain;

      // Warm calming ambient chord frequencies (C minor / atmospheric pad style: 130.81, 196.00, 261.63, 329.63)
      const freqs = [65.41, 130.81, 196.00, 246.94, 329.63];
      const oscs: OscillatorNode[] = [];

      for (const freq of freqs) {
        const osc = ctx.createOscillator();
        osc.type = freq < 100 ? "sine" : "triangle";
        osc.frequency.setValueAtTime(freq, ctx.currentTime);

        // Subtle LFO vibrato effect
        const lfo = ctx.createOscillator();
        lfo.frequency.setValueAtTime(0.08 + Math.random() * 0.05, ctx.currentTime);
        const lfoGain = ctx.createGain();
        lfoGain.gain.setValueAtTime(1.5, ctx.currentTime);
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        lfo.start();

        const panner = ctx.createStereoPanner
          ? ctx.createStereoPanner()
          : null;
        if (panner) {
          panner.pan.setValueAtTime((Math.random() - 0.5) * 0.6, ctx.currentTime);
          osc.connect(panner);
          panner.connect(masterGain);
        } else {
          osc.connect(masterGain);
        }

        osc.start();
        oscs.push(osc);
      }

      oscillatorsRef.current = oscs;
      setIsPlayingAmbient(true);
    } catch {
      setIsPlayingAmbient(false);
    }
  }, [isPlayingAmbient, stopAmbient]);

  useEffect(() => {
    return () => {
      stopAmbient();
    };
  }, [stopAmbient]);

  return {
    isPlayingAmbient,
    toggleAmbient: startAmbient,
    stopAmbient,
  };
}
