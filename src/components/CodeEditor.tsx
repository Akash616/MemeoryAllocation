/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useEffect } from 'react';
import { Play, Pause, ChevronRight, ChevronLeft, RotateCcw, AlertCircle, Edit, Terminal } from 'lucide-react';

interface CodeEditorProps {
  code: string;
  onCodeChange: (newCode: string) => void;
  currentLineIndex: number;
  isSimulating: boolean;
  onStartSimulation: () => void;
  onStopSimulation: () => void;
  onNextStep: () => void;
  onPrevStep: () => void;
  onResetSimulation: () => void;
  onAutoPlayToggle: () => void;
  isAutoPlaying: boolean;
  autoPlaySpeed: number;
  onSpeedChange: (speed: number) => void;
  totalSteps: number;
  currentStepIndex: number;
}

export const CodeEditor: React.FC<CodeEditorProps> = ({
  code,
  onCodeChange,
  currentLineIndex,
  isSimulating,
  onStartSimulation,
  onStopSimulation,
  onNextStep,
  onPrevStep,
  onResetSimulation,
  onAutoPlayToggle,
  isAutoPlaying,
  autoPlaySpeed,
  onSpeedChange,
  totalSteps,
  currentStepIndex,
}) => {
  const lineCount = code.split('\n').length;
  const lineNumbers = Array.from({ length: Math.max(lineCount, 1) }, (_, i) => i + 1);
  const editorRef = useRef<HTMLTextAreaElement>(null);

  // Sync scroll of line numbers and textarea
  const lineNumbersRef = useRef<HTMLDivElement>(null);
  const handleScroll = () => {
    if (editorRef.current && lineNumbersRef.current) {
      lineNumbersRef.current.scrollTop = editorRef.current.scrollTop;
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-900/50 text-slate-100 border border-slate-800 rounded-xl overflow-hidden shadow-2xl shadow-black/50" id="code-editor-panel">
      {/* Editor Header */}
      <div className="p-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex gap-1.5">
            <span className="w-3 h-3 rounded-full bg-rose-500 block"></span>
            <span className="w-3 h-3 rounded-full bg-amber-500 block"></span>
            <span className="w-3 h-3 rounded-full bg-emerald-500 block"></span>
          </div>
          <span className="text-xs font-semibold font-mono text-slate-400 ml-2">c_lab_sandbox.c</span>
        </div>
        
        {/* Toggle Mode Button */}
        {isSimulating ? (
          <button
            id="btn-edit-code"
            onClick={onStopSimulation}
            className="flex items-center gap-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white py-1.5 px-3 rounded-lg transition-all shadow-md shadow-indigo-950/20 cursor-pointer"
          >
            <Edit size={12} />
            <span>Edit Code</span>
          </button>
        ) : (
          <button
            id="btn-run-simulation"
            onClick={onStartSimulation}
            className="flex items-center gap-1.5 text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white py-1.5 px-3.5 rounded-lg transition-all shadow-md shadow-indigo-950/20 cursor-pointer"
          >
            <Terminal size={12} />
            <span>Start Debugger</span>
          </button>
        )}
      </div>

      {/* Code Text Area OR Instruction List */}
      <div className="flex-1 relative flex overflow-hidden min-h-[300px]">
        {/* IDE Line Numbers Bar */}
        <div 
          ref={lineNumbersRef}
          className="w-12 bg-slate-950/40 border-r border-slate-800/80 py-4 text-right pr-3 select-none text-xs font-mono text-slate-600 overflow-hidden leading-[1.625rem]"
        >
          {lineNumbers.map((num) => (
            <div 
              key={num} 
              className={`transition-colors ${
                isSimulating && currentLineIndex === num - 1 
                  ? 'text-amber-400 font-bold bg-slate-800/50' 
                  : ''
              }`}
            >
              {num}
            </div>
          ))}
        </div>

        {/* Editor Body */}
        <div className="flex-1 relative overflow-hidden bg-transparent">
          {!isSimulating ? (
            <textarea
              ref={editorRef}
              id="code-text-area"
              value={code}
              onChange={(e) => onCodeChange(e.target.value)}
              onScroll={handleScroll}
              className="w-full h-full p-4 resize-none bg-transparent text-slate-100 font-mono text-xs focus:outline-none leading-relaxed overflow-y-auto leading-[1.625rem]"
              placeholder="// Write C pointer statements here...
void main() {
    int *p = malloc(sizeof(int));
    *p = 42;
    free(p);
}"
              spellCheck="false"
            />
          ) : (
            /* Read-only interactive debugger display */
            <div className="w-full h-full p-4 overflow-y-auto font-mono text-xs leading-[1.625rem] select-text bg-transparent">
              {code.split('\n').map((line, idx) => {
                const isCurrent = idx === currentLineIndex;
                return (
                  <div
                    key={idx}
                    className={`flex items-center group relative -mx-4 px-4 ${
                      isCurrent
                        ? 'bg-amber-500/10 border-l-2 border-amber-500 text-amber-200 font-medium'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {isCurrent && (
                      <span className="absolute left-0.5 text-amber-400 animate-pulse text-[10px] select-none">
                        ➔
                      </span>
                    )}
                    <pre className="whitespace-pre overflow-x-auto pl-2">{line || ' '}</pre>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Simulation Stepper Controller Footer */}
      {isSimulating && (
        <div className="p-3 bg-slate-950/40 border-t border-slate-800 flex flex-col gap-2">
          {/* Timeline slider and stats */}
          <div className="flex items-center justify-between text-xs font-mono text-slate-400">
            <span>Debugger Steps:</span>
            <span className="font-bold text-amber-400">
              {totalSteps > 0 ? currentStepIndex + 1 : 0} / {totalSteps}
            </span>
          </div>
          <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden relative">
            <div 
              className="bg-amber-500 h-full transition-all duration-150" 
              style={{ width: `${totalSteps > 0 ? ((currentStepIndex + 1) / totalSteps) * 100 : 0}%` }}
            />
          </div>

          {/* Stepper Buttons Panel */}
          <div className="flex items-center justify-between gap-2 mt-1.5">
            <div className="flex items-center gap-1">
              <button
                id="btn-step-prev"
                onClick={onPrevStep}
                disabled={currentStepIndex === 0}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 bg-slate-900 border border-slate-800 hover:border-slate-700 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
                title="Step Backward"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                id="btn-step-next"
                onClick={onNextStep}
                disabled={currentStepIndex === totalSteps - 1}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 bg-slate-900 border border-slate-800 hover:border-slate-700 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
                title="Step Forward"
              >
                <ChevronRight size={16} />
              </button>
              <button
                id="btn-reset-sim"
                onClick={onResetSimulation}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all cursor-pointer"
                title="Reset Execution"
              >
                <RotateCcw size={14} />
              </button>
            </div>

            {/* Play controls */}
            <div className="flex items-center gap-3">
              {/* Speed Controller Slider */}
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-slate-500 font-mono">Speed:</span>
                <input
                  type="range"
                  min="500"
                  max="2500"
                  step="500"
                  value={autoPlaySpeed}
                  onChange={(e) => onSpeedChange(Number(e.target.value))}
                  className="w-16 h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                  title="Auto Play Interval"
                />
              </div>

              <button
                id="btn-autoplay-toggle"
                onClick={onAutoPlayToggle}
                className={`flex items-center gap-1 text-[11px] font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  isAutoPlaying
                    ? 'bg-amber-600 text-white hover:bg-amber-700 animate-pulse'
                    : 'bg-slate-900 border border-slate-800 hover:bg-slate-800 text-amber-400 hover:text-amber-300'
                }`}
              >
                {isAutoPlaying ? <Pause size={12} /> : <Play size={12} />}
                <span>{isAutoPlaying ? 'Pause' : 'Auto Play'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
