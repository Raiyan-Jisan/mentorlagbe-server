import { Router } from "express";
import { ObjectId } from "mongodb";
import { getCollections } from "../config/db.js";
import { verifyToken } from "../middlewares/verifyToken.js";
import { cleanString, isValidHttpUrl, isValidObjectId } from "../utils/validators.js";

const router = Router();

const toIdQuery = (id) => (isValidObjectId(id) ? { _id: new ObjectId(id) } : { _id: id });

const formatUser = (user) => ({
  _id: user._id.toString(),
  name: user.name || "",
  email: user.email || "",
  image: user.image || "",
  role: user.role || "student",
  plan: user.plan || "free",
  phone: user.phone || "",
  bio: user.bio || "",
  createdAt: user.createdAt || null,
});

// Get the authenticated user's profile from MongoDB (authoritative role & plan)
router.get("/me", verifyToken, (req, res) => {
  res.json({ user: req.user });
});

// Update own profile (name, phone, bio, image only; never role, plan, or email)
router.patch("/me", verifyToken, async (req, res, next) => {
  try {
    const updates = {};

    if (req.body.name !== undefined) {
      const name = cleanString(req.body.name, 80);
      if (name.length < 2) {
        return res.status(400).json({ message: "Name must be at least 2 characters" });
      }
      updates.name = name;
    }

    if (req.body.phone !== undefined) {
      updates.phone = cleanString(req.body.phone, 30);
    }

    if (req.body.bio !== undefined) {
      updates.bio = cleanString(req.body.bio, 500);
    }

    if (req.body.image !== undefined) {
      const image = cleanString(req.body.image, 500);
      if (image && !isValidHttpUrl(image)) {
        return res.status(400).json({ message: "Profile image must be a valid http(s) URL" });
      }
      updates.image = image;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: "No valid profile fields provided" });
    }

    updates.updatedAt = new Date();

    const { users } = await getCollections();
    const filter = toIdQuery(req.user._id);
    await users.updateOne(filter, { $set: updates });
    const updatedUser = await users.findOne(filter);

    return res.json({
      message: "Profile updated",
      user: formatUser(updatedUser),
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
