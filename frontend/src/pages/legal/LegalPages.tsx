import React from 'react';
import { Link } from 'react-router-dom';

/**
 * Public legal / company pages (audit H3): /about, /contact, /privacy,
 * /terms, /refunds. These routes were listed in sitemap.xml but did not exist,
 * leaving a Razorpay-charging site without reachable policy pages.
 *
 * Content is written to match how KaizenQ actually works today (Firebase auth,
 * Razorpay checkout, Gemini-powered AI Tutor, browser practice labs).
 * NOTE: have these reviewed by a qualified legal professional before relying
 * on them for payment-gateway approval or regulatory compliance, and add the
 * registered business address / GSTIN if applicable.
 */

const EFFECTIVE_DATE = '21 December 2026';
const CONTACT_EMAIL = 'shaivikagroups@gmail.com';

const Shell: React.FC<{ title: string; intro: string; children: React.ReactNode }> = ({
  title,
  intro,
  children,
}) => (
  <div className="max-w-3xl mx-auto py-8 space-y-6">
    <div>
      <h1 className="text-3xl font-extrabold text-slate-950 dark:text-white tracking-tight">{title}</h1>
      <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">{intro}</p>
      <p className="text-xs text-slate-400 mt-1">Last updated: {EFFECTIVE_DATE}</p>
    </div>
    <div className="space-y-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300 [&_h2]:text-base [&_h2]:font-bold [&_h2]:text-slate-950 [&_h2]:dark:text-white [&_h2]:pt-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1">
      {children}
    </div>
    <p className="text-xs text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800 pt-4">
      Questions about this page? Email{' '}
      <a className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline" href={`mailto:${CONTACT_EMAIL}`}>
        {CONTACT_EMAIL}
      </a>{' '}
      or visit our <Link className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline" to="/contact">Contact page</Link>.
    </p>
  </div>
);

export const AboutPage: React.FC = () => (
  <Shell
    title="About KaizenQ"
    intro="KaizenQ is the learning platform of Shaivika IT Technologies, built to make engineering education practical and verifiable."
  >
    <p>
      KaizenQ combines structured engineering courses, browser-based coding and SQL practice labs, an
      AI tutor, mentored internship cohorts, and verifiable digital certificates in one platform at{' '}
      <strong>kaizenq.in</strong>. Learners progress module by module, practise in the browser, and earn
      credentials that employers and institutions can verify online by certificate ID.
    </p>
    <h2>What we offer</h2>
    <ul>
      <li>Structured courses across Linux, Git, DBMS, Java, Python, React, Kubernetes, and more.</li>
      <li>Internship programs with milestone deliverables, mentor feedback, and completion certificates.</li>
      <li>Practice labs (code, SQL, and terminal sandboxes) that run in the browser.</li>
      <li>Certificate verification for recruiters and institutions.</li>
    </ul>
    <h2>Who operates KaizenQ</h2>
    <p>
      KaizenQ is operated by <strong>Shaivika IT Technologies</strong> (Shaivika Groups), India. For any
      question about courses, internships, payments, or certificates, contact us at{' '}
      <a className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline" href={`mailto:${CONTACT_EMAIL}`}>
        {CONTACT_EMAIL}
      </a>
      .
    </p>
  </Shell>
);

export const ContactPage: React.FC = () => (
  <Shell
    title="Contact Us"
    intro="We read every message. For the fastest resolution, include your registered email and, for payment issues, your Razorpay payment ID."
  >
    <h2>Email</h2>
    <p>
      <a className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline" href={`mailto:${CONTACT_EMAIL}`}>
        {CONTACT_EMAIL}
      </a>
    </p>
    <h2>What to include</h2>
    <ul>
      <li><strong>Course / enrollment help:</strong> your account email and the course name.</li>
      <li><strong>Payment issues:</strong> Razorpay payment ID, order ID, amount, and date. Please do not pay again for the same course until we confirm.</li>
      <li><strong>Certificate verification:</strong> the verification ID printed on the certificate, or use our <Link className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline" to="/verify-certificate">verification page</Link>.</li>
      <li><strong>Internships &amp; institutions:</strong> your college/organisation name and what you are looking for.</li>
    </ul>
    <h2>Response time</h2>
    <p>We aim to respond within 2 business days (Monday–Saturday, IST).</p>
  </Shell>
);

