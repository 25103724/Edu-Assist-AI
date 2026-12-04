import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  HelpCircle,
  Loader2,
  MessageSquareText,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { SUBJECT_CATALOG, SUBJECT_NAMES } from '../data/curriculum';
import type {
  GeneratedQuiz,
  HealthStatus,
  QuizAttempt,
  QuizDifficulty,
  QuizQuestion,
} from '../types';
import { GeminiConfigNotice } from './GeminiConfigNotice';
import { RichText } from './RichText';

interface QuizViewProps {
  prefill?: { subject: string; topic: string } | null;
  onClearPrefill: () => void;
  reviewAttempt?: QuizAttempt | null;
  onClearReviewAttempt: () => void;
  onQuizCompleted: (attempt: QuizAttempt) => void;
  onAskAssistant: (subject: string, topic: string, prompt: string) => void;
  health: HealthStatus | null;
  onRefreshHealth: () => void;
}

const QUESTION_COUNTS = [3, 5, 7, 10];
const DIFFICULTIES: QuizDifficulty[] = ['Beginner', 'Intermediate', 'Advanced'];

export const QuizView: React.FC<QuizViewProps> = ({
  prefill,
  onClearPrefill,
  reviewAttempt,
  onClearReviewAttempt,
  onQuizCompleted,
  onAskAssistant,
  health,
  onRefreshHealth,
}) => {
  const [subject, setSubject] = useState<string>('Mathematics');
  const [customSubject, setCustomSubject] = useState<string>('');
  const [topic, setTopic] = useState<string>('Linear Equations');
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('Beginner');

  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [error, setError] = useState<{ message: string; isConfig: boolean } | null>(null);

  const [activeQuiz, setActiveQuiz] = useState<GeneratedQuiz | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [submittedAttempt, setSubmittedAttempt] = useState<QuizAttempt | null>(null);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'incorrect'>('all');

  const [deepExplanations, setDeepExplanations] = useState<Record<string, string>>({});
  const [loadingExplainId, setLoadingExplainId] = useState<string | null>(null);
  const [explainErrors, setExplainErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (prefill) {
      if (SUBJECT_NAMES.includes(prefill.subject)) {
        setSubject(prefill.subject);
        setCustomSubject('');
      } else {
        setSubject('Custom');
        setCustomSubject(prefill.subject);
      }
      setTopic(prefill.topic);
      setActiveQuiz(null);
      setSubmittedAttempt(null);
      setError(null);
      onClearPrefill();
    }
  }, [prefill, onClearPrefill]);

  useEffect(() => {
    if (reviewAttempt) {
      setSubmittedAttempt(reviewAttempt);
      setActiveQuiz(null);
      setReviewFilter('all');
      setError(null);
      onClearReviewAttempt();
    }
  }, [reviewAttempt, onClearReviewAttempt]);

  const effectiveSubject = subject === 'Custom' ? customSubject.trim() : subject;
  const activeCatalogItem = SUBJECT_CATALOG.find((item) => item.name === subject);

  const handleGenerateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveSubject || !topic.trim() || isGenerating) return;

    setError(null);
    setIsGenerating(true);
    setSubmittedAttempt(null);
    setDeepExplanations({});
    setExplainErrors({});

    try {
      const response = await fetch('/api/quiz/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: effectiveSubject,
          topic: topic.trim(),
          questionCount,
          difficulty,
        }),
      });

      const data = (await response.json()) as GeneratedQuiz & {
        error?: string;
        code?: string;
      };

      if (!response.ok || !Array.isArray(data.questions)) {
        const isConfig =
          response.status === 503 ||
          response.status === 403 ||
          data.code === 'GEMINI_NOT_CONFIGURED' ||
          data.code === 'GEMINI_AUTH_ERROR';
        setError({
          message: data.error || 'Could not generate your quiz. Please try again.',
          isConfig,
        });
        return;
      }

      setActiveQuiz(data);
      setSelectedAnswers({});
    } catch {
      setError({
        message: 'Network error while generating your quiz. Please check your connection.',
        isConfig: false,
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSelectOption = (questionId: string, optionIndex: number) => {
    setSelectedAnswers((prev) => ({
      ...prev,
      [questionId]: optionIndex,
    }));
  };

  const handleSubmitQuiz = () => {
    if (!activeQuiz) return;
    let correctCount = 0;
    activeQuiz.questions.forEach((q) => {
      if (selectedAnswers[q.id] === q.correctIndex) {
        correctCount += 1;
      }
    });

    const attempt: QuizAttempt = {
      id: `attempt-${Date.now()}`,
      quizId: activeQuiz.id,
      title: activeQuiz.title,
      subject: activeQuiz.subject,
      topic: activeQuiz.topic,
      difficulty: activeQuiz.difficulty,
      score: correctCount,
      totalQuestions: activeQuiz.questions.length,
      selectedAnswers: { ...selectedAnswers },
      questions: activeQuiz.questions,
      completedAt: Date.now(),
    };

    setSubmittedAttempt(attempt);
    setReviewFilter('all');
    onQuizCompleted(attempt);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFetchDeepExplanation = async (
    question: QuizQuestion,
    selectedIndex: number | undefined,
    attemptSubject: string,
    attemptTopic: string
  ) => {
    if (loadingExplainId === question.id) return;
    setLoadingExplainId(question.id);
    setExplainErrors((prev) => ({ ...prev, [question.id]: '' }));

    try {
      const response = await fetch('/api/quiz/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: attemptSubject,
          topic: attemptTopic,
          question: question.question,
          options: question.options,
          selectedIndex,
          correctIndex: question.correctIndex,
        }),
      });

      const data = (await response.json()) as { explanation?: string; error?: string };
      if (!response.ok || !data.explanation) {
        setExplainErrors((prev) => ({
          ...prev,
          [question.id]: data.error || 'Could not load extra explanation right now.',
        }));
        return;
      }

      setDeepExplanations((prev) => ({
        ...prev,
        [question.id]: data.explanation as string,
      }));
    } catch {
      setExplainErrors((prev) => ({
        ...prev,
        [question.id]: 'Network error while requesting explanation.',
      }));
    } finally {
      setLoadingExplainId(null);
    }
  };

  const resetToSetup = () => {
    setActiveQuiz(null);
    setSubmittedAttempt(null);
    setSelectedAnswers({});
    setError(null);
  };

  // Stage 3: Quiz Results & Step-by-Step Explanations
  if (submittedAttempt) {
    const percentage = Math.round(
      (submittedAttempt.score / submittedAttempt.totalQuestions) * 100
    );
    const displayedQuestions =
      reviewFilter === 'incorrect'
        ? submittedAttempt.questions.filter(
            (q) => submittedAttempt.selectedAnswers[q.id] !== q.correctIndex
          )
        : submittedAttempt.questions;

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={resetToSetup}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            New Practice Quiz
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveQuiz({
                id: `quiz-retake-${Date.now()}`,
                title: submittedAttempt.title,
                subject: submittedAttempt.subject,
                topic: submittedAttempt.topic,
                difficulty: submittedAttempt.difficulty,
                questions: submittedAttempt.questions,
                createdAt: Date.now(),
              });
              setSelectedAnswers({});
              setSubmittedAttempt(null);
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-sm font-semibold text-blue-700 transition-colors hover:bg-blue-100 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Retake This Quiz
          </button>
        </div>

        {/* Score Summary Banner */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-medium text-blue-700">
                {submittedAttempt.subject}
                <span aria-hidden="true"> · </span>
                {submittedAttempt.topic}
                <span aria-hidden="true"> · </span>
                {submittedAttempt.difficulty}
              </p>
              <h1 className="mt-2 text-2xl font-bold text-slate-900">{submittedAttempt.title}</h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {percentage >= 80
                  ? 'Strong mastery of this topic. Review the step-by-step explanations below to lock in every concept.'
                  : percentage >= 50
                  ? 'Good progress. Walk through each step-by-step explanation below to strengthen the concepts you missed.'
                  : 'Great practice run. Read the simple examples and step-by-step reasoning below to build confidence.'}
              </p>
            </div>

            <div className="shrink-0 rounded-xl border border-blue-200 bg-blue-50/70 px-6 py-4 text-left sm:text-right">
              <p className="text-xs font-medium text-blue-800">Final Score</p>
              <p className="mt-1 font-mono text-3xl font-bold text-blue-700 tabular-nums">
                {submittedAttempt.score}/{submittedAttempt.totalQuestions}
              </p>
              <p className="mt-0.5 font-mono text-sm font-semibold text-slate-700 tabular-nums">
                {percentage}% Accuracy
              </p>
            </div>
          </div>
        </section>

        {/* Step-by-Step Explanations Section */}
        <section className="space-y-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Step-by-Step Explanations</h2>
              <p className="text-sm text-slate-600">
                Clear breakdown of why each answer is correct or incorrect, with simple examples.
              </p>
            </div>

            <div className="flex items-center gap-1 self-start rounded-lg border border-slate-200 bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setReviewFilter('all')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  reviewFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All Questions ({submittedAttempt.totalQuestions})
              </button>
              <button
                type="button"
                onClick={() => setReviewFilter('incorrect')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  reviewFilter === 'incorrect'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Needs Review ({submittedAttempt.totalQuestions - submittedAttempt.score})
              </button>
            </div>
          </div>

          {displayedQuestions.length === 0 ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" aria-hidden="true" />
              <p className="mt-2 text-base font-semibold text-slate-900">
                Every question was answered correctly!
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Switch to &ldquo;All Questions&rdquo; if you still want to review the step-by-step
                reasoning.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {displayedQuestions.map((q) => {
                const originalIndex = submittedAttempt.questions.findIndex((item) => item.id === q.id);
                const selectedIndex = submittedAttempt.selectedAnswers[q.id];
                const isCorrect = selectedIndex === q.correctIndex;
                const extraExplanation = deepExplanations[q.id];
                const explainError = explainErrors[q.id];

                return (
                  <article
                    key={q.id}
                    className="rounded-xl border border-slate-200 bg-white p-6 space-y-5"
                  >
                    {/* Question Header */}
                    <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                      <div>
                        <p className="text-xs font-medium text-slate-500">
                          Question {originalIndex + 1}
                          <span aria-hidden="true"> · </span>
                          {q.conceptTag}
                        </p>
                        <h3 className="mt-1.5 text-base font-semibold text-slate-900">
                          {q.question}
                        </h3>
                      </div>

                      <div
                        className={`inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
                          isCorrect
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-red-50 text-red-700 border border-red-200'
                        }`}
                      >
                        {isCorrect ? (
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {isCorrect ? 'Correct' : 'Incorrect'}
                      </div>
                    </div>

                    {/* Options with per-choice feedback */}
                    <div className="space-y-2">
                      {q.options.map((opt, optIdx) => {
                        const isOptionCorrect = optIdx === q.correctIndex;
                        const isOptionSelected = optIdx === selectedIndex;
                        const letter = String.fromCharCode(65 + optIdx);
                        const feedback = q.optionFeedback?.[optIdx];

                        let borderClass = 'border-slate-200 bg-slate-50/50';
                        if (isOptionCorrect) {
                          borderClass = 'border-emerald-300 bg-emerald-50/60';
                        } else if (isOptionSelected && !isOptionCorrect) {
                          borderClass = 'border-red-300 bg-red-50/60';
                        }

                        return (
                          <div
                            key={optIdx}
                            className={`rounded-lg border p-3.5 ${borderClass}`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-sm font-medium text-slate-900">
                                <span className="mr-2 font-mono text-xs font-semibold text-slate-500">
                                  {letter}.
                                </span>
                                {opt}
                              </p>
                              <div className="flex items-center gap-2 text-xs font-semibold">
                                {isOptionSelected && (
                                  <span className="text-slate-700">Your Answer</span>
                                )}
                                {isOptionSelected && isOptionCorrect && (
                                  <span aria-hidden="true" className="text-slate-400">
                                    ·
                                  </span>
                                )}
                                {isOptionCorrect && (
                                  <span className="text-emerald-700">Correct Answer</span>
                                )}
                              </div>
                            </div>
                            {feedback && (
                              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                                {feedback}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Step-by-step reasoning + Simple Example */}
                    <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 md:grid-cols-12">
                      <div className="md:col-span-7">
                        <p className="text-xs font-semibold text-blue-700">
                          Step-by-Step Explanation
                        </p>
                        <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
                          {q.stepByStepExplanation.map((step, sIdx) => (
                            <li key={sIdx}>{step}</li>
                          ))}
                        </ol>
                      </div>

                      <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4 md:col-span-5">
                        <p className="text-xs font-semibold text-blue-800">Simple Example</p>
                        <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                          {q.simpleExample}
                        </p>
                      </div>
                    </div>

                    {/* Deep Dive AI Explanation / Follow-Up */}
                    <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
                      <button
                        type="button"
                        onClick={() =>
                          void handleFetchDeepExplanation(
                            q,
                            selectedIndex,
                            submittedAttempt.subject,
                            submittedAttempt.topic
                          )
                        }
                        disabled={loadingExplainId === q.id}
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-60 whitespace-nowrap"
                      >
                        {loadingExplainId === q.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {extraExplanation ? 'Refresh Deeper Walkthrough' : 'Get Deeper AI Walkthrough'}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onAskAssistant(
                            submittedAttempt.subject,
                            submittedAttempt.topic,
                            `Can you help me understand this quiz question in simple terms?\n\nQuestion: ${q.question}\nCorrect answer: ${q.options[q.correctIndex]}`
                          )
                        }
                        className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-100 whitespace-nowrap"
                      >
                        <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
                        Ask AI Assistant
                      </button>
                    </div>

                    {explainError && (
                      <div
                        role="alert"
                        className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800"
                      >
                        {explainError}
                      </div>
                    )}

                    {extraExplanation && (
                      <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4">
                        <p className="mb-2 text-xs font-semibold text-blue-800">
                          Personalized Tutor Walkthrough
                        </p>
                        <RichText text={extraExplanation} />
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    );
  }

  // Stage 2: Taking the Active Quiz
  if (activeQuiz) {
    const answeredCount = activeQuiz.questions.filter(
      (q) => selectedAnswers[q.id] !== undefined
    ).length;
    const allAnswered = answeredCount === activeQuiz.questions.length;
    const progressPercent = Math.round((answeredCount / activeQuiz.questions.length) * 100);

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={resetToSetup}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Change Topic
          </button>

          <p className="font-mono text-xs font-semibold text-slate-600 tabular-nums">
            {answeredCount} of {activeQuiz.questions.length} answered
          </p>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <p className="text-xs font-medium text-blue-700">
            {activeQuiz.subject}
            <span aria-hidden="true"> · </span>
            {activeQuiz.topic}
            <span aria-hidden="true"> · </span>
            {activeQuiz.difficulty}
          </p>
          <h1 className="mt-1.5 text-xl font-bold text-slate-900 sm:text-2xl">
            {activeQuiz.title}
          </h1>
          <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-200"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </section>

        <div className="space-y-5">
          {activeQuiz.questions.map((q, qIdx) => {
            const selected = selectedAnswers[q.id];
            return (
              <fieldset
                key={q.id}
                className="rounded-xl border border-slate-200 bg-white p-6"
              >
                <legend className="text-xs font-medium text-slate-500">
                  Question {qIdx + 1} of {activeQuiz.questions.length}
                  <span aria-hidden="true"> · </span>
                  {q.conceptTag}
                </legend>
                <p className="mt-2 text-base font-semibold text-slate-900">{q.question}</p>

                <div className="mt-4 space-y-2.5">
                  {q.options.map((opt, optIdx) => {
                    const isSelected = selected === optIdx;
                    const letter = String.fromCharCode(65 + optIdx);
                    return (
                      <label
                        key={optIdx}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                          isSelected
                            ? 'border-blue-600 bg-blue-50/70 text-slate-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-blue-200 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="radio"
                          name={`question-${q.id}`}
                          value={optIdx}
                          checked={isSelected}
                          onChange={() => handleSelectOption(q.id, optIdx)}
                          className="mt-0.5 h-4 w-4 accent-blue-600"
                        />
                        <span className="text-sm leading-relaxed">
                          <span className="mr-2 font-mono text-xs font-semibold text-slate-500">
                            {letter}.
                          </span>
                          {opt}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}
        </div>

        <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center">
          <p className="text-sm text-slate-600">
            {allAnswered
              ? 'All questions answered. Submit to see your score and step-by-step explanations.'
              : `Answer ${activeQuiz.questions.length - answeredCount} more question${
                  activeQuiz.questions.length - answeredCount === 1 ? '' : 's'
                } or submit now.`}
          </p>
          <button
            type="button"
            onClick={handleSubmitQuiz}
            disabled={answeredCount === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300 whitespace-nowrap shrink-0"
          >
            Submit Quiz & View Explanations
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  // Stage 1: Quiz Generator Setup Form
  return (
    <div className="space-y-6">
      {health && !health.geminiConfigured && (
        <GeminiConfigNotice message={health.message} onRetry={onRefreshHealth} />
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h1 className="text-xl font-bold text-slate-900">Quiz Generator</h1>
        <p className="mt-1 text-sm text-slate-600">
          Choose a subject, enter a topic, and pick the number of practice questions. After
          submitting, you will get step-by-step explanations for every answer.
        </p>

        <form onSubmit={handleGenerateQuiz} className="mt-6 space-y-6">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label
                htmlFor="quiz-subject-select"
                className="block text-sm font-semibold text-slate-800"
              >
                Subject
              </label>
              <select
                id="quiz-subject-select"
                value={subject}
                onChange={(e) => {
                  const nextSubject = e.target.value;
                  setSubject(nextSubject);
                  const found = SUBJECT_CATALOG.find((item) => item.name === nextSubject);
                  if (found && found.topics.length > 0) {
                    setTopic(found.topics[0]);
                  }
                }}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {SUBJECT_NAMES.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
                <option value="Custom">Other Subject (Custom)</option>
              </select>

              {subject === 'Custom' && (
                <div className="mt-3">
                  <label htmlFor="quiz-custom-subject" className="sr-only">
                    Custom subject name
                  </label>
                  <input
                    id="quiz-custom-subject"
                    type="text"
                    required
                    value={customSubject}
                    onChange={(e) => setCustomSubject(e.target.value)}
                    placeholder="Enter your subject (e.g., Environmental Science)"
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="quiz-topic-input"
                className="block text-sm font-semibold text-slate-800"
              >
                Topic
              </label>
              <input
                id="quiz-topic-input"
                type="text"
                required
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., Photosynthesis, Fractions, Python Loops..."
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
              {activeCatalogItem && (
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <span className="text-xs text-slate-500">Suggested:</span>
                  {activeCatalogItem.topics.slice(0, 3).map((suggestedTopic) => (
                    <button
                      key={suggestedTopic}
                      type="button"
                      onClick={() => setTopic(suggestedTopic)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                        topic === suggestedTopic
                          ? 'border-blue-600 bg-blue-50 text-blue-700'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-blue-200 hover:text-blue-700'
                      }`}
                    >
                      {suggestedTopic}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <span className="block text-sm font-semibold text-slate-800">
                Number of Questions
              </span>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {QUESTION_COUNTS.map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => setQuestionCount(count)}
                    className={`rounded-xl border py-2.5 font-mono text-sm font-semibold transition-colors tabular-nums ${
                      questionCount === count
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-blue-200 hover:bg-blue-50'
                    }`}
                  >
                    {count}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-sm font-semibold text-slate-800">Difficulty Level</span>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {DIFFICULTIES.map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setDifficulty(level)}
                    className={`rounded-xl border py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                      difficulty === level
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-blue-200 hover:bg-blue-50'
                    }`}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {error && (
            <div>
              {error.isConfig ? (
                <GeminiConfigNotice message={error.message} onRetry={onRefreshHealth} compact />
              ) : (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                  <span>{error.message}</span>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end border-t border-slate-100 pt-5">
            <button
              type="submit"
              disabled={!effectiveSubject || !topic.trim() || isGenerating}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Generating {questionCount}-Question Quiz...
                </>
              ) : (
                <>
                  Generate Practice Quiz
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
