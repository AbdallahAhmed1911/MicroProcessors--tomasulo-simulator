// Member 4: Integer branches, two-bit prediction, and wrong-path recovery.
//
// Build on the Tomasulo core and memory interfaces from Members 2 and 3. Accept
// the integer branch forms agreed with the TA. Use the brief's simple two-bit
// predictor. Track branch resolution and update predictor state on actual outcomes.
// Redirect the queue and flush wrongly issued instructions on a misprediction.
// The brief also says speculation is unnecessary. Keep the permitted boundaries for
// predicted-path issue, execution, and state changes explicit pending TA clarification.
// Ensure discarded instructions cannot leave incorrect register or memory effects.
// Expose branch resolutions and flushes to the GUI through cycle snapshots.
// Explain predictor setup, recovery, and cycle ordering at evaluation.
//
// Verify: predictor state transitions, taken and not-taken outcomes, a wrong-path
// register write and store, and the project loop's taken/taken/taken/not-taken pattern.
// Handoff to Member 5: a Tomasulo engine running the full sample loop, a reference
// final state, and an expected trace that includes the branch recovery behavior.
//
// Personal test checklist (Tomasulo)
// 1. Set BEQ latency to 5 and run:
//    BEQ R0,R0,done
//    ADDI R1,R0,#55
//    SW R1,0(R0)
//    done: ADDI R2,R0,#3
//    Both wrong-path instructions must appear as FL in the timeline.
//    A copy of the target reached via predicted fall-through can also be
//    flushed. The engine reissues the target with a new dynamic ID.
//    Expect R1=0, R2=3, and zero resident cache blocks.
// 2. Restore default latencies and load the example. Follow each branch event.
//    Expect Taken, Taken, Taken, Not taken and final R1=R2=32. Check that
//    the final wrong-path load is flushed, then click First after halt.
// 3. In npm test, the predictor test must pass saturation, the taken threshold,
//    and independent counter state for different PCs.
// Record branch outcomes and a timeline view with the wrong-path rows.
