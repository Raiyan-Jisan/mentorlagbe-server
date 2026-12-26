import { Router } from "express";
import { ObjectId } from "mongodb";
import Stripe from "stripe";
import { getCollections } from "../config/db.js";
import { env } from "../config/env.js";
import { verifyToken } from "../middlewares/verifyToken.js";
import { verifyRoles } from "../middlewares/verifyRole.js";
import { cleanString, isValidObjectId } from "../utils/validators.js";

const router = Router();

// The plan and price are always chosen from the user's role in MongoDB
const PLAN_BY_ROLE = {
  tutor: { name: "Pro Tutor", priceId: () => env.stripePriceTutor },
  student: { name: "Pro Student", priceId: () => env.stripePriceStudent },
};

let stripeClient = null;
const getStripe = () => {
  if (!env.stripeSecretKey) {
    const error = new Error("Stripe is not configured");
    error.statusCode = 503;
    throw error;
  }
  if (!stripeClient) stripeClient = new Stripe(env.stripeSecretKey);
  return stripeClient;
};

const toIdQuery = (id) =>
  isValidObjectId(id) ? { _id: new ObjectId(id) } : { _id: id };

// Create a Stripe Checkout Session (one-time payment) for the signed-in user
router.post(
  "/create-checkout-session",
  verifyToken,
  verifyRoles("student", "tutor"),
  async (req, res, next) => {
    try {
      const plan = PLAN_BY_ROLE[req.user.role];
      const priceId = plan.priceId();

      if (!priceId) {
        return res.status(503).json({ message: "This plan is not available yet" });
      }
      if (req.user.plan === "pro") {
        return res.status(409).json({ message: "You are already on the Pro plan" });
      }

      const session = await getStripe().checkout.sessions.create({
        mode: "payment",
        line_items: [{ price: priceId, quantity: 1 }],
        customer_email: req.user.email,
        client_reference_id: req.user._id,
        metadata: { userId: req.user._id, role: req.user.role },
        success_url: `${env.clientUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${env.clientUrl}/payment/cancel`,
      });

      return res.json({ url: session.url });
    } catch (error) {
      return next(error);
    }
  },
);
// Verify the payment directly with Stripe, then activate Pro. Safe to call repeatedly.
router.post(
  "/verify",
  verifyToken,
  verifyRoles("student", "tutor"),
  async (req, res, next) => {
    try {
      const sessionId = cleanString(req.body?.sessionId, 200);
      if (!sessionId.startsWith("cs_")) {
        return res.status(400).json({ message: "Invalid payment session" });
      }

      const plan = PLAN_BY_ROLE[req.user.role];
      const expectedPriceId = plan.priceId();

      let session;
      try {
        session = await getStripe().checkout.sessions.retrieve(sessionId, {
          expand: ["line_items"],
        });
      } catch (error) {
        if (error?.code === "resource_missing") {
          return res.status(404).json({ message: "Payment session not found" });
        }
        throw error;
      }

      // The session must belong to the signed-in user
      if (session.metadata?.userId !== req.user._id) {
        return res.status(403).json({ message: "This payment does not belong to your account" });
      }
      if (session.mode !== "payment" || session.payment_status !== "paid") {
        return res.status(402).json({ message: "Payment has not been completed" });
      }

      // Plan, quantity and amount must match what Stripe really charged
      const item = session.line_items?.data?.[0];
      if (!item || item.quantity !== 1 || item.price?.id !== expectedPriceId) {
        return res.status(400).json({ message: "Payment does not match the expected plan" });
      }
      if (session.amount_total !== item.price.unit_amount) {
        return res.status(400).json({ message: "Payment amount does not match the plan price" });
      }

      const { users, payments } = await getCollections();

      const paymentIntentId =
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.payment_intent?.id;

      // A unique index on stripeSessionId prevents duplicate records
      let alreadyProcessed = false;
      try {
        await payments.insertOne({
          userId: req.user._id,
          userEmail: req.user.email,
          userName: req.user.name,
          userRole: req.user.role,
          planName: plan.name,
          priceId: expectedPriceId,
          amount: session.amount_total / 100,
          currency: session.currency,
          transactionId: paymentIntentId || session.id,
          stripeSessionId: session.id,
          paymentStatus: "paid",
          paidAt: new Date(),
          createdAt: new Date(),
        });
      } catch (error) {
        if (error?.code === 11000) {
          alreadyProcessed = true;
        } else {
          throw error;
        }
      }

      // Repeating this update is harmless, so a retry also fixes a half-finished first attempt
      await users.updateOne(
        { ...toIdQuery(req.user._id), plan: { $ne: "pro" } },
        { $set: { plan: "pro", proSince: new Date(), updatedAt: new Date() } },
      );

      return res.json({
        message: "Payment verified. Your Pro plan is now active.",
        plan: "pro",
        alreadyProcessed,
      });
    } catch (error) {
      return next(error);
    }
  },
);
// VERIFY ROUTE GOES ABOVE THIS LINE
export default router;