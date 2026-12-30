import { NextRequest, NextResponse } from "next/server"
import { stripe } from "@/lib/stripe"
import { prisma } from "@/lib/prisma"
import { checkoutOutcome, disputeSuspendsAccess, subscriptionDates } from "@/lib/billing"
import { alertOwner } from "@/lib/alert"
import type Stripe from "stripe"
import { emailEnabled } from "@/lib/email-transport"

export async function POST(req: NextRequest) {
  const body = await req.text()
  const sig = req.headers.get("stripe-signature")

  if (!sig || !process.env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Missing signature or webhook secret" }, { status: 400 })
  }

  let event: Stripe.Event

  try {
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET)
  } catch {
    return NextResponse.json({ error: "Webhook signature verification failed" }, { status: 400 })
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session
        await handleCheckoutCompleted(session)
        break
      }
      // A delayed payment method (SEPA, ACH, Bacs...) completes the checkout
      // before the money arrives: checkout.session.completed comes with
      // payment_status "unpaid", and one of these two follows days later.
      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object as Stripe.Checkout.Session
        await handleCheckoutCompleted(session)
        break
      }
      case "checkout.session.async_payment_failed": {
        const session = event.data.object as Stripe.Checkout.Session
        console.error(`Delayed payment failed for checkout ${session.id}: nothing was granted`)
        break
      }
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription
        await syncSubscription(subscription.id)
        break
      }
      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice
        // In Stripe API 2026, subscription reference is in invoice.parent.subscription_details.subscription
        const ref = invoice.parent?.subscription_details?.subscription
        if (ref) await syncSubscription(typeof ref === "string" ? ref : ref.id)
        break
      }
      case "charge.dispute.created":
      case "charge.dispute.closed": {
        const dispute = event.data.object as Stripe.Dispute
        await handleDispute(dispute.id)
        break
      }
      case "charge.refunded": {
        const charge = event.data.object as Stripe.Charge
        await handleChargeRefunded(charge)
        break
      }
    }
  } catch (err) {
    console.error(`Webhook handler error for ${event.type}:`, err)
    // The 500 makes Stripe deliver the event again for days, so once the cause
    // is fixed (usually a missing Plan row) the grant happens by itself.
    await alertOwner(`webhook:${event.id}`, "A Stripe event could not be processed", {
      Event: `${event.type} (${event.id})`,
      Problem: err instanceof Error ? err.message : String(err),
    })
    return NextResponse.json({ error: "Webhook handler failed" }, { status: 500 })
  }

  return NextResponse.json({ received: true })
}

/** For the alerts to the owner. The emails to customers write their own dates. */
const longDate = (date: Date) =>
  date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })

async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  if (session.mode === "payment") {
    await handleOneTimeCheckout(session)
    return
  }

  if (!session.subscription || !session.metadata?.userId) return

  const subscription = await stripe.subscriptions.retrieve(
    session.subscription as string,
    { expand: ["items.data.price.product"] }
  )

  const item = subscription.items.data[0]
  const priceId = item?.price.id
  const plan = priceId ? await prisma.plan.findUnique({ where: { stripePriceId: priceId } }) : null
  // The customer has paid. Answering 200 here used to lose the payment: no
  // access, no retry, nothing in the log.
  if (!plan) throw new Error(`Subscription ${subscription.id} was paid, but no Plan has the price ${priceId}`)

  const { currentPeriodStart, currentPeriodEnd, trialEndsAt } = subscriptionDates(subscription)

  // Idempotency guard for side effects. Stripe delivers events at least once and
  // retries on errors, so the same checkout.session.completed can arrive twice.
  // The upsert below is idempotent, but the confirmation email is not — so we
  // only send it when this is a genuinely new subscription, not a replay of an
  // event we've already applied. (For higher volume, a dedicated table keyed on
  // event.id is the more general webhook-idempotency pattern.)
  const existingSub = await prisma.subscription.findUnique({
    where: { userId: session.metadata.userId },
    select: { stripeSubscriptionId: true, status: true },
  })
  const outcome = checkoutOutcome(existingSub, {
    id: subscription.id,
    status: mapSubscriptionStatus(subscription.status),
  })
  if (outcome === "ignore") return
  if (outcome === "duplicate") {
    await alertOwner(`duplicate:${subscription.id}`, "A customer has two live subscriptions", {
      User: session.metadata.userId,
      Kept: subscription.id,
      "To cancel and refund": existingSub?.stripeSubscriptionId,
    })
  }
  const isNewSubscription = existingSub?.stripeSubscriptionId !== subscription.id

  await prisma.subscription.upsert({
    where: { userId: session.metadata.userId },
    update: {
      planId: plan.id,
      stripeSubscriptionId: subscription.id,
      status: mapSubscriptionStatus(subscription.status),
      currentPeriodStart,
      currentPeriodEnd,
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
      trialEndsAt,
    },
    create: {
      userId: session.metadata.userId,
      planId: plan.id,
      stripeSubscriptionId: subscription.id,
      status: mapSubscriptionStatus(subscription.status),
      currentPeriodStart,
      currentPeriodEnd,
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
      trialEndsAt,
    },
  })

  // Send subscription confirmation email (fire-and-forget)
  const user = await prisma.user.findUnique({
    where: { id: session.metadata.userId },
    select: { email: true, name: true, locale: true },
  })
  if (isNewSubscription && user && emailEnabled()) {
    const { sendSubscriptionConfirmation } = await import("@/lib/email")
    // Awaited: a promise left running after the response has no guarantee of
    // finishing on a serverless platform. It cannot fail the webhook, because a
    // refusal is reported and logged rather than thrown.
    await sendSubscriptionConfirmation(
      user.email,
      user.locale,
      user.name ?? "",
      plan.name,
      plan.price,
      item.price.currency,
      currentPeriodEnd,
      // Nothing has been charged yet on a trial, so the email says when the
      // first charge happens instead of announcing an active subscription.
      subscription.status === "trialing" && trialEndsAt ? trialEndsAt : undefined
    ).catch(console.error)
  }
}

