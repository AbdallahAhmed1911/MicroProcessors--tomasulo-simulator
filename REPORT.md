# CSEN 702 · Tomasulo Simulator

## Development and code structure

Implementation began with normalized MIPS instructions, label resolution, validation, and a common snapshot shape. Both engines consume the same parsed program, initial register and memory values, and latency configuration. The browser presents snapshots and sends reset/step requests. All simulator state stays in the browser during a run.

| Package | Source | Implementation |
| --- | --- | --- |
| Member 1 | `src/parser.ts`, `src/instructions.ts`, `src/contract.ts` | Parse assembly, resolve branches, initialize separate register banks, and validate settings. |
| Member 2 | `src/tomasulo.ts`, `src/operations.ts` | Reserve execution resources, track dependencies with tags, model integer and FP execution, and arbitrate writeback. |
| Member 3 | `src/memory.ts`, memory stages in both engines | Model byte memory, memory access timing, conflicts, and a fully associative cache. |
| Member 4 | `src/predictor.ts`, branch recovery in `src/tomasulo.ts` | Implement a per-PC two-bit predictor and flush wrongly issued instructions. |
| Member 5 | `src/in-order.ts` | Simulate the five classic stages with interlocks and preserve in-order execution. |
| Member 6 | `web/`, `scripts/serve.mjs` | Load programs, configure hardware, render cycle state, and serve the browser demo locally. |

## Architecture and timing

**Tomasulo.** Each cycle broadcasts at most one previously completed result. Among eligible results the oldest dynamic issue wins. A broadcast updates waiting operands and updates the destination register only if its producer tag is current. After writeback, the engine advances active operations, starts newly ready operations, and issues at most one new instruction. An instruction occupies its station until writeback, store completion, or branch resolution. Each station can execute its resident operation independently. Registers use signed 64-bit integers and IEEE floating-point numbers. Single-precision arithmetic rounds operands and results to Float32.

**Branches.** Each static branch starts weakly not taken with a counter from 0 to 3. Outcomes move the counter one step; states 2 and 3 predict taken. Predicted-path instructions may occupy stations and buffers, but wait to capture operands or execute until the branch resolves. A misprediction discards these entries and redirects the instruction queue. One branch can be unresolved at a time. The regular pipeline redirects and clears younger IF/ID instructions on a taken branch.

**Memory.** Data memory is a sparse array of bytes indexed by nonnegative addresses. Uninitialized bytes read as zero. Loads and stores use little-endian encoding and signed integer loads. A cache starts empty and uses fully associative placement, LRU replacement, write-through stores, and write allocation on a store miss. A single data-memory port serializes cache accesses. Every accessed block incurs hit latency, plus the miss penalty if absent. Instruction execution latency is charged separately. Accesses can cross blocks. A load waits for older stores whose address is unknown or whose byte range overlaps. A store also waits for older overlapping loads. Instruction fetch bypasses the data cache.

**In-order.** This mode uses IF, ID, EX, MEM, and WB. The engine advances from WB back to IF each cycle. A dependent instruction holds in ID until its producer writes back. There is no forwarding. EX uses configured opcode latency, and MEM uses configured cache timing for memory operations. Non-memory instructions spend one cycle in MEM. Both modes use the same initial state and establish the same final architectural state for the project loop.

These are implementation assumptions pending TA confirmation on opcode scope, predicted-path issue, pipeline timing, and cache timing. The parser supports the sample and the documented integer, FP, memory, and branch families. Its accepted syntax includes lecture register aliases and project-style registers and immediates.

## Testing and demo

Run `npm ci`, `npm test`, and `npm start`. The automated cases cover lecture and project syntax, bad input, register and cache configuration, and a cycle-zero snapshot. Engine tests cover RAW/WAR/WAW, a full station, CDB contention, endian layout, cross-block accesses, cache hit and miss timing, memory ordering, predictor transitions, and a wrong-path register write and store. The cross-mode loop test seeds four doublewords and checks the branch outcomes and exact final register and memory values in both modes.

During the demo, load the supplied loop, step through a cache miss and a register dependency, then run to completion. Show the station/buffer contents and cache between steps. Repeat in in-order mode and compare final register values and cycle counts. Try an invalid branch label to show parser diagnostics.

For submission, assemble one `TeamXX` ZIP with the source (omit local build output and dependencies), this report, and a text file with the six names, IDs, and tutorial numbers. The team must supply those identifiers and confirm the final TA assumptions and demo environment before submission.
