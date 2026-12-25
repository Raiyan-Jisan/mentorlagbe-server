import { Router } from "express";
import { ObjectId } from "mongodb";
import { getCollections } from "../config/db.js";
import { verifyToken } from "../middlewares/verifyToken.js";
import { verifyStudent, verifyTutor } from "../middlewares/verifyRole.js";
import { cleanString, isValidObjectId } from "../utils/validators.js";

const router = Router();

const ALLOWED_DECISIONS = new Set(["accepted", "rejected"]);

const serializeApplication = (doc, extra = {}) => ({
  _id: doc._id.toString(),
  tuitionId: doc.tuitionId,
  tuitionTitle: doc.tuitionTitle,
  subject: doc.subject,
  monthlyFee: doc.monthlyFee,
  tutorEmail: doc.tutorEmail,
  tutorName: extra.tutorName || doc.tutorName || "",
  studentName: doc.studentName,
  studentEmail: doc.studentEmail,
  studentPhone: doc.studentPhone,
  preferredSchedule: doc.preferredSchedule,
  studentNote: doc.studentNote || "",
  studentPlan: extra.studentPlan || "free",
  studentImage: extra.studentImage || "",
  status: doc.status || "pending",
  appliedAt: doc.appliedAt || null,
  updatedAt: doc.updatedAt || null,
});

// Student: check whether they already applied to a given tuition
router.get("/check/:tuitionId", verifyToken, verifyStudent, async (req, res, next) => {
  try {
    const { tuitionId } = req.params;
    if (!isValidObjectId(tuitionId)) {
      return res.status(400).json({ message: "Invalid tuition ID" });
    }

    const { applications } = await getCollections();
    const existing = await applications.findOne({
      tuitionId,
      studentEmail: req.user.email,
    });

    return res.json({
      applied: Boolean(existing),
      application: existing ? serializeApplication(existing) : null,
    });
  } catch (error) {
    return next(error);
  }
});

// Student: submit an application for an approved & active tuition
router.post("/", verifyToken, verifyStudent, async (req, res, next) => {
  try {
    const tuitionId = cleanString(req.body.tuitionId, 40);
    const studentPhone = cleanString(req.body.studentPhone, 30);
    const preferredSchedule = cleanString(req.body.preferredSchedule, 140);
    const studentNote = cleanString(req.body.studentNote, 800);

    if (!isValidObjectId(tuitionId)) {
      return res.status(400).json({ message: "Invalid tuition ID" });
    }
    if (studentPhone.length < 6) {
      return res.status(400).json({ message: "Please enter a valid contact phone number" });
    }
    if (preferredSchedule.length < 3) {
      return res.status(400).json({ message: "Please share your preferred schedule" });
    }

    const { tuitions, applications } = await getCollections();
    const tuition = await tuitions.findOne({ _id: new ObjectId(tuitionId) });

    if (!tuition) {
      return res.status(404).json({ message: "Tuition not found" });
    }
    if (tuition.approvalStatus !== "approved" || tuition.isActive === false) {
      return res.status(400).json({
        message: "This tuition is not currently open for applications",
      });
    }

    const duplicate = await applications.findOne({
      tuitionId,
      studentEmail: req.user.email,
    });
    if (duplicate) {
      return res.status(409).json({
        message: "You have already applied for this tuition",
      });
    }

    const now = new Date();
    const doc = {
      tuitionId,
      tuitionTitle: tuition.title,
      subject: tuition.subject,
      monthlyFee: tuition.monthlyFee,
      tutorEmail: tuition.tutorEmail,
      tutorName: tuition.tutorName || "",
      studentName: req.user.name,
      studentEmail: req.user.email,
      studentPhone,
      preferredSchedule,
      studentNote,
      status: "pending",
      appliedAt: now,
      updatedAt: now,
    };

    try {
      const result = await applications.insertOne(doc);
      return res.status(201).json({
        message: "Application submitted",
        application: serializeApplication(
          { ...doc, _id: result.insertedId },
          { studentPlan: req.user.plan, studentImage: req.user.image },
        ),
      });
    } catch (err) {
      if (err?.code === 11000) {
        return res.status(409).json({
          message: "You have already applied for this tuition",
        });
      }
      throw err;
    }
  } catch (error) {
    return next(error);
  }
});

