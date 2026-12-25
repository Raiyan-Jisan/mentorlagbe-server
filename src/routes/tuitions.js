import { Router } from "express";
import { ObjectId } from "mongodb";
import { getCollections } from "../config/db.js";
import { verifyToken } from "../middlewares/verifyToken.js";
import { verifyTutor } from "../middlewares/verifyRole.js";
import {
  cleanString,
  escapeRegex,
  isValidObjectId,
} from "../utils/validators.js";
import {
  CLASS_LEVELS,
  TUITION_MODES,
  TUITION_SUBJECTS,
  validateTuitionPayload,
} from "../utils/tuitionValidation.js";

const router = Router();
const FREE_TUTOR_POST_LIMIT = 2;

const serializeTuition = (doc, tutorMeta = null) => ({
  _id: doc._id.toString(),
  title: doc.title,
  subject: doc.subject,
  classLevel: doc.classLevel,
  mode: doc.mode,
  location: doc.location,
  monthlyFee: doc.monthlyFee,
  daysPerWeek: doc.daysPerWeek,
  bannerImage: doc.bannerImage,
  description: doc.description,
  tutorName: tutorMeta?.name || doc.tutorName || "",
  tutorEmail: doc.tutorEmail,
  tutorImage: tutorMeta?.image || doc.tutorImage || "",
  tutorPlan: tutorMeta?.plan || "free",
  approvalStatus: doc.approvalStatus,
  isActive: doc.isActive !== false,
  createdAt: doc.createdAt || null,
  updatedAt: doc.updatedAt || null,
});

async function buildTutorMap(usersCollection, emails) {
  const uniqueEmails = [...new Set(emails.filter(Boolean))];
  if (uniqueEmails.length === 0) return new Map();

  const docs = await usersCollection
    .find(
      { email: { $in: uniqueEmails } },
      { projection: { name: 1, email: 1, image: 1, plan: 1, bio: 1 } },
    )
    .toArray();

  return new Map(docs.map((u) => [u.email, u]));
}

// Public filter metadata for dropdowns
router.get("/filters", async (req, res, next) => {
  try {
    const { tuitions } = await getCollections();
    const baseQuery = { approvalStatus: "approved", isActive: true };

    const [dbSubjects, dbLevels] = await Promise.all([
      tuitions
        .aggregate([
          { $match: baseQuery },
          { $group: { _id: "$subject" } },
        ])
        .toArray()
        .then((rows) => rows.map((r) => r._id)),
      tuitions
        .aggregate([
          { $match: baseQuery },
          { $group: { _id: "$classLevel" } },
        ])
        .toArray()
        .then((rows) => rows.map((r) => r._id)),
    ]);

    const subjects = [...new Set([...TUITION_SUBJECTS, ...dbSubjects.filter(Boolean)])];
    const classLevels = [...new Set([...CLASS_LEVELS, ...dbLevels.filter(Boolean)])];

    return res.json({
      subjects,
      classLevels,
      modes: TUITION_MODES,
    });
  } catch (error) {
    return next(error);
  }
});

// Tutor: list own tuitions (all statuses) — declared BEFORE /:id
router.get("/mine", verifyToken, verifyTutor, async (req, res, next) => {
  try {
    const { tuitions, applications } = await getCollections();
    const docs = await tuitions
      .find({ tutorEmail: req.user.email })
      .sort({ createdAt: -1 })
      .toArray();

    const ids = docs.map((d) => d._id.toString());
    const counts =
      ids.length > 0
        ? await applications
            .aggregate([
              { $match: { tuitionId: { $in: ids } } },
              { $group: { _id: "$tuitionId", count: { $sum: 1 } } },
            ])
            .toArray()
        : [];
    const countMap = new Map(counts.map((c) => [c._id, c.count]));

    return res.json({
      tuitions: docs.map((doc) => ({
        ...serializeTuition(doc, req.user),
        applicantCount: countMap.get(doc._id.toString()) || 0,
      })),
      limit: req.user.plan === "pro" ? null : FREE_TUTOR_POST_LIMIT,
      used: docs.length,
    });
  } catch (error) {
    return next(error);
  }
});

// Public: search, filter, sort, and paginate approved & active tuitions
router.get("/", async (req, res, next) => {
  try {
    const { tuitions, users } = await getCollections();

    const search = cleanString(req.query.search, 100);
    const subject = cleanString(req.query.subject, 60);
    const classLevel = cleanString(req.query.classLevel, 50);
    const mode = cleanString(req.query.mode, 20);
    const sortParam = cleanString(req.query.sort, 20) || "newest";

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 9));
    const skip = (page - 1) * limit;

    const query = {
      approvalStatus: "approved",
      isActive: true,
    };

    if (search) {
      const rx = { $regex: escapeRegex(search), $options: "i" };
      query.$or = [{ title: rx }, { subject: rx }];
    }
    if (subject && subject !== "All") {
      query.subject = subject;
    }
    if (classLevel && classLevel !== "All") {
      query.classLevel = classLevel;
    }
    if (mode && mode !== "All" && TUITION_MODES.includes(mode)) {
      query.mode = mode;
    }

    let sortSpec = { createdAt: -1 };
    if (sortParam === "fee_asc") sortSpec = { monthlyFee: 1, createdAt: -1 };
    if (sortParam === "fee_desc") sortSpec = { monthlyFee: -1, createdAt: -1 };

    const [total, docs] = await Promise.all([
      tuitions.countDocuments(query),
      tuitions.find(query).sort(sortSpec).skip(skip).limit(limit).toArray(),
    ]);

    const tutorMap = await buildTutorMap(
      users,
      docs.map((d) => d.tutorEmail),
    );

    const totalPages = Math.max(1, Math.ceil(total / limit));

    return res.json({
      tuitions: docs.map((doc) => serializeTuition(doc, tutorMap.get(doc.tutorEmail))),
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    });
  } catch (error) {
    return next(error);
  }
});

