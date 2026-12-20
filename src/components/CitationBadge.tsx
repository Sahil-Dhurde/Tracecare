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
      className={`inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 font-medium text-teal-800 transition-colors hover:border-teal-400 hover:bg-teal-100 focus:outline-none focus:ring-2 focus:ring-teal-500/40 ${
        compact ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-0.5 text-xs'
      }`}
    >
      <FileSearch className="h-3 w-3 shrink-0 text-teal-600" />
      <span className="whitespace-nowrap">{citation.label}</span>
    </button>
  );
};
