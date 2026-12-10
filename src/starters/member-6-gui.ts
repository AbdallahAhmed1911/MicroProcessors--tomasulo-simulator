// Member 6: Browser GUI, integration, demo, and submission packaging.
//
// Build the GUI around the two engines' shared step/snapshot interface. Start early
// with Member 1's synthetic cycle-zero fixture. Load assembly code from a text file,
// surface parser errors clearly, and let users select Tomasulo or regular pipeline.
// Before a run, expose per-instruction latency, all station/buffer sizes, total cache
// size, cache block size, cache hit latency, and cache miss penalty. Provide preloaded
// register values or a way to enter initial values, as allowed by the brief.
// Show one cycle at a time and display the instruction queue, each reservation
// station and load/store buffer, both register files, the data cache, and relevant
// pipeline stages. Include a reset flow so inputs can be rerun consistently.
//
// Verify: file loading, invalid input, step/reset, both modes, and visible state
// changes on a loop. Rehearse the demo with the team on the evaluation machine.
// Assemble a TeamXX ZIP containing the source, the report describing development,
// how to run, code structure and tests, and a text file with names, IDs and tutorial
// numbers. Each member writes their own section and should be able to explain the
// whole project. Brief deadline: 10 December 2026, 11:59 p.m. Cairo time.
// Final handoff to the team: run commands, demo steps, tested sample and expected
// output, ZIP location, and any items still pending with the TA.
//
// Personal test checklist (Browser and final integration)
// 1. From a fresh checkout run npm ci, npm test, and npm start. Confirm the
//    browser opens with the example, Cycle 0, an empty cache, and Step cycle enabled.
// 2. Step to cycle 1, Run and Pause, then resume to Halted. With the default
//    Tomasulo example at cycle 44, verify Latest shows 29–44, First shows
//    1–16 with the opening ADDI, and jumping to 9 shows 9–24.
// 3. Switch to in-order and confirm a new cycle-zero trace with five stages.
//    Upload fixtures/lecture-loop.asm via Open assembly file. Verify the queue
//    reflects the selected file. Paste BNE R0,R0,missing, then reset and check
//    the line-numbered error. Reload the example, set cache size to 63 and
//    block size to 16, and verify configuration validation.
// 4. On a narrow window, scroll the timeline and tables without sideways
//    page overflow. Verify keyboard focus is visible on all controls.
// 5. Reopen the final TeamXX ZIP in a fresh folder and repeat step 1 before
//    submission. Include the report and team details. Record the tested OS,
//    browser, commit, commands, and any issues for the demo.
