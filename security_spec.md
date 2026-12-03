# Security Specification — NATURI FRUTARIA Catalog Overrides & Admin Access

## 1. Data Invariants

1. **Source-of-Truth Separation**: Full product catalog data stays exclusively in `/src/data/products.ts`. Firestore stores ONLY sparse override entries (`priceCents` and/or `active: false`) inside `/catalog_overrides/main`.
2. **Single-Document Minimal Access**:
   - `/catalog_overrides/{docId}` accepts ONLY `docId == 'main'`. Public `get` is permitted on `main` (contains zero PII), while `list` and `delete` are denied (`false`).
   - `/admin_access/{docId}` accepts ONLY `docId == 'config'`. Reading (`get`) and writing (`create`, `update`) require verified Google admin authentication (`request.auth != null && request.auth.token.email_verified == true && request.auth.token.email == 'mmacedo2025@gmail.com'`). `list` and `delete` are denied (`false`).
3. **Identity & Temporal Integrity**:
   - Every write requires `updatedBy == request.auth.uid` and `updatedAt == request.time`.
   - `admin_access/config` stores only a salted PBKDF2-SHA256 digest (`salt`, `passwordHash`, `iterations >= 100000`) — never plaintext passwords. `username` is locked to `'Naturi'` and immutable on update.
4. **Strict Key & Size Limits**:
   - `overrides` map is bounded to `<= 500` keys; all strings enforce `.size()` and regex bounds.
   - `affectedKeys().hasOnly(...)` blocks shadow/ghost fields on updates.

## 2. The "Dirty Dozen" Adversarial Payloads

Every payload below MUST evaluate to `PERMISSION_DENIED` under `firestore.rules`:

1. **Unauthenticated Write to `catalog_overrides/main`**: Visitor `setDoc` on `/catalog_overrides/main`.
2. **Non-Admin Google Account Write**: Signed-in Google user with a different email (`attacker@gmail.com`) writing `/catalog_overrides/main`.
3. **Unverified Admin Email Spoof**: Signed-in user claiming `mmacedo2025@gmail.com` with `email_verified: false`.
4. **Arbitrary Doc ID Poisoning**: Admin writing `/catalog_overrides/other_doc` or oversized ID.
5. **Shadow / Ghost Field Injection**: Admin writing `/catalog_overrides/main` with an extra `{ isAdmin: true }` ghost field.
6. **Client-Spoofed Timestamp**: Admin writing `/catalog_overrides/main` with `updatedAt` != `request.time`.
7. **UID Spoofing on `updatedBy`**: Admin writing `updatedBy: 'someone-else-uid'` instead of `request.auth.uid`.
8. **Blanket Collection Listing (`list`)**: Any user querying `getDocs(collection(db, 'catalog_overrides'))` or `collection(db, 'admin_access')`.
9. **Public/Non-Admin Read of `admin_access/config`**: Visitor or non-admin reading `/admin_access/config`.
10. **Immutable Username Mutation**: Attempt to change `username: 'Naturi'` to `'Hacker'` during update of `/admin_access/config`.
11. **Weak PBKDF2 Hash / Plaintext Password Payload**: Attempt to store short/non-hex `passwordHash` or `iterations < 100000` in `/admin_access/config`.
12. **Destructive Delete Attempt**: Attempt to `deleteDoc` on `/catalog_overrides/main` or `/admin_access/config`.
