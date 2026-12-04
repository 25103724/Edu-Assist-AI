import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  MessageSquarePlus,
  Send,
  User,
  GraduationCap,
} from 'lucide-react';
import { SUBJECT_CATALOG, SUBJECT_NAMES } from '../data/curriculum';
import type { ChatMessage, HealthStatus } from '../types';
import { GeminiConfigNotice } from './GeminiConfigNotice';
import { RichText } from './RichText';

interface AssistantViewProps {
  messages: ChatMessage[];
  onSetMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  initialPrompt?: { subject?: string; topic?: string; prompt?: string } | null;
  onClearInitialPrompt: () => void;
  onQuestionAsked: (subject?: string, topic?: string) => void;
  health: HealthStatus | null;
  onRefreshHealth: () => void;
}

export const AssistantView: React.FC<AssistantViewProps> = ({
  messages,
  onSetMessages,
  initialPrompt,
  onClearInitialPrompt,
  onQuestionAsked,
  health,
  onRefreshHealth,
}) => {
  const [subject, setSubject] = useState<string>('General Studies');
  const [topic, setTopic] = useState<string>('');
  const [input, setInput] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<{ message: string; isConfig: boolean } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const lastSubmittedRef = useRef<string | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const sendMessageText = async (
    rawText: string,
    overrideSubject?: string,
    overrideTopic?: string
  ) => {
    const trimmed = rawText.trim();
    if (!trimmed || isLoading) return;

    const activeSubject = overrideSubject ?? subject;
    const activeTopic = overrideTopic ?? topic;
    lastSubmittedRef.current = trimmed;
    setError(null);

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: Date.now(),
      subject: activeSubject !== 'General Studies' ? activeSubject : undefined,
      topic: activeTopic.trim() || undefined,
    };

    const nextMessages = [...messages, userMessage];
    onSetMessages(nextMessages);
    setInput('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextMessages.map((m) => ({ role: m.role, text: m.text })),
          subject: activeSubject !== 'General Studies' ? activeSubject : undefined,
          topic: activeTopic.trim() || undefined,
        }),
      });

      const data = (await response.json()) as {
        reply?: string;
        error?: string;
        code?: string;
      };

      if (!response.ok || !data.reply) {
        const isConfig =
          response.status === 503 ||
          response.status === 403 ||
          data.code === 'GEMINI_NOT_CONFIGURED' ||
          data.code === 'GEMINI_AUTH_ERROR';
        setError({
          message:
            data.error ||
            'Unable to reach the AI Learning Assistant right now. Please try again.',
          isConfig,
        });
        return;
      }

      const assistantMessage: ChatMessage = {
        id: `model-${Date.now()}`,
        role: 'model',
        text: data.reply,
        timestamp: Date.now(),
        subject: activeSubject !== 'General Studies' ? activeSubject : undefined,
        topic: activeTopic.trim() || undefined,
      };

      onSetMessages((prev) => [...prev, assistantMessage]);
      onQuestionAsked(
        activeSubject !== 'General Studies' ? activeSubject : 'General Studies',
        activeTopic.trim() || trimmed.slice(0, 48)
      );
    } catch {
      setError({
        message: 'Network error while contacting EduAssist AI. Please check your connection.',
        isConfig: false,
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!initialPrompt) return;
    const nextSubj = initialPrompt.subject || 'General Studies';
    const nextTopic = initialPrompt.topic || '';
    setSubject(nextSubj);
    setTopic(nextTopic);

    if (initialPrompt.prompt) {
      void sendMessageText(initialPrompt.prompt, nextSubj, nextTopic);
    }
    onClearInitialPrompt();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessageText(input);
  };

  const handleNewChat = () => {
    onSetMessages([]);
    setError(null);
  };

  const starterQuestions = [
    {
      label: 'Explain photosynthesis simply',
      subject: 'Biology',
      prompt: 'Explain photosynthesis in simple words with an everyday analogy.',
    },
    {
      label: 'Solve 3x + 5 = 20 step by step',
      subject: 'Mathematics',
      prompt: 'Walk me through solving 3x + 5 = 20 step by step for a beginner.',
    },
    {
      label: 'Why do loops matter in coding?',
      subject: 'Computer Science',
      prompt: 'What is a loop in programming and why is it useful? Give a simple example.',
    },
    {
      label: 'How to write a thesis statement',
      subject: 'English & Writing',
      prompt: 'How do I write a clear thesis statement for an essay?',
    },
  ];

  const activeSubjectInfo = SUBJECT_CATALOG.find((item) => item.name === subject);

  return (
    <div className="flex flex-col gap-5">
      {health && !health.geminiConfigured && (
        <GeminiConfigNotice message={health.message} onRetry={onRefreshHealth} />
      )}

      {/* Header + Context Controls */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold text-slate-900">AI Learning Assistant</h1>
          <p className="mt-1 text-sm text-slate-600">
            Ask any academic question for clear, beginner-friendly explanations powered by Gemini AI.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div>
            <label htmlFor="chat-subject-select" className="sr-only">
              Subject focus
            </label>
            <select
              id="chat-subject-select"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
            >
              <option value="General Studies">All Subjects</option>
              {SUBJECT_NAMES.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleNewChat}
            disabled={messages.length === 0 && !error}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
            New Chat
          </button>
        </div>
      </div>

      {/* Chat Transcript Area */}
      <div className="flex min-h-[480px] flex-col justify-between rounded-xl border border-slate-200 bg-white">
        <div className="flex-1 space-y-5 overflow-y-auto p-5 sm:p-6" style={{ maxHeight: '58vh' }}>
          {messages.length === 0 ? (
            <div className="mx-auto max-w-2xl py-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                <GraduationCap className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-900">
                What would you like to understand today?
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Ask about homework concepts, math steps, science processes, or essay structure.
                {activeSubjectInfo
                  ? ` Currently focused on ${activeSubjectInfo.name}.`
                  : ''}
              </p>

              <div className="mt-6 grid grid-cols-1 gap-2.5 text-left sm:grid-cols-2">
                {starterQuestions.map((starter) => (
                  <button
                    key={starter.label}
                    type="button"
                    onClick={() => {
                      setSubject(starter.subject);
                      void sendMessageText(starter.prompt, starter.subject, '');
                    }}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/70 focus-visible:outline-2 focus-visible:outline-blue-600"
                  >
                    <p className="text-xs font-medium text-blue-700">{starter.subject}</p>
                    <p className="mt-1 text-sm font-medium text-slate-800">{starter.label}</p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div
                      className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white"
                      aria-hidden="true"
                    >
                      <GraduationCap className="h-4 w-4" />
                    </div>
                  )}

                  <div
                    className={`max-w-2xl rounded-xl px-4 py-3.5 ${
                      isUser
                        ? 'bg-blue-600 text-white'
                        : 'border border-slate-200 bg-slate-50/70 text-slate-800'
                    }`}
                  >
                    {(msg.subject || msg.topic) && (
                      <p
                        className={`mb-1.5 text-xs ${
                          isUser ? 'text-blue-100' : 'text-slate-500'
                        }`}
                      >
                        {[msg.subject, msg.topic].filter(Boolean).join(' · ')}
                      </p>
                    )}

                    {isUser ? (
                      <p className="text-[15px] leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                    ) : (
                      <RichText text={msg.text} />
                    )}
                  </div>

                  {isUser && (
                    <div
                      className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600"
                      aria-hidden="true"
                    >
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </div>
              );
            })
          )}

          {isLoading && (
            <div className="flex items-start gap-3" aria-live="polite">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              </div>
              <div className="rounded-xl border border-blue-100 bg-blue-50/60 px-4 py-3 text-sm text-blue-800">
                Preparing a clear, step-by-step explanation...
              </div>
            </div>
          )}

          {error && (
            <div className="pt-2">
              {error.isConfig ? (
                <GeminiConfigNotice message={error.message} onRetry={onRefreshHealth} compact />
              ) : (
                <div
                  role="alert"
                  className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                    <span>{error.message}</span>
                  </div>
                  {lastSubmittedRef.current && (
                    <button
                      type="button"
                      onClick={() => {
                        if (lastSubmittedRef.current) {
                          void sendMessageText(lastSubmittedRef.current);
                        }
                      }}
                      className="shrink-0 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 whitespace-nowrap"
                    >
                      Retry
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Composer */}
        <form
          onSubmit={handleSubmit}
          className="border-t border-slate-200 bg-slate-50/60 p-4 sm:p-5"
        >
          <div className="mb-2.5 flex flex-wrap items-center gap-2">
            <label htmlFor="chat-topic-input" className="text-xs font-medium text-slate-500">
              Optional topic:
            </label>
            <input
              id="chat-topic-input"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Photosynthesis, Fractions, Civil War..."
              className="w-full max-w-xs rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
            <label htmlFor="assistant-question-input" className="sr-only">
              Ask an academic question
            </label>
            <textarea
              id="assistant-question-input"
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendMessageText(input);
                }
              }}
              placeholder="Ask a question (e.g., Why does ice float on water? How do I factor x² + 5x + 6?)"
              className="min-h-[56px] flex-1 resize-none rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              className="inline-flex h-[46px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-4 w-4" aria-hidden="true" />
              )}
              Send Question
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
