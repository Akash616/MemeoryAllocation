/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface StackVariable {
  address: string; // e.g. "0x7ffd"
  name: string; // e.g. "p"
  type: string; // e.g. "int*", "int", "char*"
  value: string; // e.g. "0x10a0" or "42"
  isPointer: boolean;
  pointsToAddress?: string; // If pointer, which heap or stack address does it target
}

export interface HeapBlock {
  address: string; // e.g. "0x10a0"
  size: number; // in bytes
  label: string; // e.g. "malloc(12)" or "calloc(3)"
  ownerPointer: string; // name of the pointer that owns it
  status: 'allocated' | 'freed' | 'leaked' | 'uninitialized';
  values: (number | string | null)[]; // represent actual byte or word values
  allocatedAtLine: number;
}

export interface DebuggerWarning {
  id: string;
  type: 'leak' | 'dangling' | 'double-free' | 'null-deref' | 'out-of-bounds' | 'uninitialized' | 'success';
  message: string;
  lineNo?: number;
  severity: 'info' | 'warning' | 'error' | 'success';
}

export interface LabChallenge {
  id: string;
  title: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  description: string;
  goal: string;
  codeTemplate: string;
  solutionCheck: (code: string, endState: { stack: StackVariable[]; heap: HeapBlock[]; warnings: DebuggerWarning[] }) => { passed: boolean; message: string };
  hint: string;
}

export interface SimulationStep {
  lineIndex: number;
  codeLine: string;
  stack: StackVariable[];
  heap: HeapBlock[];
  console: string[];
  warnings: DebuggerWarning[];
  description: string; // What happened in this step
}
