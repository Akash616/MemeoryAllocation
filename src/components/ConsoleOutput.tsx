/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Terminal, Shield, Play } from 'lucide-react';

interface ConsoleOutputProps {
  logs: string[];
  isProgramCompleted: boolean;
  exitCode: number | null;
}

export const ConsoleOutput: React.FC<ConsoleOutputProps> = ({
  logs,
  isProgramCompleted,
  exitCode,
}) => {
  return (
    <div className="bg-slate-950 text-slate-200 border border-slate-800 rounded-xl overflow-hidden shadow-2xl shadow-black/50 flex flex-col h-full font-mono text-xs" id="console-output-panel">
      {/* Header */}
      <div className="p-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
        <h3 className="text-xs font-bold text-slate-400 flex items-center gap-1.5 uppercase tracking-wider">
          <Terminal size={14} className="text-emerald-500 animate-pulse" />
          Standard Console Output (stdout)
        </h3>
        <span className="text-[10px] text-slate-500 font-semibold bg-slate-950 px-1.5 py-0.5 rounded">
          UTF-8 Terminal
        </span>
      </div>

      {/* Terminal Display */}
      <div className="flex-1 p-4 overflow-y-auto min-h-[120px] max-h-[160px] lg:max-h-none space-y-2 bg-slate-950 text-emerald-400">
        {/* Terminal Prefix Banner */}
        <div className="flex items-center gap-1 text-slate-500">
          <span>user@c-lab-sandbox:~$</span>
          <span className="text-slate-300 font-bold font-mono">./compiled_program</span>
        </div>

        {/* Real Console Logs */}
        {logs.length === 0 ? (
          <div className="text-slate-600 italic select-none">
            [stdout is empty. No printf statements executed yet.]
          </div>
        ) : (
          <div className="space-y-1">
            {logs.map((log, index) => (
              <div key={index} className="whitespace-pre-wrap pl-2 border-l border-emerald-500/20 text-emerald-300">
                {log}
              </div>
            ))}
          </div>
        )}

        {/* Exit Code Status message */}
        {isProgramCompleted && (
          <div className="mt-4 pt-2 border-t border-slate-900/60 flex items-center gap-2 text-[10px]">
            <span className="text-slate-500">Program exited with code:</span>
            <span className={`font-bold px-1 py-0.2 rounded font-mono ${
              exitCode === 0 
                ? 'bg-emerald-950/50 text-emerald-500 border border-emerald-900/30' 
                : 'bg-rose-950/50 text-rose-500 border border-rose-900/30'
            }`}>
              {exitCode ?? 0}
            </span>
            <span className="text-slate-500">•</span>
            <span className="text-slate-500 italic">Execution complete</span>
          </div>
        )}

        {/* Dynamic blinking block cursor */}
        <div className="flex items-center gap-1 mt-1">
          <span className="w-1.5 h-3.5 bg-emerald-500 animate-blink block" />
        </div>
      </div>
    </div>
  );
};
