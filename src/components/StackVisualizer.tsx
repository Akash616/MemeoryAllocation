/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { StackVariable } from '../types';
import { Hash, Unlink, Link2, Info } from 'lucide-react';

interface StackVisualizerProps {
  stack: StackVariable[];
  hoveredAddress: string | null;
  onHoverAddress: (addr: string | null) => void;
}

export const StackVisualizer: React.FC<StackVisualizerProps> = ({
  stack,
  hoveredAddress,
  onHoverAddress,
}) => {
  return (
    <div className="bg-slate-900/50 border border-slate-800 rounded-xl overflow-hidden shadow-2xl shadow-black/50 flex flex-col h-full" id="stack-visualizer-panel">
      {/* Header */}
      <div className="p-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
        <h3 className="text-xs font-light tracking-wide text-slate-400 uppercase tracking-wider flex items-center gap-1.5" style={{ fontFamily: 'Georgia, serif' }}>
          <Hash size={14} className="text-indigo-400" />
          Stack Memory Frame (Local Variables)
        </h3>
        <span className="text-[10px] font-mono font-bold text-slate-500">High Addresses</span>
      </div>

      {/* Stack List */}
      <div className="flex-1 p-4 overflow-y-auto min-h-[140px] max-h-[220px] lg:max-h-none">
        {stack.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-4">
            <p className="text-xs text-slate-500 italic">No local variables declared in current frame.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {stack.map((variable) => {
              const isHovered = hoveredAddress === variable.value;
              const isUninitialized = variable.value === '0xbaadf00d';
              const isNull = variable.value === 'NULL' || variable.value === '0x0';
              
              // Determine pointer target badges
              let valueDisplay = variable.value;
              let valueBadge = null;

              if (isUninitialized) {
                valueDisplay = '0xbaadf00d';
                valueBadge = (
                  <span className="text-[9px] bg-red-950/40 text-red-400 border border-red-900/40 font-bold px-1.5 py-0.5 rounded-sm animate-pulse uppercase">
                    Garbage / Wild
                  </span>
                );
              } else if (isNull) {
                valueDisplay = '0x00000000';
                valueBadge = (
                  <span className="text-[9px] bg-slate-950 text-slate-400 border border-slate-800 font-bold px-1.5 py-0.5 rounded-sm uppercase">
                    NULL Pointer
                  </span>
                );
              } else if (variable.isPointer) {
                valueBadge = (
                  <span className="text-[9px] bg-indigo-950/50 text-indigo-400 border border-indigo-900/30 font-bold px-1.5 py-0.5 rounded-sm flex items-center gap-0.5 uppercase">
                    <Link2 size={8} />
                    Heap Ref
                  </span>
                );
              }

              return (
                <div
                  key={variable.name}
                  onMouseEnter={() => {
                    if (variable.isPointer && !isUninitialized && !isNull) {
                      onHoverAddress(variable.value);
                    }
                  }}
                  onMouseLeave={() => onHoverAddress(null)}
                  className={`border rounded-lg p-2.5 transition-all flex items-center justify-between gap-3 ${
                    isHovered
                      ? 'border-indigo-800 bg-indigo-950/20 ring-1 ring-indigo-900/20'
                      : 'border-slate-800 hover:border-slate-700 hover:bg-slate-950/30 bg-slate-950/20'
                  }`}
                >
                  {/* Left Side: Meta info */}
                  <div className="flex items-center gap-3">
                    {/* Stack Memory Address Block */}
                    <div className="text-right">
                      <span className="block text-[10px] font-mono font-bold text-slate-500">
                        {variable.address}
                      </span>
                      <span className="text-[9px] font-semibold text-indigo-400 font-mono bg-indigo-950/50 border border-indigo-900/20 px-1 py-0.5 rounded-xs">
                        {variable.type}
                      </span>
                    </div>

                    {/* Divider */}
                    <div className="h-8 w-px bg-slate-850" />

                    {/* Variable Name and Icon */}
                    <div>
                      <span className="text-sm font-extrabold text-slate-200 font-mono">
                        {variable.name}
                      </span>
                      <span className="block text-[10px] text-slate-500">Variable Identifier</span>
                    </div>
                  </div>

                  {/* Right Side: Current Value */}
                  <div className="flex flex-col items-end gap-1 font-mono text-right">
                    <div className="flex items-center gap-1.5">
                      {valueBadge}
                      <span className={`text-xs font-bold ${
                        isUninitialized ? 'text-red-400' : isNull ? 'text-slate-500' : 'text-slate-300'
                      }`}>
                        {valueDisplay}
                      </span>
                    </div>
                    <span className="text-[9px] text-slate-500">Stored Value</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Educational Footer */}
      <div className="p-2.5 bg-indigo-950/30 border-t border-indigo-950 text-indigo-400 flex items-center gap-1.5 text-[10px]">
        <Info size={12} className="shrink-0 text-indigo-400" />
        <span className="leading-tight">
          Hover over pointer variables on the stack to trace their target heap block!
        </span>
      </div>
    </div>
  );
};
