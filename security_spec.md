# Klik Ads Security Specification (Payload-First TDD)

## 1. Data Invariants
1. Default-deny catch-all closes every unspecified path in Firestore.
2. Customers can only read, create, and update their own `users/{uid}` profile and can never set or alter `role`, `isAdmin`, or `status`.
3. Customers cannot mark orders or payments as `paid`, `approved`, `campaign_created`, `active`, or `verifiedByServer: true` from client code.
4. `publicSettings`, `packages`, `services`, `categories`, `faqs`, and `testimonials` are readable publicly and writable strictly by verified admins (`isAdmin()`).
5. `privateSettings`, `admins`, `auditLogs`, and `enquiries` reads are strictly restricted to verified admins.
6. Every `list` rule enforces either `resource.data.userId == request.auth.uid` / `resource.data.recipientUid == request.auth.uid` or `isAdmin()`.
7. All document IDs validated via `isValidId(id)` and all strings bounded with `.size()`.
8. Timestamp integrity enforced on create/update using `request.time`.

## 2. Adversarial "Dirty Dozen" Payloads
1. Unauthenticated write to `/orders/ord1` -> DENIED
2. Authenticated customer setting `userId: "victimUid"` on `/orders/ord2` -> DENIED
3. Authenticated customer setting `paymentStatus: "paid"` on `/orders/ord3` create -> DENIED
4. Authenticated customer setting `orderStatus: "active"` on `/orders/ord4` create -> DENIED
5. Authenticated customer injecting shadow field `isVerified: true` on `/users/{uid}` -> DENIED
6. Authenticated customer updating `status: "blocked"` -> `"active"` on `/users/{uid}` -> DENIED
7. Spoofed admin email with `email_verified: false` reading `/privateSettings/otp` -> DENIED
8. Non-owner reading `/orders/{otherOrderId}` -> DENIED
9. Non-owner listing `/orders` without owner filter -> DENIED
10. Injecting 1500-char ID string into `/orders/{hugeId}` -> DENIED
11. Customer creating `/campaigns/camp1` with fake `leadsCount: 999` -> DENIED
12. Customer mutating `/auditLogs/log1` -> DENIED
