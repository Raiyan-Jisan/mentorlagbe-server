import { Router } from "express";
import multer from "multer";
import { env } from "../config/env.js";
import { verifyToken } from "../middlewares/verifyToken.js";

const router = Router();

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_TYPES.has(file.mimetype)) return cb(null, true);
    return cb(new Error("Only JPG, PNG, WEBP or GIF images are allowed"));
  },
});

// Check the real file signature (magic bytes), not only the declared MIME type
const looksLikeImage = (buffer) => {
  if (!buffer || buffer.length < 12) return false;
  const hex = buffer.subarray(0, 12).toString("hex");
  const isJpeg = hex.startsWith("ffd8ff");
  const isPng = hex.startsWith("89504e470d0a1a0a");
  const isGif = hex.startsWith("47494638");
  const isWebp =
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP";
  return isJpeg || isPng || isGif || isWebp;
};

// Parse the multipart body and turn multer errors into clean 400 responses
const parseImage = (req, res, next) => {
  upload.single("image")(req, res, (err) => {
    if (err) {
      const message =
        err.code === "LIMIT_FILE_SIZE"
          ? "Image must be 5 MB or smaller"
          : err.message || "Invalid upload";
      return res.status(400).json({ message });
    }
    return next();
  });
};

// Any signed-in user can upload. The ImgBB key never leaves the server.
router.post("/image", verifyToken, parseImage, async (req, res, next) => {
  try {
    if (!env.imgbbApiKey) {
      return res.status(503).json({ message: "Image upload is not configured on the server" });
    }
    if (!req.file) {
      return res.status(400).json({ message: "No image file received" });
    }
    if (!looksLikeImage(req.file.buffer)) {
      return res.status(400).json({ message: "The file is not a valid image" });
    }

    const body = new URLSearchParams();
    body.set("image", req.file.buffer.toString("base64"));

    const response = await fetch(
      `https://api.imgbb.com/1/upload?key=${encodeURIComponent(env.imgbbApiKey)}`,
      { method: "POST", body },
    );
    const data = await response.json().catch(() => null);

    if (!response.ok || !data?.success) {
      console.error("[ImgBB]", response.status, data?.error?.message || "upload failed");
      return res.status(502).json({ message: "Image hosting failed. Please try again." });
    }

    return res.status(201).json({ url: data.data.display_url || data.data.url });
  } catch (error) {
    return next(error);
  }
});

export default router;