// One-time (mode: "payment") checkouts become a Purchase row. The PaymentIntent
// id is the idempotency key: Stripe delivers events at least once, and a replay
// finds the existing row, so the grant and the email both happen exactly once.
async function handleOneTimeCheckout(session: Stripe.Checkout.Session) {
  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id
  const userId = session.metadata?.userId
  const planId = session.metadata?.planId
  // A payment session without our metadata wasn't created by /api/checkout
  // (e.g. a Payment Link): acknowledge it so Stripe doesn't retry.
  if (!paymentIntentId || !userId || !planId) return

  // Completed is not paid. With a delayed payment method the session completes
  // while the money is still on its way, and granting here would leave a
  // lifetime purchase in place if the payment then fails. The grant waits for
  // checkout.session.async_payment_succeeded, which carries "paid".
  if (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") return

  const plan = await prisma.plan.findUnique({ where: { id: planId } })
  if (!plan) throw new Error(`Payment ${paymentIntentId} was taken, but the Plan ${planId} does not exist`)

  const existing = await prisma.purchase.findUnique({
    where: { stripePaymentIntentId: paymentIntentId },
    select: { id: true },
  })
  const isNewPurchase = !existing
  // This event may be days old: a failed one is retried, and meanwhile the
  // payment can have been refunded or disputed, with no row yet to mark.
  const status = isNewPurchase ? await paymentStanding(paymentIntentId) : "COMPLETED"

  await prisma.purchase.upsert({
    where: { stripePaymentIntentId: paymentIntentId },
    update: {},
    create: {
      userId,
      planId,
      stripePaymentIntentId: paymentIntentId,
      stripeCheckoutSessionId: session.id,
      amount: session.amount_total ?? plan.price,
      currency: session.currency ?? "usd",
      status,
    },
  })

  if (isNewPurchase && status === "COMPLETED" && emailEnabled()) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, name: true, locale: true },
    })
    if (user) {
      const { sendPurchaseConfirmation } = await import("@/lib/email")
      await sendPurchaseConfirmation(
        user.email,
        user.locale,
        user.name ?? "",
        plan.name,
        session.amount_total ?? plan.price,
        session.currency ?? "usd"
      ).catch(console.error)
    }
  }
}

/** What became of a payment since: still ours, refunded in full, or disputed. */
async function paymentStanding(paymentIntentId: string): Promise<"COMPLETED" | "REFUNDED" | "DISPUTED"> {
  const intent = await stripe.paymentIntents.retrieve(paymentIntentId, { expand: ["latest_charge"] })
  const charge = typeof intent.latest_charge === "string" ? null : intent.latest_charge
  if (charge?.refunded) return "REFUNDED"
  return charge?.disputed ? "DISPUTED" : "COMPLETED"
}

