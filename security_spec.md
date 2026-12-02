# InuGest Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Workspace Isolation**: All materials, stock movements, cash entries, and service prices belong strictly to a parent `/offices/{officeId}` document. Every subcollection read/write validates parent membership via `get(/databases/$(database)/documents/offices/$(officeId))`.
2. **Role Separation (Gerente vs Funcionário)**:
   - **Manager / Owner (`isOfficeManager`)**: `office.ownerUid == request.auth.uid` or bootstrapped verified admin (`ferreira.inoc1@gmail.com`). Can modify office settings, `clerkEmails` allowlist, delete records, and manage prices/stock/cash.
   - **Clerk (`isOfficeClerk`)**: Verified email in `office.clerkEmails` (`<= 10` entries). Can read office data, sync cash entries, create stock movements, and update stock quantities, but CANNOT delete the office, modify `ownerUid`, modify `clerkEmails`, or delete historical cash/movement records.
3. **Identity & Email Verification**: All writes and sensitive reads require `request.auth != null && request.auth.token.email_verified == true`.
4. **Schema & Boundary Integrity**: Strict `keys().hasAll(...)` and `keys().hasOnly(...)` enforcement on create, `affectedKeys().hasOnly(...)` on update, bounded strings/lists, regex-guarded IDs (`^[a-zA-Z0-9_\-]+$`), and server timestamp verification (`request.time`).

## 2. "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read/write**: Any request with `request.auth == null` on `/offices/{officeId}`.
2. **Unverified email spoof**: `email == 'ferreira.inoc1@gmail.com'` with `email_verified == false`.
3. **Cross-tenant read/list**: Signed-in user querying `/offices` without matching `ownerUid` or verified `clerkEmails`.
4. **Shadow field injection on CashEntry**: Extra ghost field `isApproved: true` added to `cashEntries` create/update.
5. **Identity spoofing on create**: Setting `ownerUid` on `/offices/{officeId}` to another user's UID or `createdByUid` != `request.auth.uid`.
6. **Clerk privilege escalation**: Clerk attempting to update `clerkEmails` or `ownerUid` on `/offices/{officeId}`.
7. **Clerk destructive delete**: Clerk attempting `delete` on `/offices/{officeId}/cashEntries/{entryId}` or `/offices/{officeId}`.
8. **ID poisoning**: Document ID exceeding 128 chars or containing invalid symbols (`../admin`).
9. **Resource exhaustion (Denial of Wallet)**: `description` string > 240 chars or `clerkEmails` > 10 entries.
10. **Negative financial amount**: `CashEntry.amount <= 0` or `MaterialDoc.quantity < 0` or `unitPrice < 0`.
11. **Timestamp spoofing**: Providing a client `Date` for `serverCreatedAt` / `serverUpdatedAt` != `request.time`.
12. **Immutable field mutation**: Updating `createdByUid` or `serverCreatedAt` on an existing `CashEntry`.
