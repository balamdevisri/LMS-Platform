import { courseAiService } from '@/services/courseAiService';

/**
 * AI autofill for admin course/lesson forms.
 *
 * Audit fix (2026-12-21, H2): this service previously POSTed to
 * {API_BASE_URL}/ai/autofill-course|lesson — wrong base AND routes that do
 * not exist. It now uses the real AI-service endpoints via courseAiService:
 *   POST {VITE_AI_API_URL}/ai/course-outline
 *   POST {VITE_AI_API_URL}/ai/course-lesson
 * (with the admin's Firebase ID token; see courseAiService).
 * Results are editable drafts for the admin form, never auto-published.
 */

export interface CourseAutofillData {
  shortDescription: string;
  fullDescription: string;
  learningOutcomes: string[];
  category: string;
  level: string;
  tags: string[];
  durationHours: number;
}

export interface LessonAutofillData {
  title: string;
  content: string;
  estimatedReadMinutes: number;
}

class AiAutofillService {
  async autofillCourse(params: {
    title: string;
    category?: string;
    level?: string;
  }): Promise<CourseAutofillData> {
    const { outline } = await courseAiService.generateOutline({
      topic: params.title,
      level: params.level || 'Beginner',
      language: 'English',
      lessonCount: 12,
      notes: params.category ? `Category: ${params.category}` : undefined,
    });
    const moduleTitles = outline.modules.map((m) => m.title).filter(Boolean);
    const lessonCount = outline.modules.reduce((n, m) => n + m.lessons.length, 0);
    return {
      shortDescription: outline.description || `${params.title} — structured, hands-on engineering track.`,
      fullDescription:
        outline.description ||
        `Learn ${params.title} through structured modules, browser practice labs, and mentored projects.`,
      learningOutcomes: moduleTitles,
      category: params.category || 'Engineering',
      level: params.level || 'Beginner',
      tags: moduleTitles.slice(0, 6),
      // Editable estimate for the admin form (~1 hour per lesson), not a claim.
      durationHours: Math.max(1, lessonCount),
    };
  }

  async autofillLesson(params: {
    lessonTitle: string;
    courseTitle?: string;
    category?: string;
    level?: string;
  }): Promise<LessonAutofillData> {
    const { markdown } = await courseAiService.generateLesson({
      topic: params.courseTitle || params.lessonTitle,
      level: params.level || 'Beginner',
      language: 'English',
      moduleTitle: params.category || 'General',
      lessonTitle: params.lessonTitle,
    });
    const words = markdown.trim().split(/\s+/).filter(Boolean).length;
    return {
      title: params.lessonTitle,
      content: markdown,
      estimatedReadMinutes: Math.max(1, Math.ceil(words / 180)),
    };
  }
}

export const aiAutofillService = new AiAutofillService();
export default aiAutofillService;
