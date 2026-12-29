export const OPEN_TUTOR_EVENT = 'kq-open-tutor';

/** Open the tutor from anywhere on a page that shows it. */
export const openTutor = () => window.dispatchEvent(new Event(OPEN_TUTOR_EVENT));
