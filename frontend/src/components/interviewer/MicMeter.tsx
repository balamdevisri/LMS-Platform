import React, { useEffect, useRef } from 'react';
import { loudness } from '@/services/interviewLobby';

const HEARD_LEVEL = 12;

interface MicMeterProps {
  track: MediaStreamTrack | null;
  /** Called once, when the mic first picks up a clear sound. */
  onHeard?: () => void;
  bars?: number;
  className?: string;
}

/** Live mic level. It draws straight to the page, so speaking does not re-render the interview. */
export const MicMeter: React.FC<MicMeterProps> = ({ track, onHeard, bars = 5, className = '' }) => {
  const root = useRef<HTMLSpanElement | null>(null);
  const heard = useRef(onHeard);
  heard.current = onHeard;

  useEffect(() => {
    const AudioCtor = window.AudioContext || (window as any).webkitAudioContext;
    if (!track || !AudioCtor) return;
    let ctx: AudioContext;
    let timer = 0;
    try {
      ctx = new AudioCtor();
      void ctx.resume().catch(() => undefined);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      ctx.createMediaStreamSource(new MediaStream([track])).connect(analyser);
      const samples = new Uint8Array(analyser.fftSize);
      let told = false;
      let loud = 0;
      timer = window.setInterval(() => {
        analyser.getByteTimeDomainData(samples);
        const level = loudness(samples);
        const items = root.current?.children;
        if (items) {
          for (let i = 0; i < items.length; i++) {
            const lit = level > (i * 60) / items.length + 3;
            (items[i] as HTMLElement).style.transform = `scaleY(${lit ? 0.45 + Math.min(0.55, level / 90) : 0.25})`;
            (items[i] as HTMLElement).style.opacity = lit ? '1' : '0.35';
          }
        }
        // Three loud readings in a row, so a click or a bump does not count as a voice.
        loud = level >= HEARD_LEVEL ? loud + 1 : 0;
        if (!told && loud >= 3) { told = true; heard.current?.(); }
      }, 90);
    } catch {
      return; // the meter is a help, the mic works without it
    }
    return () => { window.clearInterval(timer); void ctx.close().catch(() => undefined); };
  }, [track]);

  return (
    <span ref={root} aria-hidden className={`flex h-5 items-center gap-[3px] ${className}`}>
      {Array.from({ length: bars }, (_, i) => (
        <span key={i} className="h-full w-1 rounded-full bg-emerald-400 transition-transform duration-100" style={{ transform: 'scaleY(0.25)', opacity: 0.35 }} />
      ))}
    </span>
  );
};
