import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  FileCheck2,
  GraduationCap,
  MessageSquareText,
  Pencil,
} from 'lucide-react';
import type { HealthStatus, NavSection, QuizAttempt, StudentProgress } from '../types';
import { GeminiConfigNotice } from './GeminiConfigNotice';

interface DashboardViewProps {
  progress: StudentProgress;
  health: HealthStatus | null;
  onRefreshHealth: () => void;
  onNavigate: (section: NavSection) => void;
  onUpdateName: (name: string) => void;
  onReviewQuizAttempt: (attempt: QuizAttempt) => void;
  onQuickStartTopic: (subject: string, topic: string) => void;
}

const HERO_IMAGE_PATH = '/src/assets/images/eduassist_study_desk_1796097052199.jpg';

export const DashboardView: React.FC<DashboardViewProps> = ({
  progress,
  health,
  onRefreshHealth,
  onNavigate,
  onUpdateName,
  onReviewQuizAttempt,
  onQuickStartTopic,
}) => {
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(progress.studentName);
  const [imageFailed, setImageFailed] = useState(false);

  const averageScore =
    progress.totalQuizQuestionsAnswered > 0
      ? Math.round((progress.totalQuizCorrect / progress.totalQuizQuestionsAnswered) * 100)
      : null;

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameDraft.trim();
    if (trimmed) {
      onUpdateName(trimmed);
    } else {
      setNameDraft(progress.studentName);
    }
    setEditingName(false);
  };

  const features = [
    {
      id: 'assistant' as NavSection,
      title: 'AI Learning Assistant',
      description:
        'Ask any academic question and get clear, beginner-friendly explanations with everyday examples.',
      actionLabel: 'Open Assistant',
      icon: MessageSquareText,
    },
    {
      id: 'quiz' as NavSection,
      title: 'Quiz Generator & Explanations',
      description:
        'Create custom multiple-choice practice quizzes and review step-by-step reasoning for every answer.',
      actionLabel: 'Build a Quiz',
      icon: FileCheck2,
    },
    {
      id: 'topics' as NavSection,
      title: 'Topic-Based Learning',
      description:
        'Choose a subject or enter any topic to generate an organized study guide with worked examples.',
      actionLabel: 'Explore Topics',
      icon: Compass,
    },
  ];

  const recommendedStarters = [
    { subject: 'Biology', topic: 'Photosynthesis' },
    { subject: 'Mathematics', topic: 'Linear Equations' },
    { subject: 'Computer Science', topic: 'Binary Numbers' },
  ];

  return (
    <div className="space-y-8">
      {health && !health.geminiConfigured && (
        <GeminiConfigNotice message={health.message} onRetry={onRefreshHealth} />
      )}

      {/* Welcome Hero Split */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
          <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-7">
            <div>
              <p className="text-xs font-semibold tracking-wide text-blue-700">
                SDG 4 · Quality Education
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-3">
                {editingName ? (
                  <form onSubmit={handleSaveName} className="flex items-center gap-2">
                    <label htmlFor="student-name-input" className="sr-only">
                      Student name
                    </label>
                    <input
                      id="student-name-input"
                      type="text"
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      maxLength={32}
                      autoFocus
                      className="rounded-lg border border-blue-300 bg-white px-3 py-1.5 text-lg font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Save
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center gap-2.5">
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl [text-wrap:balance]">
                      Welcome back, {progress.studentName}
                    </h1>
                    <button
                      type="button"
                      onClick={() => {
                        setNameDraft(progress.studentName);
                        setEditingName(true);
                      }}
                      aria-label="Edit student name"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-blue-600"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>

              <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-slate-600">
                Your personal study companion for clear explanations, guided topic breakdowns, and
                practice quizzes with step-by-step feedback.
              </p>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('assistant')}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
              >
                Ask AI Learning Assistant
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('quiz')}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition-colors hover:border-blue-200 hover:bg-blue-50/60 hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
              >
                Generate Practice Quiz
              </button>
            </div>
          </div>

          <div className="relative min-h-[220px] border-t border-slate-200 bg-blue-50 lg:col-span-5 lg:border-t-0 lg:border-l">
            {!imageFailed ? (
              <img
                src={HERO_IMAGE_PATH}
                alt="Organized student study desk with open textbooks, geometry notes, and digital learning tools"
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
                className="h-full w-full object-cover lg:h-full"
              />
            ) : (
              <div className="flex h-full min-h-[220px] flex-col items-center justify-center bg-gradient-to-br from-blue-600 to-sky-500 p-8 text-center text-white">
                <GraduationCap className="h-12 w-12 opacity-90" aria-hidden="true" />
                <p className="mt-3 text-base font-semibold">Focused Study Workspace</p>
                <p className="mt-1 text-xs text-blue-100">
                  Clear concepts, active practice, and step-by-step review
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Learning Activity Summary */}
      <section aria-labelledby="activity-summary-heading">
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 id="activity-summary-heading" className="text-lg font-semibold text-slate-900">
            Learning Activity Summary
          </h2>
          <p className="text-xs text-slate-500">Saved on this device</p>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Questions Asked</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {progress.questionsAsked}
            </p>
            <p className="mt-1 text-xs text-slate-500">AI Tutor conversations</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Quizzes Completed</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {progress.quizzesCompleted}
            </p>
            <p className="mt-1 text-xs text-slate-500">Practice assessments</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Average Quiz Score</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-blue-700 tabular-nums">
              {averageScore !== null ? `${averageScore}%` : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {averageScore !== null
                ? `${progress.totalQuizCorrect} of ${progress.totalQuizQuestionsAnswered} correct`
                : 'Complete a quiz to track'}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Topics Studied</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {progress.topicsStudied.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">Structured study guides</p>
          </div>
        </div>
      </section>

      {/* Core Learning Features */}
      <section aria-labelledby="features-heading">
        <h2 id="features-heading" className="mb-4 text-lg font-semibold text-slate-900">
          Learning Tools
        </h2>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 transition-colors hover:border-blue-300"
              >
                <div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-slate-900">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {feature.description}
                  </p>
                </div>
                <div className="mt-5 pt-2">
                  <button
                    type="button"
                    onClick={() => onNavigate(feature.id)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 transition-colors hover:text-blue-800 focus-visible:outline-2 focus-visible:outline-blue-600 whitespace-nowrap"
                  >
                    {feature.actionLabel}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent Activity & Quick Topic Launch */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-base font-semibold text-slate-900">Recent Study Activity</h2>
            {progress.quizHistory.length > 0 && (
              <span className="text-xs text-slate-500">
                Click a quiz to review step-by-step explanations
              </span>
            )}
          </div>

          {progress.recentActivities.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center">
              <BookOpen className="mx-auto h-7 w-7 text-blue-600" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-slate-900">No study sessions yet</p>
              <p className="mt-1 text-sm text-slate-600">
                Ask your first question, explore a topic guide, or generate a practice quiz to see
                your progress here.
              </p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {progress.recentActivities.slice(0, 6).map((item) => {
                const matchingQuiz =
                  item.type === 'quiz'
                    ? progress.quizHistory.find((q) => q.id === item.id)
                    : undefined;
                return (
                  <li key={item.id} className="flex items-center justify-between gap-4 py-3.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">{item.title}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {item.detail}
                        <span aria-hidden="true"> · </span>
                        {new Date(item.timestamp).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </p>
                    </div>
                    {matchingQuiz && (
                      <button
                        type="button"
                        onClick={() => onReviewQuizAttempt(matchingQuiz)}
                        className="shrink-0 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-100 whitespace-nowrap"
                      >
                        Review Answers
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <h2 className="text-base font-semibold text-slate-900">Quick-Start Study Topics</h2>
          <p className="mt-1 text-sm text-slate-600">
            Jump directly into a beginner-friendly topic guide.
          </p>
          <div className="mt-4 divide-y divide-slate-100">
            {recommendedStarters.map((starter) => (
              <button
                key={starter.topic}
                type="button"
                onClick={() => onQuickStartTopic(starter.subject, starter.topic)}
                className="flex w-full items-center justify-between gap-3 py-3.5 text-left transition-colors hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-blue-600"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">{starter.topic}</p>
                  <p className="text-xs text-slate-500">{starter.subject}</p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
