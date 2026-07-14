/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { StackVariable, HeapBlock, DebuggerWarning, SimulationStep } from '../types';

// Helper to evaluate simple arithmetic expression with sizeof
export function evaluateSizeExpression(expr: string): number {
  let cleaned = expr.replace(/\s+/g, '');
  
  // Replace sizeof keywords
  cleaned = cleaned.replace(/sizeof\s*\(\s*int\s*\)/g, '4');
  cleaned = cleaned.replace(/sizeof\s*\(\s*char\s*\)/g, '1');
  cleaned = cleaned.replace(/sizeof\s*\(\s*double\s*\)/g, '8');
  cleaned = cleaned.replace(/sizeof\s*\(\s*float\s*\)/g, '4');
  cleaned = cleaned.replace(/sizeof\s*\(\s*void\s*\*\s*\)/g, '8');
  cleaned = cleaned.replace(/sizeof\s*\(\s*int\s*\*\s*\)/g, '8');
  
  // Also support bare types if they write sizeof(int) without parens (though invalid C, let's be robust)
  cleaned = cleaned.replace(/sizeof\s*int/g, '4');
  cleaned = cleaned.replace(/sizeof\s*char/g, '1');
  cleaned = cleaned.replace(/sizeof\s*double/g, '8');

  // Simple math evaluator for +, -, *, /
  try {
    // Only allow safe math tokens to prevent arbitrary code execution
    if (/^[0-9+\-*/()]+$/.test(cleaned)) {
      // eslint-disable-next-line no-eval
      const result = eval(cleaned);
      return typeof result === 'number' && !isNaN(result) ? result : 4;
    }
  } catch (e) {
    // Fallback if parsing fails
  }
  
  const parsed = parseInt(cleaned.match(/\d+/)?.[0] || '4', 10);
  return isNaN(parsed) ? 4 : parsed;
}

