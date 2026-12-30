import React from 'react';
import { Mic, MicOff, Video, VideoOff } from 'lucide-react';
import { MicMeter } from './MicMeter';

interface LobbyPreviewProps {
  videoRef: React.Ref<HTMLVideoElement>;
  /** Shown over the picture while the camera starts or when it gives no picture. */
  overlay?: React.ReactNode;
  name: string;
  cameraOn: boolean;
  micOn: boolean;
  cameraBusy: boolean;
  micBusy: boolean;
  micTrack: MediaStreamTrack | null;
  onHeard: () => void;
  onToggleCamera: () => void;
  onToggleMic: () => void;
}

const control = 'flex h-14 w-14 touch-manipulation items-center justify-center rounded-full text-white ring-1 transition active:scale-95 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';
const on = 'bg-white/15 ring-white/30 backdrop-blur hover:bg-white/25';
const off = 'bg-red-600 ring-red-500 hover:bg-red-500';

/** The student's own camera, with mic and camera buttons on it. */
export const LobbyPreview: React.FC<LobbyPreviewProps> = ({
  videoRef, overlay, name, cameraOn, micOn, cameraBusy, micBusy, micTrack, onHeard, onToggleCamera, onToggleMic,
}) => (
  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-3xl bg-linear-to-br from-indigo-700 via-blue-700 to-sky-600 shadow-xl shadow-indigo-950/10 sm:aspect-video">
    {cameraOn ? (
      <>
        <video ref={videoRef} autoPlay muted playsInline aria-label="Your camera preview" className="absolute inset-0 h-full w-full -scale-x-100 object-cover" />
        {overlay}
      </>
    ) : (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 pb-16 text-white">
        <span className="flex h-20 w-20 items-center justify-center rounded-full bg-white/15 text-3xl font-extrabold ring-1 ring-white/30">
          {name ? name.charAt(0).toUpperCase() : <VideoOff size={30} aria-hidden />}
        </span>
        <p className="font-semibold">{cameraBusy ? 'Choose “Allow” in the browser popup' : 'Your camera is off'}</p>
      </div>
    )}
    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-linear-to-t from-black/60 to-transparent" />
    <div className="absolute inset-x-0 bottom-4 flex items-center justify-center gap-4">
      <button type="button" onClick={onToggleMic} disabled={micBusy} aria-pressed={micOn}
        aria-label={micOn ? 'Mute microphone' : 'Turn microphone on'} className={`${control} ${micOn ? on : off}`}>
        {micOn ? <Mic size={22} /> : <MicOff size={22} />}
      </button>
      <button type="button" onClick={onToggleCamera} disabled={cameraBusy} aria-pressed={cameraOn}
        aria-label={cameraOn ? 'Turn camera off' : 'Turn camera on'} className={`${control} ${cameraOn ? on : off}`}>
        {cameraOn ? <Video size={22} /> : <VideoOff size={22} />}
      </button>
    </div>
    {name && <span className="absolute bottom-6 left-4 hidden max-w-[30%] truncate text-sm font-semibold text-white sm:block">{name}</span>}
    {micOn && (
      <span className="absolute right-4 top-4 rounded-full bg-black/45 px-3 py-1.5 backdrop-blur">
        <MicMeter track={micTrack} onHeard={onHeard} />
      </span>
    )}
  </div>
);
