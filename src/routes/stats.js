import { Router } from "express";
import { getCollections } from "../config/db.js";

const router = Router();

// Public platform statistics for the Home page
router.get("/", async (req, res, next) => {
  try {
    const { users, tuitions, applications } = await getCollections();
    const [approvedTuitions, totalTutors, totalStudents, totalApplications, subjects] =
      await Promise.all([
        tuitions.countDocuments({ approvalStatus: "approved", isActive: true }),
        users.countDocuments({ role: "tutor" }),
        users.countDocuments({ role: "student" }),
        applications.countDocuments(),
        tuitions
          .aggregate([
            { $match: { approvalStatus: "approved", isActive: true } },
            { $group: { _id: "$subject" } },
          ])
          .toArray(),
      ]);

    return res.json({
      approvedTuitions,
      totalTutors,
      totalStudents,
      totalApplications,
      activeSubjects: subjects.length,
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
