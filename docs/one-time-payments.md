# One-time payments

A plan with `interval: "ONE_TIME"` (the seeded "Lifetime" plan) checks out in `payment` mode instead:

1. `POST /api/checkout` creates the session with `invoice_creation` enabled, so the payment shows up in the invoice history and in the portal like any subscription invoice.
2. On `checkout.session.completed` the webhook creates a `Purchase` row, once the session is paid. With a delayed payment method (SEPA, ACH, Bacs and the like) the session completes before the money arrives, so the purchase waits for `checkout.session.async_payment_succeeded`; on `checkout.session.async_payment_failed` nothing is granted. Replayed events find the existing row and no-op.
3. A confirmation email goes out through Resend (when configured).

## Refunds

On `charge.refunded` the webhook marks the purchase `REFUNDED`, which removes the entitlement. Partial refunds keep the purchase intact; only a full refund revokes it.

## Disputes

When a customer asks their bank for the money back, the webhook marks the purchase `DISPUTED`, which removes the entitlement, and emails you the deadline to answer. If you win, access comes back. An inquiry, where the bank has not taken the money yet, only sends the email. A disputed subscription payment also only sends the email: cancelling the subscription is your decision.

## A lifetime buyer with an old subscription

If a lifetime buyer also has an old subscription, the billing page surfaces it with a hint to cancel it in the portal. The kit does not cancel it automatically; that is a product decision left to you.
