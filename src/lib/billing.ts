import { prisma } from "@/lib/prisma"
import type { BillingInterval, Plan, Purchase, Subscription } from "@prisma/client"
import type Stripe from "stripe"

export type PurchaseWithPlan = Purchase & { plan: Plan }
export type SubscriptionWithPlan = Subscription & { plan: Plan }

// The user's current billing state, most privileged first. A lifetime purchase
// outranks a subscription; when both exist the subscription is still surfaced
// so the UI can point the user at the portal to cancel the now-redundant one.
// This is the single helper to copy when gating your own features.
export type Entitlement =
  | { kind: "lifetime"; purchase: PurchaseWithPlan; subscription: SubscriptionWithPlan | null }
  | { kind: "subscription"; subscription: SubscriptionWithPlan }
  // `unpaid` is a subscription Stripe still holds but nobody is paying for. It
  // grants nothing; it is here so the billing page can say why, and send the
  // user to the portal instead of to a checkout that would be refused.
  | { kind: "free"; unpaid: SubscriptionWithPlan | null }

export async function getEntitlement(userId: string): Promise<Entitlement> {
  const [purchase, subscription] = await Promise.all([
    prisma.purchase.findFirst({
      where: { userId, status: "COMPLETED" },
      orderBy: { createdAt: "desc" },
      include: { plan: true },
    }),
    prisma.subscription.findUnique({
      where: { userId },
      include: { plan: true },
    }),
  ])

  // Two questions, two lists. "Does this user have what they pay for" is
  // ACCESS_STATUSES; "does Stripe still hold a subscription" is
  // CHECKOUT_BLOCKING_STATUSES. One list used to answer both, and an UNPAID
  // customer, whose every retry had failed, kept the paid features.
  const managed = subscription && isOneOf(CHECKOUT_BLOCKING_STATUSES, subscription.status) ? subscription : null
  const paidFor = managed && isOneOf(ACCESS_STATUSES, managed.status) ? managed : null

  if (purchase) return { kind: "lifetime", purchase, subscription: managed }
  if (paidFor) return { kind: "subscription", subscription: paidFor }
  return { kind: "free", unpaid: managed }
}

/** The name of the plan the user is on, for the account menu; null on the free tier. */
export async function currentPlanName(userId: string): Promise<string | null> {
  const entitlement = await getEntitlement(userId)
  if (entitlement.kind === "lifetime") return entitlement.purchase.plan.name
  if (entitlement.kind === "subscription") return entitlement.subscription.plan.name
  return null
}

// Subscription statuses that mean "there is a live subscription in Stripe that
// the billing portal can manage" — in-app checkout must not create a second one.
// INCOMPLETE (initial payment never went through) and CANCELED are not blocking.
export const CHECKOUT_BLOCKING_STATUSES = ["ACTIVE", "TRIALING", "PAST_DUE", "UNPAID"] as const

// Subscription statuses that give access to what the plan sells. PAST_DUE is in:
// a payment just failed and Stripe is still retrying the card, which is a grace
// period and not a cancellation (its length is yours to set in Stripe, under
// Billing -> Revenue recovery). UNPAID is out: the retries are over.
export const ACCESS_STATUSES = ["ACTIVE", "TRIALING", "PAST_DUE"] as const

const isOneOf = (list: readonly string[], status: string) => list.includes(status)

/**
 * What to do with the row of a user when a completed checkout names a
 * subscription. A user has one row, and Stripe delivers events more than once
 * and in any order, so an old checkout can arrive after a newer one.
 *
 * - `store`: nothing there, the same subscription, or one that has ended.
 * - `ignore`: the row holds a live subscription and the event an ended one.
 * - `duplicate`: both are live, so the customer pays twice. Stored, because the
 *   newest is the one they just chose, and somebody has to cancel the other.
 */
export function checkoutOutcome(
  existing: { stripeSubscriptionId: string; status: string } | null,
  incoming: { id: string; status: string }
): "store" | "ignore" | "duplicate" {
  if (!existing || existing.stripeSubscriptionId === incoming.id) return "store"
  if (!isOneOf(CHECKOUT_BLOCKING_STATUSES, existing.status)) return "store"
  return isOneOf(CHECKOUT_BLOCKING_STATUSES, incoming.status) ? "duplicate" : "ignore"
}

// The bank has taken the money back, for now or for good. The `warning_`
// statuses are inquiries, where nothing has been withdrawn yet.
const DISPUTE_TAKES_MONEY = ["needs_response", "under_review", "lost", "appeal_needs_response", "appeal_under_review"]

/** Whether a dispute in this status suspends the purchase it is about. */
export function disputeSuspendsAccess(status: string): boolean {
  return isOneOf(DISPUTE_TAKES_MONEY, status)
}

// How many days of free trial a checkout for this plan should carry, or null
// for none. One trial per customer: a Subscription row outlives cancellation
// (userId is unique and the row stays behind as CANCELED), so "has had a
// subscription" is "has a row". Without that rule, cancelling and checking out
// again would restart the trial, for free, as often as anyone liked.
export function trialDaysFor(
  plan: { interval: BillingInterval; trialDays: number | null },
  hasHadSubscription: boolean
): number | null {
  if (plan.interval === "ONE_TIME" || hasHadSubscription) return null
  return plan.trialDays && plan.trialDays > 0 ? plan.trialDays : null
}

// The dates a Subscription row stores, read from a Stripe subscription. Since
// the 2026 API the billing period lives on the subscription item rather than
// on the subscription. The trial end stays on the subscription, and stays set
// once the trial is over.
export function subscriptionDates(subscription: Stripe.Subscription) {
  const item = subscription.items.data[0]
  return {
    currentPeriodStart: new Date((item?.current_period_start ?? 0) * 1000),
    currentPeriodEnd: new Date((item?.current_period_end ?? 0) * 1000),
    trialEndsAt: subscription.trial_end ? new Date(subscription.trial_end * 1000) : null,
  }
}

// Stripe types the duration as open-ended, so a comparison does not narrow it.
const isKnownDuration = (duration: string): duration is DiscountSummary["duration"] =>
  duration === "once" || duration === "repeating" || duration === "forever"

export type DiscountSummary = {
  percentOff: number | null
  // In the smallest currency unit, like every Stripe amount.
  amountOff: number | null
  currency: string | null
  duration: "once" | "repeating" | "forever"
  endsAt: Date | null
  code: string | null
}

// What the billing page says about a discount on a subscription. Only an
// expanded coupon can be described: a bare id says nothing, and a coupon with
// no percentage, no amount or a duration this code does not know is left out
// rather than guessed at. The coupon sits under `source` since the 2025 API.
export function describeDiscount(discount: string | Stripe.Discount): DiscountSummary | null {
  if (typeof discount === "string") return null
  const coupon = discount.source?.coupon
  if (!coupon || typeof coupon === "string") return null
  if (coupon.percent_off == null && coupon.amount_off == null) return null
  const { duration } = coupon
  if (!isKnownDuration(duration)) return null
  const promotion = discount.promotion_code
  return {
    percentOff: coupon.percent_off,
    amountOff: coupon.amount_off,
    currency: coupon.currency,
    duration,
    endsAt: discount.end ? new Date(discount.end * 1000) : null,
    code: promotion && typeof promotion !== "string" ? promotion.code : null,
  }
}