export function generateSimulationSteps(code: string): SimulationStep[] {
  const rawLines = code.split('\n');
  const steps: SimulationStep[] = [];
  
  // Initial states
  let currentStack: StackVariable[] = [];
  let currentHeap: HeapBlock[] = [];
  let currentConsole: string[] = [];
  let currentWarnings: DebuggerWarning[] = [];
  
  let stackAddrCounter = 0x7ffd1000;
  let heapAddrCounter = 0x10a0;
  
  // Track allocation source lines to reference in warnings
  const heapAllocLines: Record<string, number> = {};

  // We process line-by-line
  for (let i = 0; i < rawLines.length; i++) {
    const rawLine = rawLines[i];
    const trimmed = rawLine.trim();
    const lineNum = i + 1;
    
    // Create new copies of state for this step
    currentStack = currentStack.map(v => ({ ...v }));
    currentHeap = currentHeap.map(b => ({ ...b, values: [...b.values] }));
    currentConsole = [...currentConsole];
    currentWarnings = currentWarnings.map(w => ({ ...w }));
    
    let description = '';
    
    // Helper to format warning IDs
    const warnId = (type: string) => `${type}_line_${lineNum}_${Math.random().toString(36).substr(2, 4)}`;

    // Skip blank lines or boilerplate headers, function definitions, braces, etc.
    if (trimmed === '' || trimmed === '{' || trimmed === '}' || trimmed.startsWith('#') || trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.endsWith('*/')) {
      if (trimmed.startsWith('//') || trimmed.startsWith('/*')) {
        description = `Comment: ${trimmed.replace(/^\/\/|^\/\*|\*\/$/g, '').trim()}`;
      } else if (trimmed.includes('main') || trimmed.includes('void')) {
        description = 'Enter main() execution frame';
      } else {
        description = 'Step through code structure';
      }
      
      steps.push({
        lineIndex: i,
        codeLine: rawLine,
        stack: currentStack,
        heap: currentHeap,
        console: currentConsole,
        warnings: currentWarnings,
        description
      });
      continue;
    }

    // 1. DEREFERENCE ASSIGNMENT: *p = value; or p[index] = value;
    const derefMatch = trimmed.match(/^\*([a-zA-Z_]\w*)\s*=\s*([^;]+);$/);
    const bracketMatch = trimmed.match(/^([a-zA-Z_]\w*)\[([^\]]+)\]\s*=\s*([^;]+);$/);
    
    if (derefMatch || bracketMatch) {
      const ptrName = derefMatch ? derefMatch[1] : bracketMatch![1];
      const indexExpr = derefMatch ? '0' : bracketMatch![2];
      const valueExpr = derefMatch ? derefMatch[2] : bracketMatch![3];
      
      const ptrVar = currentStack.find(v => v.name === ptrName);
      
      if (!ptrVar) {
        currentWarnings.push({
          id: warnId('error'),
          type: 'uninitialized',
          message: `Compiler Error: Use of undeclared identifier '${ptrName}'.`,
          lineNo: lineNum,
          severity: 'error'
        });
        description = `Error: Unknown identifier '${ptrName}'`;
      } else if (ptrVar.value === 'NULL' || ptrVar.value === '0x0') {
        currentWarnings.push({
          id: warnId('null-deref'),
          type: 'null-deref',
          message: `Segmentation Fault! Attempted to dereference NULL pointer '${ptrName}'.`,
          lineNo: lineNum,
          severity: 'error'
        });
        description = `CRASH: Null pointer dereference on '${ptrName}'!`;
      } else {
        // Find targeted block
        const targetAddress = ptrVar.value;
        const heapBlock = currentHeap.find(b => b.address === targetAddress);
        
        if (!heapBlock) {
          // Check if it's pointing to stack
          const stackTarget = currentStack.find(v => v.address === targetAddress);
          if (stackTarget) {
            stackTarget.value = valueExpr.trim();
            description = `Dereferenced pointer '${ptrName}' and wrote value '${valueExpr.trim()}' to stack variable '${stackTarget.name}' (${targetAddress})`;
          } else {
            // Dangling pointer or invalid
            const wasFreed = currentHeap.some(b => b.address === targetAddress && b.status === 'freed');
            if (wasFreed) {
              currentWarnings.push({
                id: warnId('dangling'),
                type: 'dangling',
                message: `Dangling Pointer Access! '${ptrName}' points to address ${targetAddress} which was already freed!`,
                lineNo: lineNum,
                severity: 'error'
              });
              description = `CRASH: Dangling pointer access via '${ptrName}'!`;
            } else {
              currentWarnings.push({
                id: warnId('uninitialized'),
                type: 'uninitialized',
                message: `Dereference Error! '${ptrName}' has uninitialized/wild value '${ptrVar.value}'.`,
                lineNo: lineNum,
                severity: 'error'
              });
              description = `Error: Wild pointer dereference on '${ptrName}'`;
            }
          }
        } else {
          // Heap Block found!
          if (heapBlock.status === 'freed') {
            currentWarnings.push({
              id: warnId('dangling'),
              type: 'dangling',
              message: `Dangling Pointer Access! Attempted to write to freed heap block at ${targetAddress} via '${ptrName}'.`,
              lineNo: lineNum,
              severity: 'error'
            });
            description = `CRASH: Dangling pointer write on '${ptrName}'!`;
          } else if (heapBlock.status === 'leaked') {
            currentWarnings.push({
              id: warnId('dangling'),
              type: 'dangling',
              message: `Leaked Block Write! '${ptrName}' wrote to an orphaned memory block.`,
              lineNo: lineNum,
              severity: 'warning'
            });
            description = `Warning: Writing to leaked heap block at ${targetAddress}`;
          } else {
            // Calculate index
            const index = evaluateSizeExpression(indexExpr);
            const elementSize = ptrVar.type.startsWith('int') ? 4 : ptrVar.type.startsWith('double') ? 8 : 1;
            const byteOffset = index * elementSize;
            
            if (byteOffset >= heapBlock.size || index < 0) {
              currentWarnings.push({
                id: warnId('out-of-bounds'),
                type: 'out-of-bounds',
                message: `Heap Buffer Overflow! Writing to index ${index} (${byteOffset} bytes offset) of pointer '${ptrName}' which has allocated size of ${heapBlock.size} bytes.`,
                lineNo: lineNum,
                severity: 'error'
              });
              description = `CRASH: Heap buffer overflow writing to '${ptrName}[${index}]'`;
            } else {
              // Valid write
              const valNum = parseInt(valueExpr.trim(), 10);
              heapBlock.values[index] = isNaN(valNum) ? valueExpr.trim() : valNum;
              description = `Wrote value '${valueExpr.trim()}' to index ${index} inside heap block at ${targetAddress} via '${ptrName}'`;
            }
          }
        }
      }
    }

    // 2. MALLOC / CALLOC ALLOCATION: int *p = malloc(12); OR p = malloc(12);
    // Handles casting: (int*)malloc(...) or malloc(...)
    else if (trimmed.includes('malloc') || trimmed.includes('calloc')) {
      const isCalloc = trimmed.includes('calloc');
      
      // Extract left hand pointer name
      let ptrName = '';
      let isDeclaration = false;
      let ptrType = 'int*';

      const declMatch = trimmed.match(/^(int|char|double|float|void)\s*\*\s*([a-zA-Z_]\w*)\s*=/);
      const assignMatch = trimmed.match(/^([a-zA-Z_]\w*)\s*=/);

      if (declMatch) {
        isDeclaration = true;
        ptrType = `${declMatch[1]}*`;
        ptrName = declMatch[2];
      } else if (assignMatch) {
        ptrName = assignMatch[1];
      }

      if (ptrName) {
        // Extract size
        let allocatedSize = 4;
        let label = '';
        
        if (isCalloc) {
          // calloc(num, size)
          const callocParams = trimmed.match(/calloc\(([^,]+),\s*([^)]+)\)/);
          if (callocParams) {
            const num = evaluateSizeExpression(callocParams[1]);
            const sz = evaluateSizeExpression(callocParams[2]);
            allocatedSize = num * sz;
            label = `calloc(${callocParams[1]}, ${callocParams[2]})`;
          } else {
            allocatedSize = 16;
            label = 'calloc(4, sizeof(int))';
          }
        } else {
          // malloc(size)
          const mallocParams = trimmed.match(/malloc\(([^)]+)\)/);
          if (mallocParams) {
            allocatedSize = evaluateSizeExpression(mallocParams[1]);
            label = `malloc(${mallocParams[1]})`;
          } else {
            allocatedSize = 12;
            label = 'malloc(12)';
          }
        }

        const hexAddress = `0x${heapAddrCounter.toString(16)}`;
        heapAddrCounter += Math.ceil(allocatedSize / 8) * 8; // align to 8 bytes

        // Record source line
        heapAllocLines[hexAddress] = lineNum;

        // Initialize values
        const elementCount = Math.ceil(allocatedSize / (ptrType.startsWith('int') ? 4 : ptrType.startsWith('double') ? 8 : 1));
        const initialValues = new Array(elementCount).fill(isCalloc ? 0 : '?');

        // Create the new Heap Block
        const newBlock: HeapBlock = {
          address: hexAddress,
          size: allocatedSize,
          label,
          ownerPointer: ptrName,
          status: 'allocated',
          values: initialValues,
          allocatedAtLine: lineNum
        };
        currentHeap.push(newBlock);

        // Update or insert stack variable
        const existingVar = currentStack.find(v => v.name === ptrName);
        if (existingVar) {
          // If the pointer already had an active block and was the ONLY owner, flag a leak before overwriting!
          const previousAddress = existingVar.value;
          if (previousAddress && previousAddress !== 'NULL' && previousAddress !== '0x0') {
            const otherPointers = currentStack.filter(v => v.name !== ptrName && v.value === previousAddress);
            if (otherPointers.length === 0) {
              const previousBlock = currentHeap.find(b => b.address === previousAddress);
              if (previousBlock && previousBlock.status === 'allocated') {
                previousBlock.status = 'leaked';
                currentWarnings.push({
                  id: warnId('leak'),
                  type: 'leak',
                  message: `Memory Leak Detected! Pointer '${ptrName}' was reassigned to ${hexAddress} without freeing the previously allocated block at ${previousAddress} (allocated at line ${previousBlock.allocatedAtLine}).`,
                  lineNo: lineNum,
                  severity: 'error'
                });
              }
            }
          }
          existingVar.value = hexAddress;
          existingVar.pointsToAddress = hexAddress;
        } else {
          currentStack.push({
            address: `0x${stackAddrCounter.toString(16)}`,
            name: ptrName,
            type: ptrType,
            value: hexAddress,
            isPointer: true,
            pointsToAddress: hexAddress
          });
          stackAddrCounter -= 8;
        }

        description = `Allocated ${allocatedSize} bytes on the heap via ${isCalloc ? 'calloc' : 'malloc'} at address ${hexAddress}. Pointer '${ptrName}' points to it.`;
      }
    }

    // 3. REALLOC ALLOCATION: ptr = realloc(ptr, new_size);
    else if (trimmed.includes('realloc')) {
      const reallocMatch = trimmed.match(/([a-zA-Z_]\w*)\s*=\s*(?:\([^)]+\))?\s*realloc\(([^,]+),\s*([^)]+)\);/);
      if (reallocMatch) {
        const destPtr = reallocMatch[1];
        const sourcePtr = reallocMatch[2];
        const sizeExpr = reallocMatch[3];
        
        const sourceVar = currentStack.find(v => v.name === sourcePtr);
        const newSize = evaluateSizeExpression(sizeExpr);
        
        if (!sourceVar) {
          currentWarnings.push({
            id: warnId('error'),
            type: 'uninitialized',
            message: `Compiler Error: Undeclared pointer '${sourcePtr}' inside realloc.`,
            lineNo: lineNum,
            severity: 'error'
          });
          description = `Error: Unknown pointer '${sourcePtr}' in realloc`;
        } else {
          const targetAddress = sourceVar.value;
          
          if (targetAddress === 'NULL' || targetAddress === '0x0') {
            // realloc(NULL, size) is equivalent to malloc(size)
            const hexAddress = `0x${heapAddrCounter.toString(16)}`;
            heapAddrCounter += Math.ceil(newSize / 8) * 8;
            
            const elementCount = Math.ceil(newSize / (sourceVar.type.startsWith('int') ? 4 : 1));
            
            const newBlock: HeapBlock = {
              address: hexAddress,
              size: newSize,
              label: `realloc(NULL, ${sizeExpr})`,
              ownerPointer: destPtr,
              status: 'allocated',
              values: new Array(elementCount).fill('?'),
              allocatedAtLine: lineNum
            };
            currentHeap.push(newBlock);
            
            const destVar = currentStack.find(v => v.name === destPtr);
            if (destVar) {
              destVar.value = hexAddress;
              destVar.pointsToAddress = hexAddress;
            } else {
              currentStack.push({
                address: `0x${stackAddrCounter.toString(16)}`,
                name: destPtr,
                type: sourceVar.type,
                value: hexAddress,
                isPointer: true,
                pointsToAddress: hexAddress
              });
              stackAddrCounter -= 8;
            }
            description = `realloc called with NULL: Behaved like malloc, allocating ${newSize} bytes at ${hexAddress}`;
          } else {
            const oldBlockIndex = currentHeap.findIndex(b => b.address === targetAddress);
            if (oldBlockIndex === -1) {
              currentWarnings.push({
                id: warnId('uninitialized'),
                type: 'uninitialized',
                message: `realloc Error: '${sourcePtr}' does not point to a valid heap allocation.`,
                lineNo: lineNum,
                severity: 'error'
              });
              description = `Error: invalid realloc source`;
            } else {
              const oldBlock = currentHeap[oldBlockIndex];
              if (oldBlock.status === 'freed') {
                currentWarnings.push({
                  id: warnId('dangling'),
                  type: 'dangling',
                  message: `realloc Error: Attempted to resize a freed block at ${targetAddress} via realloc!`,
                  lineNo: lineNum,
                  severity: 'error'
                });
                description = `CRASH: realloc on freed pointer '${sourcePtr}'!`;
              } else {
                // Perform resize: Keep old values, fill new ones with '?' or truncate
                const elementSize = sourceVar.type.startsWith('int') ? 4 : 1;
                const newElementCount = Math.ceil(newSize / elementSize);
                const newValues = new Array(newElementCount).fill('?');
                for (let j = 0; j < Math.min(oldBlock.values.length, newValues.length); j++) {
                  newValues[j] = oldBlock.values[j];
                }
                
                // realloc might move block or resize in-place. Let's simulate a MOVED block for educational clarity!
                const newAddress = `0x${heapAddrCounter.toString(16)}`;
                heapAddrCounter += Math.ceil(newSize / 8) * 8;
                
                // Old block is freed (replaced)
                oldBlock.status = 'freed';
                
                const resizedBlock: HeapBlock = {
                  address: newAddress,
                  size: newSize,
                  label: `realloc(${sourcePtr}, ${sizeExpr})`,
                  ownerPointer: destPtr,
                  status: 'allocated',
                  values: newValues,
                  allocatedAtLine: lineNum
                };
                currentHeap.push(resizedBlock);
                
                // Update pointers pointing to old block
                currentStack.forEach(v => {
                  if (v.value === targetAddress) {
                    v.value = newAddress;
                    v.pointsToAddress = newAddress;
                  }
                });
                
                description = `reallocated and expanded block from ${oldBlock.size} bytes (${targetAddress}) to ${newSize} bytes at new address ${newAddress}. Data copied successfully.`;
              }
            }
          }
        }
      }
    }

    // 4. FREE POINTER: free(p);
    else if (trimmed.startsWith('free(')) {
      const freeMatch = trimmed.match(/free\(([^)]+)\);/);
      if (freeMatch) {
        const ptrName = freeMatch[1].trim();
        const ptrVar = currentStack.find(v => v.name === ptrName);
        
        if (!ptrVar) {
          currentWarnings.push({
            id: warnId('error'),
            type: 'uninitialized',
            message: `Compiler Error: Undeclared pointer '${ptrName}' inside free().`,
            lineNo: lineNum,
            severity: 'error'
          });
          description = `Error: Unknown identifier '${ptrName}'`;
        } else {
          const targetAddress = ptrVar.value;
          
          if (targetAddress === 'NULL' || targetAddress === '0x0') {
            description = `free(NULL) called. (Safe: In C, freeing NULL is a safe no-op)`;
          } else {
            const blockIndex = currentHeap.findIndex(b => b.address === targetAddress);
            
            if (blockIndex === -1) {
              currentWarnings.push({
                id: warnId('uninitialized'),
                type: 'uninitialized',
                message: `free() Error: Pointer '${ptrName}' points to invalid/stack memory (${targetAddress}) and cannot be freed.`,
                lineNo: lineNum,
                severity: 'error'
              });
              description = `CRASH: Invalid free() of non-heap address ${targetAddress}!`;
            } else {
              const block = currentHeap[blockIndex];
              if (block.status === 'freed') {
                currentWarnings.push({
                  id: warnId('double-free'),
                  type: 'double-free',
                  message: `Double Free Detected! Attempted to free pointer '${ptrName}' (${targetAddress}) which was already freed!`,
                  lineNo: lineNum,
                  severity: 'error'
                });
                description = `CRASH: Double free of pointer '${ptrName}'!`;
              } else {
                block.status = 'freed';
                description = `Successfully freed ${block.size} bytes of memory at address ${targetAddress}. Note that pointer '${ptrName}' still contains this address (it is now a dangling pointer!).`;
              }
            }
          }
        }
      }
    }

    // 5. POINTER ASSIGNMENT / POINTER INITIALIZATION: int *p = &x; OR p = NULL; or int *p;
    else if (trimmed.match(/^(int|char|double|float|void)\s*\*\s*([a-zA-Z_]\w*)(?:\s*=\s*([^;]+))?;$/) ||
             trimmed.match(/^([a-zA-Z_]\w*)\s*=\s*([^;]+);$/)) {
      
      const declMatch = trimmed.match(/^(int|char|double|float|void)\s*\*\s*([a-zA-Z_]\w*)(?:\s*=\s*([^;]+))?;$/);
      const assignMatch = trimmed.match(/^([a-zA-Z_]\w*)\s*=\s*([^;]+);$/);
      
      let varName = '';
      let rValue = '';
      let isDeclaration = false;
      let varType = 'int*';
      
      if (declMatch) {
        isDeclaration = true;
        varType = `${declMatch[1]}*`;
        varName = declMatch[2];
        rValue = declMatch[3] ? declMatch[3].trim() : '';
      } else if (assignMatch) {
        varName = assignMatch[1];
        rValue = assignMatch[2].trim();
      }

      if (varName) {
        let finalValue = 'NULL';
        let pointsTo: string | undefined;
        let details = '';

        if (!rValue) {
          finalValue = '0xbaadf00d'; // uninitialized pointer representation
          details = 'declared uninitialized pointer';
        } else if (rValue === 'NULL' || rValue === '0' || rValue === 'nullptr') {
          finalValue = 'NULL';
          details = 'set pointer to NULL';
        } else if (rValue.startsWith('&')) {
          const targetVarName = rValue.substring(1).trim();
          const targetVar = currentStack.find(v => v.name === targetVarName);
          if (targetVar) {
            finalValue = targetVar.address;
            pointsTo = targetVar.address;
            details = `set pointer to point to local variable '${targetVarName}' (${targetVar.address})`;
          } else {
            finalValue = '0xdeadbeef';
            details = `set pointer to point to undeclared variable '${targetVarName}'`;
          }
        } else {
          // pointer copying e.g. q = p;
          const sourceVar = currentStack.find(v => v.name === rValue);
          if (sourceVar) {
            finalValue = sourceVar.value;
            pointsTo = sourceVar.pointsToAddress;
            details = `copied address ${finalValue} from pointer '${rValue}'`;
          } else {
            // assignment of literal address or direct value
            finalValue = rValue;
            details = `assigned value '${rValue}'`;
          }
        }

        const existingVarIndex = currentStack.findIndex(v => v.name === varName);
        if (existingVarIndex !== -1) {
          const oldAddress = currentStack[existingVarIndex].value;
          currentStack[existingVarIndex].value = finalValue;
          currentStack[existingVarIndex].pointsToAddress = pointsTo;
          
          // Check if this reassign lost the ONLY reference to an active heap block
          if (oldAddress && oldAddress !== 'NULL' && oldAddress !== '0xbaadf00d' && oldAddress !== '0x0') {
            const hasOtherPointers = currentStack.some(v => v.name !== varName && v.value === oldAddress);
            if (!hasOtherPointers) {
              const activeBlock = currentHeap.find(b => b.address === oldAddress && b.status === 'allocated');
              if (activeBlock) {
                activeBlock.status = 'leaked';
                currentWarnings.push({
                  id: warnId('leak'),
                  type: 'leak',
                  message: `Memory Leak! Lost reference to block at ${oldAddress} (${activeBlock.size} bytes, allocated at line ${activeBlock.allocatedAtLine}) by overwriting pointer '${varName}'.`,
                  lineNo: lineNum,
                  severity: 'error'
                });
              }
            }
          }
        } else {
          currentStack.push({
            address: `0x${stackAddrCounter.toString(16)}`,
            name: varName,
            type: varType,
            value: finalValue,
            isPointer: true,
            pointsToAddress: pointsTo
          });
          stackAddrCounter -= 8;
        }

        description = `Pointer '${varName}' ${details}.`;
      }
    }

    // 6. STANDARD DATA VARIABLE DECLARATION: int x = 10;
    else if (trimmed.match(/^(int|char|double|float)\s+([a-zA-Z_]\w*)(?:\s*=\s*([^;]+))?;$/)) {
      const match = trimmed.match(/^(int|char|double|float)\s+([a-zA-Z_]\w*)(?:\s*=\s*([^;]+))?;$/);
      if (match) {
        const type = match[1];
        const name = match[2];
        const valExpr = match[3] ? match[3].trim() : '0';
        
        const existingVarIndex = currentStack.findIndex(v => v.name === name);
        if (existingVarIndex !== -1) {
          currentStack[existingVarIndex].value = valExpr;
        } else {
          currentStack.push({
            address: `0x${stackAddrCounter.toString(16)}`,
            name,
            type,
            value: valExpr,
            isPointer: false
          });
          stackAddrCounter -= 4;
        }
        description = `Declared stack variable '${name}' of type '${type}' with value '${valExpr}'`;
      }
    }

    // 7. PRINTF FUNCTION: printf("...", x);
    else if (trimmed.startsWith('printf(')) {
      const printMatch = trimmed.match(/printf\(\s*"([^"]+)"\s*(?:,\s*([^)]+))?\);/);
      if (printMatch) {
        const formatString = printMatch[1];
        const argExpr = printMatch[2] ? printMatch[2].trim() : null;
        
        let outputText = formatString;
        outputText = outputText.replace(/\\n/g, '\n');
        
        if (argExpr) {
          // Simple dereference print
          if (argExpr.startsWith('*')) {
            const ptrName = argExpr.substring(1).trim();
            const ptrVar = currentStack.find(v => v.name === ptrName);
            if (ptrVar) {
              const heapBlock = currentHeap.find(b => b.address === ptrVar.value && b.status === 'allocated');
              if (heapBlock) {
                const val = heapBlock.values[0] !== undefined ? String(heapBlock.values[0]) : '?';
                outputText = outputText.replace(/%d|%c|%f|%s/g, val);
              } else {
                outputText = outputText.replace(/%d|%c|%f|%s/g, 'UNDEFINED');
              }
            }
          } else {
            // General variable print
            const sVar = currentStack.find(v => v.name === argExpr);
            if (sVar) {
              outputText = outputText.replace(/%d|%c|%f|%s/g, sVar.value);
              outputText = outputText.replace(/%p/g, sVar.value);
            }
          }
        }
        
        currentConsole.push(outputText);
        description = `Console print: "${outputText.replace('\n', '\\n')}"`;
      }
    }

    // Default catch-all / helper step
    else {
      description = `Execute: ${trimmed}`;
    }

    // POST-STEP VALIDITY CHECKS: Check if we have active blocks with no pointers pointing to them
    currentHeap.forEach(block => {
      if (block.status === 'allocated') {
        // Is there any active pointer variable that currently holds this block's address?
        const isReferenced = currentStack.some(v => v.isPointer && v.value === block.address);
        
        if (!isReferenced) {
          // Also check if any other allocated block contains this block's address (pointer arrays)
          const referencedInHeap = currentHeap.some(b => 
            b.status === 'allocated' && 
            b.address !== block.address && 
            b.values.some(v => v === block.address)
          );
          
          if (!referencedInHeap) {
            // The block is leaked!
            block.status = 'leaked';
            currentWarnings.push({
              id: warnId('leak'),
              type: 'leak',
              message: `Orphaned Memory Leak! The ${block.size}-byte heap block at address ${block.address} (allocated at line ${block.allocatedAtLine}) is now unreachable because all pointers to it were lost.`,
              lineNo: lineNum,
              severity: 'error'
            });
          }
        }
      }
    });

    steps.push({
      lineIndex: i,
      codeLine: rawLine,
      stack: currentStack,
      heap: currentHeap,
      console: currentConsole,
      warnings: currentWarnings,
      description
    });
  }

  // Final post-processing: If simulation ends and there are STILL allocated blocks,
  // we mark them as memory leaks because main() returned and memory was not freed!
  if (steps.length > 0) {
    const finalStep = steps[steps.length - 1];
    let hasEndLeaks = false;
    
    finalStep.heap.forEach(block => {
      if (block.status === 'allocated') {
        block.status = 'leaked';
        finalStep.warnings.push({
          id: `end_leak_${block.address}`,
          type: 'leak',
          message: `Exit Memory Leak! Program ended without freeing ${block.size} bytes allocated at line ${block.allocatedAtLine} (${block.address}). All stack frames cleared, memory leaked!`,
          lineNo: finalStep.lineIndex + 1,
          severity: 'error'
        });
        hasEndLeaks = true;
      }
    });
    
    if (hasEndLeaks) {
      finalStep.description = "Program returned from main() with unfreed heap allocations. Memory leaks detected!";
    }
  }

  return steps;
}

