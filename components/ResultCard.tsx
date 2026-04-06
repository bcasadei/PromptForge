
import React, { useState, useEffect } from 'react';
import { GeneratedPrompt } from '../types';

interface ResultCardProps {
  prompt: GeneratedPrompt;
  onSave?: (id: string, newContent: string) => void;
  onRefine?: (prompt: GeneratedPrompt) => void;
}

export const ResultCard: React.FC<ResultCardProps> = ({ prompt, onSave, onRefine }) => {
  const [copied, setCopied] = useState(false);
  const [editableContent, setEditableContent] = useState(prompt.content);

  useEffect(() => {
    setEditableContent(prompt.content);
  }, [prompt.content, prompt.id]);

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(editableContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy text: ', err);
    }
  };

  const handleSave = () => {
    if (onSave) {
      onSave(prompt.id, editableContent);
    }
  };

  const hasChanges = editableContent !== prompt.content;

  return (
    <div className="group relative glass-panel p-6 rounded-2xl border-indigo-500/20 hover:border-indigo-500/50 transition-all duration-300 flex flex-col h-full">
      <div className="flex justify-between items-start mb-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-400 mb-1 block">Style</span>
          <h3 className="text-lg font-semibold text-white">{prompt.style}</h3>
        </div>
        <div className="flex gap-2">
          {onRefine && (
            <button 
              onClick={() => onRefine(prompt)}
              className="p-2 rounded-lg bg-slate-800 text-slate-400 hover:text-indigo-400 hover:bg-slate-700 transition-all shadow-sm"
              title="Refine this Prompt"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </button>
          )}
          {hasChanges && (
            <button 
              onClick={handleSave}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition-all shadow-lg flex items-center gap-1.5"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
              Save
            </button>
          )}
          <button 
            onClick={copyToClipboard}
            className={`p-2 rounded-lg transition-colors shadow-sm ${copied ? 'bg-green-500/20 text-green-400' : 'bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'}`}
          >
            {copied ? (
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
              </svg>
            )}
          </button>
        </div>
      </div>
      
      <div className="bg-slate-900/50 rounded-xl mb-4 border border-slate-700/50 focus-within:border-indigo-500/50 transition-colors overflow-hidden flex-1">
        <textarea
          value={editableContent}
          onChange={(e) => setEditableContent(e.target.value)}
          className="w-full bg-transparent text-slate-200 text-sm leading-relaxed p-4 h-full min-h-[160px] resize-none outline-none"
          placeholder="Edit your prompt here..."
          spellCheck="false"
        />
      </div>

      <div className="flex items-start gap-2 text-xs text-slate-400 italic mt-auto">
        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <p className="line-clamp-3 group-hover:line-clamp-none transition-all duration-300">{prompt.explanation}</p>
      </div>
    </div>
  );
};
