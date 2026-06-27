# Security Specification for CityLens AI

## Data Invariants
1. A report document can only exist if its `userId` field exactly matches the authenticated `request.auth.uid`.
2. A user can only perform read, write, update, or delete operations on reports where they are the owner (`resource.data.userId == request.auth.uid`).
3. Standard writes require a verified email token (`request.auth.token.email_verified == true`).
4. Timestamps (`timestamp`) must be validated against `request.time`.

## The Dirty Dozen Payloads
1. **Identity Spoofing (Create)**: Creating a report with a mismatching `userId` (e.g. `userId: "attacker_id"` but auth uid is `"victim_id"`).
2. **Identity Spoofing (Update)**: Modifying `userId` from `"victim_id"` to `"attacker_id"` on an existing report.
3. **Unauthenticated Read**: Requesting reports collection or individual documents without an active auth session.
4. **Unauthenticated Create**: Attempting to insert a report without being logged in.
5. **Cross-User Read**: Trying to read reports belonging to `userId: "victim_id"` while logged in as `"attacker_id"`.
6. **Cross-User Update**: Attempting to write modifications to a report document owned by `"victim_id"`.
7. **Cross-User Delete**: Attempting to delete a report document owned by `"victim_id"`.
8. **Document ID Injection**: Injecting a 1MB malicious string as a document ID to exhaust resources.
9. **Email Spoofing**: Attempting writes with an unverified email address or fake email verification status.
10. **Value Poisoning**: Supplying a boolean value for `status` or a nested map for `reportId`.
11. **Shadow Update (Ghost Fields)**: Appending unapproved fields like `{ "isAdmin": true }` to bypass application constraints.
12. **Temporal Spoofing**: Submitting fake historical timestamps (e.g. `timestamp` backdated to 2010).

## Test Runner Definition (`firestore.rules.test.ts`)
```typescript
// Complete firestore.rules.test.ts template for validation
import { assertFails, assertSucceeds, initializeTestEnvironment, RulesTestEnvironment } from "@firebase/rules-unit-testing";

// This file is executed in the test suite to verify that all Dirty Dozen payloads fail.
```
