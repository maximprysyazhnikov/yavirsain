# Security Specification & Payload-First Verification

## Data Invariants
1. An `Order` can only be created with `status == 'new'`, server-verified `createdAt == request.time`, bounded string lengths, positive numbers, and an atomic matching `OrderStatus` document.
2. An `OrderItem` subcollection document can only be created alongside a parent `Order` (`existsAfter`) and is readable only by the order owner or workshop admin.
3. `orders` and `customOrders` contain PII (`phone`, `address`, `customerName`) and must never be readable or listable by anonymous users or unrelated accounts.
4. `orderStatuses` contains zero PII and allows single-document `get` by valid `orderNumber` (`allow list: if false` prevents collection scraping).
5. Only verified workshop admins (`email_verified == true` for bootstrapped owner or `/admins/{uid}` record) can update statuses, read all orders, or edit `products`.

## Adversarial Payloads Tested Against Rules
1. Unauthenticated `list` on `/orders` -> `PERMISSION_DENIED`
2. Unauthenticated `get` on `/orders/order_1` -> `PERMISSION_DENIED`
3. Unauthenticated `list` on `/orderStatuses` -> `PERMISSION_DENIED`
4. Shadow field (`isAdmin: true`) on `orders` create -> `PERMISSION_DENIED`
5. Fake status (`status: 'completed'`) on `orders` create -> `PERMISSION_DENIED`
6. Client-forged `createdAt` timestamp on `orders` create -> `PERMISSION_DENIED`
7. Oversized `orderId` (> 128 chars) on `orders/{orderId}` -> `PERMISSION_DENIED`
8. Non-admin `update` changing `total` or `status` on `/orders` -> `PERMISSION_DENIED`
9. Spoofed admin email without `email_verified == true` -> `PERMISSION_DENIED`
10. Self-promotion creating `/admins/{uid}` as non-admin -> `PERMISSION_DENIED`
11. Unauthenticated `write` to `/products/{productId}` -> `PERMISSION_DENIED`
12. Unauthenticated `list` on `/customOrders` -> `PERMISSION_DENIED`
