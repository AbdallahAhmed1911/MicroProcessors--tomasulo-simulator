// Member 1: Synthetic cycle-zero snapshot for Members 2, 3 and 6.
// Personal tests: src/starters/member-1-parser.ts
import { STATION_KINDS, type SimulationInput, type SimulationSnapshot } from "./contract.js";

export function createCycleZeroFixture(input: SimulationInput): SimulationSnapshot {
  return {
    cycle: 0,
    mode: "tomasulo",
    pc: 0,
    halted: input.program.instructions.length === 0,
    queue: input.program.instructions.map((_, pc) => pc),
    stations: STATION_KINDS.flatMap(kind =>
      Array.from({ length: input.config.stationSizes[kind] }, (_, index) => ({
        id: `${kind}-${index + 1}`,
        kind,
        operation: null,
      })),
    ),
    registers: {
      integer: input.initialState.integerRegisters.map(value => ({ value, producerTag: null })),
      floating: input.initialState.floatingRegisters.map(value => ({ value, producerTag: null })),
    },
    cache: [],
    pipeline: [],
    events: [],
  };
}
