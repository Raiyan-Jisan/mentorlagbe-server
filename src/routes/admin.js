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
const serializeUser = (doc) => ({
  _id: doc._id.toString(),
  name: doc.name || "",
  email: doc.email || "",
  image: doc.image || "",
  role: doc.role || "student",
  plan: doc.plan || "free",
  phone: doc.phone || "",
  createdAt: doc.createdAt || null,
});

// List users: search by name/email, filter by role/plan, server-side pagination.
// Only safe fields are returned (no passwords, tokens or sessions).
router.get("/users", async (req, res, next) => {
  try {
    const { users } = await getCollections();
    const search = cleanString(req.query.search, 100);
    const role = cleanString(req.query.role, 20);
    const plan = cleanString(req.query.plan, 20);
    const { page, limit, skip } = getPagination(req.query);

    const query = {};
    if (search) {
      const rx = { $regex: escapeRegex(search), $options: "i" };
      query.$or = [{ name: rx }, { email: rx }];
    }
    if (VALID_ROLES.includes(role)) query.role = role;
    if (["free", "pro"].includes(plan)) query.plan = plan;

    const [total, docs] = await Promise.all([
      users.countDocuments(query),
      users
        .find(query, {
          projection: { name: 1, email: 1, image: 1, role: 1, plan: 1, phone: 1, createdAt: 1 },
        })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .toArray(),
    ]);

    return res.json({
      users: docs.map(serializeUser),
      pagination: buildPagination(page, limit, total),
    });
  } catch (error) {
    return next(error);
  }
});

// Change a user's role (an admin can never change their own role)
router.patch("/users/:id/role", async (req, res, next) => {
  try {
    const { id } = req.params;
    const role = cleanString(req.body?.role, 20);

    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }
    if (!VALID_ROLES.includes(role)) {
      return res.status(400).json({ message: "Role must be student, tutor or admin" });
    }
    if (id === req.user._id) {
      return res.status(403).json({ message: "You cannot change your own role" });
    }

    const { users } = await getCollections();
    const filter = toIdQuery(id);
    const target = await users.findOne(filter);
    if (!target) {
      return res.status(404).json({ message: "User not found" });
    }

    await users.updateOne(filter, { $set: { role, updatedAt: new Date() } });
    const updated = await users.findOne(filter);

    return res.json({ message: `Role changed to ${role}`, user: serializeUser(updated) });
  } catch (error) {
    return next(error);
  }
});
const serializeAdminTuition = (doc, tutor = null) => ({
  _id: doc._id.toString(),
  title: doc.title,
  subject: doc.subject,
  classLevel: doc.classLevel,
  mode: doc.mode,
  location: doc.location,
  monthlyFee: doc.monthlyFee,
  daysPerWeek: doc.daysPerWeek,
  bannerImage: doc.bannerImage || "",
  description: doc.description || "",
  tutorName: tutor?.name || doc.tutorName || "",
  tutorEmail: doc.tutorEmail,
  tutorImage: tutor?.image || "",
  tutorPlan: tutor?.plan || "free",
  approvalStatus: doc.approvalStatus || "pending",
  isActive: doc.isActive !== false,
  createdAt: doc.createdAt || null,
});

// All tuitions (any approval status) with status counts for the tabs
router.get("/tuitions", async (req, res, next) => {
  try {
    const { tuitions, users } = await getCollections();
    const status = cleanString(req.query.status, 20);
    const search = cleanString(req.query.search, 100);
    const { page, limit, skip } = getPagination(req.query);

    const query = {};
    if (["pending", "approved", "rejected"].includes(status)) {
      query.approvalStatus = status;
    }
    if (search) {
      const rx = { $regex: escapeRegex(search), $options: "i" };
      query.$or = [{ title: rx }, { subject: rx }, { tutorEmail: rx }, { tutorName: rx }];
    }

    const [total, docs, statusRows] = await Promise.all([
      tuitions.countDocuments(query),
      tuitions.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),
      tuitions
        .aggregate([{ $group: { _id: "$approvalStatus", count: { $sum: 1 } } }])
        .toArray(),
    ]);

    const emails = [...new Set(docs.map((d) => d.tutorEmail).filter(Boolean))];
    const tutorDocs = emails.length
      ? await users
          .find(
            { email: { $in: emails } },
            { projection: { name: 1, email: 1, image: 1, plan: 1 } },
          )
          .toArray()
      : [];
    const tutorMap = new Map(tutorDocs.map((u) => [u.email, u]));

    const counts = countMap(statusRows);

    return res.json({
      tuitions: docs.map((doc) => serializeAdminTuition(doc, tutorMap.get(doc.tutorEmail))),
      counts: {
        all: statusRows.reduce((sum, row) => sum + row.count, 0),
        pending: counts.pending || 0,
        approved: counts.approved || 0,
        rejected: counts.rejected || 0,
      },
      pagination: buildPagination(page, limit, total),
    });
  } catch (error) {
    return next(error);
  }
});

// Approve or reject a tuition post
router.patch("/tuitions/:id/approval", async (req, res, next) => {
  try {
    const { id } = req.params;
    const status = cleanString(req.body?.status, 20);

    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid tuition ID" });
    }
    if (!["approved", "rejected"].includes(status)) {
      return res.status(400).json({ message: "Status must be approved or rejected" });
    }

    const { tuitions } = await getCollections();
    const filter = { _id: new ObjectId(id) };
    const existing = await tuitions.findOne(filter);
    if (!existing) {
      return res.status(404).json({ message: "Tuition not found" });
    }

    await tuitions.updateOne(filter, {
      $set: {
        approvalStatus: status,
        reviewedBy: req.user.email,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      },
    });
    const updated = await tuitions.findOne(filter);

    return res.json({
      message: `Tuition ${status}`,
      tuition: serializeAdminTuition(updated),
    });
  } catch (error) {
    return next(error);
  }
});
// Read-only payment records. There is intentionally no create, update or delete route.
router.get("/transactions", async (req, res, next) => {
  try {
    const { payments } = await getCollections();
    const search = cleanString(req.query.search, 100);
    const { page, limit, skip } = getPagination(req.query);

    const query = {};
    if (search) {
      const rx = { $regex: escapeRegex(search), $options: "i" };
      query.$or = [{ userName: rx }, { userEmail: rx }, { transactionId: rx }];
    }

    const [total, docs, summaryRows] = await Promise.all([
      payments.countDocuments(query),
      payments.find(query).sort({ paidAt: -1, createdAt: -1 }).skip(skip).limit(limit).toArray(),
      payments
        .aggregate([
          { $match: { paymentStatus: "paid" } },
          { $group: { _id: null, revenue: { $sum: "$amount" }, count: { $sum: 1 } } },
        ])
        .toArray(),
    ]);

    return res.json({
      transactions: docs.map((doc) => ({
        _id: doc._id.toString(),
        userName: doc.userName || "",
        userEmail: doc.userEmail || "",
        userRole: doc.userRole || "",
        planName: doc.planName || "",
        amount: doc.amount || 0,
        currency: doc.currency || "usd",
        transactionId: doc.transactionId || doc.stripeSessionId || "",
        paymentStatus: doc.paymentStatus || "paid",
        paidAt: doc.paidAt || doc.createdAt || null,
      })),
      summary: {
        revenue: summaryRows[0]?.revenue || 0,
        count: summaryRows[0]?.count || 0,
      },
      pagination: buildPagination(page, limit, total),
    });
  } catch (error) {
    return next(error);
  }
});
// NEW ADMIN ROUTES GO ABOVE THIS LINE
export default router;