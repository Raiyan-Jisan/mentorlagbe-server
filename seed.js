import "dotenv/config";
import { closeDB, connectDB } from "./src/config/db.js";

const DEMO_TUTORS = [
  {
    name: "Dr. Rafiqul Islam",
    email: "rafiq.physics@mentorlagbe.demo",
    role: "tutor",
    plan: "pro",
    phone: "+880 1711-223344",
    bio: "BUET graduate and physics mentor with 9 years of HSC and engineering admission coaching across Dhanmondi and online.",
    image: "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=400&q=80",
  },
  {
    name: "Nusrat Jahan Chowdhury",
    email: "nusrat.english@mentorlagbe.demo",
    role: "tutor",
    plan: "pro",
    phone: "+880 1812-334455",
    bio: "CELTA-certified IELTS trainer (Band 8.5) specializing in academic writing, speaking confidence, and O-Level English.",
    image: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=400&q=80",
  },
  {
    name: "Tanvir Ahmed Siddiqui",
    email: "tanvir.math@mentorlagbe.demo",
    role: "tutor",
    plan: "free",
    phone: "+880 1913-445566",
    bio: "DU Applied Mathematics alumnus helping SSC, HSC, and A-Level students build clear problem-solving intuition.",
    image: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80",
  },
  {
    name: "Farhana Yasmin",
    email: "farhana.tech@mentorlagbe.demo",
    role: "tutor",
    plan: "free",
    phone: "+880 1614-556677",
    bio: "Software engineer and ICT lecturer teaching Python, C++, web fundamentals, and HSC ICT board preparation.",
    image: "https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=400&q=80",
  },
];

const DEMO_STUDENTS = [
  {
    name: "Sadia Afrin",
    email: "sadia.student@mentorlagbe.demo",
    role: "student",
    plan: "pro",
    phone: "+880 1755-101010",
    bio: "HSC 2027 Science student at Viqarunnisa Noon College.",
    image: "",
  },
  {
    name: "Mehedi Hasan",
    email: "mehedi.student@mentorlagbe.demo",
    role: "student",
    plan: "free",
    phone: "+880 1766-202020",
    bio: "O-Level candidate preparing for Mathematics and Physics.",
    image: "",
  },
];

const now = Date.now();
const dayMs = 24 * 60 * 60 * 1000;

