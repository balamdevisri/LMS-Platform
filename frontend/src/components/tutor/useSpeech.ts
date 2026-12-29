import { useCallback, useEffect, useRef, useState } from 'react';

const Recognition = () =>
  typeof window === 'undefined' ? null : (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null;

/** Read answers aloud and take questions by voice, using what the browser offers. */
export function useSpeech(onHeard: (text: string, final: boolean) => void) {
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const recognition = useRef<any>(null);
  const heard = useRef(onHeard);
  heard.current = onHeard;
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const stopSpeaking = useCallback(() => {
    if (canSpeak) window.speechSynthesis.cancel();
    setSpeakingId(null);
  }, [canSpeak]);

  const speak = useCallback((id: string, text: string) => {
    if (!canSpeak) return;
    window.speechSynthesis.cancel();
    const clean = text
      .replace(/```[\s\S]*?```/g, ' The code is on your screen. ')
      .replace(/\[\d+\]/g, '')
      .replace(/[#*_>`|[\]()]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 4000);
    // Sentence by sentence: Chrome stops in the middle of one very long text.
    const parts = clean.match(/[^.!?]+[.!?]*/g)?.map((s) => s.trim()).filter(Boolean) || [];
    if (!parts.length) return;
    setSpeakingId(id);
    parts.forEach((part, i) => {
      const u = new SpeechSynthesisUtterance(part);
      u.lang = 'en-IN';
      if (i === parts.length - 1) u.onend = () => setSpeakingId((cur) => (cur === id ? null : cur));
      window.speechSynthesis.speak(u);
    });
  }, [canSpeak]);

  const toggleListening = useCallback(() => {
    if (listening) {
      recognition.current?.stop();
      return;
    }
    const SR = Recognition();
    if (!SR) return;
    stopSpeaking();
    const rec = new SR();
    rec.lang = 'en-IN';
    rec.interimResults = true;
    let finalText = '';
    rec.onresult = (e: any) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalText += e.results[i][0].transcript;
        else interim += e.results[i][0].transcript;
      }
      heard.current((finalText + interim).trim(), false);
    };
    rec.onerror = (e: any) => {
      if (e?.error === 'not-allowed' || e?.error === 'service-not-allowed') setError('Allow the microphone in your browser to ask by voice.');
      else if (e?.error === 'no-speech') setError('Nothing was heard. Try again.');
      else if (e?.error !== 'aborted') setError('Voice input stopped working. You can type instead.');
    };
    rec.onend = () => {
      setListening(false);
      if (finalText.trim()) heard.current(finalText.trim(), true);
    };
    recognition.current = rec;
    setError('');
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  }, [listening, stopSpeaking]);

  const stopAll = useCallback(() => {
    stopSpeaking();
    recognition.current?.abort?.();
  }, [stopSpeaking]);
  useEffect(() => stopAll, [stopAll]);

  return { speak, stopSpeaking, speakingId, canSpeak, listening, toggleListening, canListen: Boolean(Recognition()), error, stopAll };
}
