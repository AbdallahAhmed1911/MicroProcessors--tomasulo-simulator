// Member 3: Sparse byte memory and a fully associative write-through LRU cache.
// Personal tests: src/starters/member-3-memory-cache.ts
import type { CacheLineSnapshot, SimulationConfig, Value } from "./contract.js";
import type { Instruction } from "./instructions.js";

export type MemoryInstruction = Extract<Instruction, {kind: "load" | "store"}>;
export type Access = Readonly<{address: bigint; width: number}>;
type CacheConfig = SimulationConfig["cache"];

export function accessWidth(i: MemoryInstruction): number {
  return i.opcode.endsWith("W") || i.opcode.endsWith(".S") ? 4 : 8;
}
export function effectiveAddress(i: MemoryInstruction, base: Value): bigint {
  const address = (base as bigint) + i.address.offset;
  if (address < 0n) throw new RangeError("Line " + i.line + ": negative effective address " + address);
  return address;
}
export function overlaps(a: Access, b: Access): boolean {
  return a.address < b.address + BigInt(b.width) && b.address < a.address + BigInt(a.width);
}

export class DataMemory {
  private readonly cache = new Map<bigint, Uint8Array>();
  private readonly bytes: Map<bigint, number>;
  constructor(private readonly config: CacheConfig, initial: ReadonlyMap<bigint, number>) {
    this.bytes = new Map(initial);
  }

  private block(address: bigint): bigint {
    return address - address % BigInt(this.config.blockBytes);
  }

  // Called only with an exclusive memory port. The cache stays stable until completion.
  plan(address: bigint, width: number) {
    const blocks: {address: bigint; hit: boolean}[] = [];
    const projected = new Set(this.cache.keys());
    const capacity = this.config.sizeBytes / this.config.blockBytes;
    const last = this.block(address + BigInt(width - 1));
    for (let start = this.block(address); start <= last; start += BigInt(this.config.blockBytes)) {
      const hit = projected.delete(start);
      if (!hit && projected.size === capacity) projected.delete(projected.values().next().value!);
      projected.add(start);
      blocks.push({address: start, hit});
    }
    const latency = blocks.reduce((cycles, block) =>
      cycles + this.config.hitLatency + (block.hit ? 0 : this.config.missPenalty), 0);
    return {blocks, latency};
  }

  private touch(address: bigint): Uint8Array {
    const start = this.block(address);
    let line = this.cache.get(start);
    if (line) this.cache.delete(start);
    else {
      if (this.cache.size === this.config.sizeBytes / this.config.blockBytes) {
        this.cache.delete(this.cache.keys().next().value!);
      }
      line = Uint8Array.from({length: this.config.blockBytes}, (_, offset) =>
        this.bytes.get(start + BigInt(offset)) ?? 0);
    }
    this.cache.set(start, line);
    return line;
  }

  complete(i: MemoryInstruction, address: bigint, storeValue?: Value): Value | null {
    const width = accessWidth(i);
    const data = new DataView(new ArrayBuffer(width));
    if (i.kind === "store") {
      switch (i.opcode) {
        case "SW": data.setInt32(0, Number(BigInt.asIntN(32, storeValue as bigint)), true); break;
        case "SD": data.setBigInt64(0, storeValue as bigint, true); break;
        case "S.S": data.setFloat32(0, storeValue as number, true); break;
        case "S.D": data.setFloat64(0, storeValue as number, true); break;
      }
    }
    for (let index = 0; index < width; index++) {
      const absolute = address + BigInt(index);
      const line = this.touch(absolute);
      const offset = Number(absolute - this.block(absolute));
      if (i.kind === "load") data.setUint8(index, line[offset]!);
      else {
        const byte = data.getUint8(index);
        line[offset] = byte;
        this.bytes.set(absolute, byte);
      }
    }
    if (i.kind === "store") return null;
    switch (i.opcode) {
      case "LW": return BigInt(data.getInt32(0, true));
      case "LD": return data.getBigInt64(0, true);
      case "L.S": return data.getFloat32(0, true);
      case "L.D": return data.getFloat64(0, true);
    }
  }

  snapshot(): CacheLineSnapshot[] {
    return [...this.cache].map(([blockAddress, bytes]) => ({blockAddress, bytes: [...bytes], dirty: false}));
  }
  readByte(address: bigint): number {
    return this.bytes.get(address) ?? 0;
  }
}
