export type NavSection = 'dashboard' | 'assistant' | 'quiz' | 'topics';

export interface HealthStatus {
  ok: boolean;
  geminiConfigured: boolean;
  message?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: number;
  subject?: string;
  topic?: string;
}

export type QuizDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  conceptTag: string;
  stepByStepExplanation: string[];
  simpleExample: string;
  optionFeedback: string[];
}

export interface GeneratedQuiz {
  id: string;
  title: string;
  subject: string;
  topic: string;
  difficulty: QuizDifficulty;
  questions: QuizQuestion[];
  createdAt: number;
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  title: string;
  subject: string;
  topic: string;
  difficulty: QuizDifficulty;
  score: number;
  totalQuestions: number;
  selectedAnswers: Record<string, number>;
  questions: QuizQuestion[];
  completedAt: number;
}

export interface TopicConcept {
  name: string;
  plainExplanation: string;
  everydayAnalogy: string;
}

export interface TopicStudyGuide {
  id: string;
  subject: string;
  topic: string;
  overview: string;
  learningObjectives: string[];
  keyConcepts: TopicConcept[];
  stepByStepBreakdown: string[];
  workedExample: {
    problem: string;
    solutionSteps: string[];
    takeaway: string;
  };
  suggestedQuestions: string[];
  generatedAt: number;
}

export interface LearningActivityLog {
  id: string;
  type: 'chat' | 'quiz' | 'topic';
  title: string;
  detail: string;
  timestamp: number;
}

export interface StudentProgress {
  studentName: string;
  questionsAsked: number;
  quizzesCompleted: number;
  totalQuizQuestionsAnswered: number;
  totalQuizCorrect: number;
  topicsStudied: string[];
  quizHistory: QuizAttempt[];
  recentActivities: LearningActivityLog[];
}
