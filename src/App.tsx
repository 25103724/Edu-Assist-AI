import React, { useCallback, useEffect, useState } from 'react';
import {
  Compass,
  FileCheck2,
  GraduationCap,
  LayoutDashboard,
  Menu,
  MessageSquareText,
  X,
} from 'lucide-react';
import { AssistantView } from './components/AssistantView';
import { DashboardView } from './components/DashboardView';
import { QuizView } from './components/QuizView';
import { TopicsView } from './components/TopicsView';
import type {
  ChatMessage,
  HealthStatus,
  NavSection,
  QuizAttempt,
  StudentProgress,
} from './types';

const STORAGE_KEY = 'eduassist_student_progress_v1';

const DEFAULT_PROGRESS: StudentProgress = {
  studentName: 'Student',
  questionsAsked: 0,
  quizzesCompleted: 0,
  totalQuizQuestionsAnswered: 0,
  totalQuizCorrect: 0,
  topicsStudied: [],
  quizHistory: [],
  recentActivities: [],
};

function loadSavedProgress(): StudentProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<StudentProgress>;
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      topicsStudied: Array.isArray(parsed.topicsStudied) ? parsed.topicsStudied : [],
      quizHistory: Array.isArray(parsed.quizHistory) ? parsed.quizHistory : [],
      recentActivities: Array.isArray(parsed.recentActivities) ? parsed.recentActivities : [],
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [progress, setProgress] = useState<StudentProgress>(() => loadSavedProgress());
  const [health, setHealth] = useState<HealthStatus | null>(null);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [assistantInitialPrompt, setAssistantInitialPrompt] = useState<{
    subject?: string;
    topic?: string;
    prompt?: string;
  } | null>(null);

  const [quizPrefill, setQuizPrefill] = useState<{ subject: string; topic: string } | null>(null);
  const [quizReviewAttempt, setQuizReviewAttempt] = useState<QuizAttempt | null>(null);
  const [topicRequest, setTopicRequest] = useState<{ subject: string; topic: string } | null>(null);

  const fetchHealth = useCallback(async () => {
    try {
      const res = await fetch('/api/health');
      if (!res.ok) return;
      const data = (await res.json()) as HealthStatus;
      setHealth(data);
    } catch {
      setHealth({
        ok: false,
        geminiConfigured: false,
        message: 'Could not verify backend AI status. Make sure the server is running.',
      });
    }
  }, []);

  useEffect(() => {
    void fetchHealth();
  }, [fetchHealth]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Ignore storage quota errors silently
    }
  }, [progress]);

  const handleNavigate = (section: NavSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUpdateName = (name: string) => {
    setProgress((prev) => ({ ...prev, studentName: name }));
  };

  const handleQuestionAsked = (subject?: string, topic?: string) => {
    setProgress((prev) => ({
      ...prev,
      questionsAsked: prev.questionsAsked + 1,
      recentActivities: [
        {
          id: `chat-${Date.now()}`,
          type: 'chat' as const,
          title: topic || 'Asked AI Learning Assistant',
          detail: subject ? `${subject} · AI Tutor` : 'AI Learning Assistant',
          timestamp: Date.now(),
        },
        ...prev.recentActivities,
      ].slice(0, 20),
    }));
  };

  const handleQuizCompleted = (attempt: QuizAttempt) => {
    setProgress((prev) => ({
      ...prev,
      quizzesCompleted: prev.quizzesCompleted + 1,
      totalQuizQuestionsAnswered: prev.totalQuizQuestionsAnswered + attempt.totalQuestions,
      totalQuizCorrect: prev.totalQuizCorrect + attempt.score,
      quizHistory: [attempt, ...prev.quizHistory].slice(0, 15),
      recentActivities: [
        {
          id: attempt.id,
          type: 'quiz' as const,
          title: attempt.title,
          detail: `${attempt.score}/${attempt.totalQuestions} correct · ${attempt.subject}`,
          timestamp: attempt.completedAt,
        },
        ...prev.recentActivities,
      ].slice(0, 20),
    }));
  };

  const handleTopicStudied = (subject: string, topic: string) => {
    const label = `${subject}: ${topic}`;
    setProgress((prev) => {
      const nextTopics = prev.topicsStudied.includes(label)
        ? prev.topicsStudied
        : [label, ...prev.topicsStudied];
      return {
        ...prev,
        topicsStudied: nextTopics,
        recentActivities: [
          {
            id: `topic-${Date.now()}`,
            type: 'topic' as const,
            title: `Studied ${topic}`,
            detail: `${subject} · Topic Guide`,
            timestamp: Date.now(),
          },
          ...prev.recentActivities,
        ].slice(0, 20),
      };
    });
  };

  const handleAskAssistant = (subject: string, topic: string, prompt: string) => {
    setAssistantInitialPrompt({ subject, topic, prompt });
    handleNavigate('assistant');
  };

  const handleStartQuizForTopic = (subject: string, topic: string) => {
    setQuizPrefill({ subject, topic });
    handleNavigate('quiz');
  };

  const handleReviewQuizAttempt = (attempt: QuizAttempt) => {
    setQuizReviewAttempt(attempt);
    handleNavigate('quiz');
  };

  const handleQuickStartTopic = (subject: string, topic: string) => {
    setTopicRequest({ subject, topic });
    handleNavigate('topics');
  };

  const navItems: Array<{
    id: NavSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'assistant', label: 'AI Assistant', icon: MessageSquareText },
    { id: 'quiz', label: 'Quiz Generator', icon: FileCheck2 },
    { id: 'topics', label: 'Topic Learning', icon: Compass },
  ];

  const avgScore =
    progress.totalQuizQuestionsAnswered > 0
      ? `${Math.round((progress.totalQuizCorrect / progress.totalQuizQuestionsAnswered) * 100)}%`
      : '—';

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white">
      <div>
        {/* Brand Header */}
        <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
            <GraduationCap className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <span className="block truncate text-base font-bold tracking-tight text-slate-900">
              EduAssist AI
            </span>
            <span className="block truncate text-xs text-slate-500">Student Companion</span>
          </div>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Primary navigation" className="space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-blue-50 hover:text-blue-700'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Sidebar Footer Summary & SDG 4 Note */}
      <div className="border-t border-slate-200 p-4 space-y-4">
        <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3.5">
          <p className="text-xs font-semibold text-blue-900">Your Study Snapshot</p>
          <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
            <div>
              <p className="text-slate-500">Quizzes</p>
              <p className="font-mono font-semibold text-slate-900 tabular-nums">
                {progress.quizzesCompleted}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Avg. Score</p>
              <p className="font-mono font-semibold text-blue-700 tabular-nums">{avgScore}</p>
            </div>
          </div>
        </div>

        <p className="px-1 text-xs leading-relaxed text-slate-500">
          Supporting UN SDG 4: Quality Education — accessible learning tools for every student.
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64 lg:border-r lg:border-slate-200">
        {sidebarContent}
      </aside>

      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <button
          type="button"
          onClick={() => handleNavigate('dashboard')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
            <GraduationCap className="h-4 w-4" aria-hidden="true" />
          </div>
          <span className="text-base font-bold tracking-tight text-slate-900">EduAssist AI</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((open) => !open)}
          aria-expanded={mobileMenuOpen}
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-blue-50 hover:text-blue-700"
        >
          {mobileMenuOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-72 border-r border-slate-200 bg-white">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64">
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {activeSection === 'dashboard' && (
            <DashboardView
              progress={progress}
              health={health}
              onRefreshHealth={() => void fetchHealth()}
              onNavigate={handleNavigate}
              onUpdateName={handleUpdateName}
              onReviewQuizAttempt={handleReviewQuizAttempt}
              onQuickStartTopic={handleQuickStartTopic}
            />
          )}

          {activeSection === 'assistant' && (
            <AssistantView
              messages={chatMessages}
              onSetMessages={setChatMessages}
              initialPrompt={assistantInitialPrompt}
              onClearInitialPrompt={() => setAssistantInitialPrompt(null)}
              onQuestionAsked={handleQuestionAsked}
              health={health}
              onRefreshHealth={() => void fetchHealth()}
            />
          )}

          {activeSection === 'quiz' && (
            <QuizView
              prefill={quizPrefill}
              onClearPrefill={() => setQuizPrefill(null)}
              reviewAttempt={quizReviewAttempt}
              onClearReviewAttempt={() => setQuizReviewAttempt(null)}
              onQuizCompleted={handleQuizCompleted}
              onAskAssistant={handleAskAssistant}
              health={health}
              onRefreshHealth={() => void fetchHealth()}
            />
          )}

          {activeSection === 'topics' && (
            <TopicsView
              initialTopicRequest={topicRequest}
              onClearInitialTopicRequest={() => setTopicRequest(null)}
              onTopicStudied={handleTopicStudied}
              onStartQuizForTopic={handleStartQuizForTopic}
              onAskAssistant={handleAskAssistant}
              health={health}
              onRefreshHealth={() => void fetchHealth()}
            />
          )}
        </main>
      </div>
    </div>
  );
}