// Custom parser to run static analysis (even without stepping)
export function runStaticMemoryDebugger(code: string): DebuggerWarning[] {
  const lines = code.split('\n');
  const warnings: DebuggerWarning[] = [];
  
  let hasMalloc = false;
  let hasFree = false;
  const mallocPtrs = new Set<string>();
  const freedPtrs = new Set<string>();
  const declaredPtrs = new Set<string>();

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    const lineNo = i + 1;
    
    // Check malloc declarations
    const mallocMatch = line.match(/(?:int|char|double|float|void)\s*\*\s*([a-zA-Z_]\w*)\s*=\s*.*malloc/);
    if (mallocMatch) {
      hasMalloc = true;
      mallocPtrs.add(mallocMatch[1]);
    }
    
    // Check malloc assignments
    const mallocAssign = line.match(/^([a-zA-Z_]\w*)\s*=\s*.*malloc/);
    if (mallocAssign) {
      hasMalloc = true;
      mallocPtrs.add(mallocAssign[1]);
    }

    // Check pointer declaration
    const declMatch = line.match(/(?:int|char|double|float|void)\s*\*\s*([a-zA-Z_]\w*)/);
    if (declMatch) {
      declaredPtrs.add(declMatch[1]);
    }

    // Check free
    const freeMatch = line.match(/free\(([^)]+)\)/);
    if (freeMatch) {
      hasFree = true;
      const ptr = freeMatch[1].trim();
      if (freedPtrs.has(ptr)) {
        warnings.push({
          id: `static_double_free_${lineNo}`,
          type: 'double-free',
          message: `Possible Double Free: '${ptr}' is freed again.`,
          lineNo,
          severity: 'error'
        });
      }
      freedPtrs.add(ptr);
    }
    
    // Dereferencing after free static check
    if (hasFree) {
      freedPtrs.forEach(ptr => {
        if (line.includes(`*${ptr}`) || line.includes(`${ptr}[`) || line.includes(`free(${ptr})`)) {
          // but make sure it was not reassigned to NULL or something else first
          const reassign = line.match(new RegExp(`^${ptr}\\s*=\\s*`));
          if (reassign && lineNo > i) {
            freedPtrs.delete(ptr);
          } else if (lineNo > i && (line.includes(`*${ptr}`) || line.includes(`${ptr}[`))) {
            warnings.push({
              id: `static_dangling_${lineNo}`,
              type: 'dangling',
              message: `Possible Dangling Pointer Access: Reading or writing to '${ptr}' after it was freed.`,
              lineNo,
              severity: 'error'
            });
          }
        }
      });
    }

    // Array out of bounds static simple checks
    const oobMatch = line.match(/([a-zA-Z_]\w*)\[(\d+)\]/);
    if (oobMatch) {
      const ptr = oobMatch[1];
      const index = parseInt(oobMatch[2], 10);
      // look backwards for malloc size
      for (let j = i; j >= 0; j--) {
        const prevLine = lines[j];
        if (prevLine.includes(ptr) && prevLine.includes('malloc')) {
          const sizeExpr = prevLine.match(/malloc\(([^)]+)\)/)?.[1];
          if (sizeExpr) {
            const size = evaluateSizeExpression(sizeExpr);
            // assume int size (4 bytes) if int*
            const elemSize = prevLine.includes('int') ? 4 : 1;
            if (index * elemSize >= size) {
              warnings.push({
                id: `static_oob_${lineNo}`,
                type: 'out-of-bounds',
                message: `Static Hazard: Array index '${index}' exceeds allocated size of ${size} bytes for '${ptr}'.`,
                lineNo,
                severity: 'warning'
              });
            }
          }
          break;
        }
      }
    }
  }

  // Find unfreed allocations (simple check)
  mallocPtrs.forEach(ptr => {
    if (!freedPtrs.has(ptr)) {
      warnings.push({
        id: `static_leak_${ptr}`,
        type: 'leak',
        message: `Static Memory Leak hazard: Heap memory allocated to pointer '${ptr}' might not be freed before scope ends.`,
        severity: 'warning'
      });
    }
  });

  return warnings;
}
