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

// VERIFY ROUTE GOES ABOVE THIS LINE
export default router;