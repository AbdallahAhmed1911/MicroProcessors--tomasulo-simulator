# Member 1 → Member 2

Hi Member 2. Start from `main` with the TypeScript parser and shared contract. Member 1 personally ran `npm ci`, `npm test`, and `npm run fixture` on Windows. All six tests passed and the fixture ran successfully. The `member-1-parser` branch is available as a reference.

The parser supports lecture and project syntax and returns typed instructions with resolved label targets. The shared contract defines configuration, register and byte-memory initialization, and `reset`, `step`, and `snapshot`. The sample snapshot lets you inspect cycle-zero state.

Your part is Tomasulo issue and execution for integer and FP arithmetic. Implement reservation stations, operand readiness, producer tags, operation latency, and common data bus arbitration against the types exported from `src/index.ts`. Give each dynamic issue its own ID. Document the order of events within a cycle and coordinate the memory and branch interfaces with Members 3 and 4.

Run `npm ci`, `npm test`, and `npm run fixture`. Expect six passing tests and a sample program with eight instructions and a final branch target of PC 2. Add engine checks for RAW forwarding, WAR/WAW, full stations, and simultaneous CDB requests. Run those checks yourself and confirm before your assistant pushes.

The memory/cache, branch recovery, regular pipeline, and GUI are still ahead. TA answers about opcode scope, branch issue and flush, regular pipeline stages, and cache timing are pending. When you finish, send Member 3 the tested interfaces, commands, and expected results.
