import React from 'react';
import { FileSearch } from 'lucide-react';
import { CitationRef } from '../types';
import { useTraceCare } from '../context/TraceCareContext';

interface CitationBadgeProps {
  citation: CitationRef;
  compact?: boolean;
}

export const CitationBadge: React.FC<CitationBadgeProps> = ({ citation, compact = false }) => {
  const { openSourceViewer } = useTraceCare();
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        openSourceViewer(citation);
      }}
      title={`Inspect source evidence: ${citation.label}`}
      aria-label={`Inspect source evidence ${citation.label}`}
      className={`inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 font-medium text-teal-800 transition-colors hover:border-teal-500 hover:bg-teal-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600 ${
        compact ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-0.5 text-xs'
      }`}
    >
      <FileSearch className="h-3 w-3 shrink-0 text-teal-700" />
      <span className="whitespace-nowrap">{citation.label}</span>
    </button>
  );
};
