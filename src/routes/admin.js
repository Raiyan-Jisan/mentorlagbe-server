import { Router } from "express";
import { ObjectId } from "mongodb";
import { getCollections } from "../config/db.js";
import { verifyToken } from "../middlewares/verifyToken.js";
import { verifyAdmin } from "../middlewares/verifyRole.js";
import {
  cleanString,
  escapeRegex,
  isValidObjectId,
  VALID_ROLES,
} from "../utils/validators.js";

const router = Router();

// Every admin route needs a valid JWT and the admin role (read from MongoDB)
router.use(verifyToken, verifyAdmin);

const toIdQuery = (id) =>
  isValidObjectId(id) ? { _id: new ObjectId(id) } : { _id: id };

const getPagination = (query, defaultLimit = 10) => {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(
    50,
    Math.max(1, Number.parseInt(query.limit, 10) || defaultLimit),
  );
  return { page, limit, skip: (page - 1) * limit };
};

const buildPagination = (page, limit, total) => {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    page,
    limit,
    total,
    totalPages,
    hasNext: page < totalPages,
    hasPrev: page > 1,
  };
};

const countMap = (rows) =>
  Object.fromEntries(rows.map((row) => [row._id ?? "unknown", row.count]));

// Platform statistics for the admin overview (all numbers come from MongoDB)
router.get("/stats", async (req, res, next) => {
  try {
    const { users, tuitions, applications, payments } = await getCollections();

    const [roleRows, planRows, statusRows, totalApplications, revenueRows] =
      await Promise.all([
        users.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]).toArray(),
        users.aggregate([{ $group: { _id: "$plan", count: { $sum: 1 } } }]).toArray(),
        tuitions
          .aggregate([{ $group: { _id: "$approvalStatus", count: { $sum: 1 } } }])
          .toArray(),
        applications.countDocuments(),
        payments
          .aggregate([
            { $match: { paymentStatus: "paid" } },
            { $group: { _id: null, revenue: { $sum: "$amount" }, count: { $sum: 1 } } },
          ])
          .toArray(),
      ]);

    const roles = countMap(roleRows);
    const plans = countMap(planRows);
    const statuses = countMap(statusRows);

    return res.json({
      stats: {
        totalUsers: roleRows.reduce((sum, row) => sum + row.count, 0),
        totalTutors: roles.tutor || 0,
        totalStudents: roles.student || 0,
        totalAdmins: roles.admin || 0,
        proUsers: plans.pro || 0,
        tuitionsPending: statuses.pending || 0,
        tuitionsApproved: statuses.approved || 0,
        tuitionsRejected: statuses.rejected || 0,
        totalApplications,
        totalRevenue: revenueRows[0]?.revenue || 0,
        totalTransactions: revenueRows[0]?.count || 0,
      },
    });
  } catch (error) {
    return next(error);
  }
});

// NEW ADMIN ROUTES GO ABOVE THIS LINE
export default router;