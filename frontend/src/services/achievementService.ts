import { toast } from 'sonner';
import { effectiveStreak, kolkataDateKey, recordStreakActivity, type StreakState } from './streak';

export type { StreakState };

// ================= TYPES & INTERFACES =================

export interface Certificate {
  id: string;
  courseId: string;
  courseTitle: string;
  studentName: string;
  studentId?: string;
  instructorName: string;
  completionDate: string;
  verificationId: string;
  courseDuration?: string;
  modulesCount?: number;
  score?: number;
  googleDriveLink?: string;
  certificateSource?: string;
  templateError?: string | null;
}

export interface AchievementStats {
  coursesCompleted: number;
  lessonsCompleted: number;
  quizAttempts: number;
  assignmentsSubmitted: number;
  codingChallengesSolved: number;
  aiAssistantSessions: number;
  notesCreated: number;
  discussionsStarted: number;
  repliesPosted: number;
  practiceTimeSeconds: number;
}

// ================= SERVICE PROVIDERS =================

// 1. CERTIFICATE SERVICE
export class CertificateService {
  private certKeyPrefix = 'shaivika_user_certificates_';

  getCertificates(userId = 'default_student'): Certificate[] {
    const data = localStorage.getItem(`${this.certKeyPrefix}${userId}`);
    if (data) {
      try {
        return JSON.parse(data);
      } catch (e) {}
    }
    return [];
  }

  generateCertificate(
    courseId: string,
    courseTitle: string,
    instructorName: string,
    studentName: string,
    userId = 'default_student',
    studentId = 'STU-9921',
    courseDuration = '24 Hours',
    modulesCount = 8
  ): Certificate {
    const certs = this.getCertificates(userId);
    const existing = certs.find(c => c.courseId === courseId);
    if (existing) return existing;

    const hashInput = `${courseId}_${studentName}_${Date.now()}`;
    const verificationId = 'SAI-' + Array.from(hashInput)
      .reduce((hash, char) => 0 | (hash * 33 + char.charCodeAt(0)), 5381)
      .toString(16)
      .toUpperCase()
      .substring(0, 8);

    const newCert: Certificate = {
      id: `cert_${courseId}_${Date.now()}`,
      courseId,
      courseTitle,
      studentName,
      studentId: studentId || 'STU-' + verificationId.substring(3),
      instructorName: instructorName || 'Shaivika AI Foundation Faculty',
      completionDate: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
      verificationId,
      courseDuration,
      modulesCount,
      score: 100
    };

    certs.push(newCert);
    localStorage.setItem(`${this.certKeyPrefix}${userId}`, JSON.stringify(certs));
    
    // Log achievement statistic
    const statService = new AchievementService();
    statService.incrementStat('coursesCompleted', 1, userId);

    return newCert;
  }

  saveExternalCertificate(userId: string, cert: Certificate): void {
    const certs = this.getCertificates(userId);
    const index = certs.findIndex(c => c.courseId === cert.courseId);
    if (index >= 0) {
      certs[index] = { ...certs[index], ...cert };
    } else {
      certs.push(cert);
    }
    localStorage.setItem(`${this.certKeyPrefix}${userId}`, JSON.stringify(certs));
  }

  checkEligibilityAndGenerate(coursesProgress: any[], studentName: string, userId = 'default_student'): Certificate[] {
    const certs = this.getCertificates(userId);
    let changed = false;

    coursesProgress.forEach((p) => {
      // Must be 100% completed
      if (p.percentage === 100) {
        const courseIdStr = String(p.course.id);
        const existing = certs.find(c => c.courseId === courseIdStr);
        if (!existing) {
          const hashInput = `${courseIdStr}_${studentName}_${Date.now()}`;
          const verificationId = 'SAI-' + Math.abs(Array.from(hashInput)
            .reduce((hash, char) => 0 | (hash * 33 + char.charCodeAt(0)), 5381))
            .toString(16)
            .toUpperCase()
            .substring(0, 8);

          const modulesCount = (p.course.modules && p.course.modules.length) || (p.course.syllabus && p.course.syllabus.length) || 8;
          const newCert: Certificate = {
            id: `cert_${courseIdStr}_${Date.now()}`,
            courseId: courseIdStr,
            courseTitle: p.course.title,
            studentName,
            instructorName: p.course.instructor || 'Shaivika AI Foundation Faculty',
            completionDate: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
            verificationId,
            modulesCount
          };
          certs.push(newCert);
          changed = true;
          toast.success(`🎓 Congratulations! You unlocked the Certificate for ${p.course.title}!`);
        }
      }
    });

    if (changed) {
      localStorage.setItem(`${this.certKeyPrefix}${userId}`, JSON.stringify(certs));
      const statService = new AchievementService();
      statService.incrementStat('coursesCompleted', 1, userId);
    }

    return certs;
  }
}

// 2. ACHIEVEMENT SERVICE (TRACKER & STREAKS)
export class AchievementService {
  private statsKeyPrefix = 'shaivika_achievement_stats_';
  private streakKeyPrefix = 'shaivika_user_streak_';

  getStats(userId = 'default_student'): AchievementStats {
    const data = localStorage.getItem(`${this.statsKeyPrefix}${userId}`);
    if (data) {
      try {
        return JSON.parse(data);
      } catch (e) {}
    }
    // Fresh initial stats mapping to actual user workspace activities
    return {
      coursesCompleted: 0,
      lessonsCompleted: 0,
      quizAttempts: 0,
      assignmentsSubmitted: 0,
      codingChallengesSolved: 0,
      aiAssistantSessions: 0,
      notesCreated: 0,
      discussionsStarted: 0,
      repliesPosted: 0,
      practiceTimeSeconds: 0
    };
  }

  incrementStat(statName: keyof AchievementStats, amount = 1, userId = 'default_student'): AchievementStats {
    // Quiz/assignment/practice activity also counts toward the daily streak.
    try { this.checkAndUpdateStreak(userId); } catch {}
    const stats = this.getStats(userId);
    stats[statName] = (stats[statName] || 0) + amount;
    localStorage.setItem(`${this.statsKeyPrefix}${userId}`, JSON.stringify(stats));

    return stats;
  }

  trackPracticeTime(seconds: number, userId = 'default_student'): void {
    const stats = this.getStats(userId);
    stats.practiceTimeSeconds += seconds;
    localStorage.setItem(`${this.statsKeyPrefix}${userId}`, JSON.stringify(stats));
  }

  private getStoredStreaks(userId = 'default_student'): Partial<StreakState> {
    const data = localStorage.getItem(`${this.streakKeyPrefix}${userId}`);
    if (data) {
      try {
        return JSON.parse(data);
      } catch (e) {}
    }
    return {};
  }

  /** Displayed streak: 0 after a missed day, even before next activity. */
  getStreaks(userId = 'default_student'): StreakState {
    return effectiveStreak(this.getStoredStreaks(userId), kolkataDateKey());
  }

  checkAndUpdateStreak(userId = 'default_student'): StreakState {
    const { state, firstToday, continued } = recordStreakActivity(
      this.getStoredStreaks(userId),
      kolkataDateKey(),
    );
    if (!firstToday) return state; // Already active today (IST).

    localStorage.setItem(`${this.streakKeyPrefix}${userId}`, JSON.stringify(state));
    if (continued) {
      toast.success(`🔥 Learning Streak active! Day ${state.dailyStreak} in a row.`);
    } else {
      toast.info('⏰ Welcome back! A new daily learning streak has started.');
    }
    return state;
  }
}
