# PP AI Wallet & Payment System — Security Specification

## 1. Data Invariants
1. A regular user can only create their own `/users/{uid}` document with `role == "user"` and cannot escalate to `"admin"`.
2. A regular user can only initialize their own `/wallets/{uid}` document with `balance == 0`, `purchasedCredits == 0`, `usedCredits == 0`, and cannot modify balances or credits directly from the client.
3. Payment documents use deterministic IDs (`{method}_{UPPER_TX_REF}`) and users can only create payments with `status == "pending"`, `providerVerified == false`, `method in ["bkash", "nagad"]`, and an existing `packageId` in `/packages/{packageId}`.
4. Cryptocurrency payments (`binance`) are blocked at both UI and Firestore rules levels (`method == 'binance'` rejected on create) until legal compliance and provider approval are verified.
5. Terminal payment states (`successful`, `refunded`) cannot be overwritten by non-admin clients.
6. Users can only list/get their own PII (`users`), wallet (`wallets`), payments (`payments`), transactions (`transactions`), and usage (`ai_usage`); only verified Owner (`email_verified == true && email == 'ismartporan@gmail.com'`) or listed `/admins/{uid}` can access admin collections or update balances, statuses, packages, and settings.
7. All timestamps (`createdAt`, `updatedAt`, `addedAt`) must equal `request.time`.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. Self-promotion: `POST /users/u1` with `{ role: "admin" }` -> `PERMISSION_DENIED`.
2. Unverified owner email spoof: token `{ email: "ismartporan@gmail.com", email_verified: false }` accessing `/payments` list -> `PERMISSION_DENIED`.
3. Self-crediting wallet create: `POST /wallets/u1` with `{ balance: 500, purchasedCredits: 500, usedCredits: 0 }` -> `PERMISSION_DENIED`.
4. Wallet balance tamper update: `PATCH /wallets/u1` with `{ balance: 99999 }` as regular user -> `PERMISSION_DENIED`.
5. Pre-approved fake payment: `POST /payments/bkash_FAKE123` with `{ status: "successful", providerVerified: true }` -> `PERMISSION_DENIED`.
6. Duplicate transaction claim: `POST /payments/bkash_SAME123` when doc already exists -> `PERMISSION_DENIED` / conflict.
7. Blocked crypto submission: `POST /payments/binance_0xABC123` with `{ method: "binance" }` as regular user -> `PERMISSION_DENIED`.
8. Shadow field injection: `POST /users/u1` adding extra `{ isOwner: true }` -> `PERMISSION_DENIED`.
9. Cross-user PII read: User A reading `/users/userB` or `/wallets/userB` -> `PERMISSION_DENIED`.
10. Unscoped query scrape: Regular user calling `list /payments` without `where('userId', '==', uid)` -> `PERMISSION_DENIED`.
11. Poisoned document ID: `POST /payments/<150-char-junk>` -> `PERMISSION_DENIED`.
12. Fake client timestamp: `POST /payments/bkash_TS123` with `{ createdAt: "2020-01-01T00:00:00Z" }` -> `PERMISSION_DENIED`.
