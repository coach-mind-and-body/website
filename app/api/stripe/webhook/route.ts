import { NextResponse } from "next/server";
import crypto from "crypto";
import Stripe from "stripe";
import { fireMetaPixelPurchase } from "@/server/metaCapi";
import { metaParamsFromStripeMetadata } from "@/server/metaParamBuilder";
import { ENV } from "@/server/_core/env";
import { getDb } from "@/server/db";
import { deposits, fpuOrders, fpuCoachingSessions, enrollments, coachingSessions, users, leads, subscribers, sequenceEnrollments } from "@/drizzle/schema";
import { eq, and } from "drizzle-orm";
import {
  sendOwnerEmail,
  sendReclaimWelcomeEmail,
  sendFpuWelcomeEmail,
  sendWelcomeAndSetPasswordEmail,
} from "@/server/notifications";
import { enrollUserInSequence } from "@/server/sequences";
import {
  applyContinuityCheckoutCompleted,
  applyContinuitySubscriptionChange,
  isContinuityCheckout,
} from "@/server/alumniContinuityWebhook";

async function firePurchaseFromSession(
  session: Stripe.Checkout.Session,
  params: {
    value: number;
    currency: string;
    content_name: string;
    content_category: string;
    customerEmail?: string | null;
    customerName?: string | null;
  }
) {
  const meta = metaParamsFromStripeMetadata(session.metadata ?? undefined);
  await fireMetaPixelPurchase({
    ...params,
    fbc: meta.fbc,
    fbp: meta.fbp,
    eventId: meta.eventId,
  });
}
function getStripe() {
  return new Stripe(ENV.stripeSecretKey, { apiVersion: "2026-02-25.clover" });
}

const RECLAIM_SESSION_LABELS = [
  "Discovery & Reset Foundation",
  "Food Noise & Mindset Mapping",
  "Hormones, Hunger & Habits",
  "Movement & Energy Reset",
  "Emotional Eating & Identity",
  "Integration & Your Life Forward",
];

export async function POST(req: Request) {
  const sig = req.headers.get('stripe-signature');
  if (!sig) return new NextResponse('Missing signature', { status: 400 });
  const bodyText = await req.text();
  let event: Stripe.Event;

  try {
        const stripe = getStripe();
        event = stripe.webhooks.constructEvent(
          bodyText,
          sig as string,
          ENV.stripeWebhookSecret
        );
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Unknown error";
        console.error("[Stripe Webhook] Signature verification failed:", message);
        return new NextResponse(`Webhook Error: ${message}`, { status: 400 });
      }

      // Handle test events — required for webhook verification in test mode
      if (event.id.startsWith("evt_test_")) {
        console.log("[Stripe Webhook] Test event detected, returning verification response");
        return NextResponse.json({ verified: true });
      }

      // Respond to Stripe *immediately* (200). This prevents retries and "trouble sending" alerts.
      // All business logic (DB, emails, Meta CAPI) runs asynchronously so slow operations don't
      // cause timeouts or 5xx responses to Stripe.
      const response = NextResponse.json({ received: true });

      processStripeEvent(event).catch((err) => {
        console.error("[Stripe Webhook] Async processing failed (webhook already ack'd):", err);
      });

      return response;
}

