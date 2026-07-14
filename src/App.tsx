/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { LAB_CHALLENGES } from './data/challenges';
import { LabInstructions } from './components/LabInstructions';
import { CodeEditor } from './components/CodeEditor';
import { MemoryMetrics } from './components/MemoryMetrics';
import { StackVisualizer } from './components/StackVisualizer';
import { HeapVisualizer } from './components/HeapVisualizer';
import { ConsoleOutput } from './components/ConsoleOutput';
import { DebuggerDiagnostics } from './components/DebuggerDiagnostics';
import { generateSimulationSteps, runStaticMemoryDebugger } from './utils/interpreter';
import { Hexagon, Cpu, Zap, Award, Sparkles } from 'lucide-react';
import { LabChallenge, SimulationStep, StackVariable, HeapBlock, DebuggerWarning } from './types';

// Sandbox challenge template
const SANDBOX_CHALLENGE: LabChallenge = {
  id: 'sandbox',
  title: '📝 [Free Play Sandbox Mode]',
  difficulty: 'Beginner',
  description: 'Welcome to the Pointer Arena! Here, there are no fixed goals or lab constraints. You can write custom C pointer and memory allocation statements, step through them line-by-line using the Debugger, examine the Stack and Heap, and inspect any warnings or memory leaks in real-time.',
  goal: 'Experiment freely! Try declaring variables, calling malloc/calloc/realloc, assigning pointers, and freeing them. Try intentionally causing a memory leak or double free to observe the visual warnings!',
  codeTemplate: `// C Pointer Free Play Sandbox
void main() {
    int x = 100;
    int *p = malloc(2 * sizeof(int));
    p[0] = x;
    p[1] = 200;

    printf("Stack variable x: %d\\n", x);
    printf("Heap index 0 value: %d\\n", p[0]);

    // Experiment! Modify the code below:
    free(p);
}`,
  solutionCheck: () => ({ passed: false, message: "Sandbox mode has no submission goals. Complete designated lab modules to earn completion badges!" }),
  hint: "Try causing an explicit leak: comment out the `free(p);` statement, start the debugger, step to the end, and watch the block turn red!"
};

const ALL_CHALLENGES = [...LAB_CHALLENGES, SANDBOX_CHALLENGE];

