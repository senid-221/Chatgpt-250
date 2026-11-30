'use client';

import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy, FileCode2 } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
  showLineNumbers?: boolean;
  onOpenCodeInCanvas?: (code: string, language: string) => void;
}

function CodeBlock({
  code,
  language,
  showLineNumbers,
  onOpenInCanvas,
}: {
  code: string;
  language: string;
  showLineNumbers?: boolean;
  onOpenInCanvas?: (code: string, language: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in non-HTTPS contexts
    }
  };

  const lines = code.split('\n');

  return (
    <div className="my-4 rounded-xl overflow-hidden border border-[#E5E5E5] dark:border-[#383838] bg-[#F9F9F9] dark:bg-[#171717]">
      <div className="flex items-center justify-between px-4 py-2 bg-[#F2F2F2] dark:bg-[#2F2F2F] text-xs text-[#5D5D5D] dark:text-[#B4B4B4] border-b border-[#E5E5E5] dark:border-[#383838]">
        <span className="font-mono lowercase select-none">{language || 'text'}</span>
        <div className="flex items-center gap-3">
          {onOpenInCanvas && code.length > 40 && (
            <button
              type="button"
              onClick={() => onOpenInCanvas(code, language || 'text')}
              className="inline-flex items-center gap-1.5 text-xs hover:text-[#0D0D0D] dark:hover:text-white transition-colors whitespace-nowrap"
              aria-label={`Open ${language || 'code'} snippet in Canvas`}
            >
              <FileCode2 className="w-3.5 h-3.5" />
              <span>Edit in Canvas</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 text-xs hover:text-[#0D0D0D] dark:hover:text-white transition-colors whitespace-nowrap"
            aria-label={copied ? 'Copied code' : 'Copy code'}
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#10A37F]" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy code</span>
              </>
            )}
          </button>
        </div>
      </div>
      <div className="overflow-x-auto p-4 text-[13.5px] leading-6 font-mono text-[#0D0D0D] dark:text-[#ECECEC]">
        {showLineNumbers ? (
          <table className="w-full border-collapse">
            <tbody>
              {lines.map((line, idx) => (
                <tr key={idx}>
                  <td className="select-none pr-4 text-right text-[#9B9B9B] dark:text-[#6E6E6E] tabular-nums w-8 align-top">
                    {idx + 1}
                  </td>
                  <td className="whitespace-pre">{line}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <pre className="m-0 bg-transparent p-0 font-mono">
            <code>{code}</code>
          </pre>
        )}
      </div>
    </div>
  );
}

export default function MarkdownRenderer({
  content,
  showLineNumbers = false,
  onOpenCodeInCanvas,
}: MarkdownRendererProps) {
  return (
    <div className="chatgpt-prose text-[15.5px] leading-[1.7] text-[#0D0D0D] dark:text-[#ECECEC] break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="text-2xl font-semibold mt-6 mb-3 tracking-tight text-[#0D0D0D] dark:text-white">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="text-xl font-semibold mt-5 mb-2.5 tracking-tight text-[#0D0D0D] dark:text-white">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="text-base font-semibold mt-4 mb-2 text-[#0D0D0D] dark:text-white">
              {children}
            </h3>
          ),
          p: ({ children }) => <p className="mb-3.5 last:mb-0">{children}</p>,
          ul: ({ children }) => <ul className="list-disc pl-6 mb-4 space-y-1.5">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pl-6 mb-4 space-y-1.5">{children}</ol>,
          li: ({ children }) => <li className="pl-1">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="my-4 px-4 py-3 rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-[#F9F9F9] dark:bg-[#2A2A2A] text-[#374151] dark:text-[#D4D4D4]">
              {children}
            </blockquote>
          ),
          hr: () => <hr className="my-6 border-t border-[#E5E5E5] dark:border-[#383838]" />,
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#0969DA] dark:text-[#60A5FA] underline underline-offset-2 hover:opacity-80"
            >
              {children}
            </a>
          ),
          table: ({ children }) => (
            <div className="my-4 overflow-x-auto rounded-xl border border-[#E5E5E5] dark:border-[#383838]">
              <table className="w-full text-left text-sm border-collapse tabular-nums">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-[#F4F4F4] dark:bg-[#2A2A2A] text-[#0D0D0D] dark:text-white">
              {children}
            </thead>
          ),
          th: ({ children }) => (
            <th className="px-3.5 py-2.5 font-semibold border-b border-[#E5E5E5] dark:border-[#383838]">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-3.5 py-2.5 border-b border-[#F0F0F0] dark:border-[#2F2F2F]">
              {children}
            </td>
          ),
          code: ({ className, children, ...props }) => {
            const match = /language-(\w+)/.exec(className || '');
            const raw = String(children ?? '').replace(/\n$/, '');
            const isBlock = Boolean(match) || raw.includes('\n');
            if (isBlock) {
              return (
                <CodeBlock
                  code={raw}
                  language={match?.[1] || 'text'}
                  showLineNumbers={showLineNumbers}
                  onOpenInCanvas={onOpenCodeInCanvas}
                />
              );
            }
            return (
              <code
                className="px-1.5 py-0.5 rounded-md bg-[#F2F2F2] dark:bg-[#2F2F2F] font-mono text-[13.5px] text-[#0D0D0D] dark:text-[#ECECEC]"
                {...props}
              >
                {children}
              </code>
            );
          },
          pre: ({ children }) => <>{children}</>,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