export const PrivacyPage: React.FC = () => (
  <Shell
    title="Privacy Policy"
    intro="How Shaivika IT Technologies collects, uses, and protects your information when you use KaizenQ (kaizenq.in)."
  >
    <h2>Information we collect</h2>
    <ul>
      <li><strong>Account information:</strong> name, email address, and profile details you provide when you sign up (including via GitHub sign-in), stored using Firebase Authentication and Cloud Firestore.</li>
      <li><strong>Learning activity:</strong> enrollments, lesson progress, quiz/practice submissions, time spent, and certificates issued to you.</li>
      <li><strong>Internship applications:</strong> details you submit such as college, degree, skills, phone number, and resume/portfolio links.</li>
      <li><strong>Payment information:</strong> payments are processed by Razorpay. We receive payment status, order/payment IDs, amount, and course purchased. We do not store your card, UPI, or net-banking credentials.</li>
      <li><strong>AI Tutor interactions:</strong> questions you ask the AI Tutor, lesson context, and code you submit for debugging are sent to our AI service (Google Gemini) to generate answers.</li>
      <li><strong>Technical data:</strong> basic device/browser information and aggregated, non-identifying usage analytics to keep the platform secure and improve it.</li>
    </ul>
    <h2>How we use information</h2>
    <ul>
      <li>To provide courses, labs, internships, certificates, and support.</li>
      <li>To process payments, prevent fraud, and maintain transaction records.</li>
      <li>To verify certificates for employers/institutions who enter a verification ID (recipient name, course, and issue date are shown on the verification page).</li>
      <li>To send service emails such as verification, enrollment, and important account notices.</li>
    </ul>
    <h2>Service providers</h2>
    <p>
      We use trusted processors to run KaizenQ, including Google Firebase (authentication, database,
      storage), Razorpay (payments), Google Gemini (AI Tutor responses), Vercel (hosting), and code-execution
      services for practice labs. Each processes data only to provide its service to us.
    </p>
    <h2>Data retention &amp; your rights</h2>
    <p>
      We retain account and learning records while your account is active and as needed for certificate
      verification, legal, and accounting purposes. You may request access to, correction of, or deletion of
      your personal data by emailing{' '}
      <a className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline" href={`mailto:${CONTACT_EMAIL}`}>
        {CONTACT_EMAIL}
      </a>
      . Deleting your account may make previously issued certificates unverifiable.
    </p>
    <h2>Security</h2>
    <p>
      We use HTTPS, access-controlled databases, and payment processing through Razorpay. No system is
      perfectly secure; please use a strong, unique password and report suspected misuse to us promptly.
    </p>
    <h2>Children</h2>
    <p>KaizenQ is intended for learners aged 16 and above. If you believe a child has provided personal data without appropriate consent, contact us and we will delete it.</p>
    <h2>Changes</h2>
    <p>We may update this policy as the platform evolves. Material changes will be reflected on this page with a new “last updated” date.</p>
  </Shell>
);