export default function App() {
  // Challenge Selection
  const [currentChallenge, setCurrentChallenge] = useState<LabChallenge>(LAB_CHALLENGES[0]);
  
  // Custom code inputs (keyed by challenge ID)
  const [codeMap, setCodeMap] = useState<Record<string, string>>(() => {
    const initialMap: Record<string, string> = {};
    ALL_CHALLENGES.forEach((c) => {
      initialMap[c.id] = c.codeTemplate;
    });
    return initialMap;
  });

  const currentCode = codeMap[currentChallenge.id] || '';

  // Static checks on code (Clang-tidy linter simulation)
  const [staticWarnings, setStaticWarnings] = useState<DebuggerWarning[]>([]);

  // Simulation State
  const [isSimulating, setIsSimulating] = useState(false);
  const [simulationSteps, setSimulationSteps] = useState<SimulationStep[]>([]);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [autoPlaySpeed, setAutoPlaySpeed] = useState(1000); // 1s delay
  
  // Visual connections tracking
  const [hoveredAddress, setHoveredAddress] = useState<string | null>(null);

  // Success states
  const [solvedChallenges, setSolvedChallenges] = useState<Record<string, boolean>>({});
  const [isPassed, setIsPassed] = useState(false);
  const [passMessage, setPassMessage] = useState('');

  // 1. Run static linter checks whenever active code changes
  useEffect(() => {
    const warns = runStaticMemoryDebugger(currentCode);
    setStaticWarnings(warns);
    // Reset pass state when code is edited
    setIsPassed(false);
  }, [currentCode]);

  // 2. Handle Auto Play Interval during simulation
  const autoPlayTimer = useRef<NodeJS.Timeout | null>(null);
  useEffect(() => {
    if (isAutoPlaying && isSimulating) {
      autoPlayTimer.current = setInterval(() => {
        setCurrentStepIndex((prevIdx) => {
          if (prevIdx < simulationSteps.length - 1) {
            return prevIdx + 1;
          } else {
            setIsAutoPlaying(false); // Stop when hitting end
            return prevIdx;
          }
        });
      }, autoPlaySpeed);
    } else {
      if (autoPlayTimer.current) {
        clearInterval(autoPlayTimer.current);
      }
    }

    return () => {
      if (autoPlayTimer.current) {
        clearInterval(autoPlayTimer.current);
      }
    };
  }, [isAutoPlaying, isSimulating, simulationSteps.length, autoPlaySpeed]);

  // Handle switching challenges
  const handleSelectChallenge = (id: string) => {
    const found = ALL_CHALLENGES.find((c) => c.id === id);
    if (found) {
      setCurrentChallenge(found);
      setIsSimulating(false);
      setIsAutoPlaying(false);
      setCurrentStepIndex(0);
      setIsPassed(!!solvedChallenges[found.id]);
    }
  };

  const handleCodeChange = (newCode: string) => {
    setCodeMap((prev) => ({
      ...prev,
      [currentChallenge.id]: newCode,
    }));
  };

  // Triggering visual simulation steps
  const handleStartSimulation = () => {
    const steps = generateSimulationSteps(currentCode);
    setSimulationSteps(steps);
    setCurrentStepIndex(0);
    setIsSimulating(true);
    setIsAutoPlaying(false);
  };

  const handleStopSimulation = () => {
    setIsSimulating(false);
    setIsAutoPlaying(false);
    setCurrentStepIndex(0);
  };

  const handleNextStep = () => {
    if (currentStepIndex < simulationSteps.length - 1) {
      setCurrentStepIndex((prev) => prev + 1);
    }
  };

  const handlePrevStep = () => {
    if (currentStepIndex > 0) {
      setCurrentStepIndex((prev) => prev - 1);
    }
  };

  const handleResetSimulation = () => {
    setCurrentStepIndex(0);
    setIsAutoPlaying(false);
  };

  const handleAutoPlayToggle = () => {
    setIsAutoPlaying((prev) => !prev);
  };

  const handleResetCode = () => {
    handleCodeChange(currentChallenge.codeTemplate);
    setIsSimulating(false);
    setIsAutoPlaying(false);
    setCurrentStepIndex(0);
    setIsPassed(false);
  };

  // Submit and Validate challenge solving rules
  const handleValidate = () => {
    // Generate full simulation up to the final step to evaluate end state
    const steps = generateSimulationSteps(currentCode);
    const finalStep = steps[steps.length - 1] || {
      stack: [] as StackVariable[],
      heap: [] as HeapBlock[],
      warnings: [] as DebuggerWarning[],
    };

    const finalState = {
      stack: finalStep.stack,
      heap: finalStep.heap,
      warnings: finalStep.warnings,
    };

    // Run custom challenge evaluator
    const result = currentChallenge.solutionCheck(currentCode, finalState);
    
    if (result.passed) {
      setIsPassed(true);
      setPassMessage(result.message);
      setSolvedChallenges((prev) => ({ ...prev, [currentChallenge.id]: true }));
    } else {
      setIsPassed(false);
      // Create a floating diagnostic warning on stdout or simple alert
      alert(`Lab Validation Failed:\n\n${result.message}\n\nTip: Read the goals and try the hints!`);
    }
  };

  // Extract variables of the active step
  const activeStep: SimulationStep | null =
    isSimulating && simulationSteps[currentStepIndex] ? simulationSteps[currentStepIndex] : null;

  const currentStack = activeStep ? activeStep.stack : [];
  const currentHeap = activeStep ? activeStep.heap : [];
  const currentConsole = activeStep ? activeStep.console : [];
  const currentRuntimeWarnings = activeStep ? activeStep.warnings : [];
  const activeLineIndex = activeStep ? activeStep.lineIndex : -1;
  const isProgramCompleted = activeStep ? currentStepIndex === simulationSteps.length - 1 : false;

  // Compute final exit status code
  let exitCode: number | null = null;
  if (isProgramCompleted && activeStep) {
    const hasFatal = activeStep.warnings.some((w) => w.severity === 'error');
    exitCode = hasFatal ? -1 : 0;
  }

  // Calculate global scores for metrics (even when editing)
  const currentMetricWarnings = isSimulating ? currentRuntimeWarnings : staticWarnings;
  const currentMetricHeap = isSimulating ? currentHeap : [];

  // Count badges
  const solvedCount = Object.keys(solvedChallenges).filter(id => id !== 'sandbox').length;
  const totalCount = LAB_CHALLENGES.length;

  return (
    <div className="min-h-screen bg-[#020617] flex flex-col antialiased text-[#cbd5e1]" id="app-root">
      {/* Brand Navigation Header */}
      <header className="bg-[#0b0f19] border-b border-slate-800 py-3.5 px-6 shadow-xl shadow-black/20 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-indigo-600 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-950/50">
            <Hexagon size={18} className="text-white fill-white/10" />
          </div>
          <div>
            <h1 className="text-sm font-light tracking-wide text-white flex items-center gap-1.5 uppercase" style={{ fontFamily: 'Georgia, serif' }}>
              C Pointer & Memory Lab
              <span className="text-[10px] font-mono font-bold bg-indigo-950/50 border border-indigo-900/30 text-indigo-400 py-0.5 px-1.5 rounded-sm normal-case tracking-normal">
                v1.4 Lab Edition
              </span>
            </h1>
            <p className="text-[10.5px] text-slate-400 font-normal">
              Interactive pointer arena featuring live stack/heap model simulations & linter debugger
            </p>
          </div>
        </div>

        {/* Global Progress Indicators */}
        <div className="flex items-center gap-4">
          <div className="text-right hidden sm:block">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
              <Award size={14} className="text-amber-500 animate-pulse" />
              <span>Progress Badge:</span>
              <span className="text-indigo-400 font-black">{solvedCount} / {totalCount} Labs</span>
            </div>
            <p className="text-[9px] text-slate-550">Complete all labs to pass</p>
          </div>

          <div className="w-24 bg-slate-950 h-2.5 rounded-full overflow-hidden border border-slate-800 hidden sm:block">
            <div 
              className="bg-indigo-600 h-full transition-all duration-500" 
              style={{ width: `${(solvedCount / totalCount) * 100}%` }}
            />
          </div>

          {solvedCount === totalCount && (
            <div className="flex items-center gap-1 bg-emerald-950 text-emerald-400 border border-emerald-900/40 text-[10px] font-extrabold px-2.5 py-1 rounded-lg animate-bounce">
              <Sparkles size={11} className="text-emerald-500" />
              MASTER GRADUATE
            </div>
          )}
        </div>
      </header>

      {/* Main Study Grid Area */}
      <main className="flex-1 w-full max-w-[1600px] mx-auto p-4 lg:p-6 grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        
        {/* LEFT COLUMN: Study Instructions, Code editor and Terminal logs */}
        <section className="xl:col-span-5 flex flex-col gap-6" id="left-workspace-column">
          {/* Lab Theory & Rules Card */}
          <div className="h-[290px] min-h-[290px]">
            <LabInstructions
              challenge={currentChallenge}
              challenges={ALL_CHALLENGES}
              onSelectChallenge={handleSelectChallenge}
              isPassed={isPassed}
              passMessage={passMessage}
              onValidate={handleValidate}
              onResetCode={handleResetCode}
            />
          </div>

          {/* Code Editor and Timeline Scrubber */}
          <div className="flex-1 min-h-[380px] flex flex-col">
            <CodeEditor
              code={currentCode}
              onCodeChange={handleCodeChange}
              currentLineIndex={activeLineIndex}
              isSimulating={isSimulating}
              onStartSimulation={handleStartSimulation}
              onStopSimulation={handleStopSimulation}
              onNextStep={handleNextStep}
              onPrevStep={handlePrevStep}
              onResetSimulation={handleResetSimulation}
              onAutoPlayToggle={handleAutoPlayToggle}
              isAutoPlaying={isAutoPlaying}
              autoPlaySpeed={autoPlaySpeed}
              onSpeedChange={setAutoPlaySpeed}
              totalSteps={simulationSteps.length}
              currentStepIndex={currentStepIndex}
            />
          </div>

          {/* Virtual stdout Terminal Console */}
          <div className="h-[180px] min-h-[180px]">
            <ConsoleOutput
              logs={currentConsole}
              isProgramCompleted={isProgramCompleted}
              exitCode={exitCode}
            />
          </div>
        </section>

        {/* RIGHT COLUMN: Performance indicators, Live Stack, Live Heap, Diagnostics */}
        <section className="xl:col-span-7 flex flex-col gap-6" id="right-workspace-column">
          {/* Live Score/Metrics Indicators */}
          <MemoryMetrics
            heap={isSimulating ? currentHeap : []}
            warnings={currentMetricWarnings}
          />

          {/* Stack & Heap Layout Sub-grid */}
          <div className="flex-1 grid grid-cols-1 md:grid-cols-12 gap-6 min-h-[350px]">
            {/* Live Stack Column */}
            <div className="md:col-span-5 flex flex-col">
              <StackVisualizer
                stack={currentStack}
                hoveredAddress={hoveredAddress}
                onHoverAddress={setHoveredAddress}
              />
            </div>

            {/* Live Heap Column */}
            <div className="md:col-span-7 flex flex-col">
              <HeapVisualizer
                heap={currentHeap}
                hoveredAddress={hoveredAddress}
                onHoverAddress={setHoveredAddress}
              />
            </div>
          </div>

          {/* Warnings & Remedies Diagnoses */}
          <div className="h-[220px] min-h-[220px]">
            <DebuggerDiagnostics
              warnings={currentRuntimeWarnings}
              staticWarnings={staticWarnings}
              isSimulating={isSimulating}
            />
          </div>
        </section>

      </main>

      {/* Lab Safety Status Bar Footer */}
      <footer className="bg-[#070b13] text-slate-500 text-[10.5px] font-mono py-3 px-6 border-t border-slate-800 flex flex-wrap items-center justify-between gap-4 mt-auto">
        <div className="flex items-center gap-2">
          <Cpu size={12} className="text-indigo-400" />
          <span>Debugger Node Status: <span className="text-emerald-400 font-bold">READY</span></span>
          <span className="text-slate-700">|</span>
          <span>Target Architecture: <span className="text-slate-400">x86_64 Little Endian</span></span>
        </div>
        <div className="flex items-center gap-1.5">
          <Zap size={11} className="text-amber-500" />
          <span className="text-slate-400">Crafted for C Language Lab Curriculum</span>
        </div>
      </footer>
    </div>
  );
}
