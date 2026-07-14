/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { LabChallenge } from '../types';

export const LAB_CHALLENGES: LabChallenge[] = [
  {
    id: 'malloc_free_basic',
    title: 'The Heap Gateway (malloc & free)',
    difficulty: 'Beginner',
    description: 'Dynamic memory resides on the heap. When you call `malloc()`, the operating system reserves a chunk of heap memory and returns its address. Because there is no automatic garbage collection in C, you must call `free()` to release that block once you are done with it. Otherwise, that memory remains locked, causing a memory leak!',
    goal: 'Add the missing free statement at the end of the program to clean up the allocated pointer `p` before main exits.',
    codeTemplate: `// Challenge: Allocate 3 integers, set values, and free memory
void main() {
    // 1. Allocate space for 3 integers (12 bytes)
    int *p = malloc(3 * sizeof(int));

    // 2. Assign values: 10, 20, 30
    p[0] = 10;
    p[1] = 20;
    p[2] = 30;

    // 3. Print the values
    printf("p[0] = %d\\n", p[0]);
    printf("p[2] = %d\\n", p[2]);

    // TODO: We allocated memory, but we forgot to free it!
    // Add the statement to free 'p' below to avoid a memory leak.
    
}`,
    hint: "Use the `free(p);` statement to release the memory allocated to the pointer 'p'. Make sure you place it at the end of the function, before the closing brace.",
    solutionCheck: (code, endState) => {
      const hasFree = code.replace(/\s+/g, '').includes('free(p);');
      const hasLeak = endState.heap.some(b => b.status === 'leaked');
      
      if (!hasFree) {
        return { passed: false, message: "Missing `free(p);` call. The heap block remains active, causing a memory leak!" };
      }
      if (hasLeak) {
        return { passed: false, message: "A memory leak was still detected. Make sure all allocated pointer variables are successfully freed." };
      }
      return { passed: true, message: "Success! You allocated 12 bytes and freed them safely before main() returned. Excellent job!" };
    }
  },
  {
    id: 'double_free_hazard',
    title: 'Echoes of Memory (Double Free)',
    difficulty: 'Intermediate',
    description: 'Freeing a pointer twice is a critical security vulnerability known as a "Double Free". It corrupts the memory manager\'s internal book-keeping lists, which can allow malicious actors to hijack program flow. Once memory is freed, its address should never be passed to `free()` again.',
    goal: 'Eliminate the double free crash. Remove the duplicate free call, and set the pointer to `NULL` immediately after freeing to prevent any future dangling access.',
    codeTemplate: `// Challenge: Fix the double free hazard
void main() {
    int *ptr = malloc(sizeof(int));
    *ptr = 100;

    printf("Value is %d\\n", *ptr);

    // Free the pointer
    free(ptr);

    // CRASH: Freeing the same memory twice is a double-free!
    // TODO: Remove the duplicate free, and set ptr = NULL to safeguard it.
    free(ptr);
}`,
    hint: "Remove the second `free(ptr);` statement. Then, add `ptr = NULL;` after the first free. Setting pointers to NULL after freeing them is a standard safe C practice.",
    solutionCheck: (code, endState) => {
      const normalized = code.replace(/\s+/g, '');
      const countFree = (code.match(/free\s*\(\s*ptr\s*\)/g) || []).length;
      const setNull = normalized.includes('ptr=NULL') || normalized.includes('ptr=0');
      
      const hasDoubleFreeWarning = endState.warnings.some(w => w.type === 'double-free');
      
      if (countFree > 1 || hasDoubleFreeWarning) {
        return { passed: false, message: "The program is still calling `free(ptr)` twice, causing a heap double-free crash!" };
      }
      if (!setNull) {
        return { passed: false, message: "Good, you removed the double free, but you forgot to set `ptr = NULL;` as a safeguard. Set it to NULL right after the first free." };
      }
      return { passed: true, message: "Brilliant! Removing the duplicate free and setting `ptr = NULL;` prevents double-frees and dangling-pointer bugs completely." };
    }
  },
  {
    id: 'pointer_overwrite_leak',
    title: 'Lost References (Reassignment Leak)',
    difficulty: 'Intermediate',
    description: 'A pointer is a coordinate. If you overwrite a pointer variable that holds the only coordinate of an active heap block, you lose track of that memory forever. This is called an "Orphaned Reference" leak because there is no way to free the block anymore.',
    goal: 'Ensure the first allocation of `data` (16 bytes) is freed safely before the pointer variable `data` is reassigned to the new 4-byte allocation.',
    codeTemplate: `// Challenge: Reassigning a pointer leaks the first allocation!
void main() {
    int *data = malloc(4 * sizeof(int));
    data[0] = 50;

    // We want to re-allocate a smaller 4-byte block to 'data'.
    // TODO: Free the original 16-byte block first to prevent a leak!
    

    data = malloc(sizeof(int));
    *data = 99;

    free(data);
}`,
    hint: "Add `free(data);` on the empty line right before the line `data = malloc(sizeof(int));`. This releases the 16 bytes before you lose their address.",
    solutionCheck: (code, endState) => {
      const normalized = code.replace(/\s+/g, '');
      const hasLeak = endState.heap.some(b => b.status === 'leaked');
      
      // Let's check if they put free(data) before the second malloc
      const beforeSecondMalloc = code.split('data = malloc(sizeof(int))')[0];
      const freedBefore = beforeSecondMalloc && beforeSecondMalloc.includes('free(data)');
      
      if (!freedBefore) {
        return { passed: false, message: "You must free `data` BEFORE reassigning it to the new malloc block. Otherwise, the address of the first block is lost!" };
      }
      if (hasLeak) {
        return { passed: false, message: "A memory leak was still detected in the simulation state. Ensure both blocks are allocated and cleaned up." };
      }
      return { passed: true, message: "Perfect! By calling `free(data);` prior to reassignment, you successfully avoided leaving a 16-byte orphan on the heap." };
    }
  },
  {
    id: 'heap_overflow_safe',
    title: 'Out of Bounds (Heap Buffer Overflow)',
    difficulty: 'Advanced',
    description: 'Writing past the boundary of a heap allocation leads to Heap Buffer Overflow. This is one of the most dangerous exploits in computing, leading to crashes or code execution. Remember: `sizeof(char)` is 1 byte, while `sizeof(int)` is 4 bytes. An array of 5 integers requires 20 bytes, not 5!',
    goal: 'Correct the size argument in `malloc` so that the allocation is large enough to safely hold 5 integers, preventing out-of-bounds heap corruption.',
    codeTemplate: `// Challenge: Allocate enough bytes to hold an array of 5 integers.
void main() {
    // We want to store 5 integers, but look at the allocation!
    // sizeof(char) is only 1 byte. 5 * 1 = 5 bytes. But 5 ints need 20 bytes!
    // TODO: Fix the malloc statement to allocate space for 5 integers.
    int *buffer = malloc(5 * sizeof(char));

    buffer[0] = 100;
    buffer[1] = 200;
    buffer[2] = 300;
    buffer[3] = 400;
    buffer[4] = 500;

    printf("Stored: %d, %d\\n", buffer[0], buffer[4]);

    free(buffer);
}`,
    hint: "Change `5 * sizeof(char)` inside malloc to `5 * sizeof(int)` or simply evaluate it to the literal value `20`.",
    solutionCheck: (code, endState) => {
      const hasOOB = endState.warnings.some(w => w.type === 'out-of-bounds');
      const normalized = code.replace(/\s+/g, '');
      const correctAlloc = normalized.includes('malloc(5*sizeof(int))') || 
                            normalized.includes('malloc(20)') || 
                            normalized.includes('malloc(5*4)');
      
      if (hasOOB) {
        return { passed: false, message: "Heap Buffer Overflow detected! You are still writing to indices outside the allocated buffer size." };
      }
      if (!correctAlloc) {
        return { passed: false, message: "The buffer allocation is still too small or incorrect. Change the malloc size to accommodate 5 integers (20 bytes)." };
      }
      return { passed: true, message: "Excellent! You resized the heap block to 20 bytes (5 integers), eliminating the buffer overflow risk. Perfect!" };
    }
  },
  {
    id: 'dangling_spectre',
    title: 'The Dangling Spectre',
    difficulty: 'Advanced',
    description: 'A pointer is "dangling" if it points to memory that was already freed. Dereferencing it is undefined behavior—it might read garbage data, crash, or worse, overwrite data allocated to another variable elsewhere. Always access values BEFORE freeing, or defer freeing to the end of the scope.',
    goal: 'Rearrange the sequence so that the allocated memory of `temp` is read and written BEFORE it is freed.',
    codeTemplate: `// Challenge: Prevent dangling pointer dereference
void main() {
    int *temp = malloc(sizeof(int));
    *temp = 42;

    // Free it
    free(temp);

    // CRASH / UNDEFINED BEHAVIOR:
    // TODO: We are writing and reading 'temp' after freeing it!
    // Move the free() call to the end of the function.
    *temp = 99;
    printf("Temp value: %d\\n", *temp);

}`,
    hint: "Move the `free(temp);` statement down to the very bottom of the main function, so it runs after the printf call.",
    solutionCheck: (code, endState) => {
      const beforeAssignment = code.split('*temp = 99')[0];
      const hasFreeBefore = beforeAssignment && beforeAssignment.includes('free(temp)');
      
      const hasDanglingWarning = endState.warnings.some(w => w.type === 'dangling');
      
      if (hasFreeBefore || hasDanglingWarning) {
        return { passed: false, message: "Dangling pointer access detected! You are writing or reading `temp` after calling `free(temp)`." };
      }
      
      const hasFreeAfter = code.split('*temp = 99')[1]?.includes('free(temp)');
      if (!hasFreeAfter) {
        return { passed: false, message: "Don't delete the free! You must still release the memory. Just move `free(temp);` to the end of the function." };
      }
      
      return { passed: true, message: "Superb! You restructured the code so that the heap memory is only released after all read and write accesses are completed." };
    }
  }
];