// Public: single tuition details (approved & active only)
router.get("/:id", async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid tuition ID" });
    }

    const { tuitions, users, applications } = await getCollections();
    const doc = await tuitions.findOne({ _id: new ObjectId(id) });

    if (!doc) {
      return res.status(404).json({ message: "Tuition not found" });
    }

    if (doc.approvalStatus !== "approved" || doc.isActive === false) {
      return res.status(404).json({ message: "Tuition is not currently available" });
    }

    const [tutorDoc, applicantCount] = await Promise.all([
      users.findOne(
        { email: doc.tutorEmail },
        { projection: { name: 1, email: 1, image: 1, bio: 1, plan: 1, createdAt: 1 } },
      ),
      applications.countDocuments({ tuitionId: id }),
    ]);

    return res.json({
      tuition: {
        ...serializeTuition(doc, tutorDoc),
        applicantCount,
      },
      tutor: tutorDoc
        ? {
            name: tutorDoc.name || doc.tutorName || "",
            email: tutorDoc.email || doc.tutorEmail,
            image: tutorDoc.image || "",
            bio: tutorDoc.bio || "",
            plan: tutorDoc.plan || "free",
            createdAt: tutorDoc.createdAt || null,
          }
        : {
            name: doc.tutorName || "",
            email: doc.tutorEmail,
            image: "",
            bio: "",
            plan: "free",
            createdAt: null,
          },
    });
  } catch (error) {
    return next(error);
  }
});

// Tutor: create tuition (free tutors capped at 2 posts server-side)
router.post("/", verifyToken, verifyTutor, async (req, res, next) => {
  try {
    const { tuitions } = await getCollections();

    if (req.user.plan !== "pro") {
      const existingCount = await tuitions.countDocuments({
        tutorEmail: req.user.email,
      });
      if (existingCount >= FREE_TUTOR_POST_LIMIT) {
        return res.status(403).json({
          message: `Free plan tutors can post up to ${FREE_TUTOR_POST_LIMIT} tuitions. Upgrade to Pro for unlimited posts.`,
          code: "FREE_LIMIT_REACHED",
        });
      }
    }

    const { error, data } = validateTuitionPayload(req.body, { partial: false });
    if (error) {
      return res.status(400).json({ message: error });
    }

    const now = new Date();
    const newDoc = {
      ...data,
      tutorName: req.user.name,
      tutorEmail: req.user.email,
      approvalStatus: "pending",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };

    const result = await tuitions.insertOne(newDoc);
    return res.status(201).json({
      message: "Tuition submitted for admin approval",
      tuition: serializeTuition({ ...newDoc, _id: result.insertedId }, req.user),
    });
  } catch (error) {
    return next(error);
  }
});

// Tutor: update own tuition (ownership enforced; cannot change approvalStatus)
router.patch("/:id", verifyToken, verifyTutor, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid tuition ID" });
    }

    const { tuitions } = await getCollections();
    const existing = await tuitions.findOne({ _id: new ObjectId(id) });
    if (!existing) {
      return res.status(404).json({ message: "Tuition not found" });
    }
    if (existing.tutorEmail !== req.user.email) {
      return res.status(403).json({ message: "You can only edit your own tuitions" });
    }

    const { error, data } = validateTuitionPayload(req.body, { partial: true });
    if (error) {
      return res.status(400).json({ message: error });
    }
    if (Object.keys(data).length === 0) {
      return res.status(400).json({ message: "No valid fields provided to update" });
    }

    data.updatedAt = new Date();
    await tuitions.updateOne({ _id: existing._id }, { $set: data });
    const updated = await tuitions.findOne({ _id: existing._id });

    return res.json({
      message: "Tuition updated",
      tuition: serializeTuition(updated, req.user),
    });
  } catch (error) {
    return next(error);
  }
});

// Tutor: toggle own tuition active / closed status
router.patch("/:id/toggle", verifyToken, verifyTutor, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid tuition ID" });
    }

    const { tuitions } = await getCollections();
    const existing = await tuitions.findOne({ _id: new ObjectId(id) });
    if (!existing) {
      return res.status(404).json({ message: "Tuition not found" });
    }
    if (existing.tutorEmail !== req.user.email) {
      return res.status(403).json({ message: "You can only update your own tuitions" });
    }

    const nextIsActive = !(existing.isActive !== false);
    const updatedAt = new Date();
    await tuitions.updateOne(
      { _id: existing._id },
      { $set: { isActive: nextIsActive, updatedAt } },
    );

    return res.json({
      message: nextIsActive ? "Tuition marked active" : "Tuition closed",
      tuition: serializeTuition(
        { ...existing, isActive: nextIsActive, updatedAt },
        req.user,
      ),
    });
  } catch (error) {
    return next(error);
  }
});

// Tutor: delete own tuition and its linked applications
router.delete("/:id", verifyToken, verifyTutor, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid tuition ID" });
    }

    const { tuitions, applications } = await getCollections();
    const existing = await tuitions.findOne({ _id: new ObjectId(id) });
    if (!existing) {
      return res.status(404).json({ message: "Tuition not found" });
    }
    if (existing.tutorEmail !== req.user.email) {
      return res.status(403).json({ message: "You can only delete your own tuitions" });
    }

    await Promise.all([
      tuitions.deleteOne({ _id: existing._id }),
      applications.deleteMany({ tuitionId: id }),
    ]);

    return res.json({ message: "Tuition deleted" });
  } catch (error) {
    return next(error);
  }
});

export default router;
