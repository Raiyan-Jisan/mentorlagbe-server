import { Router } from "express";
import { getCollections } from "../config/db.js";
import { verifyToken } from "../middlewares/verifyToken.js";
import { verifyStudent, verifyTutor } from "../middlewares/verifyRole.js";

const router = Router();
const FREE_TUTOR_POST_LIMIT = 2;

// Student dashboard overview stats from MongoDB
router.get("/student", verifyToken, verifyStudent, async (req, res, next) => {
  try {
    const { applications } = await getCollections();
    const filter = { studentEmail: req.user.email };

    const [totalApplied, accepted, pending, rejected, recent] = await Promise.all([
      applications.countDocuments(filter),
      applications.countDocuments({ ...filter, status: "accepted" }),
      applications.countDocuments({ ...filter, status: "pending" }),
      applications.countDocuments({ ...filter, status: "rejected" }),
      applications.find(filter).sort({ appliedAt: -1 }).limit(5).toArray(),
    ]);

    return res.json({
      stats: {
        totalApplied,
        accepted,
        pending,
        rejected,
        plan: req.user.plan,
      },
      recentApplications: recent.map((doc) => ({
        _id: doc._id.toString(),
        tuitionId: doc.tuitionId,
        tuitionTitle: doc.tuitionTitle,
        subject: doc.subject,
        monthlyFee: doc.monthlyFee,
        tutorName: doc.tutorName || "",
        tutorEmail: doc.tutorEmail,
        status: doc.status,
        appliedAt: doc.appliedAt || null,
      })),
    });
  } catch (error) {
    return next(error);
  }
});

// Tutor dashboard overview stats from MongoDB
router.get("/tutor", verifyToken, verifyTutor, async (req, res, next) => {
  try {
    const { tuitions, applications } = await getCollections();
    const tutorFilter = { tutorEmail: req.user.email };

    const [
      totalPosted,
      approvedActive,
      pendingApproval,
      rejectedTuitions,
      totalApplicants,
      pendingApplicants,
      recentApps,
    ] = await Promise.all([
      tuitions.countDocuments(tutorFilter),
      tuitions.countDocuments({
        ...tutorFilter,
        approvalStatus: "approved",
        isActive: true,
      }),
      tuitions.countDocuments({ ...tutorFilter, approvalStatus: "pending" }),
      tuitions.countDocuments({ ...tutorFilter, approvalStatus: "rejected" }),
      applications.countDocuments(tutorFilter),
      applications.countDocuments({ ...tutorFilter, status: "pending" }),
      applications.find(tutorFilter).sort({ appliedAt: -1 }).limit(5).toArray(),
    ]);

    return res.json({
      stats: {
        totalPosted,
        approvedActive,
        pendingApproval,
        rejectedTuitions,
        totalApplicants,
        pendingApplicants,
        plan: req.user.plan,
        postLimit: req.user.plan === "pro" ? null : FREE_TUTOR_POST_LIMIT,
      },
      recentApplicants: recentApps.map((doc) => ({
        _id: doc._id.toString(),
        tuitionTitle: doc.tuitionTitle,
        studentName: doc.studentName,
        studentEmail: doc.studentEmail,
        preferredSchedule: doc.preferredSchedule,
        status: doc.status,
        appliedAt: doc.appliedAt || null,
      })),
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