const DEMO_TUITIONS = [
  {
    title: "HSC Physics Problem-Solving Batch",
    subject: "Physics",
    classLevel: "HSC",
    mode: "Offline",
    location: "Dhanmondi 27, Dhaka",
    monthlyFee: 6000,
    daysPerWeek: 4,
    bannerImage: "https://images.unsplash.com/photo-1636466497217-26a8cbeaf0aa?auto=format&fit=crop&w=1000&q=80",
    description: "Structured mechanics, electricity, and modern physics batch covering board CQ, MCQ strategies, and weekly problem sets with individual script feedback.",
    tutorEmail: "rafiq.physics@mentorlagbe.demo",
    tutorName: "Dr. Rafiqul Islam",
    approvalStatus: "approved",
    isActive: true,
    createdAt: new Date(now - 1 * dayMs),
  },
  {
    title: "IELTS Band 7.5+ Intensive Online",
    subject: "IELTS",
    classLevel: "Professional",
    mode: "Online",
    location: "Zoom & Google Classroom",
    monthlyFee: 7500,
    daysPerWeek: 3,
    bannerImage: "https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&w=1000&q=80",
    description: "Focused 8-week Academic and General IELTS preparation featuring live speaking mocks, line-by-line Task 1 & 2 essay grading, and listening drills.",
    tutorEmail: "nusrat.english@mentorlagbe.demo",
    tutorName: "Nusrat Jahan Chowdhury",
    approvalStatus: "approved",
    isActive: true,
    createdAt: new Date(now - 2 * dayMs),
  },
  {
    title: "HSC Higher Math Complete Track",
    subject: "Higher Math",
    classLevel: "HSC",
    mode: "Offline",
    location: "Mirpur 10, Dhaka",
    monthlyFee: 5000,
    daysPerWeek: 3,
    bannerImage: "https://images.unsplash.com/photo-1509228468518-180dd4864904?auto=format&fit=crop&w=1000&q=80",
    description: "Concept-first coaching for Matrices, Calculus, Vectors, and Trigonometry with graded bi-weekly chapter assessments and printed formula sheets.",
    tutorEmail: "tanvir.math@mentorlagbe.demo",
    tutorName: "Tanvir Ahmed Siddiqui",
    approvalStatus: "approved",
    isActive: true,
    createdAt: new Date(now - 3 * dayMs),
  },
  {
    title: "Python & C++ Foundations for Beginners",
    subject: "Programming",
    classLevel: "University",
    mode: "Online",
    location: "Google Meet & GitHub",
    monthlyFee: 5500,
    daysPerWeek: 3,
    bannerImage: "https://images.unsplash.com/photo-1515879218367-8466d910aaa4?auto=format&fit=crop&w=1000&q=80",
    description: "Hands-on mentorship covering variables, control flow, data structures, debugging, and two portfolio mini-projects tailored for first-year CSE students.",
    tutorEmail: "farhana.tech@mentorlagbe.demo",
    tutorName: "Farhana Yasmin",
    approvalStatus: "approved",
    isActive: true,
    createdAt: new Date(now - 4 * dayMs),
  },
  {
    title: "BUET & Engineering Admission Physics",
    subject: "Physics",
    classLevel: "Admission",
    mode: "Offline",
    location: "Farmgate, Dhaka",
    monthlyFee: 8500,
    daysPerWeek: 5,
    bannerImage: "https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=1000&q=80",
    description: "High-intensity written exam preparation solving past 15 years of BUET, CKET, and DU physics questions with rapid shortcut checks and concept proofs.",
    tutorEmail: "rafiq.physics@mentorlagbe.demo",
    tutorName: "Dr. Rafiqul Islam",
    approvalStatus: "approved",
    isActive: true,
    createdAt: new Date(now - 5 * dayMs),
  },
  {
    title: "HSC ICT Board Prep & HTML/C Lab",
    subject: "ICT",
    classLevel: "HSC",
    mode: "Online",
    location: "Zoom Live Lab",
    monthlyFee: 3200,
    daysPerWeek: 2,
    bannerImage: "https://images.unsplash.com/photo-1461749280684-dccba630e2f6?auto=format&fit=crop&w=1000&q=80",
    description: "Practical walkthroughs of number systems, logic gates, HTML tables, C programming, and SQL queries aligned strictly to the NCTB syllabus.",
    tutorEmail: "farhana.tech@mentorlagbe.demo",
    tutorName: "Farhana Yasmin",
    approvalStatus: "approved",
    isActive: true,
    createdAt: new Date(now - 6 * dayMs),
  },
  {
    title: "O-Level Chemistry Concept Builder",
    subject: "Chemistry",
    classLevel: "O-Level",
    mode: "Offline",
    location: "Uttara Sector 7, Dhaka",
    monthlyFee: 6500,
    daysPerWeek: 3,
    bannerImage: "https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?auto=format&fit=crop&w=1000&q=80",
    description: "Cambridge CAIE focused tuition covering stoichiometry, bonding, organic reactions, and past paper mark-scheme technique in small groups of six.",
    tutorEmail: "rafiq.physics@mentorlagbe.demo",
    tutorName: "Dr. Rafiqul Islam",
    approvalStatus: "approved",
    isActive: true,
    createdAt: new Date(now - 7 * dayMs),
  },
  {
    title: "SSC General Mathematics Mastery",
    subject: "Mathematics",
    classLevel: "SSC",
    mode: "Offline",
    location: "Agrabad, Chattogram",
    monthlyFee: 3500,
    daysPerWeek: 3,
    bannerImage: "https://images.unsplash.com/photo-1635070041078-e363dbe005cb?auto=format&fit=crop&w=1000&q=80",
    description: "Clear geometry proofs, algebra factorization, statistics, and trigonometry drills designed to eliminate math anxiety before SSC board exams.",
    tutorEmail: "tanvir.math@mentorlagbe.demo",
    tutorName: "Tanvir Ahmed Siddiqui",
    approvalStatus: "approved",
    isActive: true,
    createdAt: new Date(now - 8 * dayMs),
  },
  {
    title: "O-Level English Language & Writing",
    subject: "English",
    classLevel: "O-Level",
    mode: "Online",
    location: "Google Meet",
    monthlyFee: 4800,
    daysPerWeek: 2,
    bannerImage: "https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=1000&q=80",
    description: "Weekly directed writing, narrative composition, summary precision, and reading comprehension workshops with annotated feedback on every draft.",
    tutorEmail: "nusrat.english@mentorlagbe.demo",
    tutorName: "Nusrat Jahan Chowdhury",
    approvalStatus: "approved",
    isActive: true,
    createdAt: new Date(now - 9 * dayMs),
  },
  {
    title: "A-Level Biology & Medical Foundation",
    subject: "Biology",
    classLevel: "A-Level",
    mode: "Offline",
    location: "Banani, Dhaka",
    monthlyFee: 7000,
    daysPerWeek: 3,
    bannerImage: "https://images.unsplash.com/photo-1530026405186-ed1f139313f8?auto=format&fit=crop&w=1000&q=80",
    description: "Cell biology, genetics, human physiology, and microscopy practice tailored to Edexcel and Cambridge A-Level paper structures.",
    tutorEmail: "nusrat.english@mentorlagbe.demo",
    tutorName: "Nusrat Jahan Chowdhury",
    approvalStatus: "approved",
    isActive: true,
    createdAt: new Date(now - 10 * dayMs),
  },
  {
    title: "HSC Accounting & Financial Statements",
    subject: "Accounting",
    classLevel: "HSC",
    mode: "Offline",
    location: "Zindabazar, Sylhet",
    monthlyFee: 3800,
    daysPerWeek: 3,
    bannerImage: "https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=1000&q=80",
    description: "Step-by-step practice on journal entries, trial balances, bank reconciliations, and partnership accounts with timed board mock exams.",
    tutorEmail: "tanvir.math@mentorlagbe.demo",
    tutorName: "Tanvir Ahmed Siddiqui",
    approvalStatus: "approved",
    isActive: true,
    createdAt: new Date(now - 11 * dayMs),
  },
  {
    title: "Class 6–8 General Science & Math Boost",
    subject: "General Science",
    classLevel: "Class 6–8",
    mode: "Online",
    location: "Zoom Interactive",
    monthlyFee: 2800,
    daysPerWeek: 3,
    bannerImage: "https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=1000&q=80",
    description: "Friendly interactive evening classes reinforcing school homework, visual science concepts, and mental math speed for junior secondary learners.",
    tutorEmail: "farhana.tech@mentorlagbe.demo",
    tutorName: "Farhana Yasmin",
    approvalStatus: "approved",
    isActive: true,
    createdAt: new Date(now - 12 * dayMs),
  },
];