/**
 * Copies a subscription from Stripe to its row.
 *
 * The event says which one changed, never what it looks like: events arrive in
 * any order, and an old "past due" delivered after the payment that fixed it
 * used to lock out a customer who had paid. Reading the subscription as it is
 * now gives the right answer whatever arrived first.
 */
async function syncSubscription(id: string) {
  const existing = await prisma.subscription.findUnique({ where: { stripeSubscriptionId: id } })
  // Not stored yet, or not ours: the checkout handler reads Stripe too, so it
  // will store the current state when its own event arrives.
  if (!existing) return

  const subscription = await stripe.subscriptions.retrieve(id)

  const item = subscription.items.data[0]
  const priceId = item?.price.id
  const plan = priceId
    ? await prisma.plan.findUnique({ where: { stripePriceId: priceId } })
    : null

  const { currentPeriodStart, currentPeriodEnd, trialEndsAt } = subscriptionDates(subscription)

  await prisma.subscription.update({
    where: { stripeSubscriptionId: subscription.id },
    data: {
      ...(plan && { planId: plan.id }),
      status: mapSubscriptionStatus(subscription.status),
      currentPeriodStart,
      currentPeriodEnd,
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
      trialEndsAt,
    },
  })

  // Send cancellation email when subscription will cancel at period end
  if (subscription.cancel_at_period_end && !existing.cancelAtPeriodEnd) {
    const user = await prisma.user.findUnique({
      where: { id: existing.userId },
      select: { email: true, name: true, locale: true },
    })
    if (user && emailEnabled()) {
      const { sendSubscriptionCancelledEmail } = await import("@/lib/email")
      await sendSubscriptionCancelledEmail(user.email, user.locale, user.name ?? "", currentPeriodEnd).catch(
        console.error
      )
    }
  }

  // Last, so the status above is stored whatever happens: a price changed in
  // the portal to one no Plan has.
  if (priceId && !plan) throw new Error(`Subscription ${id} moved to the price ${priceId}, which no Plan has`)
}

/**
 * A customer asked their bank for the money back. A one-time purchase is
 * suspended while the bank holds the money, and restored if you win. A
 * subscription is left alone: whether to cancel it is your call, and the alert
 * asks you to make it. Stripe gives a deadline to answer, hence the email.
 */
async function handleDispute(id: string) {
  // Read as it is now, for the same reason as syncSubscription.
  const dispute = await stripe.disputes.retrieve(id)
  const paymentIntentId =
    typeof dispute.payment_intent === "string" ? dispute.payment_intent : dispute.payment_intent?.id

  if (paymentIntentId) {
    const suspend = disputeSuspendsAccess(dispute.status)
    // Only between these two: a refunded purchase stays refunded.
    await prisma.purchase.updateMany({
      where: { stripePaymentIntentId: paymentIntentId, status: suspend ? "COMPLETED" : "DISPUTED" },
      data: { status: suspend ? "DISPUTED" : "COMPLETED" },
    })
  }

  const dueBy = dispute.evidence_details?.due_by
  await alertOwner(`dispute:${dispute.id}:${dispute.status}`, "A payment is disputed", {
    Dispute: dispute.id,
    Status: dispute.status,
    Reason: dispute.reason,
    Payment: paymentIntentId,
    "Answer in Stripe by": dueBy ? longDate(new Date(dueBy * 1000)) : null,
  })
}

async function handleChargeRefunded(charge: Stripe.Charge) {
  // charge.refunded is only true when FULLY refunded; a partial refund keeps
  // the purchase (and the access it grants) intact.
  if (!charge.refunded) return

  const paymentIntentId =
    typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id
  if (!paymentIntentId) return

  await prisma.purchase.updateMany({
    where: { stripePaymentIntentId: paymentIntentId },
    data: { status: "REFUNDED" },
  })
}

function mapSubscriptionStatus(status: string) {
  const map: Record<string, "ACTIVE" | "PAST_DUE" | "CANCELED" | "UNPAID" | "TRIALING" | "INCOMPLETE"> = {
    active: "ACTIVE",
    past_due: "PAST_DUE",
    canceled: "CANCELED",
    unpaid: "UNPAID",
    trialing: "TRIALING",
    incomplete: "INCOMPLETE",
    incomplete_expired: "CANCELED",
  }
  return map[status] ?? "INCOMPLETE"
}
