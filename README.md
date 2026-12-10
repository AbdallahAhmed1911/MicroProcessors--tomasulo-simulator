# CSEN 702 Tomasulo Simulator

TypeScript source for the CSEN 702 cycle-by-cycle simulator. The [team poll](https://csen702-tomasulo-team-vote.velvetmonkey64.chatgpt.site) runs separately.

## Run the full simulator

This complete implementation lives on the separate `all-the-project-done` branch. From its working directory, with Node.js 22 or newer:

```sh
npm ci
npm test
npm start
```

Expect 14 passing tests. The last command opens the local browser GUI. If the browser does not open, use the URL printed in the terminal. Stop the server with Ctrl+C.

1. Click **Step cycle** and inspect the queue, stations, and event log.
2. Click **Run**. The preloaded example ends with `R1 = 32` and `F2 = 1`.
3. Select **Regular in-order pipeline** and run again. Expect the same final values. Observe the five pipeline stages and stalls instead of reservation stations.
4. Open an assembly text file or edit the program directly. Try `BNE R0,R1,missing` and click **Initialize / reset** to see a line-numbered error.

See [REPORT.md](REPORT.md) for the design, assumptions, test cases, and demo checklist.

## Verify Member 1

Use Node.js 22 or newer with npm. From the repository root:

```sh
npm ci
npm test
npm run fixture
```

The suite includes six Member 1 tests. The fixture prints eight instructions. `LOOP` and the final `BNE` resolve to zero-based PC 2. The snapshot starts at cycle 0 with 14 empty stations and buffers and an empty cache. The printed JSON represents BigInts as decimal strings.

## Ownership and tested handoffs

Each linked brief includes a **Personal test checklist** with runnable examples, configuration values, and expected results. Begin with `npm ci`, `npm test`, and `npm start`. In the browser, restore default settings between cases unless the checklist specifies a change. After checking your part, record the commands, settings, observed registers or events, and a screenshot or transcript in your handoff.

The files below are comment-only starter briefs based on the course project requirements. Open your file first, then implement your package in the appropriate source module. Member 1's existing parser and shared contract are ready on GitHub `main`.

| Owner | Open your starter brief |
| --- | --- |
| Member 1 | [Parser and shared contract](src/starters/member-1-parser.ts) |
| Member 2 | [Tomasulo core](src/starters/member-2-tomasulo.ts) |
| Member 3 | [Memory and data cache](src/starters/member-3-memory-cache.ts) |
| Member 4 | [Branches and recovery](src/starters/member-4-branches.ts) |
| Member 5 | [Regular in-order pipeline](src/starters/member-5-in-order.ts) |
| Member 6 | [GUI and final integration](src/starters/member-6-gui.ts) |

| Owner | Work package | Check before handoff |
| --- | --- | --- |
| Member 1 | MIPS parser, shared types, configuration, and initial state | Parse both syntax forms and resolve labels. Check line-numbered errors. |
| Member 2 | Tomasulo ALU, stations, tags, timing, and CDB | Run RAW, WAR, WAW, and simultaneous writeback cases. |
| Member 3 | Load/store buffers, byte memory, cache, and ordering | Check cold miss, warm hit, eviction, and overlapping loads/stores. |
| Member 4 | Two-bit prediction, branches, and loop recovery | Check predictor transitions, misprediction, and wrong-path stores. |
| Member 5 | In-order pipeline and timing | Check stalls and compare final architectural state across modes. |
| Member 6 | Browser GUI, integration, and demo | Load assembly, verify visible state, and step/reset both modes. |

Start once the previous owner provides a working interface and passing example. Members 3 and 6 can use the cycle-zero fixture early. Each member tests their own work and writes their report section. Ask your coding assistant to read [AGENTS.md](AGENTS.md). **Personally run the tests and confirm the results before your assistant pushes.** Your assistant should mark code ownership and prepare a handoff message.

Use the [handoff template](handoffs/TEMPLATE.md) after finishing your package. Give the next owner the branch or commit, a working interface and passing example, and the commands and expected results to reproduce it.

## Parser and contract

- `src/index.ts` exports the parser and shared types. Provisional coverage includes integer `ADDI/SUBI`, FP `ADD/SUB/MUL/DIV` with `.S/.D`, `LW/LD/L.S/L.D`, corresponding stores, and `BEQ/BNE`. The parser accepts `R0`–`R31`, `F0`–`F31`, dollar-numbered integer registers, and lecture aliases.
- Operation and register names are case-insensitive. Labels are case-sensitive. A branch target is a zero-based instruction index. A label immediately after the program resolves to the instruction count.
- `SimulationEngine` defines `reset(input)`, `step()`, and `snapshot()`. The synthetic cycle-zero fixture is an example for downstream owners to use while the engines are in development.
- Final opcode scope, branch issue and flush rules, regular pipeline timing, and cache timing are pending TA clarification. The default settings are development inputs.

[Member 1 → Member 2 handoff](handoffs/member-1-to-member-2.md)
