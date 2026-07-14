/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ShieldCheck, ShieldAlert, Database, Trash2, Link } from 'lucide-react';
import { HeapBlock, DebuggerWarning } from '../types';

interface MemoryMetricsProps {
  heap: HeapBlock[];
  warnings: DebuggerWarning[];
}

export const MemoryMetrics: React.FC<MemoryMetricsProps> = ({ heap, warnings }) => {
  // Calculations
  const activeBytes = heap
    .filter((b) => b.status === 'allocated')
    .reduce((sum, b) => sum + b.size, 0);

  const leakedBytes = heap
    .filter((b) => b.status === 'leaked')
    .reduce((sum, b) => sum + b.size, 0);

  const activePointers = heap.filter((b) => b.status === 'allocated').length;

  // Compute Safety Score
  let safetyScore = 100;
  let hasCrash = false;

  warnings.forEach((w) => {
    if (w.severity === 'error') {
      if (w.type === 'null-deref' || w.type === 'double-free' || w.type === 'out-of-bounds' || w.type === 'dangling') {
        hasCrash = true;
      }
      safetyScore -= 30;
    } else if (w.severity === 'warning') {
      safetyScore -= 15;
    }
  });

  if (hasCrash) {
    safetyScore = 0;
  } else {
    safetyScore = Math.max(0, safetyScore);
  }

  // Visual classes based on score
  const scoreColor = 
    safetyScore === 100 ? 'text-emerald-400 border-emerald-950/40 bg-emerald-950/10' :
    safetyScore >= 70 ? 'text-amber-400 border-amber-950/40 bg-amber-950/10' :
    'text-rose-400 border-rose-950/40 bg-rose-950/10';

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4" id="memory-metrics-panel">
      {/* 1. Safety Score Gauge */}
      <div className={`p-4 border rounded-xl flex items-center justify-between transition-all shadow-2xl shadow-black/20 ${scoreColor}`}>
        <div className="space-y-1">
          <span className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Safety Score
          </span>
          <div className="flex items-baseline gap-1">
            <span className="text-2xl font-black tracking-tight" id="metric-safety-score">
              {safetyScore}%
            </span>
          </div>
        </div>
        <div className="p-2 rounded-lg bg-slate-950/60 border border-current/10">
          {safetyScore === 100 ? (
            <ShieldCheck size={20} className="text-emerald-400 animate-pulse" />
          ) : (
            <ShieldAlert size={20} className="text-rose-400 animate-bounce" />
          )}
        </div>
      </div>

      {/* 2. Heap Bytes Allocated */}
      <div className="p-4 bg-slate-900/50 border border-slate-800 rounded-xl flex items-center justify-between shadow-2xl shadow-black/20">
        <div className="space-y-1">
          <span className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Active Heap Memory
          </span>
          <div className="flex items-baseline gap-1">
            <span className="text-2xl font-extrabold text-slate-200 tracking-tight" id="metric-active-bytes">
              {activeBytes}
            </span>
            <span className="text-[10px] text-slate-500 font-mono">bytes</span>
          </div>
        </div>
        <div className="p-2 bg-slate-950 border border-slate-850 rounded-lg">
          <Database size={20} className="text-slate-400" />
        </div>
      </div>

      {/* 3. Leaked Memory */}
      <div className={`p-4 border rounded-xl flex items-center justify-between transition-all shadow-2xl shadow-black/20 ${
        leakedBytes > 0 
          ? 'bg-rose-950/10 border-rose-950/40 text-rose-400' 
          : 'bg-slate-900/50 border-slate-800 text-slate-500'
      }`}>
        <div className="space-y-1">
          <span className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Leaked Memory
          </span>
          <div className="flex items-baseline gap-1">
            <span className={`text-2xl font-black tracking-tight ${leakedBytes > 0 ? 'text-rose-400' : 'text-slate-300'}`} id="metric-leaked-bytes">
              {leakedBytes}
            </span>
            <span className="text-[10px] font-mono text-slate-550">bytes</span>
          </div>
        </div>
        <div className={`p-2 rounded-lg ${leakedBytes > 0 ? 'bg-rose-950 border border-rose-900/50' : 'bg-slate-950 border border-slate-850'}`}>
          <Trash2 size={20} className={leakedBytes > 0 ? 'text-rose-450 animate-pulse' : 'text-slate-500'} />
        </div>
      </div>

      {/* 4. Active Pointers */}
      <div className="p-4 bg-slate-900/50 border border-slate-800 rounded-xl flex items-center justify-between shadow-2xl shadow-black/20">
        <div className="space-y-1">
          <span className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Heap Allocations
          </span>
          <div className="flex items-baseline gap-1">
            <span className="text-2xl font-extrabold text-slate-200 tracking-tight" id="metric-active-pointers">
              {activePointers}
            </span>
            <span className="text-[10px] text-slate-500 font-mono">blocks</span>
          </div>
        </div>
        <div className="p-2 bg-slate-950 border border-slate-850 rounded-lg">
          <Link size={20} className="text-slate-450" />
        </div>
      </div>
    </div>
  );
};
