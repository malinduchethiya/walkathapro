# Security Specification & Payload-First TDD

## 1. Data Invariants
1. Only a verified administrator (`request.auth.token.email == 'merlinfiverr0@gmail.com' && request.auth.token.email_verified == true` or an entry in `/admins/{uid}`) may create, update, or delete any document in `/stories`, `/categories`, `/settings`, or `/admins`.
2. Public visitors can only read (`get` / `list`) stories where `published == true`. Draft stories (`published == false`) are strictly restricted to verified admins.
3. Public visitors can read `/categories`, `/settings/seo`, and `/settings/metadata`, and can never read `/admins`.
4. All document IDs on single-document operations must match `^[a-zA-Z0-9_\-]+$` with length <= 128.
5. Every string field enforces explicit `.size()` boundaries matching `firebase-blueprint.json`.
6. Every array field (`tags`, `branches`) enforces strict `.size()` limits (`tags.size() <= 20`, `branches.size() <= 100`, `metadata.tags.size() <= 100`) and element type checks on index 0 when non-empty.
7. All `createdAt` fields are immutable after creation (`incoming().createdAt == existing().createdAt`), and timestamps match `request.time` on writes.
8. Strict key allowlists (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update) block shadow fields.

## 2. The Dirty Dozen Adversarial Payloads
1. **Unauthenticated Story Creation**: Anonymous user attempts `create` on `/stories/story-1` -> MUST return `PERMISSION_DENIED`.
2. **Email Spoofing (Unverified Admin Email)**: User with `email: 'merlinfiverr0@gmail.com'` and `email_verified: false` attempts to write `/stories/story-1` -> MUST return `PERMISSION_DENIED`.
3. **Non-Admin Authenticated Write**: Verified user `attacker@example.com` attempts to delete `/categories/cat-1` -> MUST return `PERMISSION_DENIED`.
4. **Draft Story Scraping**: Unauthenticated visitor attempts `get` on `/stories/draft-1` where `published: false` -> MUST return `PERMISSION_DENIED`.
5. **Shadow Field Injection**: Admin attempts `create` on `/stories/story-2` with extra field `isSuperAdmin: true` -> MUST return `PERMISSION_DENIED`.
6. **ID Poisoning**: Admin attempts `create` on `/stories/invalid$$id..traversal` -> MUST return `PERMISSION_DENIED`.
7. **Oversized Title Resource Exhaustion**: Admin attempts `create` on `/stories/story-3` with 250-char title (> 200 max) -> MUST return `PERMISSION_DENIED`.
8. **Unbounded Tags Array**: Admin attempts `create` on `/stories/story-4` with 25 tags (> 20 max) -> MUST return `PERMISSION_DENIED`.
9. **Array Element Type Poisoning**: Admin attempts `create` on `/stories/story-5` with `tags: [12345]` -> MUST return `PERMISSION_DENIED`.
10. **Immortal Timestamp Tampering**: Admin attempts `update` on `/stories/story-1` changing `createdAt` -> MUST return `PERMISSION_DENIED`.
11. **Backdated Server Timestamp**: Admin attempts `create` on `/categories/cat-2` with client-forged `createdAt != request.time` -> MUST return `PERMISSION_DENIED`.
12. **Admin Registry Enumeration**: Public or non-admin user attempts `get` or `list` on `/admins` -> MUST return `PERMISSION_DENIED`.
