/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { LabChallenge, DebuggerWarning } from '../types';
import { BookOpen, CheckCircle, Award, Compass, HelpCircle } from 'lucide-react';

interface LabInstructionsProps {
  challenge: LabChallenge;
  onSelectChallenge: (id: string) => void;
  challenges: LabChallenge[];
  isPassed: boolean;
  passMessage: string;
  onValidate: () => void;
  onResetCode: () => void;
}

export const LabInstructions: React.FC<LabInstructionsProps> = ({
  challenge,
  onSelectChallenge,
  challenges,
  isPassed,
  passMessage,
  onValidate,
  onResetCode,
}) => {
  const difficultyColors = {
    Beginner: 'bg-emerald-950/30 text-emerald-400 border-emerald-900/50',
    Intermediate: 'bg-amber-950/30 text-amber-400 border-amber-900/50',
    Advanced: 'bg-rose-950/30 text-rose-400 border-rose-900/50',
  };

  return (
    <div className="flex flex-col h-full bg-slate-900/50 border border-slate-800 rounded-xl overflow-hidden shadow-2xl shadow-black/50" id="lab-instructions-panel">
      {/* Challenge Selector Header */}
      <div className="p-4 bg-slate-950/60 border-b border-slate-800">
        <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
          Select C Memory Lab Topic:
        </label>
        <div className="relative">
          <select
            id="challenge-selector"
            className="w-full bg-slate-900 border border-slate-800 text-slate-100 py-2 px-3 pr-8 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm font-medium cursor-pointer"
            value={challenge.id}
            onChange={(e) => onSelectChallenge(e.target.value)}
          >
            {challenges.map((c, idx) => (
              <option key={c.id} value={c.id} className="bg-slate-900 text-slate-100">
                Lab {idx + 1}: {c.title} ({c.difficulty})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Lab Contents */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {/* Title and Difficulty */}
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-lg font-light tracking-wide text-white" id="challenge-title" style={{ fontFamily: 'Georgia, serif' }}>
              {challenge.title}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">Topic Lab Study Guide</p>
          </div>
          <span
            className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${difficultyColors[challenge.difficulty]}`}
            id="difficulty-badge"
          >
            {challenge.difficulty}
          </span>
        </div>

        {/* Study Guide Content */}
        <div className="bg-slate-950/40 rounded-xl p-4 border border-slate-800/80 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-3 opacity-5">
            <BookOpen size={48} className="text-white" />
          </div>
          <h3 className="text-xs font-bold text-indigo-400 flex items-center gap-1.5 mb-2">
            <Compass size={14} className="text-indigo-400" />
            THEORY & CONCEPT:
          </h3>
          <p className="text-xs leading-relaxed text-slate-300" id="challenge-desc">
            {challenge.description}
          </p>
        </div>

        {/* Objective Checklist */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold text-slate-400 flex items-center gap-1.5 uppercase tracking-wider">
            <Award size={14} className="text-amber-400" />
            Lab Objective:
          </h3>
          <div className="p-4 bg-indigo-950/20 border border-indigo-900/50 rounded-xl">
            <p className="text-xs font-medium text-indigo-200 leading-relaxed" id="challenge-goal">
              {challenge.goal}
            </p>
          </div>
        </div>

        {/* Hint Section */}
        <div className="border-t border-slate-850 pt-4">
          <details className="group cursor-pointer">
            <summary className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-slate-200 select-none">
              <HelpCircle size={14} className="text-slate-400 group-hover:text-indigo-400 transition-colors" />
              <span>Need a hint? Click to reveal</span>
            </summary>
            <div className="mt-2.5 pl-5 border-l-2 border-indigo-900/50 text-xs text-slate-300 leading-relaxed" id="challenge-hint">
              {challenge.hint}
            </div>
          </details>
        </div>
      </div>

      {/* Action Footer */}
      <div className="p-4 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between gap-3">
        <button
          id="btn-reset-code"
          onClick={onResetCode}
          className="text-xs font-medium text-slate-400 hover:text-white border border-slate-700 hover:border-slate-500 bg-transparent py-2 px-3 rounded-lg transition-all cursor-pointer"
        >
          Reset Default Code
        </button>
        <button
          id="btn-validate-code"
          onClick={onValidate}
          className={`flex items-center gap-2 text-xs font-bold py-2.5 px-4 rounded-lg shadow-lg transition-all transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer ${
            isPassed
              ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-900/10'
              : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-900/20'
          }`}
        >
          {isPassed ? <CheckCircle size={14} /> : null}
          {isPassed ? 'Lab Solved!' : 'Verify & Submit'}
        </button>
      </div>

      {/* Success Notification overlay */}
      {isPassed && (
        <div className="absolute inset-0 bg-slate-950/98 flex flex-col items-center justify-center p-6 text-center z-20 animate-fade-in border border-slate-800 rounded-xl">
          {/* Confetti floating elements */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            {[...Array(12)].map((_, j) => (
              <span
                key={j}
                className="absolute w-2 h-2 rounded-full animate-float opacity-75"
                style={{
                  backgroundColor: ['#10B981', '#3B82F6', '#F59E0B', '#EC4899', '#8B5CF6'][j % 5],
                  top: `${Math.random() * 100}%`,
                  left: `${Math.random() * 100}%`,
                  animationDelay: `${j * 0.2}s`,
                  animationDuration: `${3 + Math.random() * 3}s`,
                }}
              />
            ))}
          </div>

          <div className="w-16 h-16 bg-emerald-950/40 rounded-full flex items-center justify-center border-2 border-emerald-500 mb-4 animate-bounce">
            <Award className="text-emerald-400" size={32} />
          </div>
          <h2 className="text-xl font-black text-emerald-400">Lab Complete!</h2>
          <p className="text-xs text-slate-300 mt-2 max-w-sm px-4" id="success-message">
            {passMessage}
          </p>
          <div className="mt-6 flex flex-col gap-2 w-full max-w-xs">
            <button
              onClick={() => {
                // Select next lab challenge
                const currentIndex = challenges.findIndex((c) => c.id === challenge.id);
                if (currentIndex < challenges.length - 1) {
                  onSelectChallenge(challenges[currentIndex + 1].id);
                } else {
                  onSelectChallenge(challenges[0].id); // Cycle back
                }
              }}
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2.5 px-4 rounded-lg shadow-sm hover:shadow-md text-xs transition-all cursor-pointer"
            >
              Next Lab Topic →
            </button>
            <button
              onClick={onResetCode}
              className="text-xs text-slate-400 hover:text-white py-1 font-medium transition-colors cursor-pointer"
            >
              Reset & Try Again
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
