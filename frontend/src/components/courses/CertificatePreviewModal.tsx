import React, { useEffect, useState } from 'react';
import { Award, Copy, Download, Share2, X, Check, ExternalLink, Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import QRCode from 'qrcode';
import type { Certificate } from '../../services/achievementService';
import { useAuth } from '@/contexts/AuthContext';
import { BHANU_SIGNATURE_PNG } from './certificateSignature';

interface CertificatePreviewModalProps {
  certificate: Certificate;
  onClose: () => void;
}

// Official certificates are issued only by the server (complete-and-deliver)
// with IDs like KQ-2026-0001. Legacy local placeholders (SAI-..., MOCK) are
// never presented as official credentials.
const OFFICIAL_ID = /^KQ-\d{4}-\d{4,}$/;

/** Parse DD-MM-YYYY (server), ISO, or long dates. Returns null if invalid. */
function parseCertDate(value?: string): Date | null {
  if (!value) return null;
  const dmy = String(value).trim().match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (dmy) {
    const d = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatMasterDate(d: Date): string {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}-${mm}-${d.getFullYear()}`;
}

export const CertificatePreviewModal: React.FC<CertificatePreviewModalProps> = ({
  certificate,
  onClose,
}) => {
  const { user, userProfile } = useAuth();
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [downloading, setDownloading] = useState(false);

  const studentName =
    certificate.studentName ||
    userProfile?.fullName ||
    userProfile?.name ||
    user?.displayName ||
    'Student Learner';

  const courseTitleMap: Record<string, string> = {
    course_linux_101: 'Linux Systems & Administration Mastery',
    'linux-systems-administration-mastery': 'Linux Systems & Administration Mastery',
    'git-github-mastery': 'Git & GitHub Mastery',
    'kubernetes-complete-course-beginner-to-advanced': 'Kubernetes Complete Course',
    'react-js-complete-course': 'React JS Complete Course',
    'c-programming': 'Complete C Programming Mastery',
    'python-through-oops': 'Python Through OOPs',
    'java-through-oops': 'Java Through OOPs',
  };
  const courseTitle =
    certificate.courseTitle ||
    (certificate as any).courseName ||
    courseTitleMap[String(certificate.courseId || '').toLowerCase()] ||
    'Engineering & Systems Mastery';

  const verificationId = String(certificate.verificationId || (certificate as any).certificateId || '');
  const isOfficial = OFFICIAL_ID.test(verificationId);

  // Actual issued/completion date from the server record. Never invent one:
  // an unparseable stored date falls back to today only for official certs
  // whose record predates the completionDate field.
  const parsedDate = parseCertDate(certificate.completionDate);
  const displayDate = parsedDate ? formatMasterDate(parsedDate) : formatMasterDate(new Date());
  const issueYear = (parsedDate || new Date()).getFullYear();
  const issueMonth = (parsedDate || new Date()).getMonth() + 1;

  const verifyPath = `/verify-certificate/${encodeURIComponent(verificationId)}`;
  const shareUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${verifyPath}` : verifyPath;

  useEffect(() => {
    if (!isOfficial) return;
    let cancelled = false;
    QRCode.toDataURL(shareUrl, { width: 360, margin: 1, color: { dark: '#0a1a3f', light: '#ffffff' } })
      .then((url) => { if (!cancelled) setQrDataUrl(url); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [isOfficial, shareUrl]);

  const linkedInCertUrl = `https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent(
    courseTitle
  )}&organizationName=${encodeURIComponent('KaizenQ')}&issueYear=${issueYear}&issueMonth=${issueMonth}&certUrl=${encodeURIComponent(
    shareUrl
  )}&certId=${encodeURIComponent(verificationId)}`;

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(verificationId);
      setCopied(true);
      toast.success('Certificate ID copied.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Failed to copy.');
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success('Verification link copied to clipboard.');
    } catch {
      toast.error('Unable to copy link.');
    }
  };

  // Download the official master-template PDF from the API (owner token).
  const handleDownloadPdf = async () => {
    if (!isOfficial || downloading) return;
    setDownloading(true);
    try {
      let token: string | null = null;
      if (user) {
        try { token = await user.getIdToken(); } catch {}
      }
      const res = await fetch(
        `/api/certificates/download?certificateId=${encodeURIComponent(verificationId)}`,
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Download failed. Please try again.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `KaizenQ-Certificate-${verificationId}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('Certificate PDF downloaded.');
    } catch (err: any) {
      toast.error(err?.message || 'Download failed. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  const navy = '#0a1a3f';
  const gold = '#c1912c';
  const grey = '#4a505c';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 max-w-5xl w-full shadow-lg space-y-4">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-950 dark:text-white">Official Course Certificate</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Issued to {studentName}{isOfficial ? ` • ${verificationId}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!isOfficial && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            This is not an official certificate yet. Go back to the course and tap
            <strong> Claim Certificate</strong> — your official KaizenQ certificate
            with a KQ ID, QR verification and PDF download will be generated.
          </div>
        )}

        {/* Master certificate design (same as server PDF): navy/gold A4 landscape */}
        <div
          className="relative w-full overflow-hidden select-none"
          style={{ aspectRatio: '297 / 210', background: '#fdfbf4', color: navy, fontFamily: 'Georgia, "Times New Roman", serif' }}
        >
          <div className="absolute inset-[1.6%] pointer-events-none" style={{ border: `2px solid ${gold}` }} />
          <div className="absolute inset-[2.6%] pointer-events-none" style={{ border: '1px solid #deb860' }} />
          {/* Navy corner accents */}
          {[
            'top-[1.6%] left-[1.6%]',
            'top-[1.6%] right-[1.6%] -scale-x-100',
            'bottom-[1.6%] left-[1.6%] -scale-y-100',
            'bottom-[1.6%] right-[1.6%] -scale-100',
          ].map((pos) => (
            <div
              key={pos}
              className={`absolute ${pos} pointer-events-none`}
              style={{
                width: '7%', aspectRatio: '1', background: navy,
                clipPath: 'polygon(0 0, 100% 0, 0 100%)',
              }}
            />
          ))}

          {/* Logos */}
          <div className="absolute flex items-center" style={{ top: '5%', left: '5.5%', gap: '0.4em' }}>
            <img src="/brand/kaizenq-logo.webp" alt="KaizenQ" style={{ height: 'clamp(18px, 4.5vw, 44px)', width: 'auto' }} />
            <div style={{ fontFamily: 'system-ui, sans-serif', lineHeight: 1.05 }}>
              <div style={{ fontWeight: 800, fontSize: 'clamp(10px, 2.2vw, 22px)', color: navy }}>Kaizen Q</div>
              <div style={{ fontSize: 'clamp(5px, 0.9vw, 9px)', letterSpacing: '0.22em', color: grey }}>LEARN. GROW. SUCCEED.</div>
            </div>
          </div>
          <img
            src="/brand/shaivika-logo.png"
            alt="Shaivika Groups"
            className="absolute"
            style={{ top: '4.5%', right: '5.5%', height: 'clamp(20px, 5vw, 52px)', width: 'auto' }}
          />

          {/* Title */}
          <div className="absolute inset-x-0 text-center" style={{ top: '9%' }}>
            <div style={{ fontWeight: 700, letterSpacing: '0.08em', fontSize: 'clamp(18px, 5.2vw, 52px)', lineHeight: 1.05 }}>CERTIFICATE</div>
            <div className="flex items-center justify-center" style={{ gap: '0.6em', marginTop: '0.15em' }}>
              <span style={{ height: 2, width: '12%', background: gold }} />
              <span style={{ color: gold, fontWeight: 700, letterSpacing: '0.28em', fontSize: 'clamp(10px, 2.8vw, 28px)' }}>OF COMPLETION</span>
              <span style={{ height: 2, width: '12%', background: gold }} />
            </div>
            <div style={{ fontFamily: 'system-ui, sans-serif', color: grey, letterSpacing: '0.3em', fontSize: 'clamp(7px, 1.6vw, 16px)', marginTop: '0.7em' }}>
              PROUDLY PRESENTED TO
            </div>
            <div style={{ fontStyle: 'italic', fontSize: 'clamp(16px, 4.6vw, 46px)', lineHeight: 1.15, marginTop: '0.1em', padding: '0 6%' }}>
              {studentName}
            </div>
            <div className="mx-auto" style={{ height: 2, width: '44%', background: gold, marginTop: '0.2em' }} />
            <div style={{ fontFamily: 'system-ui, sans-serif', color: grey, fontSize: 'clamp(8px, 1.9vw, 19px)', marginTop: '0.6em' }}>
              Has successfully completed the
            </div>
            <div style={{ fontWeight: 700, textTransform: 'uppercase', fontSize: 'clamp(13px, 4vw, 40px)', lineHeight: 1.15, padding: '0 5%' }}>
              {courseTitle}
            </div>
            <div style={{ fontFamily: 'system-ui, sans-serif', color: grey, fontSize: 'clamp(7px, 1.5vw, 15px)', marginTop: '0.5em', padding: '0 8%' }}>
              including all modules, hands-on exercises, projects and assessments of this course.
            </div>
            <div style={{ fontFamily: 'system-ui, sans-serif', fontWeight: 700, color: '#102a6e', fontSize: 'clamp(8px, 1.7vw, 17px)', marginTop: '0.35em' }}>
              We congratulate you for your dedication and achievement.
            </div>
          </div>

          {/* Bottom row: signature | seal + date | QR */}
          <div className="absolute text-center" style={{ left: '6%', bottom: '5%', width: '27%' }}>
            <img src={BHANU_SIGNATURE_PNG} alt="R Bhanu Prakash Achari signature" className="mx-auto" style={{ height: 'clamp(16px, 4.2vw, 42px)', width: 'auto' }} />
            <div style={{ height: 2, background: gold, margin: '0.2em 8% 0.35em' }} />
            <div style={{ fontFamily: 'system-ui, sans-serif', fontWeight: 800, fontSize: 'clamp(7px, 1.5vw, 15px)' }}>R BHANU PRAKASH ACHARI</div>
            <div style={{ fontFamily: 'system-ui, sans-serif', color: grey, fontSize: 'clamp(6px, 1.3vw, 13px)' }}>CO-FOUNDER</div>
            <div style={{ fontFamily: 'system-ui, sans-serif', color: grey, fontSize: 'clamp(6px, 1.3vw, 13px)' }}>KAIZENQ</div>
          </div>

          <div className="absolute text-center" style={{ left: '50%', transform: 'translateX(-50%)', bottom: '4.5%', width: '24%' }}>
            <div
              className="mx-auto flex flex-col items-center justify-center rounded-full"
              style={{
                width: 'clamp(44px, 10vw, 104px)', aspectRatio: '1', background: navy,
                border: `3px solid ${gold}`, color: '#deb860', fontFamily: 'system-ui, sans-serif',
              }}
            >
              <div style={{ fontSize: 'clamp(6px, 1.2vw, 12px)' }}>★</div>
              <div style={{ fontWeight: 800, fontSize: 'clamp(7px, 1.6vw, 16px)', lineHeight: 1.1 }}>KAIZENQ</div>
              <div style={{ fontWeight: 700, fontSize: 'clamp(6px, 1.2vw, 12px)' }}>CERTIFIED</div>
            </div>
            <div style={{ fontFamily: 'system-ui, sans-serif', fontWeight: 800, fontSize: 'clamp(9px, 2vw, 20px)', marginTop: '0.3em' }}>
              {isOfficial ? displayDate : '—'}
            </div>
            <div style={{ fontFamily: 'system-ui, sans-serif', color: grey, fontSize: 'clamp(6px, 1.2vw, 12px)', letterSpacing: '0.08em' }}>
              DATE OF COMPLETION
            </div>
          </div>

          <div className="absolute text-center" style={{ right: '6%', bottom: '5%', width: '27%' }}>
            <div style={{ fontFamily: 'system-ui, sans-serif', fontWeight: 700, color: grey, fontSize: 'clamp(6px, 1.3vw, 13px)', letterSpacing: '0.06em' }}>
              VERIFY CERTIFICATE
            </div>
            <div
              className="mx-auto bg-white flex items-center justify-center"
              style={{ width: 'clamp(44px, 9.5vw, 96px)', aspectRatio: '1', border: `2px solid ${gold}`, borderRadius: 6, marginTop: '0.3em', padding: 3 }}
            >
              {isOfficial && qrDataUrl
                ? <img src={qrDataUrl} alt="Verify certificate QR" className="w-full h-full" />
                : <span style={{ fontFamily: 'system-ui, sans-serif', color: grey, fontSize: 10 }}>QR</span>}
            </div>
            <div style={{ fontFamily: 'system-ui, sans-serif', fontWeight: 800, fontSize: 'clamp(7px, 1.4vw, 14px)', marginTop: '0.35em' }}>
              {isOfficial ? `Certificate ID: ${verificationId}` : 'Certificate ID: pending claim'}
            </div>
            <div style={{ fontFamily: 'system-ui, sans-serif', color: grey, fontSize: 'clamp(6px, 1.2vw, 12px)' }}>
              Scan QR or visit kaizenq.in
            </div>
          </div>
        </div>

        {/* Footer Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyId}
              disabled={!isOfficial}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied ID' : 'Copy ID'}</span>
            </button>
            {isOfficial && (
              <Link
                to={verifyPath}
                onClick={onClose}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Verify Page</span>
              </Link>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isOfficial && (
              <>
                <a
                  href={linkedInCertUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-lg bg-[#0A66C2] hover:bg-[#004182] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Add to LinkedIn</span>
                </a>
                <button
                  type="button"
                  onClick={handleShare}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Copy Link</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={!isOfficial || downloading}
              className="px-4 py-2 rounded-lg bg-[#0a1a3f] hover:bg-[#102a6e] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              {downloading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              <span>{downloading ? 'Downloading...' : 'Download PDF'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
