# Security Spec

## 1. Data Invariants
- A `User` record can only be read/updated by the user whose UID matches the document ID.
- A `CompanyTenant` record represents a business. It can only be read or updated by the user whose UID matches `ownerId`.
- `Draft` documents represent intermediate work and must have a valid `userId` matching the request's auth UID.
- `Document` documents represent final outputs. Like Drafts, they must belong to the user.
- `Lead` items (`leads_crm`) must include the `userId` in the payload that matches the requester.
- `CalendarEvent` documents must include a valid `userId` matching the requester.
- `ProXtraOrder` documents must include a valid `userId` matching the requester.

## 2. Dirty Dozen Payloads
1. Create Draft where `userId` doesn't match auth `uid` (Identity Spoofing).
2. Create User where doc ID doesn't match auth `uid` (Identity Spoofing).
3. Read Company where `ownerId` doesn't match auth `uid` (Data Leakage).
4. Update Company to change `ownerId` to someone else (Privilege Escalation).
5. Update User to change their `role` (Admin escalation).
6. Create Lead without a `pipelineStage` (Missing Field).
7. Create Document with a 2MB `outputText` (Resource Exhaustion).
8. Create Event without a valid `companyId` (Orphaned document).
9. Delete User (Should be blocked, users shouldn't delete their own accounts via client).
10. Query Drafts without restricting to `resource.data.userId == request.auth.uid`.
11. Update Document `userId` to a different user.
12. Create Company with a non-string `id` (Type poisoning).

## 3. Test Runner
We will generate a `firestore.rules.test.ts` file shortly to verify these.
