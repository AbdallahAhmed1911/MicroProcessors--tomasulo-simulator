// Member 1: Assembly parser and shared simulator contract (already implemented).
//
// Use src/parser.ts, src/instructions.ts, src/contract.ts, and src/index.ts.
// The brief requires loading MIPS assembly from a text file in Lectures 1–3 format.
// Keep the parser independent of the GUI. Member 6 handles reading the file.
// Recognize the project's instruction families: FP add/sub/mul/div, integer loop
// arithmetic, loads/stores, and integer branches. Keep the exact opcode set
// provisional until the TA confirms it. Resolve loop labels to instruction indices.
// Preserve separate integer and FP register files, register presets, and byte-addressed
// memory seeds. Expose instruction latency, station/buffer sizes, cache and block sizes,
// hit latency, and miss penalty through the shared configuration.
// Give both engines one reset/step/snapshot contract for cycle-by-cycle display.
//
// Verify: lecture aliases and plain immediates; project registers, # immediates,
// offset(base), forward/backward labels, malformed lines, and valid/invalid config.
// Run npm test and npm run fixture. Expect the sample BNE to target PC 2.
// Handoff to Member 2: parsed instructions, shared types, expected parser output,
// and a synthetic cycle-zero snapshot. Share the fixture early with Members 3 and 6.
//
// Personal test checklist
// 1. Run npm ci, npm test, and npm run fixture. The project fixture must parse
//    eight instructions with LOOP and the last BNE targeting PC 2.
// 2. In the GUI, paste "loop: addi $s1, $s1, -1" followed by
//    "bne $s1, $zero, loop" on line 2. Initialize and confirm the queue shows
//    both instructions. Replace the branch label with missing. Reset and expect
//    Line 2: unknown label "missing", with Step cycle and Run disabled.
// 3. Reload the sample and confirm the cycle-zero snapshot shows separate
//    integer and FP banks, an empty cache, and the configured empty stations.
// Record the fixture output and one valid and one invalid parse result.
