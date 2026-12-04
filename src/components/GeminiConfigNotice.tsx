import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface GeminiConfigNoticeProps {
  message?: string;
  onRetry?: () => void;
  compact?: boolean;
}

export const GeminiConfigNotice: React.FC<GeminiConfigNoticeProps> = ({
  message,
  onRetry,
  compact = false,
}) => {
  return (
    <div
      role="alert"
      className={`rounded-xl border border-amber-200 bg-amber-50/90 text-slate-900 ${
        compact ? 'p-4' : 'p-5'
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">
              Gemini AI Configuration Required
            </p>
            <p className="mt-1 text-sm leading-relaxed text-slate-700">
              {message ||
                'EduAssist AI needs a valid GEMINI_API_KEY configured in the AI Studio Settings > Secrets panel before AI tutoring, quiz generation, and study guides can run.'}
            </p>
          </div>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex shrink-0 items-center gap-2 self-start rounded-lg border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-amber-100/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Check Again
          </button>
        )}
      </div>
    </div>
  );
};
