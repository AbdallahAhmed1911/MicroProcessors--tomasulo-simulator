// Member 4: Per-PC two-bit saturating counter, initially weakly not taken.
// Personal tests: src/starters/member-4-branches.ts
export class BranchPredictor {
  private readonly counters = new Map<number, number>();
  state(pc: number): number {
    return this.counters.get(pc) ?? 1;
  }
  predictsTaken(pc: number): boolean {
    return this.state(pc) >= 2;
  }
  update(pc: number, taken: boolean): void {
    const state = this.state(pc);
    this.counters.set(pc, taken ? Math.min(3, state + 1) : Math.max(0, state - 1));
  }
}
