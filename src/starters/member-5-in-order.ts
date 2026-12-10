// Member 5: Regular in-order pipeline and cross-mode verification.
//
// The brief requires a regular pipeline mode without out-of-order execution.
// Implement it against the same Program, configuration, initial state and engine
// lifecycle as Tomasulo. Coordinate reuse of memory operations with Member 3.
// Preserve in-order behavior and model stage occupancy and stalls for hazards.
// Keep exact stages, forwarding rules, branch handling, and cycle timing explicit
// until the TA confirms them. Expose stage occupancy through the pipeline snapshot
// and report stalls so Member 6 can present them in the GUI.
// Use the same test program and initial inputs to compare final architectural state
// across both modes. Record cycle expectations separately for each mode.
//
// Verify: a dependent pair, a structural stall where applicable, a cache delay,
// a loop redirect, and matching final register and memory values across both modes.
// Handoff to Member 6: both engines behind reset/step/snapshot, an in-order trace,
// and clear verification steps for selecting and running each mode.
//
// Personal test checklist (Regular in-order pipeline)
// 1. Use ADDI R1,R0,#7 then ADDI R2,R1,#3. Set ADDI latency to 4. Step
//    through IF, ID, EX, MEM, WB. The second instruction must wait in ID
//    for register writeback. Expect R1=7 and R2=10 at halt.
// 2. Run LW R1,0(R0) then LW R2,0(R0) with default settings. Verify the
//    first access is a miss and the second is a hit. Compare the time in MEM.
// 3. Restore defaults, use Load example and run in each mode. Expect R1=R2=32,
//    F2=1, and doubles equal to 1.0 at addresses 0, 8, 16, and 24. With the
//    bundled default settings, expect 44 Tomasulo cycles and 86 in-order cycles.
//    Verify First shows the beginning after halt in in-order mode, too.
// Record compared register/cache values, cycle counts, and evidence of an ID stall.
