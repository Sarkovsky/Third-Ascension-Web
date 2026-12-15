# Security Specification — Third Ascension

## 1. Data Invariants
1. **Nation Ownership (`/nations/{uid}`)**: A nation save document may only be read, created, updated, or deleted by the authenticated, email-verified user whose `request.auth.uid == uid`. Collection `list` queries are disabled so players cannot enumerate other players' saves.
2. **Nation Schema Integrity**: Every `/nations/{uid}` write must contain strictly `['json', 'name', 'ap', 'tier', 'doctrine', 'updatedAt']`, with `json` bounded (`2..299999` bytes), `name` bounded (`1..40` chars), `ap >= 0`, `tier` in `1..3`, `doctrine` in `['vigil', 'forge', 'commons', 'wayfare', 'concord']`, and `updatedAt == request.time`.
3. **Shared Market Integrity (`/market/global`)**: Only the `'global'` document ID may exist in `/market`. Any signed-in user may `get` it; collection `list` and `delete` are denied. Only authenticated, email-verified users may `create` or `update` `/market/global`, and writes must pass strict schema validation for `p`, `h`, `flow`, `ev`, `tick`, and `lastTick` across all 8 tradeable keys (`he3`, `dmo`, `alloy`, `anti`, `cryo`, `core`, `drive`, `frame`).
4. **Connection Probe (`/test/connection`)**: Read-only single-document `get` allowed for startup connectivity verification; all writes and `list` denied.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Nation Read**: Anonymous `get(/nations/userA)` -> DENIED.
2. **Cross-Tenant Nation Read**: User B `get(/nations/userA)` -> DENIED.
3. **Nation Collection Scrape**: User A `list(/nations)` -> DENIED.
4. **Unverified Email Nation Write**: User A (`email_verified: false`) `set(/nations/userA, validNation)` -> DENIED.
5. **Shadow Field Injection on Nation**: User A `set(/nations/userA, { ...validNation, isAdmin: true })` -> DENIED.
6. **Payload Exhaustion on Nation**: User A `set(/nations/userA, { ...validNation, json: 'x'.repeat(300001) })` -> DENIED.
7. **Forged Server Timestamp**: User A `set(/nations/userA, { ...validNation, updatedAt: new Date(0) })` -> DENIED.
8. **Invalid Doctrine Enum**: User A `set(/nations/userA, { ...validNation, doctrine: 'godmode' })` -> DENIED.
9. **Unauthorized Market Doc ID**: User A `set(/market/rogue, validMarket)` -> DENIED.
10. **Market Negative Price Poisoning**: User A `set(/market/global, { ...validMarket, p: { he3: -50, dmo: 100, alloy: 90, anti: 200, cryo: 460, core: 720, drive: 1080, frame: 1650 } })` -> DENIED.
11. **Market Unbounded History Array**: User A `set(/market/global, { ...validMarket, h: { ...validMarket.h, cryo: Array(121).fill(460) } })` -> DENIED.
12. **Market Delete**: User A `delete(/market/global)` -> DENIED.
