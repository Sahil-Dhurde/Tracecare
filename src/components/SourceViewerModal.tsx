import React, { useEffect } from 'react';
import { X, CheckCircle2, FileText, ShieldCheck, Clock, Building2, UserCheck } from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';

function highlightText(text: string, snippet: string, extraTokens?: string[]) {
  const unique = Array.from(
    new Set([snippet, ...(extraTokens ?? [])].map((s) => s?.trim() ?? '').filter((s) => s.length > 2))
  ).sort((a, b) => b.length - a.length); // match longest phrases first

  if (unique.length === 0) return text;

  const escaped = unique.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(regex);

  return parts.map((part, idx) => {
    const isPrimaryMatch = snippet && part.toLowerCase() === snippet.trim().toLowerCase();
    const isTokenMatch = !isPrimaryMatch && unique.some((n) => n.toLowerCase() === part.toLowerCase());
    if (isPrimaryMatch) {
      return (
        <mark
          key={idx}
          className="rounded bg-amber-200/90 px-1 py-0.5 font-semibold text-slate-900 ring-1 ring-amber-400/70"
        >
          {part}
        </mark>
      );
    }
    if (isTokenMatch) {
      return (
        <mark key={idx} className="rounded bg-teal-100 px-1 py-0.5 text-slate-900">
          {part}
        </mark>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const SourceViewerModal: React.FC = () => {
  const { sourceViewerCitation, closeSourceViewer, documents } = useTraceCare();

  useEffect(() => {
    if (!sourceViewerCitation) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeSourceViewer();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sourceViewerCitation, closeSourceViewer]);

  if (!sourceViewerCitation) return null;

  const doc = documents.find((d) => d.id === sourceViewerCitation.sourceId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end bg-navy-900/40 backdrop-blur-[2px] no-print"
      onClick={closeSourceViewer}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Source evidence viewer"
        className="flex h-full w-full max-w-2xl flex-col bg-white shadow-popover border-l border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded bg-teal-600 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-white">
                <ShieldCheck className="h-3 w-3" />
                Evidence Source Viewer
              </span>
              <span className="rounded border border-slate-300 bg-white px-2 py-0.5 text-xs font-medium text-slate-700">
                {sourceViewerCitation.label}
              </span>
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              {doc ? doc.title : 'Referenced Source Document'}
            </h2>
            {doc && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <UserCheck className="h-3.5 w-3.5 text-slate-500" />
                  {doc.author}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Building2 className="h-3.5 w-3.5 text-slate-500" />
                  {doc.facility}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-slate-500" />
                  {doc.date}
                </span>
              </div>
            )}
          </div>
          <button
            onClick={closeSourceViewer}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
            aria-label="Close source viewer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-amber-200 bg-amber-50/80 px-6 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
            Matched Evidence Passage ({sourceViewerCitation.pageOrTime})
          </p>
          <p className="mt-1 text-sm font-medium text-slate-900">
            “{sourceViewerCitation.highlightSnippet}”
          </p>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {doc ? (
            doc.fullText.map((section, idx) => {
              const isMatchedSection = section.pageOrTime === sourceViewerCitation.pageOrTime;
              return (
                <div
                  key={idx}
                  className={`rounded-xl border p-4 transition-colors ${
                    isMatchedSection
                      ? 'border-amber-300 bg-amber-50/30 ring-1 ring-amber-200'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <FileText className={`h-4 w-4 ${isMatchedSection ? 'text-amber-600' : 'text-slate-500'}`} />
                      <h3 className="text-sm font-semibold text-slate-900">{section.heading}</h3>
                    </div>
                    <span
                      className={`rounded px-2 py-0.5 text-xs font-semibold ${
                        isMatchedSection ? 'bg-amber-200 text-amber-900' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {section.pageOrTime}
                    </span>
                  </div>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
                    {highlightText(section.content, sourceViewerCitation.highlightSnippet, section.highlightTokens)}
                  </p>
                </div>
              );
            })
          ) : (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
              Source document metadata unavailable in synthetic preview.
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-3">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>Traceable evidence excerpt · Verified source link</span>
          </div>
          <button onClick={closeSourceViewer} className="tc-btn-secondary py-1.5 text-xs">
            Close Viewer
          </button>
        </div>
      </aside>
    </div>
  );
};