export const TermsPage: React.FC = () => (
  <Shell
    title="Terms of Service"
    intro="The terms that govern your use of KaizenQ, operated by Shaivika IT Technologies."
  >
    <h2>1. The service</h2>
    <p>
      KaizenQ provides online engineering courses, practice labs, AI-assisted tutoring, internship programs,
      and digital certificates. Features and course catalogues may change over time; paid access already
      purchased will be honoured for its stated duration.
    </p>
    <h2>2. Accounts</h2>
    <ul>
      <li>You must provide accurate information and keep your login credentials secure.</li>
      <li>One account is for one learner. Sharing accounts or paid content is not permitted.</li>
      <li>You are responsible for activity under your account.</li>
    </ul>
    <h2>3. Payments &amp; pricing</h2>
    <ul>
      <li>Prices are shown in Indian Rupees (₹) at checkout and include applicable taxes unless stated otherwise.</li>
      <li>Payments are processed securely by Razorpay (UPI, cards, net-banking, and wallets as available).</li>
      <li>Enrollment is confirmed only after successful payment verification by our server. If money is deducted but enrollment is not confirmed, contact us with your payment ID instead of paying again.</li>
      <li>Coupons, where offered, apply only as stated at checkout and cannot be combined unless explicitly allowed.</li>
    </ul>
    <h2>4. Refunds &amp; cancellations</h2>
    <p>
      Refunds are governed by our{' '}
      <Link className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline" to="/refunds">
        Refunds &amp; Cancellations Policy
      </Link>
      .
    </p>
    <h2>5. Certificates &amp; internships</h2>
    <ul>
      <li>Certificates are issued only after verified completion of required modules/assessments or internship milestones.</li>
      <li>We may revoke certificates obtained through misuse, impersonation, or payment reversal.</li>
      <li>Internship selection, stipends (if any), and completion depend on the specific program terms communicated to selected candidates.</li>
    </ul>
    <h2>6. Acceptable use</h2>
    <ul>
      <li>Do not copy, resell, or redistribute paid course content.</li>
      <li>Do not attempt to bypass payments, access controls, or certificate verification.</li>
      <li>Do not misuse the AI Tutor or practice labs (e.g., automated abuse, unlawful content, or attacks on the platform).</li>
      <li>We may suspend accounts that violate these terms.</li>
    </ul>
    <h2>7. AI Tutor</h2>
    <p>
      AI Tutor answers are generated by an AI model and may occasionally be inaccurate. They are a study aid,
      not a substitute for course material or professional advice. Verify important code and concepts before
      using them in production.
    </p>
    <h2>8. Intellectual property</h2>
    <p>Course content, branding, and platform software belong to Shaivika IT Technologies or its licensors. You receive a personal, non-transferable licence to access purchased content for your own learning.</p>
    <h2>9. Liability</h2>
    <p>
      To the extent permitted by law, KaizenQ is provided “as is” and our aggregate liability for any claim is
      limited to the amount you paid us for the relevant course in the preceding 12 months. Nothing in these
      terms limits liability that cannot be limited under Indian law.
    </p>
    <h2>10. Governing law</h2>
    <p>These terms are governed by the laws of India. Disputes will first be attempted to be resolved amicably via {CONTACT_EMAIL}.</p>
  </Shell>
);

export const RefundsPage: React.FC = () => (
  <Shell
    title="Refunds & Cancellations"
    intro="Our refund policy for KaizenQ course and pass purchases made through Razorpay."
  >
    <h2>7-day refund window</h2>
    <p>
      If you are not satisfied with a paid course or pass, email{' '}
      <a className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline" href={`mailto:${CONTACT_EMAIL}`}>
        {CONTACT_EMAIL}
      </a>{' '}
      within <strong>7 days of purchase</strong> with your account email, course name, and Razorpay payment ID.
      Approved refunds are returned to the original payment method.
    </p>
    <h2>Eligibility</h2>
    <ul>
      <li>Requests must come from the account email used for purchase.</li>
      <li>Refunds may be declined where a substantial portion of the course has been completed, a certificate has been issued, or the purchase was made with a promotional coupon that stated non-refundable terms at checkout.</li>
      <li>Internship program fees, if any, follow the refund terms stated in that program's offer.</li>
    </ul>
    <h2>Failed or duplicate payments</h2>
    <p>
      If money was deducted but enrollment was not confirmed, or you were charged twice for the same course,
      contact us with the payment ID(s). Verified duplicate/failed transactions are refunded in full to the
      original payment method.
    </p>
    <h2>Processing time</h2>
    <p>
      Once approved, refunds are initiated within 5–7 business days. Your bank/UPI provider may take
      additional time to reflect the amount. Access to the refunded course is removed when the refund is
      processed, and any certificate issued for it may be revoked.
    </p>
    <h2>Cancellations</h2>
    <p>
      Courses and passes are one-time purchases (no auto-renewal) unless a subscription is explicitly stated
      at checkout. To cancel a future renewal where applicable, email us before the renewal date.
    </p>
  </Shell>
);
