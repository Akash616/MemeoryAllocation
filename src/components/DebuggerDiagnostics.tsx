/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { DebuggerWarning } from '../types';
import { AlertCircle, ShieldAlert, CheckCircle, HelpCircle, ArrowRight } from 'lucide-react';

interface DebuggerDiagnosticsProps {
  warnings: DebuggerWarning[];
  staticWarnings: DebuggerWarning[];
  isSimulating: boolean;
}

export const DebuggerDiagnostics: React.FC<DebuggerDiagnosticsProps> = ({
  warnings,
  staticWarnings,
  isSimulating,
}) => {
  // Combine warnings. If simulating, show runtime warnings. If editing, show static analysis warnings.
  const activeWarnings = isSimulating ? warnings : staticWarnings;

  // Render a detailed educational remedy for each leak/bug type
  const getRemedy = (type: string, msg: string) => {
    switch (type) {
      case 'leak':
        return {
          title: 'Memory Leak (Unfreed Heap Memory)',
          explanation: 'Memory allocated on the heap via malloc/calloc remains active until free() is called. Overwriting or losing the pointer variable makes it impossible to release the memory.',
          remedy: 'Call free(pointer_name); at the end of its scope or right before reassigning the pointer.',
        };
      case 'double-free':
        return {
          title: 'Double Free Vulnerability',
          explanation: 'Calling free() twice on the same memory address corrupts the memory manager\'s state and can lead to heap exploitation or severe crashes.',
          remedy: 'Remove the duplicate free() call. As a safety measure, set pointer = NULL; immediately after the first free().',
        };
      case 'dangling':
        return {
          title: 'Dangling Pointer Access',
          explanation: 'Accessing or dereferencing memory after it has been freed. The memory contains garbage values or is reassigned, causing undefined behavior.',
          remedy: 'Set pointer = NULL; after free() and ensure no read or write operations happen on that pointer until it is re-allocated.',
        };
      case 'null-deref':
        return {
          title: 'NULL Pointer Dereference',
          explanation: 'Dereferencing (using *p or p[i]) a pointer set to NULL or 0x0. This triggers an immediate hardware exception (Segmentation Fault) and crashes the program.',
          remedy: 'Add an safety guard: if (p != NULL) { *p = value; } before dereferencing, and verify that malloc did not return NULL.',
        };
      case 'out-of-bounds':
        return {
          title: 'Heap Buffer Overflow (OOB Write/Read)',
          explanation: 'Reading or writing past the boundary of your allocated buffer. In C, arrays are not checked at runtime, leading to silent memory corruption.',
          remedy: 'Verify indices and multiply the array count by the correct byte size, e.g. malloc(count * sizeof(int)).',
        };
      case 'uninitialized':
        return {
          title: 'Use of Uninitialized Wild Pointer',
          explanation: 'Declaring a pointer without initializing it to a valid address. The pointer starts with a random "garbage" value pointing to volatile system memory.',
          remedy: 'Always initialize pointers upon declaration: int *p = NULL; or assign it immediately with malloc().',
        };
      default:
        return {
          title: 'Pointer Advisory Warn',
          explanation: msg,
          remedy: 'Review dynamic allocation rules in standard C.',
        };
    }
  };

  return (
    <div className="bg-slate-900/50 border border-slate-800 rounded-xl overflow-hidden shadow-2xl shadow-black/50 flex flex-col h-full" id="debugger-diagnostics-panel">
      {/* Header */}
      <div className="p-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
        <h3 className="text-xs font-light tracking-wide text-slate-400 uppercase tracking-wider flex items-center gap-1.5" style={{ fontFamily: 'Georgia, serif' }}>
          <ShieldAlert size={14} className="text-indigo-400" />
          Common Memory Leak Debugger & static check
        </h3>
        <span className="text-[9px] font-mono font-bold bg-indigo-950/50 border border-indigo-900/30 text-indigo-400 px-1.5 py-0.5 rounded uppercase">
          {isSimulating ? 'Runtime Diagnostics' : 'Static Linter (Tidy)'}
        </span>
      </div>

      {/* Diagnostics List */}
      <div className="flex-1 p-4 overflow-y-auto min-h-[160px] max-h-[220px] lg:max-h-none space-y-3">
        {activeWarnings.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 bg-slate-950/40 rounded-xl border border-dashed border-slate-800">
            <CheckCircle className="text-emerald-500 mb-1.5" size={24} />
            <h4 className="text-xs font-bold text-slate-300">Memory Integrity Stable</h4>
            <p className="text-[11px] text-slate-500 max-w-xs mt-1 leading-normal">
              No memory leaks, double-frees, or dangling pointers detected. Your pointers are safe!
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {activeWarnings.map((warn) => {
              const remedy = getRemedy(warn.type, warn.message);
              const isError = warn.severity === 'error';
              
              const borderClass = isError 
                ? 'border-rose-950/40 bg-rose-950/10' 
                : 'border-amber-950/40 bg-amber-950/10';
              const textClass = isError ? 'text-rose-400' : 'text-amber-400';
              const iconClass = isError ? 'text-rose-500' : 'text-amber-500';

              return (
                <div key={warn.id} className={`border rounded-lg p-3 space-y-2 transition-all ${borderClass}`}>
                  {/* Alert Header */}
                  <div className="flex items-start gap-2.5">
                    <AlertCircle size={16} className={`shrink-0 mt-0.5 ${iconClass}`} />
                    <div className="flex-1">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className={`text-xs font-extrabold ${textClass}`}>
                          {remedy.title}
                        </span>
                        {warn.lineNo && (
                          <span className="text-[10px] font-mono font-bold bg-slate-900 border border-slate-800 text-slate-400 px-1 rounded">
                            Line {warn.lineNo}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-300 mt-1 leading-normal">
                        {warn.message}
                      </p>
                    </div>
                  </div>

                  {/* Educational Diagnostic Guide */}
                  <div className="pl-6.5 text-[10px] space-y-1.5 border-t border-slate-800 pt-2 text-slate-400 leading-normal">
                    <p>
                      <strong className="text-slate-400">Cause: </strong>
                      {remedy.explanation}
                    </p>
                    <p className="flex items-center gap-1 bg-slate-950/50 p-1 px-1.5 rounded border border-slate-800 font-medium">
                      <ArrowRight size={10} className="text-emerald-500 shrink-0" />
                      <span className="text-slate-200">
                        <strong className="text-emerald-400">Fix: </strong>
                        {remedy.remedy}
                      </span>
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
