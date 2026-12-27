# Security Specification — YChem & Besteam Org Chart (Firestore)

## Data Invariants
1. **Strict Workspace Ownership & PII Isolation**: Every workspace document (`/workspaces/{workspaceId}`), position node (`/workspaces/{workspaceId}/nodes/{nodeId}`), and coordination link (`/workspaces/{workspaceId}/crossLinks/{linkId}`) is readable and writable ONLY by the matching verified owner (`request.auth.uid == workspaceId && request.auth.token.email_verified == true`) or a verified administrator (`isAdmin()`). Contact fields (`email`, `phone`, `note`) are never exposed to unauthenticated or cross-tenant users.
2. **Master Gate Relational Sync**: Access to `nodes` and `crossLinks` subcollections always checks the parent workspace owner via `get(/databases/$(database)/documents/workspaces/$(workspaceId)).data.ownerId == request.auth.uid` (or `isAdmin()`) and enforces `incoming().ownerId == workspaceId` (except `isAdmin()` writes still must match `workspaceId`).
3. **Immutable Identity & Server Timestamps**: `ownerId`, `id`, and `createdAt` cannot be modified on update. `createdAt` on create and `updatedAt` on create/update must strictly equal `request.time`.
4. **No Shadow Fields & Strict Bounds**: All `create` operations check `keys().hasAll(...) && keys().hasOnly(...)`; all `update` operations validate via `isValid[Entity](incoming())` AND `affectedKeys().hasOnly(...)`. Every string has `.size()` limits, every enum field validates against exact allowed values, and `duties`/`additionalNames` lists enforce `.size()` bounds and first-element string checks.
5. **No Base64 Image Blobs**: `photoId`, `logoImageId`, and `secondaryLogoImageId` are capped at `500` characters so large image payloads cannot exhaust document size/quota limits.
6. **ID Poisoning Guard**: Every path ID (`workspaceId`, `nodeId`, `linkId`) is validated with `isValidId()` (`^[a-zA-Z0-9_\-]+$`, max 128 chars) on single-document operations (`get`, `create`, `update`, `delete`).
7. **Admin Registry Lockdown**: `/admins/{adminId}` denies all client writes. The bootstrapped admin email check strictly requires `request.auth.token.email_verified == true`.

## The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Cross-Tenant Read**: User B calls `get('/workspaces/userA')` -> Denied.
2. **Unverified Admin Email Spoof**: User with `email: 'adminychemsolutions@gmail.com'` and `email_verified: false` calls `get('/workspaces/userA')` -> Denied.
3. **Owner Spoofing on Create**: User A calls `set('/workspaces/userA', { ownerId: 'userB', ... })` -> Denied.
4. **Shadow Field Injection on Create**: User A calls `set('/workspaces/userA', { ..., isVerified: true })` -> Denied.
5. **Shadow Field Injection on Update**: User A calls `update('/workspaces/userA', { role: 'superadmin', updatedAt: serverTimestamp() })` -> Denied.
6. **Immutable `ownerId` Mutation**: User A calls `update('/workspaces/userA/nodes/n1', { ownerId: 'userB', updatedAt: serverTimestamp() })` -> Denied.
7. **Client Timestamp Forgery**: User A calls `set('/workspaces/userA', { ..., createdAt: new Date('2020-01-01'), updatedAt: new Date('2020-01-01') })` -> Denied.
8. **Invalid Department Enum**: User A creates node with `department: 'hacked_dept'` -> Denied.
9. **Oversized String / Base64 Blob Injection**: User A creates node with `photoId: 'data:image/png;base64,' + 'A'.repeat(600)` -> Denied.
10. **Path ID Poisoning**: User A creates node at `/workspaces/userA/nodes/bad$id;drop` -> Denied.
11. **Type Poisoning on Update**: User A updates node with `title: 12345` or `duties: 'not-an-array'` -> Denied.
12. **Client Privilege Escalation**: User A writes `/admins/userA` with `{ uid: 'userA' }` -> Denied.