// Student: list own applications
router.get("/mine", verifyToken, verifyStudent, async (req, res, next) => {
  try {
    const { applications, users } = await getCollections();
    const docs = await applications
      .find({ studentEmail: req.user.email })
      .sort({ appliedAt: -1 })
      .toArray();

    const tutorEmails = [...new Set(docs.map((d) => d.tutorEmail).filter(Boolean))];
    const tutorDocs =
      tutorEmails.length > 0
        ? await users
            .find(
              { email: { $in: tutorEmails } },
              { projection: { email: 1, name: 1 } },
            )
            .toArray()
        : [];
    const tutorMap = new Map(tutorDocs.map((u) => [u.email, u]));

    return res.json({
      applications: docs.map((doc) =>
        serializeApplication(doc, {
          tutorName: tutorMap.get(doc.tutorEmail)?.name || doc.tutorName || "",
        }),
      ),
    });
  } catch (error) {
    return next(error);
  }
});

// Student: cancel/delete own application ONLY while pending
router.delete("/:id", verifyToken, verifyStudent, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid application ID" });
    }

    const { applications } = await getCollections();
    const existing = await applications.findOne({ _id: new ObjectId(id) });
    if (!existing) {
      return res.status(404).json({ message: "Application not found" });
    }
    if (existing.studentEmail !== req.user.email) {
      return res.status(403).json({
        message: "You can only cancel your own applications",
      });
    }
    if (existing.status !== "pending") {
      return res.status(400).json({
        message: `Cannot cancel an application that is already ${existing.status}`,
      });
    }

    await applications.deleteOne({ _id: existing._id });
    return res.json({ message: "Application cancelled" });
  } catch (error) {
    return next(error);
  }
});

// Tutor: list applicants of own tuitions only (enriched with Pro Priority plan)
router.get("/tutor", verifyToken, verifyTutor, async (req, res, next) => {
  try {
    const { applications, users } = await getCollections();
    const statusFilter = cleanString(req.query.status, 20).toLowerCase();

    const query = { tutorEmail: req.user.email };
    if (["pending", "accepted", "rejected"].includes(statusFilter)) {
      query.status = statusFilter;
    }

    const docs = await applications
      .find(query)
      .sort({ appliedAt: -1 })
      .toArray();

    const studentEmails = [...new Set(docs.map((d) => d.studentEmail).filter(Boolean))];
    const studentDocs =
      studentEmails.length > 0
        ? await users
            .find(
              { email: { $in: studentEmails } },
              { projection: { email: 1, plan: 1, image: 1 } },
            )
            .toArray()
        : [];
    const studentMap = new Map(studentDocs.map((u) => [u.email, u]));

    return res.json({
      applications: docs.map((doc) => {
        const s = studentMap.get(doc.studentEmail);
        return serializeApplication(doc, {
          studentPlan: s?.plan || "free",
          studentImage: s?.image || "",
        });
      }),
    });
  } catch (error) {
    return next(error);
  }
});

// Tutor: accept or reject an application ONLY while pending (owner check enforced)
router.patch("/:id/status", verifyToken, verifyTutor, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid application ID" });
    }

    const nextStatus = cleanString(req.body.status, 20).toLowerCase();
    if (!ALLOWED_DECISIONS.has(nextStatus)) {
      return res.status(400).json({
        message: "Status must be accepted or rejected",
      });
    }

    const { applications } = await getCollections();
    const existing = await applications.findOne({ _id: new ObjectId(id) });
    if (!existing) {
      return res.status(404).json({ message: "Application not found" });
    }
    if (existing.tutorEmail !== req.user.email) {
      return res.status(403).json({
        message: "You can only review applicants for your own tuitions",
      });
    }
    if (existing.status !== "pending") {
      return res.status(400).json({
        message: `Application has already been ${existing.status}`,
      });
    }

    const updatedAt = new Date();
    await applications.updateOne(
      { _id: existing._id },
      { $set: { status: nextStatus, updatedAt } },
    );

    return res.json({
      message: `Application ${nextStatus}`,
      application: serializeApplication({
        ...existing,
        status: nextStatus,
        updatedAt,
      }),
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
