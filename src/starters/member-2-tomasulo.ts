// Member 2: Tomasulo issue, execution, reservation stations, and common data bus.
//
// Build the out-of-order engine against SimulationEngine and the typed Program from
// Member 1. Use separate integer and floating-point register files. Route integer
// and FP instructions through the architecture and honor configured operation latencies
// and station capacity. Start with integer loop arithmetic and FP add/sub/mul/div.
// Coordinate load/store and branch interfaces with Members 3 and 4.
// Track reservation station occupancy, operand readiness and producer tags. Allow
// ready instructions to execute out of order while preserving RAW dependencies
// and architectural results under WAR and WAW. Expose the queue, station contents,
// and register state each cycle. Choose and document a deterministic policy when
// multiple results want to publish on the common data bus in the same cycle.
// Use distinct dynamic instruction IDs so loop iterations can be tracked separately.
// Explain stage ordering, timing, and bus arbitration in the report and evaluation.
//
// Verify: a dependent RAW pair, separate WAR and WAW cases, a full station,
// integer/FP latency settings, and two results contending for the bus in one cycle.
// Handoff to Member 3: step-capable arithmetic engine, an expected cycle trace,
// and working points of integration for issuing and completing memory operations.
//
// Personal test checklist (Tomasulo)
// Reset between programs. Check each event in the timeline after halt.
// 1. RAW: ADDI R1,R0,#7 followed by ADDI R2,R1,#3. Set ADDI latency to 4.
//    R2 waits for R1's CDB result. Expect R1=7, R2=10.
// 2. WAR/WAW: seed F2=12, F3=3, F4=10, F5=5. Set DIV.D latency to 8.
//    DIV.D F1,F2,F3
//    ADD.D F6,F1,F4
//    ADD.D F1,F4,F5
//    SUB.D F8,F1,F5
//    Expect F1=15, F6=14, F8=10. The older divide must not overwrite F1.
// 3. CDB and capacity: restore default settings, then set ADDI latency to 2
//    and integer stations to 1. Run these instructions:
//    ADDI R1,R0,#1
//    ADD.D F1,F0,F0
//    ADDI R2,R0,#2
//    Expect a full-station stall, then CDB for the first ADDI at cycle 5
//    and for ADD.D at cycle 6. Never award two broadcasts in one cycle.
// Record the registers, stall cycle, and first two broadcast cycles.
