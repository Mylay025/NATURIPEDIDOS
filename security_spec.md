# Security Specification — NATURI FRUTARIA Catalog Overrides

## 1. Data Invariants

1. **Source-of-Truth Separation**: Full product catalog data (names, IDs, categories, images, descriptions, weight increments) stays exclusively in `/src/data/products.ts`. Firestore stores ONLY sparse override entries (`priceCents` and/or `active: false`) inside `/catalog_overrides/main`.
2. **Single-Document Minimal Access**:
   - `/catalog_overrides/{docId}` accepts ONLY `docId == 'main'`. Public `get` is permitted on `main` (contains zero PII), while `list` and `delete` are denied (`false`).
   - `/admin_access/{docId}` accepts ONLY `docId == 'config'`. Reading (`get`) and writing (`create`, `update`) require verified admin identity (`request.auth != null && request.auth.token.email_verified == true && request.auth.token.email == 'mmacedo2025@gmail.com'`). `list` and `delete` are denied (`false`).
3. **Identity & Temporal Integrity**:
   - Every write requires `updatedBy == request.auth.uid` (no identity spoofing) and `updatedAt == request.time` (server timestamp).
   - `admin_access/config` stores only a salted PBKDF2-SHA256 digest (`salt`, `passwordHash`, `iterations >= 100000`, `mustChangePassword`) — never plaintext passwords. `username` is locked to `'Natury'` and immutable on update.
4. **Strict Key & Size Limits**:
   - All string fields enforce explicit `size()` bounds and regex patterns matching `firebase-blueprint.json`.
   - `overrides` map is bounded to `<= 500` keys to prevent document bloat / Denial-of-Wallet attacks.
   - `affectedKeys().hasOnly(...)` blocks shadow/ghost fields on updates.

## 2. The "Dirty Dozen" Adversarial Payloads

Every payload below MUST evaluate to `PERMISSION_DENIED` under `firestore.rules`:

1. **Unauthenticated Write to `catalog_overrides/main`**: Anonymous or visitor `setDoc` on `/catalog_overrides/main`.
2. **Non-Admin Authenticated Write**: Signed-in Google user with a different email (`attacker@gmail.com`) writing `/catalog_overrides/main`.
3. **Unverified Admin Email Spoof**: Signed-in user claiming `mmacedo2025@gmail.com` with `email_verified: false`.
4. **Arbitrary Doc ID Poisoning on `catalog_overrides`**: Admin attempting to write `/catalog_overrides/other_doc` or a 1.5KB ID string.
5. **Shadow / Ghost Field Injection**: Admin writing `/catalog_overrides/main` with an extra `{ isAdmin: true }` or `{ products: [...] }` ghost field.
6. **Client-Spoofed Timestamp**: Admin writing `/catalog_overrides/main` with a client-provided `updatedAt` != `request.time`.
7. **UID Spoofing on `updatedBy`**: Admin writing `updatedBy: 'someone-else-uid'` instead of `request.auth.uid`.
8. **Blanket Collection Listing (`list`)**: Visitor or signed-in user querying `getDocs(collection(db, 'catalog_overrides'))` or `collection(db, 'admin_access')`.
9. **Public Read of `admin_access/config`**: Visitor or non-admin user attempting `getDoc(doc(db, 'admin_access', 'config'))`.
10. **Username Mutation on `admin_access/config`**: Attempt to change immutable `username: 'Natury'` to `'Hacker'` during update.
11. **Weak PBKDF2 Hash / Plaintext Password Payload**: Attempt to store short/non-hex `passwordHash` or `iterations < 100000` in `/admin_access/config`.
12. **Destructive Delete Attempt**: Attempt to `deleteDoc` on `/catalog_overrides/main` or `/admin_access/config`.
