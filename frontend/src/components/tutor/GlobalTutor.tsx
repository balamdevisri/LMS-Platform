import React, { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { getPageTutorContext, isTutorHidden } from '@/services/tutorSuggestions';
import { newId } from '@/services/tutorChatStore';
import { OPEN_TUTOR_EVENT } from './openTutor';
import { TutorLauncher } from './TutorLauncher';
import type { TutorRequest } from './TutorChat';

const TutorChat = lazy(() => import('./TutorChat').then((m) => ({ default: m.TutorChat })));

/** The tutor on ordinary pages. The lesson screen has its own, with the lesson in it. */
export const GlobalTutor: React.FC<{ launcherClassName?: string }> = ({ launcherClassName = 'bottom-5 sm:bottom-6' }) => {
  const { pathname, search } = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [request, setRequest] = useState<TutorRequest | null>(null);
  const context = useMemo(() => getPageTutorContext(pathname), [pathname]);
  const courseSlug = context.key.startsWith('course:') ? context.key.slice(7) : undefined;

  const open = useCallback(() => { setLoaded(true); setIsOpen(true); }, []);
  const close = useCallback(() => setIsOpen(false), []);

  useEffect(() => {
    window.addEventListener(OPEN_TUTOR_EVENT, open);
    return () => window.removeEventListener(OPEN_TUTOR_EVENT, open);
  }, [open]);

  if (isTutorHidden(pathname) || new URLSearchParams(search).get('mode') === 'learn') return null;

  return (
    <>
      {!isOpen && (
        <TutorLauncher
          context={context}
          className={launcherClassName}
          onOpen={open}
          onAsk={(s) => { setRequest({ id: newId(), prompt: s.prompt, mode: s.mode }); open(); }}
        />
      )}
      {loaded && (
        <Suspense fallback={null}>
          <TutorChat isOpen={isOpen} onClose={close} context={context} courseSlug={courseSlug} request={request} />
        </Suspense>
      )}
    </>
  );
};
