/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { HeapBlock } from '../types';
import { Layers, CheckCircle2, AlertTriangle, HelpCircle, Archive } from 'lucide-react';

interface HeapVisualizerProps {
  heap: HeapBlock[];
  hoveredAddress: string | null;
  onHoverAddress: (addr: string | null) => void;
}

export const HeapVisualizer: React.FC<HeapVisualizerProps> = ({
  heap,
  hoveredAddress,
  onHoverAddress,
}) => {
  return (
    <div className="bg-slate-900/50 border border-slate-800 rounded-xl overflow-hidden shadow-2xl shadow-black/50 flex flex-col h-full" id="heap-visualizer-panel">
      {/* Header */}
      <div className="p-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
        <h3 className="text-xs font-light tracking-wide text-slate-400 uppercase tracking-wider flex items-center gap-1.5" style={{ fontFamily: 'Georgia, serif' }}>
          <Layers size={14} className="text-indigo-400" />
          Heap Memory Arena (Dynamic Allocations)
        </h3>
        <span className="text-[10px] font-mono font-bold text-slate-500">Low Addresses</span>
      </div>

      {/* Heap Cards Container */}
      <div className="flex-1 p-4 overflow-y-auto min-h-[220px] max-h-[300px] lg:max-h-none">
        {heap.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-8 border border-dashed border-slate-800 rounded-xl bg-slate-950/40">
            <Archive size={32} className="text-slate-600 mb-2 animate-pulse" />
            <p className="text-xs font-semibold text-slate-450">Heap is empty</p>
            <p className="text-[11px] text-slate-500 max-w-xs mt-1 leading-normal">
              Execute `malloc()` or `calloc()` statements to dynamically request memory blocks.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {heap.map((block) => {
              const isTargeted = hoveredAddress === block.address;
              
              // Status Styling Configuration
              let cardStyle = '';
              let headerStyle = '';
              let badge = null;
              
              if (block.status === 'allocated') {
                cardStyle = 'border-emerald-950/40 bg-emerald-950/10';
                headerStyle = 'bg-emerald-950/20 border-emerald-900/40 text-emerald-400';
                badge = (
                  <span className="text-[9px] font-bold bg-emerald-950 text-emerald-400 border border-emerald-900/50 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <CheckCircle2 size={10} />
                    Active / Allocated
                  </span>
                );
              } else if (block.status === 'freed') {
                cardStyle = 'border-slate-800 bg-slate-950/20 opacity-70 border-dashed';
                headerStyle = 'bg-slate-950/40 border-slate-800 text-slate-500';
                badge = (
                  <span className="text-[9px] font-bold bg-slate-900 text-slate-400 border border-slate-800 px-2 py-0.5 rounded-full">
                    Freed / Deallocated
                  </span>
                );
              } else if (block.status === 'leaked') {
                cardStyle = 'border-rose-950/40 bg-rose-950/10 animate-pulse-slow';
                headerStyle = 'bg-rose-950/30 border-rose-900/40 text-rose-400';
                badge = (
                  <span className="text-[9px] font-bold bg-rose-950 text-rose-400 border border-rose-900/50 px-2 py-0.5 rounded-full flex items-center gap-1 animate-bounce">
                    <AlertTriangle size={10} />
                    Leaked / Orphaned
                  </span>
                );
              }

              return (
                <div
                  key={block.address}
                  onMouseEnter={() => onHoverAddress(block.address)}
                  onMouseLeave={() => onHoverAddress(null)}
                  className={`border rounded-xl overflow-hidden transition-all duration-300 ${cardStyle} ${
                    isTargeted 
                      ? 'ring-2 ring-indigo-550/20 shadow-lg transform scale-[1.005]' 
                      : 'shadow-xs'
                  }`}
                >
                  {/* Block Metadata Header */}
                  <div className={`px-3 py-2 border-b flex items-center justify-between text-xs font-semibold ${headerStyle}`}>
                    <div className="flex items-center gap-2">
                      <span className="font-mono bg-slate-950/50 text-indigo-400 px-1.5 py-0.5 rounded border border-slate-800">
                        {block.address}
                      </span>
                      <span className="font-bold text-[11px] font-mono text-slate-200">
                        {block.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono text-slate-400 bg-slate-950/50 px-1 py-0.2 rounded border border-slate-800">
                        {block.size} bytes
                      </span>
                      {badge}
                    </div>
                  </div>

                  {/* Cell Byte Values Display */}
                  <div className="p-3 bg-slate-950/40">
                    <div className="flex flex-wrap gap-2.5">
                      {block.values.map((val, idx) => {
                        const cellAddrNum = parseInt(block.address, 16) + idx * 4;
                        const cellAddr = `0x${cellAddrNum.toString(16)}`;
                        const isValUndefined = val === '?';

                        return (
                          <div
                            key={idx}
                            className={`flex-1 min-w-[70px] max-w-[100px] border rounded-lg p-1.5 text-center font-mono transition-all ${
                              block.status === 'allocated'
                                ? isValUndefined
                                  ? 'border-slate-800/85 bg-slate-950/20'
                                  : 'border-emerald-900/40 bg-emerald-950/20'
                                : block.status === 'freed'
                                ? 'border-slate-900 bg-slate-950/10'
                                : 'border-rose-900/40 bg-rose-950/20'
                            }`}
                          >
                            <span className="block text-[8px] text-slate-500">
                              {cellAddr}
                            </span>
                            <span className="block text-[9px] font-semibold text-indigo-400/85">
                              [{idx}]
                            </span>
                            <span className={`block text-xs font-black mt-0.5 ${
                              isValUndefined 
                                ? 'text-slate-650' 
                                : block.status === 'freed'
                                ? 'text-slate-500 font-normal line-through'
                                : block.status === 'leaked'
                                ? 'text-rose-400'
                                : 'text-slate-200'
                            }`}>
                              {val === null ? 'NULL' : String(val)}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Owner tracking annotation */}
                    <div className="mt-2.5 flex items-center justify-between text-[10px] text-slate-500 border-t border-slate-800/80 pt-2 font-mono">
                      <span>Owner Pointer Variable:</span>
                      <span className="font-bold text-slate-300 bg-slate-900 border border-slate-850 px-1.5 py-0.2 rounded">
                        {block.status === 'freed' ? 'None (Dangling)' : block.ownerPointer}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Arena Meta Info Footer */}
      <div className="p-2.5 bg-slate-950 border-t border-slate-800 flex items-center justify-between text-[10px] text-slate-500 font-mono">
        <span>Allocation Alignment: 8-byte boundaries</span>
        <span>Heap Range: 0x10a0 - 0x1fff</span>
      </div>
    </div>
  );
};