async function processStripeEvent(event: Stripe.Event) {
  console.log(`[Stripe Webhook] Event: ${event.type} | ID: ${event.id}`);

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const db = await getDb();
    if (db && session.id) {
      const product = session.metadata?.product;
      const clientPhone = session.customer_details?.phone ?? null;
      
      try {
        if (session.metadata?.product === "belly_reset") {
          const { confirmBellyResetCheckout } = await import("@/server/bellyReset");
          if (session.payment_status === "paid") {
            await confirmBellyResetCheckout(session);
          }
        } else if (isContinuityCheckout(session)) {
          const stripe = getStripe();
          await applyContinuityCheckoutCompleted(db, session, stripe);
          const amount = session.amount_total ?? 2900;
          const clientEmail = session.customer_details?.email ?? session.metadata?.customer_email ?? null;
          const clientName = session.customer_details?.name ?? session.metadata?.customer_name ?? null;
          if (amount > 0) {
            await firePurchaseFromSession(session, {
              value: amount,
              currency: session.currency?.toUpperCase() ?? "USD",
              content_name: "MBR App + Alumni Continuity Membership",
              content_category: "Membership",
              customerEmail: clientEmail,
              customerName: clientName,
            });
          }
        } else if (product === "fpu" || product === "fpu_coaching") {
          // FPU coaching add-on (or legacy FPU class enrollment)
          await db
            .update(fpuOrders)
            .set({
              status: "paid",
              stripePaymentIntentId: session.payment_intent as string ?? null,
            })
            .where(eq(fpuOrders.stripeSessionId, session.id));
          const isCoaching = product === "fpu_coaching";
          
          const clientName = session.customer_details?.name ?? session.metadata?.customer_name ?? "Someone";
          const clientEmail = session.customer_details?.email ?? session.metadata?.customer_email ?? "no email";

          // Fire Meta Conversions API Purchase event
          const amount = session.amount_total ?? (isCoaching ? 24900 : 0); // FPU coaching is $249
          if (amount > 0) {
            await firePurchaseFromSession(session, {
              value: amount,
              currency: session.currency?.toUpperCase() ?? "USD",
              content_name: isCoaching ? "FPU 1:1 Coaching Sessions" : "Financial Peace University",
              content_category: "Coaching Program",
              customerEmail: clientEmail !== "no email" ? clientEmail : null,
              customerName: clientName !== "Someone" ? clientName : null,
            });
          }
          // Send welcome email to client
          await sendFpuWelcomeEmail({
            clientEmail,
            clientName,
            includesCoaching: isCoaching,
          });
          // Create 3 coaching session records for tracking
          if (isCoaching) {
            // Find the fpuOrder id we just updated
            const [order] = await db
              .select({ id: fpuOrders.id })
              .from(fpuOrders)
              .where(eq(fpuOrders.stripeSessionId, session.id))
              .limit(1);
            if (order) {
              await db.insert(fpuCoachingSessions).values([
                { fpuOrderId: order.id, clientEmail, clientName, sessionNumber: 1 },
                { fpuOrderId: order.id, clientEmail, clientName, sessionNumber: 2 },
                { fpuOrderId: order.id, clientEmail, clientName, sessionNumber: 3 },
              ]);
              console.log(`[Stripe] Created 3 FPU coaching sessions for ${clientEmail}`);
            }
          }
          // Send detailed owner email — different content for coaching vs group class
          if (isCoaching) {
            const htmlBody = `
              <div style="font-family:'Nunito Sans',Arial,sans-serif;max-width:600px;margin:0 auto;background:#fff;">
                <div style="background:#c9a96e;padding:28px 40px;text-align:center;">
                  <h1 style="margin:0;color:white;font-size:22px;font-weight:700;">New FPU 1:1 Coaching Client! 🎉</h1>
                </div>
                <div style="padding:32px 40px;">
                  <p style="color:#4a4a4a;font-size:16px;">Hi Lee Anne! You have a new FPU 1:1 coaching client who just purchased 3 personal sessions:</p>
                  <div style="background:#f9f5f0;border-left:4px solid #c9a96e;padding:16px 20px;margin:20px 0;border-radius:0 8px 8px 0;">
                    <p style="margin:0 0 8px;font-size:18px;font-weight:700;color:#3a5a3a;">${clientName}</p>
                    <p style="margin:0;font-size:16px;color:#4a4a4a;"><strong>Email:</strong> <a href="mailto:${clientEmail}" style="color:#c9a96e;">${clientEmail}</a></p>
                    <p style="margin:8px 0 0;font-size:14px;color:#6a6a6a;">Purchased: 3 x 50-min 1:1 coaching sessions ($249)</p>
                  </div>
                  <div style="background:#f4f8f4;border:1px solid #c8dcc8;border-radius:10px;padding:20px 24px;margin:20px 0;">
                    <p style="margin:0 0 10px;font-size:15px;font-weight:700;color:#3a5a3a;">Next Step: They'll book their sessions directly with you</p>
                    <p style="margin:0;font-size:14px;color:#4a4a4a;">A welcome email has already been sent to <strong>${clientEmail}</strong> with your booking link so they can schedule their first 1:1 coaching session at their convenience.</p>
                    <p style="margin:12px 0 0;font-size:14px;color:#4a4a4a;">You can also reach out directly to welcome them personally: <a href="mailto:${clientEmail}" style="color:#c9a96e;font-weight:600;">${clientEmail}</a></p>
                  </div>
                  <hr style="border:none;border-top:1px solid #e8e0d8;margin:28px 0;" />
                  <p style="color:#8a9a8a;font-size:13px;text-align:center;">Mind &amp; Body Reset &middot; <a href="https://mindandbodyresetcoach.com" style="color:#c9a96e;">mindandbodyresetcoach.com</a></p>
                </div>
              </div>
            `;
            const textBody = `New FPU 1:1 Coaching Client!\n\nName: ${clientName}\nEmail: ${clientEmail}\nPurchased: 3 x 50-min 1:1 coaching sessions ($249)\n\nA welcome email has been sent to ${clientEmail} with your booking link. They'll schedule their first session directly. You can also reach out personally to welcome them!`;
            await sendOwnerEmail({
              subject: `New FPU 1:1 Coaching Client: ${clientName} — $249`,
              htmlBody,
              textBody,
            });
          } else {
            // Regular FPU group class — remind Lee Anne to add client to Tuesday recurring event
            const fpuGroupHtml = `
              <div style="font-family:'Nunito Sans',Arial,sans-serif;max-width:600px;margin:0 auto;background:#fff;">
                <div style="background:#c9a96e;padding:28px 40px;text-align:center;">
                  <h1 style="margin:0;color:white;font-size:22px;font-weight:700;">New FPU Group Enrollment! 🎉</h1>
                </div>
                <div style="padding:32px 40px;">
                  <p style="color:#4a4a4a;font-size:16px;">Hi Lee Anne! You have a new Financial Peace University student:</p>
                  <div style="background:#f9f5f0;border-left:4px solid #c9a96e;padding:16px 20px;margin:20px 0;border-radius:0 8px 8px 0;">
                    <p style="margin:0 0 8px;font-size:18px;font-weight:700;color:#3a5a3a;">${clientName}</p>
                    <p style="margin:0;font-size:16px;color:#4a4a4a;"><strong>Email:</strong> <a href="mailto:${clientEmail}" style="color:#c9a96e;">${clientEmail}</a></p>
                    <p style="margin:8px 0 0;font-size:14px;color:#6a6a6a;">Enrolled in: Financial Peace University Group Class</p>
                  </div>
                  <div style="background:#f4f8f4;border:1px solid #c8dcc8;border-radius:10px;padding:20px 24px;margin:20px 0;">
                    <p style="margin:0 0 10px;font-size:15px;font-weight:700;color:#3a5a3a;">Action Required: Add to Tuesday Class</p>
                    <ol style="margin:0;padding-left:20px;color:#4a4a4a;font-size:14px;line-height:1.9;">
                      <li>Open your <strong>Google Calendar</strong> and find the recurring Tuesday FPU class event.</li>
                      <li>Click the event and select <strong>Edit this and following events</strong>.</li>
                      <li>In the <strong>Guests</strong> field, add: <strong>${clientEmail}</strong></li>
                      <li>Save — Google Calendar will send them the invite automatically.</li>
                    </ol>
                  </div>
                  <p style="color:#4a4a4a;font-size:14px;">A welcome email has already been sent to ${clientEmail} with class details.</p>
                  <hr style="border:none;border-top:1px solid #e8e0d8;margin:28px 0;" />
                  <p style="color:#8a9a8a;font-size:13px;text-align:center;">Mind &amp; Body Reset &middot; <a href="https://mindandbodyresetcoach.com" style="color:#c9a96e;">mindandbodyresetcoach.com</a></p>
                </div>
              </div>
            `;
            const fpuGroupText = `New FPU Group Enrollment!\n\nName: ${clientName}\nEmail: ${clientEmail}\n\nAction Required: Add ${clientEmail} to your recurring Tuesday FPU Google Calendar event (Edit this and following events, then add their email to Guests and save).\n\nA welcome email has been sent to the client.`;
            await sendOwnerEmail({
              subject: `New FPU Student: ${clientName} — Add to Tuesday Class`,
              htmlBody: fpuGroupHtml,
              textBody: fpuGroupText,
            });
          }
        } else if (session.metadata?.plan === "balance") {
          // RECLAIM balance payment (remaining $397)
          const userId = session.metadata?.user_id ? parseInt(session.metadata.user_id) : null;
          const enrollmentId = session.metadata?.enrollment_id ? parseInt(session.metadata.enrollment_id) : null;
          if (userId && enrollmentId) {
            await db
              .update(enrollments)
              .set({
                balancePaid: true,
                status: "active",
              })
              .where(eq(enrollments.id, enrollmentId));
            console.log(`[Stripe] Balance paid for enrollment ${enrollmentId}`);
            
            // Fire Meta Conversions API Purchase event for balance payment
            const balanceEmail = session.customer_details?.email ?? session.metadata?.customer_email ?? null;
            const balanceName = session.customer_details?.name ?? session.metadata?.customer_name ?? null;
            const amount = session.amount_total ?? 39700; // $397 balance
            if (amount > 0) {
              await firePurchaseFromSession(session, {
                value: amount,
                currency: session.currency?.toUpperCase() ?? "USD",
                content_name: "6 Habits in 6 Weeks Program - Balance Payment",
                content_category: "Coaching Program",
                customerEmail: balanceEmail,
                customerName: balanceName,
              });
            }
            await sendOwnerEmail({
              subject: "6 Habits Balance Payment Received — $397",
              htmlBody: `
                <div style="font-family:'Nunito Sans',Arial,sans-serif;max-width:600px;margin:0 auto;background:#fff;">
                  <div style="background:#c9a96e;padding:28px 40px;text-align:center;">
                    <h1 style="margin:0;color:white;font-size:22px;font-weight:700;">6 Habits Balance Paid! 🎉</h1>
                  </div>
                  <div style="padding:32px 40px;">
                    <p style="color:#4a4a4a;font-size:16px;">Hi Lee Anne! A client has paid their $397 6 Habits balance.</p>
                    <div style="background:#f9f5f0;border-left:4px solid #c9a96e;padding:16px 20px;margin:20px 0;border-radius:0 8px 8px 0;">
                      <p style="margin:0;font-size:16px;color:#4a4a4a;"><strong>User ID:</strong> ${userId}</p>
                      <p style="margin:8px 0 0;font-size:14px;color:#6a6a6a;">Enrollment ID: ${enrollmentId} — Balance: $397 paid in full</p>
                    </div>
                    <hr style="border:none;border-top:1px solid #e8e0d8;margin:28px 0;" />
                    <p style="color:#8a9a8a;font-size:13px;text-align:center;">Mind &amp; Body Reset — mindandbodyresetcoach.com</p>
                  </div>
                </div>
              `,
              textBody: `6 Habits Balance Paid!\n\nUser ID: ${userId}\nEnrollment ID: ${enrollmentId}\nAmount: $397 balance paid in full.`,
            });
          }
        } else {
          // 6 Habits in 6 Weeks deposit or full payment
          const clientName = session.customer_details?.name ?? session.metadata?.customer_name ?? "Unknown";
          const clientEmail = (session.customer_details?.email ?? session.metadata?.customer_email ?? "").toLowerCase().trim();
          const plan = session.metadata?.plan ?? "deposit";
          const paymentIntentId = session.payment_intent as string ?? null;
          
          // Fire Meta Conversions API Purchase event
          const reclaimAmount = session.amount_total ?? (plan === "full" ? 120000 : 20000);
          if (reclaimAmount > 0) {
            await firePurchaseFromSession(session, {
              value: reclaimAmount,
              currency: session.currency?.toUpperCase() ?? "USD",
              content_name: plan === "full" ? "6 Habits in 6 Weeks Program - Full Payment" : "6 Habits in 6 Weeks Program - Deposit",
              content_category: "Coaching Program",
              customerEmail: clientEmail || null,
              customerName: clientName !== "Unknown" ? clientName : null,
            });
          }

          // 1. Update the deposit record
          await db
            .update(deposits)
            .set({
              status: "paid",
              stripePaymentIntentId: paymentIntentId,
              clientName,
              clientEmail,
            })
            .where(eq(deposits.stripeSessionId, session.id));

          // 2. Resolve or create portal user (most buyers pay as guests from the invite LP)
          let userId: number | null = null;
          let createdNewUser = false;
          let passwordResetToken = "";

          if (!userId && session.metadata?.user_id) {
            const metaId = parseInt(session.metadata.user_id, 10);
            if (!Number.isNaN(metaId)) userId = metaId;
          }

          if (!userId && clientEmail) {
            const userRows = await db
              .select({ id: users.id })
              .from(users)
              .where(eq(users.email, clientEmail))
              .limit(1);
            if (userRows[0]) {
              userId = userRows[0].id;
            }
          }

          if (!userId && clientEmail) {
            passwordResetToken = crypto.randomBytes(32).toString("hex");
            const expiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
            const displayName =
              clientName && clientName !== "Unknown"
                ? clientName
                : clientEmail.split("@")[0];
            try {
              const [newUser] = await db
                .insert(users)
                .values({
                  openId: `email:${clientEmail}`,
                  name: displayName,
                  email: clientEmail,
                  phone: clientPhone,
                  loginMethod: "email",
                  emailVerified: true, // verified via Stripe payment email
                  role: "user",
                  passwordResetToken,
                  passwordResetExpiry: expiry,
                  lastSignedIn: new Date(),
                })
                .$returningId();
              if (newUser) {
                userId = newUser.id;
                createdNewUser = true;
                console.log(
                  `[Stripe] Created portal user ${userId} for RECLAIM buyer ${clientEmail}`
                );
              }
            } catch (createErr) {
              // Race: user may have been created between select and insert
              console.error("[Stripe] User create failed, re-lookup:", createErr);
              const again = await db
                .select({ id: users.id })
                .from(users)
                .where(eq(users.email, clientEmail))
                .limit(1);
              if (again[0]) userId = again[0].id;
            }
          }

          // Save phone (Stripe phone_number_collection) on existing users
          if (userId && clientPhone) {
            await db.update(users).set({ phone: clientPhone }).where(eq(users.id, userId));
          }

          // 3. Create or update RECLAIM enrollment + 6 session slots
          if (userId) {
            const existingEnrollment = await db
              .select({ id: enrollments.id })
              .from(enrollments)
              .where(and(eq(enrollments.userId, userId), eq(enrollments.program, "reclaim")))
              .limit(1);

            if (!existingEnrollment[0]) {
              const isFullPayment = plan === "full";
              const [newEnrollment] = await db
                .insert(enrollments)
                .values({
                  userId,
                  program: "reclaim",
                  stripePaymentIntentId: paymentIntentId,
                  paymentType: isFullPayment ? "full" : "deposit",
                  depositPaid: true,
                  balancePaid: isFullPayment,
                  status: "active",
                })
                .$returningId();

              if (newEnrollment) {
                const sessionValues = RECLAIM_SESSION_LABELS.map((_, idx) => ({
                  enrollmentId: newEnrollment.id,
                  userId,
                  sessionNumber: idx + 1,
                  status: "not_scheduled" as const,
                }));
                await db.insert(coachingSessions).values(sessionValues);
                console.log(
                  `[Stripe] Created enrollment ${newEnrollment.id} + 6 coaching sessions for user ${userId} (${clientEmail})`
                );

                if (clientEmail) {
                  await enrollUserInSequence(clientEmail, clientName, "reclaim_6_week");
                }
              }
            } else {
              await db
                .update(enrollments)
                .set({
                  depositPaid: true,
                  balancePaid: plan === "full",
                  status: "active",
                  stripePaymentIntentId: paymentIntentId,
                })
                .where(and(eq(enrollments.userId, userId), eq(enrollments.program, "reclaim")));
              console.log(`[Stripe] Updated existing enrollment for user ${userId}`);
            }
          } else {
            console.error(
              `[Stripe] CRITICAL: RECLAIM paid but no userId could be resolved for ${clientEmail}`
            );
          }

          // 4. Automated Funnel Progression
          try {
            if (clientEmail) {
              // Update CRM leads status to enrolled
              await db.update(leads)
                .set({ status: "enrolled" })
                .where(eq(leads.email, clientEmail));
              
              // Look up subscriber to cancel snack_hack sequence
              const [subscriber] = await db.select({ id: subscribers.id, segments: subscribers.segments })
                .from(subscribers)
                .where(eq(subscribers.email, clientEmail))
                .limit(1);
                
              if (subscriber) {
                await db.update(sequenceEnrollments)
                  .set({ status: "cancelled" })
                  .where(
                    and(
                      eq(sequenceEnrollments.subscriberId, subscriber.id),
                      eq(sequenceEnrollments.sequenceId, "snack_hack_nurture")
                    )
                  );
                  
                // Also remove "leadgen_snack_hack" from segments if it's there
                if (subscriber.segments) {
                   try {
                     const parsed = JSON.parse(subscriber.segments);
                     if (Array.isArray(parsed) && parsed.includes("leadgen_snack_hack")) {
                       const newSegments = parsed.filter((s: string) => s !== "leadgen_snack_hack");
                       await db.update(subscribers)
                         .set({ segments: JSON.stringify(newSegments) })
                         .where(eq(subscribers.id, subscriber.id));
                     }
                   } catch (e) {}
                }
              }
            }
          } catch (err) {
            console.error("[Stripe Webhook] Failed automated funnel progression:", err);
          }

          // Welcome email: portal + book session 1
          if (clientEmail) {
            await sendReclaimWelcomeEmail({
              clientEmail,
              clientName,
              isPaidInFull: plan === "full",
            });
            // New buyers: password set link so they can open the portal without guessing
            if (createdNewUser && passwordResetToken) {
              await sendWelcomeAndSetPasswordEmail({
                clientEmail,
                clientName: clientName !== "Unknown" ? clientName : clientEmail,
                resetToken: passwordResetToken,
              });
            }
          }

          await sendOwnerEmail({
            subject: plan === "full" ? `New 6 Habits Client (Full Payment): ${clientName}` : `New 6 Habits Deposit: ${clientName} — $200`,
            htmlBody: `
              <div style="font-family:'Nunito Sans',Arial,sans-serif;max-width:600px;margin:0 auto;background:#fff;">
                <div style="background:#c9a96e;padding:28px 40px;text-align:center;">
                  <h1 style="margin:0;color:white;font-size:22px;font-weight:700;">${plan === "full" ? "New 6 Habits Full Payment! 🎉" : "New 6 Habits Deposit Received!"}</h1>
                </div>
                <div style="padding:32px 40px;">
                  <p style="color:#4a4a4a;font-size:16px;">Hi Lee Anne! You have a new 6 Habits in 6 Weeks client:</p>
                  <div style="background:#f9f5f0;border-left:4px solid #c9a96e;padding:16px 20px;margin:20px 0;border-radius:0 8px 8px 0;">
                    <p style="margin:0 0 8px;font-size:18px;font-weight:700;color:#3a5a3a;">${clientName}</p>
                    <p style="margin:0;font-size:16px;color:#4a4a4a;"><strong>Email:</strong> <a href="mailto:${clientEmail}" style="color:#c9a96e;">${clientEmail}</a></p>
                    ${clientPhone ? `<p style="margin:8px 0 0;font-size:16px;color:#4a4a4a;"><strong>Phone:</strong> <a href="tel:${clientPhone}" style="color:#c9a96e;">${clientPhone}</a></p>` : ""}
                    <p style="margin:8px 0 0;font-size:14px;color:#6a6a6a;">${plan === "full" ? `Paid in full: $${((session.amount_total ?? 120000) / 100).toLocaleString("en-US")}` : "Deposit paid: $200"}</p>
                    <p style="margin:8px 0 0;font-size:14px;color:#6a6a6a;">${userId ? `✅ Portal user #${userId} + enrollment created` : "⚠️ Could not create enrollment — check logs"}</p>
                  </div>
                  <hr style="border:none;border-top:1px solid #e8e0d8;margin:28px 0;" />
                  <p style="color:#8a9a8a;font-size:13px;text-align:center;">Mind &amp; Body Reset — mindandbodyresetcoach.com</p>
                </div>
              </div>
            `,
            textBody: `New 6 Habits Client!\n\nName: ${clientName}\nEmail: ${clientEmail}\nPhone: ${clientPhone ?? "n/a"}\nPayment: ${plan === "full" ? `Full $${((session.amount_total ?? 120000) / 100).toLocaleString("en-US")}` : "$200 deposit"}\n${userId ? `Enrollment created (user ${userId}).` : "WARNING: enrollment not created."}`,
          });
          if (session.metadata?.kickstart === "1" && session.metadata?.kickstart_token) {
            const { consumeKickstartLink } = await import("@/server/bellyReset");
            await consumeKickstartLink({
              token: session.metadata.kickstart_token,
              email: clientEmail,
            });
          }
        }
      } catch (dbErr) {
        console.error("[Stripe Webhook] DB update failed:", dbErr);
      }
    }
  }

  if (event.type === "checkout.session.async_payment_succeeded") {
    const session = event.data.object as Stripe.Checkout.Session;
    if (session.metadata?.product === "belly_reset" && session.payment_status === "paid") {
      try {
        const { confirmBellyResetCheckout } = await import("@/server/bellyReset");
        await confirmBellyResetCheckout(session);
      } catch (err) {
        console.error("[Stripe Webhook] Belly Reset async payment enrollment failed:", err);
      }
    }
  }

  if (
    event.type === "customer.subscription.updated" ||
    event.type === "customer.subscription.deleted"
  ) {
    const subscription = event.data.object as Stripe.Subscription;
    const db = await getDb();
    if (db) {
      try {
        await applyContinuitySubscriptionChange(db, subscription);
      } catch (err) {
        console.error("[Stripe Webhook] Alumni Continuity subscription update failed:", err);
      }
    }
  }

  if (event.type === "checkout.session.expired") {
    const session = event.data.object as Stripe.Checkout.Session;
    const db = await getDb();
    if (db && session.id) {
      const product = session.metadata?.product;
      if (product === "fpu" || product === "fpu_coaching") {
        await db
          .update(fpuOrders)
          .set({ status: "failed" })
          .where(eq(fpuOrders.stripeSessionId, session.id));
      } else {
        await db
          .update(deposits)
          .set({ status: "failed" })
          .where(eq(deposits.stripeSessionId, session.id));
      }
    }
  }
}

