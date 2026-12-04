import React from 'react';

interface RichTextProps {
  text: string;
  className?: string;
}

function renderInlineFormatting(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-blue-50 px-1.5 py-0.5 font-mono text-[0.875em] text-blue-800 border border-blue-100"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{token}</React.Fragment>;
  });
}

export const RichText: React.FC<RichTextProps> = ({ text, className = '' }) => {
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: { ordered: boolean; content: string }[] = [];
  let codeLines: string[] = [];
  let inCodeBlock = false;

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    const isOrdered = listItems[0].ordered;
    const Tag = isOrdered ? 'ol' : 'ul';
    blocks.push(
      <Tag
        key={`${keyPrefix}-list-${blocks.length}`}
        className={`my-2.5 space-y-1.5 pl-5 text-slate-700 ${
          isOrdered ? 'list-decimal' : 'list-disc'
        }`}
      >
        {listItems.map((item, idx) => (
          <li key={idx} className="leading-relaxed">
            {renderInlineFormatting(item.content)}
          </li>
        ))}
      </Tag>
    );
    listItems = [];
  };

  const flushCode = (keyPrefix: string) => {
    if (codeLines.length === 0) return;
    blocks.push(
      <pre
        key={`${keyPrefix}-code-${blocks.length}`}
        className="my-3 overflow-x-auto rounded-lg border border-slate-200 bg-slate-900 p-3.5 font-mono text-xs leading-relaxed text-slate-100"
      >
        <code>{codeLines.join('\n')}</code>
      </pre>
    );
    codeLines = [];
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trimEnd();
    const trimmed = line.trim();

    if (trimmed.startsWith('```')) {
      flushList(`line-${index}`);
      if (inCodeBlock) {
        flushCode(`line-${index}`);
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
      }
      return;
    }

    if (inCodeBlock) {
      codeLines.push(rawLine);
      return;
    }

    if (!trimmed) {
      flushList(`line-${index}`);
      return;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      flushList(`line-${index}`);
      const level = headingMatch[1].length;
      const headingText = headingMatch[2];
      blocks.push(
        <p
          key={`h-${index}`}
          className={`mt-3 mb-1.5 font-semibold text-slate-900 ${
            level === 1 ? 'text-base' : 'text-sm'
          }`}
        >
          {renderInlineFormatting(headingText)}
        </p>
      );
      return;
    }

    const bulletMatch = trimmed.match(/^[-*]\s+(.+)$/);
    if (bulletMatch) {
      if (listItems.length > 0 && listItems[0].ordered) {
        flushList(`line-${index}`);
      }
      listItems.push({ ordered: false, content: bulletMatch[1] });
      return;
    }

    const orderedMatch = trimmed.match(/^\d+[.)]\s+(.+)$/);
    if (orderedMatch) {
      if (listItems.length > 0 && !listItems[0].ordered) {
        flushList(`line-${index}`);
      }
      listItems.push({ ordered: true, content: orderedMatch[1] });
      return;
    }

    flushList(`line-${index}`);
    blocks.push(
      <p key={`p-${index}`} className="my-2 leading-relaxed text-slate-700 first:mt-0 last:mb-0">
        {renderInlineFormatting(trimmed)}
      </p>
    );
  });

  flushList('end');
  if (inCodeBlock) {
    flushCode('end');
  }

  return <div className={`text-[15px] leading-relaxed ${className}`}>{blocks}</div>;
};
