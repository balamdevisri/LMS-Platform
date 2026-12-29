import React from 'react';

// Real-time interviewer icon: a person inside a video-meeting frame with a
// small AI sparkle. Lucide-compatible (size + className) so every menu
// keeps its existing size, colour and hover/active animation.
export const AiInterviewerIcon: React.FC<{
  size?: number;
  className?: string;
  strokeWidth?: number;
}> = ({ size = 24, className, strokeWidth = 2 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    {/* Video meeting frame */}
    <rect x="2.5" y="5" width="15" height="14" rx="3" />
    {/* Camera lens hint on the right edge */}
    <path d="M17.5 10.5 21 8.2v7.6l-3.5-2.3" />
    {/* Interviewer person: head + shoulders */}
    <circle cx="10" cy="10.6" r="2.4" />
    <path d="M5.6 17.2c.7-2 2.4-3 4.4-3s3.7 1 4.4 3" />
    {/* AI sparkle */}
    <path d="M18.6 2.6l.55 1.55 1.55.55-1.55.55-.55 1.55-.55-1.55-1.55-.55 1.55-.55z" fill="currentColor" stroke="none" />
  </svg>
);

export default AiInterviewerIcon;
