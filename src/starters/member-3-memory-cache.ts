// Member 3: Byte-addressed memory, load/store buffers, data cache, and ordering.
//
// Attach load/store execution to the Tomasulo engine from Member 2. The brief allows
// LW, LD, L.S, L.D and corresponding stores. Use the parser's effective-address
// operands and document byte addresses, access widths, representation, and layout.
// Honor load/store buffer sizes. Use a data cache that starts empty on reset.
// The brief permits a fully associative cache. Support configurable total cache
// size, block size, hit latency, and miss penalty. Instruction fetch has no cache
// miss model. Show cache and buffer contents in each cycle snapshot.
// Handle address clashes between loads and stores, including potentially overlapping
// byte ranges for mixed widths. Document ordering, replacement and store policy.
// Coordinate with Member 4 on when a store may change memory during branch recovery
// and with Member 5 on reusing the memory interface. Keep exact miss timing open
// pending TA guidance.
//
// Verify: initially empty cache, cold miss followed by a hit, eviction, different
// block sizes, older-store/younger-load conflict, and mixed-width overlap.
// Handoff to Member 4: memory-enabled engine, buffer/cache traces and a documented
// interface for holding or discarding operations before they affect memory.
//
// Personal test checklist (Tomasulo)
// 1. Set cache and block sizes both to 8 bytes. Run:
//    LW R1,0(R0)
//    LW R2,0(R0)
//    LW R3,8(R0)
//    LW R4,0(R0)
//    Step and record cache events by PC. Expect miss, hit, miss, miss and
//    one resident block at 0x0 at halt. The first cycle starts with zero blocks.
// 2. With default cache settings, seed R1=0x123456789 and set ADDI latency to 5.
//    ADDI R3,R0,#4
//    SD R1,0(R3)
//    LW R4,8(R0)
//    LW R5,8(R0)
//    The overlapping loads must read the store's high word. Expect R4=R5=1.
// 3. With 4-byte cache and block sizes, run SD R1,2(R0), then LD R2,2(R0)
//    on a separate line, using R1=-2. Expect R2=-2. The access spans blocks
//    0x0, 0x4, and 0x8. At most one block is resident at any instant.
// Record hit/miss events, final values, and the cache layout.