async function seed() {
  const db = await connectDB();
  const users = db.collection("users");
  const tuitions = db.collection("tuitions");
  const applications = db.collection("applications");

  try {
    let usersUpserted = 0;
    for (const user of [...DEMO_TUTORS, ...DEMO_STUDENTS]) {
      const res = await users.updateOne(
        { email: user.email },
        {
          $setOnInsert: {
            ...user,
            emailVerified: true,
            createdAt: new Date(now - 20 * dayMs),
            updatedAt: new Date(now - 20 * dayMs),
          },
        },
        { upsert: true },
      );
      if (res.upsertedCount > 0) usersUpserted += 1;
    }

    let tuitionsUpserted = 0;
    const tuitionIdsByTitle = new Map();
    for (const tuition of DEMO_TUITIONS) {
      const res = await tuitions.updateOne(
        { title: tuition.title, tutorEmail: tuition.tutorEmail },
        {
          $setOnInsert: {
            ...tuition,
            updatedAt: tuition.createdAt,
          },
        },
        { upsert: true },
      );
      if (res.upsertedCount > 0) tuitionsUpserted += 1;

      const doc = await tuitions.findOne({
        title: tuition.title,
        tutorEmail: tuition.tutorEmail,
      });
      if (doc) tuitionIdsByTitle.set(tuition.title, doc);
    }

    const sampleApps = [
      {
        title: "HSC Physics Problem-Solving Batch",
        student: DEMO_STUDENTS[0],
        preferredSchedule: "Sun, Tue, Thu 5:00 PM",
        studentNote: "Looking to strengthen rotational mechanics before college test exams.",
        status: "accepted",
      },
      {
        title: "HSC Higher Math Complete Track",
        student: DEMO_STUDENTS[0],
        preferredSchedule: "Mon, Wed, Fri 4:30 PM",
        studentNote: "Interested in calculus problem-solving sessions.",
        status: "pending",
      },
      {
        title: "O-Level Chemistry Concept Builder",
        student: DEMO_STUDENTS[1],
        preferredSchedule: "Sat, Mon, Wed 6:00 PM",
        studentNote: "Need help with stoichiometry and past paper marking.",
        status: "pending",
      },
    ];

    let appsUpserted = 0;
    for (const item of sampleApps) {
      const t = tuitionIdsByTitle.get(item.title);
      if (!t) continue;
      const res = await applications.updateOne(
        { tuitionId: t._id.toString(), studentEmail: item.student.email },
        {
          $setOnInsert: {
            tuitionId: t._id.toString(),
            tuitionTitle: t.title,
            subject: t.subject,
            monthlyFee: t.monthlyFee,
            tutorEmail: t.tutorEmail,
            studentName: item.student.name,
            studentEmail: item.student.email,
            studentPhone: item.student.phone,
            preferredSchedule: item.preferredSchedule,
            studentNote: item.studentNote,
            status: item.status,
            appliedAt: new Date(now - dayMs),
          },
        },
        { upsert: true },
      );
      if (res.upsertedCount > 0) appsUpserted += 1;
    }

    console.log(
      `Seed complete: +${usersUpserted} users, +${tuitionsUpserted} tuitions, +${appsUpserted} applications.`,
    );
  } finally {
    await closeDB();
  }
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
