import { cleanString, isValidHttpUrl } from "./validators.js";

export const TUITION_MODES = ["Online", "Offline"];

export const TUITION_SUBJECTS = [
  "Mathematics",
  "Higher Math",
  "Physics",
  "Chemistry",
  "Biology",
  "English",
  "ICT",
  "IELTS",
  "Programming",
  "Accounting",
  "Economics",
  "General Science",
];

export const CLASS_LEVELS = [
  "Class 6–8",
  "SSC",
  "HSC",
  "O-Level",
  "A-Level",
  "University",
  "Admission",
  "Professional",
];

export function validateTuitionPayload(body = {}, { partial = false } = {}) {
  const errors = [];
  const data = {};

  if (!partial || body.title !== undefined) {
    const title = cleanString(body.title, 120);
    if (title.length < 5) {
      errors.push("Title must be at least 5 characters");
    } else {
      data.title = title;
    }
  }

  if (!partial || body.subject !== undefined) {
    const subject = cleanString(body.subject, 60);
    if (subject.length < 2) {
      errors.push("Subject is required");
    } else {
      data.subject = subject;
    }
  }

  if (!partial || body.classLevel !== undefined) {
    const classLevel = cleanString(body.classLevel, 50);
    if (classLevel.length < 2) {
      errors.push("Class level is required");
    } else {
      data.classLevel = classLevel;
    }
  }

  if (!partial || body.mode !== undefined) {
    const mode = cleanString(body.mode, 20);
    if (!TUITION_MODES.includes(mode)) {
      errors.push("Mode must be Online or Offline");
    } else {
      data.mode = mode;
    }
  }

  if (!partial || body.location !== undefined) {
    const location = cleanString(body.location, 120);
    if (location.length < 2) {
      errors.push("Location or platform is required");
    } else {
      data.location = location;
    }
  }

  if (!partial || body.monthlyFee !== undefined) {
    const fee = Number(body.monthlyFee);
    if (!Number.isFinite(fee) || fee <= 0 || fee > 500000) {
      errors.push("Monthly fee must be a positive number");
    } else {
      data.monthlyFee = Math.round(fee);
    }
  }

  if (!partial || body.daysPerWeek !== undefined) {
    const days = Number(body.daysPerWeek);
    if (!Number.isInteger(days) || days < 1 || days > 7) {
      errors.push("Days per week must be a whole number from 1 to 7");
    } else {
      data.daysPerWeek = days;
    }
  }

  if (!partial || body.bannerImage !== undefined) {
    const bannerImage = cleanString(body.bannerImage, 500);
    if (bannerImage && !isValidHttpUrl(bannerImage)) {
      errors.push("Banner image must be a valid http(s) URL");
    } else if (!partial && !bannerImage) {
      errors.push("Banner image URL is required");
    } else {
      data.bannerImage = bannerImage;
    }
  }

  if (!partial || body.description !== undefined) {
    const description = cleanString(body.description, 2500);
    if (description.length < 20) {
      errors.push("Description must be at least 20 characters");
    } else {
      data.description = description;
    }
  }

  if (partial && body.isActive !== undefined) {
    if (typeof body.isActive !== "boolean") {
      errors.push("isActive must be a boolean");
    } else {
      data.isActive = body.isActive;
    }
  }

  return { error: errors[0] || null, errors, data };
}
