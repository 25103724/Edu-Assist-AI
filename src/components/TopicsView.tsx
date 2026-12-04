import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileCheck2,
  Loader2,
  MessageSquareText,
  Search,
} from 'lucide-react';
import { SUBJECT_CATALOG } from '../data/curriculum';
import type { HealthStatus, TopicStudyGuide } from '../types';
import { GeminiConfigNotice } from './GeminiConfigNotice';

interface TopicsViewProps {
  initialTopicRequest?: { subject: string; topic: string } | null;
  onClearInitialTopicRequest: () => void;
  onTopicStudied: (subject: string, topic: string) => void;
  onStartQuizForTopic: (subject: string, topic: string) => void;
  onAskAssistant: (subject: string, topic: string, prompt: string) => void;
  health: HealthStatus | null;
  onRefreshHealth: () => void;
}

export const TopicsView: React.FC<TopicsViewProps> = ({
  initialTopicRequest,
  onClearInitialTopicRequest,
  onTopicStudied,
  onStartQuizForTopic,
  onAskAssistant,
  health,
  onRefreshHealth,
}) => {
  const [selectedSubject, setSelectedSubject] = useState<string>(SUBJECT_CATALOG[0].name);
  const [customTopic, setCustomTopic] = useState<string>('');
  const [activeGuide, setActiveGuide] = useState<TopicStudyGuide | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<{ message: string; isConfig: boolean } | null>(null);

  const loadStudyGuide = async (subjectName: string, topicName: string) => {
    const cleanSubject = subjectName.trim();
    const cleanTopic = topicName.trim();
    if (!cleanSubject || !cleanTopic || isLoading) return;

    setSelectedSubject(cleanSubject);
    setCustomTopic(cleanTopic);
    setError(null);
    setIsLoading(true);

    try {
      const response = await fetch('/api/topics/guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: cleanSubject,
          topic: cleanTopic,
        }),
      });

      const data = (await response.json()) as TopicStudyGuide & {
        error?: string;
        code?: string;
      };

      if (!response.ok || !data.overview) {
        const isConfig =
          response.status === 503 ||
          response.status === 403 ||
          data.code === 'GEMINI_NOT_CONFIGURED' ||
          data.code === 'GEMINI_AUTH_ERROR';
        setError({
          message: data.error || 'Could not generate a study guide for this topic.',
          isConfig,
        });
        return;
      }

      setActiveGuide(data);
      onTopicStudied(cleanSubject, cleanTopic);
    } catch {
      setError({
        message: 'Network error while generating your study guide. Please check your connection.',
        isConfig: false,
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (initialTopicRequest) {
      void loadStudyGuide(initialTopicRequest.subject, initialTopicRequest.topic);
      onClearInitialTopicRequest();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTopicRequest]);

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTopic.trim()) return;
    void loadStudyGuide(selectedSubject, customTopic);
  };

  const activeCatalogItem =
    SUBJECT_CATALOG.find((item) => item.name === selectedSubject) || SUBJECT_CATALOG[0];

  return (
    <div className="space-y-6">
      {health && !health.geminiConfigured && (
        <GeminiConfigNotice message={health.message} onRetry={onRefreshHealth} />
      )}

      {/* Subject & Custom Topic Selector */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h1 className="text-xl font-bold text-slate-900">Topic-Based Learning</h1>
        <p className="mt-1 text-sm text-slate-600">
          Select a subject below or enter any topic you want to study to generate a clear,
          step-by-step study guide.
        </p>

        {/* Subject Tabs */}
        <div
          className="mt-5 flex flex-wrap gap-2"
          role="tablist"
          aria-label="Academic subjects"
        >
          {SUBJECT_CATALOG.map((item) => {
            const active = selectedSubject === item.name;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedSubject(item.name)}
                className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700'
                }`}
              >
                {item.name}
              </button>
            );
          })}
        </div>

        {/* Custom Topic Input */}
        <form onSubmit={handleCustomSubmit} className="mt-5 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <label htmlFor="custom-topic-input" className="sr-only">
              Enter a topic to study
            </label>
            <input
              id="custom-topic-input"
              type="text"
              value={customTopic}
              onChange={(e) => setCustomTopic(e.target.value)}
              placeholder={`Enter any ${selectedSubject} topic (e.g., ${activeCatalogItem.topics[0]})`}
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={!customTopic.trim() || isLoading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300 whitespace-nowrap shrink-0"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Building Guide...
              </>
            ) : (
              <>
                Study This Topic
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>
        </form>

        {/* Curated Topics for Selected Subject */}
        <div className="mt-5 border-t border-slate-100 pt-5">
          <p className="text-xs font-semibold text-slate-500">
            Popular {activeCatalogItem.name} Topics
          </p>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {activeCatalogItem.topics.map((topicName) => (
              <button
                key={topicName}
                type="button"
                disabled={isLoading}
                onClick={() => void loadStudyGuide(activeCatalogItem.name, topicName)}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/60 disabled:opacity-60"
              >
                <span className="text-sm font-medium text-slate-800">{topicName}</span>
                <ArrowRight className="h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      </section>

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

      {isLoading && (
        <div
          aria-live="polite"
          className="flex flex-col items-center justify-center rounded-xl border border-blue-200 bg-white p-10 text-center"
        >
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" aria-hidden="true" />
          <p className="mt-3 text-base font-semibold text-slate-900">
            Preparing your study guide for {customTopic}...
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Organizing clear explanations, simple analogies, and a worked example.
          </p>
        </div>
      )}

      {!isLoading && !activeGuide && !error && (
        <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center">
          <BookOpen className="mx-auto h-8 w-8 text-blue-600" aria-hidden="true" />
          <p className="mt-3 text-base font-semibold text-slate-900">
            Pick a topic above to begin studying
          </p>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
            Each study guide includes plain-language concepts, everyday analogies, a step-by-step
            breakdown, and a worked example.
          </p>
        </div>
      )}

      {/* Generated Interactive Study Guide */}
      {!isLoading && activeGuide && (
        <article className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-6 sm:flex-row sm:items-start">
            <div>
              <p className="text-xs font-medium text-blue-700">{activeGuide.subject}</p>
              <h2 className="mt-1 text-2xl font-bold text-slate-900">{activeGuide.topic}</h2>
              <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-slate-700">
                {activeGuide.overview}
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onStartQuizForTopic(activeGuide.subject, activeGuide.topic)}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap"
              >
                <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                Quiz This Topic
              </button>
              <button
                type="button"
                onClick={() =>
                  onAskAssistant(
                    activeGuide.subject,
                    activeGuide.topic,
                    `I am studying "${activeGuide.topic}" in ${activeGuide.subject}. Can you give me a quick extra tip or answer a question about it?`
                  )
                }
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 whitespace-nowrap"
              >
                <MessageSquareText className="h-4 w-4" aria-hidden="true" />
                Ask Tutor
              </button>
            </div>
          </div>

          {/* Learning Objectives */}
          {activeGuide.learningObjectives.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-slate-900">What You Will Learn</h3>
              <ul className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-3">
                {activeGuide.learningObjectives.map((obj, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 rounded-xl border border-blue-100 bg-blue-50/50 p-3.5 text-sm text-slate-700"
                  >
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-blue-600"
                      aria-hidden="true"
                    />
                    <span>{obj}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Core Concepts */}
          {activeGuide.keyConcepts.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Core Concepts in Simple Language
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                {activeGuide.keyConcepts.map((concept, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 p-5"
                  >
                    <h4 className="text-base font-semibold text-slate-900">{concept.name}</h4>
                    <p className="mt-2 text-sm leading-relaxed text-slate-700">
                      {concept.plainExplanation}
                    </p>
                    <p className="mt-3 border-t border-slate-200/80 pt-3 text-xs leading-relaxed text-blue-800">
                      <span className="font-semibold">Everyday analogy: </span>
                      {concept.everydayAnalogy}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Step-by-step Breakdown & Worked Example */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
              <h3 className="text-sm font-semibold text-slate-900">Step-by-Step Breakdown</h3>
              <ol className="mt-3 list-decimal space-y-2.5 pl-5 text-sm leading-relaxed text-slate-700">
                {activeGuide.stepByStepBreakdown.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </div>

            <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-5 lg:col-span-6">
              <h3 className="text-sm font-semibold text-blue-900">Worked Example</h3>
              <p className="mt-2 text-sm font-medium text-slate-900">
                {activeGuide.workedExample.problem}
              </p>
              <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
                {activeGuide.workedExample.solutionSteps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
              {activeGuide.workedExample.takeaway && (
                <p className="mt-4 border-t border-blue-200/80 pt-3 text-xs font-medium text-blue-900">
                  Key takeaway: {activeGuide.workedExample.takeaway}
                </p>
              )}
            </div>
          </div>

          {/* Suggested Follow-Up Questions */}
          {activeGuide.suggestedQuestions.length > 0 && (
            <div className="border-t border-slate-100 pt-5">
              <h3 className="text-sm font-semibold text-slate-900">
                Continue with the AI Learning Assistant
              </h3>
              <div className="mt-3 flex flex-wrap gap-2.5">
                {activeGuide.suggestedQuestions.map((qText, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() =>
                      onAskAssistant(activeGuide.subject, activeGuide.topic, qText)
                    }
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                  >
                    <span>{qText}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </article>
      )}
    </div>
  );
};
