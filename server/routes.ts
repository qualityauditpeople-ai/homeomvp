import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { z } from "zod";
import { patientRegisterSchema, doctorRegisterSchema, doctorOnboardingSchema, loginSchema } from "@shared/schema";
import fs from "fs";
import path from "path";

const JWT_SECRET: string = process.env.SESSION_SECRET || "";
if (!JWT_SECRET) {
  throw new Error("SESSION_SECRET environment variable is required");
}

interface AuthenticatedRequest extends Request {
  user?: { id: string; role: "patient" | "doctor" | "admin" };
}

const authMiddleware = (roles?: string[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const token = req.cookies?.token || req.headers.authorization?.replace("Bearer ", "");
      if (!token) {
        return res.status(401).json({ message: "Not authenticated" });
      }
      
      const decoded = jwt.verify(token, JWT_SECRET) as { id: string; role: string };
      req.user = { id: decoded.id, role: decoded.role as any };
      
      if (roles && !roles.includes(decoded.role)) {
        return res.status(403).json({ message: "Forbidden" });
      }
      
      next();
    } catch (error) {
      return res.status(401).json({ message: "Invalid token" });
    }
  };
};

const INTAKE_QUESTIONS: Record<string, { id: string; text: string; category?: string }[]> = {
  default: [
    { id: "q1", text: "When did this problem start? (e.g., days, weeks, months ago)" },
    { id: "q2", text: "How would you describe the intensity? (mild, moderate, severe)" },
    { id: "q3", text: "What makes it better? (rest, movement, warmth, cold, etc.)" },
    { id: "q4", text: "What makes it worse?" },
    { id: "q5", text: "Are there any other symptoms you're experiencing along with this?" },
    { id: "q6", text: "Do you have any known allergies?" },
    { id: "q7", text: "Are you currently taking any medications?" },
    { id: "q8", text: "Have you had this problem before? If yes, what helped?" },
  ],
  respiratory: [
    { id: "r1", text: "When did the respiratory symptoms start?" },
    { id: "r2", text: "Do you have cough? If yes, is it dry or with mucus?" },
    { id: "r3", text: "What is the color of mucus/phlegm if any?" },
    { id: "r4", text: "Do you have difficulty breathing?" },
    { id: "r5", text: "Is it worse at any particular time of day?" },
    { id: "r6", text: "Any fever or chills?" },
    { id: "r7", text: "What makes breathing easier?" },
    { id: "r8", text: "Any allergies or asthma history?" },
  ],
  skin: [
    { id: "s1", text: "When did the skin issue first appear?" },
    { id: "s2", text: "Where exactly is it located on your body?" },
    { id: "s3", text: "Is there itching, burning, or pain?" },
    { id: "s4", text: "What does it look like? (rash, bumps, dry patches, etc.)" },
    { id: "s5", text: "Has it spread or changed in appearance?" },
    { id: "s6", text: "Any triggers you've noticed?" },
    { id: "s7", text: "What makes it better or worse?" },
    { id: "s8", text: "Any history of allergies or skin conditions?" },
  ],
  digestive: [
    { id: "d1", text: "When did the digestive issue start?" },
    { id: "d2", text: "Do you have pain? If yes, where exactly?" },
    { id: "d3", text: "Any nausea or vomiting?" },
    { id: "d4", text: "How is your appetite?" },
    { id: "d5", text: "Any changes in bowel movements?" },
    { id: "d6", text: "What foods seem to make it better or worse?" },
    { id: "d7", text: "Any bloating or gas?" },
    { id: "d8", text: "Are you eating or drinking anything different recently?" },
  ],
};

const RED_FLAG_KEYWORDS = [
  "chest pain", "difficulty breathing", "severe pain", "blood", "unconscious",
  "suicidal", "self harm", "emergency", "can't breathe", "heart attack", "stroke",
  "high fever", "convulsion", "seizure", "paralysis"
];

function detectCategory(complaint: string): string {
  const lower = complaint.toLowerCase();
  if (lower.includes("cough") || lower.includes("cold") || lower.includes("breath") || lower.includes("throat") || lower.includes("nose")) {
    return "respiratory";
  }
  if (lower.includes("skin") || lower.includes("rash") || lower.includes("itch") || lower.includes("acne") || lower.includes("eczema")) {
    return "skin";
  }
  if (lower.includes("stomach") || lower.includes("digest") || lower.includes("gastric") || lower.includes("bowel") || lower.includes("diarrhea") || lower.includes("constipation")) {
    return "digestive";
  }
  return "default";
}

function detectRedFlags(text: string): string[] {
  const lower = text.toLowerCase();
  return RED_FLAG_KEYWORDS.filter(keyword => lower.includes(keyword));
}

function generateCaseSummary(complaint: string, answers: { questionText: string; answer: string; skipped: boolean }[]): any {
  const summary: any = {
    complaint,
    onset: "",
    duration: "",
    modalities: "",
    associatedSymptoms: "",
    allergies: "",
    currentMedications: "",
    pastHistory: "",
    redFlags: detectRedFlags(complaint + " " + answers.map(a => a.answer).join(" ")),
  };

  for (const answer of answers) {
    if (answer.skipped) continue;
    const q = answer.questionText.toLowerCase();
    const a = answer.answer;

    if (q.includes("start") || q.includes("when")) {
      summary.onset = a;
    } else if (q.includes("intensity") || q.includes("severe")) {
      summary.intensity = a;
    } else if (q.includes("better")) {
      summary.modalities = (summary.modalities ? summary.modalities + ". Better: " : "Better: ") + a;
    } else if (q.includes("worse")) {
      summary.modalities = (summary.modalities ? summary.modalities + ". Worse: " : "Worse: ") + a;
    } else if (q.includes("other symptoms") || q.includes("along with")) {
      summary.associatedSymptoms = a;
    } else if (q.includes("allerg")) {
      summary.allergies = a;
    } else if (q.includes("medication")) {
      summary.currentMedications = a;
    } else if (q.includes("before") || q.includes("history")) {
      summary.pastHistory = a;
    }
  }

  return summary;
}

function generateDraftPrescription(complaint: string, category: string): any {
  const remedies: Record<string, { name: string; potency: string; reasoning: string }[]> = {
    respiratory: [
      { name: "Bryonia Alba", potency: "30C", reasoning: "For dry, painful cough worse with movement" },
      { name: "Aconitum Napellus", potency: "30C", reasoning: "For sudden onset after cold exposure" },
      { name: "Arsenicum Album", potency: "30C", reasoning: "For burning sensations, restlessness" },
    ],
    skin: [
      { name: "Sulphur", potency: "30C", reasoning: "For itchy, burning skin conditions" },
      { name: "Graphites", potency: "30C", reasoning: "For oozing, crusty skin eruptions" },
      { name: "Rhus Toxicodendron", potency: "30C", reasoning: "For vesicular eruptions with itching" },
    ],
    digestive: [
      { name: "Nux Vomica", potency: "30C", reasoning: "For digestive issues from overindulgence" },
      { name: "Lycopodium", potency: "30C", reasoning: "For bloating and gas" },
      { name: "Arsenicum Album", potency: "30C", reasoning: "For food poisoning symptoms" },
    ],
    default: [
      { name: "Arnica Montana", potency: "30C", reasoning: "General trauma and pain relief" },
      { name: "Belladonna", potency: "30C", reasoning: "For sudden onset with fever" },
      { name: "Rhus Toxicodendron", potency: "30C", reasoning: "For stiffness better with movement" },
    ],
  };

  return {
    remedies: remedies[category] || remedies.default,
    disclaimer: "This is an AI-generated draft for doctor review only. Doctor must verify and finalize.",
    generatedAt: new Date().toISOString(),
  };
}

async function generatePrescriptionPDF(prescription: any, caseData: any, patient: any, doctor: any): Promise<string> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595, 842]);
  const { width, height } = page.getSize();
  
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  
  let y = height - 50;
  
  page.drawText("HomeoHealth", { x: 50, y, size: 24, font: boldFont, color: rgb(0.1, 0.5, 0.3) });
  y -= 20;
  page.drawText("Homeopathic Prescription", { x: 50, y, size: 12, font, color: rgb(0.4, 0.4, 0.4) });
  y -= 40;
  
  page.drawLine({ start: { x: 50, y }, end: { x: width - 50, y }, thickness: 1, color: rgb(0.8, 0.8, 0.8) });
  y -= 30;
  
  page.drawText(`Patient: ${patient.name}`, { x: 50, y, size: 12, font: boldFont });
  page.drawText(`Date: ${new Date().toLocaleDateString()}`, { x: 400, y, size: 10, font });
  y -= 20;
  
  if (patient.age) {
    page.drawText(`Age: ${patient.age} years`, { x: 50, y, size: 10, font });
    if (patient.gender) {
      page.drawText(`Gender: ${patient.gender}`, { x: 200, y, size: 10, font });
    }
    y -= 20;
  }
  y -= 10;
  
  page.drawText(`Doctor: Dr. ${doctor.name}`, { x: 50, y, size: 12, font: boldFont });
  y -= 15;
  page.drawText(`Qualification: ${doctor.qualification || "BHMS"}`, { x: 50, y, size: 10, font });
  page.drawText(`Reg. No: ${doctor.registrationNumber || "N/A"}`, { x: 300, y, size: 10, font });
  y -= 30;
  
  page.drawLine({ start: { x: 50, y }, end: { x: width - 50, y }, thickness: 1, color: rgb(0.8, 0.8, 0.8) });
  y -= 25;
  
  page.drawText("Chief Complaint:", { x: 50, y, size: 11, font: boldFont });
  y -= 15;
  page.drawText(caseData.chiefComplaint || "N/A", { x: 50, y, size: 10, font });
  y -= 30;
  
  page.drawText("Prescription:", { x: 50, y, size: 14, font: boldFont, color: rgb(0.1, 0.5, 0.3) });
  y -= 25;
  
  const medicines = prescription.medicines as any[];
  for (const med of medicines) {
    page.drawText(`Rx.  ${med.name} - ${med.potency}`, { x: 50, y, size: 11, font: boldFont });
    y -= 18;
    page.drawText(`     Dose: ${med.dose}, ${med.frequency}`, { x: 50, y, size: 10, font });
    y -= 15;
    page.drawText(`     Duration: ${med.duration}`, { x: 50, y, size: 10, font });
    if (med.instructions) {
      y -= 15;
      page.drawText(`     Note: ${med.instructions}`, { x: 50, y, size: 9, font, color: rgb(0.5, 0.5, 0.5) });
    }
    y -= 25;
  }
  
  if (prescription.advice) {
    page.drawText("Advice:", { x: 50, y, size: 11, font: boldFont });
    y -= 18;
    
    const adviceLines = prescription.advice.match(/.{1,80}/g) || [prescription.advice];
    for (const line of adviceLines.slice(0, 3)) {
      page.drawText(line, { x: 50, y, size: 10, font });
      y -= 15;
    }
    y -= 10;
  }
  
  if (prescription.followUpDate) {
    page.drawText(`Follow-up: ${new Date(prescription.followUpDate).toLocaleDateString()}`, { x: 50, y, size: 10, font: boldFont });
    y -= 30;
  }
  
  page.drawLine({ start: { x: 50, y: 100 }, end: { x: width - 50, y: 100 }, thickness: 1, color: rgb(0.8, 0.8, 0.8) });
  page.drawText("This prescription is generated by HomeoHealth platform.", { x: 50, y: 80, size: 8, font, color: rgb(0.5, 0.5, 0.5) });
  page.drawText("Verified by licensed homeopathic practitioner.", { x: 50, y: 68, size: 8, font, color: rgb(0.5, 0.5, 0.5) });
  
  const pdfBytes = await pdfDoc.save();
  
  const publicDir = path.join(process.cwd(), "client", "public", "prescriptions");
  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }
  
  const fileName = `prescription-${prescription.id}.pdf`;
  const filePath = path.join(publicDir, fileName);
  fs.writeFileSync(filePath, pdfBytes);
  
  return `/prescriptions/${fileName}`;
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  app.get("/api/auth/me", authMiddleware(), async (req: AuthenticatedRequest, res) => {
    try {
      let user: any = null;
      if (req.user?.role === "patient") {
        user = await storage.getPatientById(req.user.id);
      } else if (req.user?.role === "doctor") {
        user = await storage.getDoctorById(req.user.id);
      } else if (req.user?.role === "admin") {
        user = await storage.getAdminById(req.user.id);
      }
      
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      const { password, ...safeUser } = user;
      res.json({ user: { ...safeUser, role: req.user?.role } });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/auth/patient/register", async (req, res) => {
    try {
      const data = patientRegisterSchema.parse(req.body);
      
      const existing = await storage.getPatientByPhone(data.phone);
      if (existing) {
        return res.status(400).json({ message: "Phone number already registered" });
      }
      
      const hashedPassword = await bcrypt.hash(data.password, 10);
      const now = new Date();
      
      const patientData: any = {
        name: data.name,
        phone: data.phone,
        email: data.email,
        password: hashedPassword,
        age: data.age,
        dateOfBirth: data.dateOfBirth,
        gender: data.gender,
        consentGiven: data.consentGiven,
        consentTimestamp: data.consentGiven ? now : null,
        guardianName: data.guardianName,
        guardianPhone: data.guardianPhone,
        guardianConsentGiven: data.guardianConsentGiven,
        guardianConsentTimestamp: data.guardianConsentGiven ? now : null,
      };
      
      const patient = await storage.createPatient(patientData);
      
      const token = jwt.sign({ id: patient.id, role: "patient" }, JWT_SECRET, { expiresIn: "7d" });
      res.cookie("token", token, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 });
      
      const { password, ...safePatient } = patient;
      res.json({ user: { ...safePatient, role: "patient" } });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/auth/patient/login", async (req, res) => {
    try {
      const { phone, password } = req.body;
      
      const patient = await storage.getPatientByPhone(phone);
      if (!patient) {
        return res.status(401).json({ message: "Invalid credentials" });
      }
      
      const valid = await bcrypt.compare(password, patient.password);
      if (!valid) {
        return res.status(401).json({ message: "Invalid credentials" });
      }
      
      const token = jwt.sign({ id: patient.id, role: "patient" }, JWT_SECRET, { expiresIn: "7d" });
      res.cookie("token", token, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 });
      
      const { password: _, ...safePatient } = patient;
      res.json({ user: { ...safePatient, role: "patient" } });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/auth/doctor/register", async (req, res) => {
    try {
      const data = doctorRegisterSchema.parse(req.body);
      
      const existing = await storage.getDoctorByEmail(data.email);
      if (existing) {
        return res.status(400).json({ message: "Email already registered" });
      }
      
      const hashedPassword = await bcrypt.hash(data.password, 10);
      const doctor = await storage.createDoctor({ ...data, password: hashedPassword });
      
      const token = jwt.sign({ id: doctor.id, role: "doctor" }, JWT_SECRET, { expiresIn: "7d" });
      res.cookie("token", token, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 });
      
      const { password, ...safeDoctor } = doctor;
      res.json({ user: { ...safeDoctor, role: "doctor", profileComplete: false } });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/auth/doctor/login", async (req, res) => {
    try {
      const { email, password } = loginSchema.parse(req.body);
      
      const doctor = await storage.getDoctorByEmail(email);
      if (!doctor) {
        return res.status(401).json({ message: "Invalid credentials" });
      }
      
      const valid = await bcrypt.compare(password, doctor.password);
      if (!valid) {
        return res.status(401).json({ message: "Invalid credentials" });
      }
      
      const token = jwt.sign({ id: doctor.id, role: "doctor" }, JWT_SECRET, { expiresIn: "7d" });
      res.cookie("token", token, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 });
      
      const { password: _, ...safeDoctor } = doctor;
      res.json({ user: { ...safeDoctor, role: "doctor" } });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/auth/admin/login", async (req, res) => {
    try {
      const { email, password } = loginSchema.parse(req.body);
      
      const admin = await storage.getAdminByEmail(email);
      if (!admin) {
        return res.status(401).json({ message: "Invalid credentials" });
      }
      
      const valid = await bcrypt.compare(password, admin.password);
      if (!valid) {
        return res.status(401).json({ message: "Invalid credentials" });
      }
      
      const token = jwt.sign({ id: admin.id, role: "admin" }, JWT_SECRET, { expiresIn: "7d" });
      res.cookie("token", token, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 });
      
      const { password: _, ...safeAdmin } = admin;
      res.json({ user: { ...safeAdmin, role: "admin" } });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/auth/logout", (req, res) => {
    res.clearCookie("token");
    res.json({ success: true });
  });

  app.get("/api/patient/current-case", authMiddleware(["patient"]), async (req: AuthenticatedRequest, res) => {
    try {
      const activeCase = await storage.getActiveCaseByPatient(req.user!.id);
      
      if (!activeCase) {
        return res.json(null);
      }
      
      const messages = await storage.getMessagesByCase(activeCase.id);
      const prescription = await storage.getPrescriptionByCase(activeCase.id);
      const payment = await storage.getPaymentByCase(activeCase.id);
      
      let doctor = null;
      if (activeCase.doctorId) {
        const d = await storage.getDoctorById(activeCase.doctorId);
        if (d) {
          doctor = { id: d.id, name: d.name, qualification: d.qualification, status: d.status };
        }
      }
      
      res.json({ ...activeCase, messages, prescription, payment, doctor });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/patient/case/start", authMiddleware(["patient"]), async (req: AuthenticatedRequest, res) => {
    try {
      const { type } = req.body;
      
      const newCase = await storage.createCase({
        patientId: req.user!.id,
        caseType: type || "fresh",
        state: "menu_shown",
      });
      
      await storage.createMessage({
        caseId: newCase.id,
        senderType: "system",
        content: type === "followup" 
          ? "Welcome back! Let's continue with your follow-up consultation. Please describe how you've been feeling since your last visit."
          : "Welcome to HomeoHealth! I'm here to help understand your health concerns. Please describe your main complaint or symptom.",
      });
      
      await storage.updateCase(newCase.id, { state: "fresh_cc_captured" });
      
      const messages = await storage.getMessagesByCase(newCase.id);
      res.json({ ...newCase, state: "fresh_cc_captured", messages });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/patient/case/:id/respond", authMiddleware(["patient"]), async (req: AuthenticatedRequest, res) => {
    try {
      const { id } = req.params;
      const { response } = req.body;
      
      const caseData = await storage.getCaseById(id);
      if (!caseData || caseData.patientId !== req.user!.id) {
        return res.status(404).json({ message: "Case not found" });
      }
      
      await storage.createMessage({
        caseId: id,
        senderType: "patient",
        content: response,
      });
      
      if (caseData.state === "fresh_cc_captured") {
        const category = detectCategory(response);
        await storage.updateCase(id, { 
          chiefComplaint: response, 
          complaintCategory: category,
          state: "fresh_qa_in_progress" 
        });
        
        const questions = INTAKE_QUESTIONS[category] || INTAKE_QUESTIONS.default;
        await storage.createMessage({
          caseId: id,
          senderType: "ai",
          content: questions[0].text,
        });
        
      } else if (caseData.state === "fresh_qa_in_progress") {
        const answers = await storage.getIntakeAnswersByCase(id);
        const category = caseData.complaintCategory || "default";
        const questions = INTAKE_QUESTIONS[category] || INTAKE_QUESTIONS.default;
        const currentQuestionIndex = answers.length;
        
        if (currentQuestionIndex < questions.length) {
          const currentQuestion = questions[currentQuestionIndex];
          await storage.createIntakeAnswer({
            caseId: id,
            questionId: currentQuestion.id,
            questionText: currentQuestion.text,
            answer: response,
            skipped: false,
          });
        }
        
        const nextQuestionIndex = currentQuestionIndex + 1;
        
        if (nextQuestionIndex < questions.length) {
          await storage.createMessage({
            caseId: id,
            senderType: "ai",
            content: questions[nextQuestionIndex].text,
          });
        } else {
          const allAnswers = await storage.getIntakeAnswersByCase(id);
          const summary = generateCaseSummary(caseData.chiefComplaint || "", allAnswers);
          const draft = generateDraftPrescription(caseData.chiefComplaint || "", category);
          
          await storage.createAiOutput({ caseId: id, outputType: "case_summary", content: summary });
          await storage.createAiOutput({ caseId: id, outputType: "draft_prescription", content: draft });
          
          if (summary.redFlags.length > 0) {
            await storage.createMessage({
              caseId: id,
              senderType: "system",
              content: `⚠️ IMPORTANT: Some of your symptoms require immediate medical attention. Please consider visiting a hospital or emergency room. Red flags detected: ${summary.redFlags.join(", ")}`,
            });
          }
          
          await storage.createMessage({
            caseId: id,
            senderType: "system",
            content: "Thank you for providing all the information. Your case is now being assigned to a verified homeopathic doctor.",
          });
          
          await storage.updateCase(id, { state: "case_ready_waiting_doctor_assign" });
          
          const doctor = await storage.getAvailableDoctor();
          if (doctor) {
            await storage.updateCase(id, { doctorId: doctor.id, state: "doctor_assigned" });
            await storage.updateDoctor(doctor.id, { currentCaseCount: (doctor.currentCaseCount || 0) + 1 });
            
            await storage.createMessage({
              caseId: id,
              senderType: "system",
              content: `Your case has been assigned to Dr. ${doctor.name}. The doctor will review your case and provide a prescription soon.`,
            });
          }
        }
      } else if (caseData.state === "consult_in_progress") {
        // Patient message during consultation
      }
      
      const updatedCase = await storage.getCaseById(id);
      const messages = await storage.getMessagesByCase(id);
      res.json({ ...updatedCase, messages });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/patient/case/:id/skip", authMiddleware(["patient"]), async (req: AuthenticatedRequest, res) => {
    try {
      const { id } = req.params;
      
      const caseData = await storage.getCaseById(id);
      if (!caseData || caseData.patientId !== req.user!.id) {
        return res.status(404).json({ message: "Case not found" });
      }
      
      if (caseData.state !== "fresh_qa_in_progress") {
        return res.status(400).json({ message: "Cannot skip at this stage" });
      }
      
      const answers = await storage.getIntakeAnswersByCase(id);
      const category = caseData.complaintCategory || "default";
      const questions = INTAKE_QUESTIONS[category] || INTAKE_QUESTIONS.default;
      const currentQuestionIndex = answers.length;
      
      if (currentQuestionIndex < questions.length) {
        const currentQuestion = questions[currentQuestionIndex];
        await storage.createIntakeAnswer({
          caseId: id,
          questionId: currentQuestion.id,
          questionText: currentQuestion.text,
          answer: "Skipped",
          skipped: true,
        });
      }
      
      const nextQuestionIndex = currentQuestionIndex + 1;
      
      if (nextQuestionIndex < questions.length) {
        await storage.createMessage({
          caseId: id,
          senderType: "ai",
          content: questions[nextQuestionIndex].text,
        });
      } else {
        const allAnswers = await storage.getIntakeAnswersByCase(id);
        const summary = generateCaseSummary(caseData.chiefComplaint || "", allAnswers);
        const draft = generateDraftPrescription(caseData.chiefComplaint || "", category);
        
        await storage.createAiOutput({ caseId: id, outputType: "case_summary", content: summary });
        await storage.createAiOutput({ caseId: id, outputType: "draft_prescription", content: draft });
        
        await storage.createMessage({
          caseId: id,
          senderType: "system",
          content: "Thank you. Your case is now being assigned to a doctor.",
        });
        
        await storage.updateCase(id, { state: "case_ready_waiting_doctor_assign" });
        
        const doctor = await storage.getAvailableDoctor();
        if (doctor) {
          await storage.updateCase(id, { doctorId: doctor.id, state: "doctor_assigned" });
          await storage.updateDoctor(doctor.id, { currentCaseCount: (doctor.currentCaseCount || 0) + 1 });
          
          await storage.createMessage({
            caseId: id,
            senderType: "system",
            content: `Your case has been assigned to Dr. ${doctor.name}.`,
          });
        }
      }
      
      const messages = await storage.getMessagesByCase(id);
      res.json({ messages });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/patient/case/:id/payment/initiate", authMiddleware(["patient"]), async (req: AuthenticatedRequest, res) => {
    try {
      const { id } = req.params;
      
      const caseData = await storage.getCaseById(id);
      if (!caseData || caseData.patientId !== req.user!.id) {
        return res.status(404).json({ message: "Case not found" });
      }
      
      let doctor = null;
      if (caseData.doctorId) {
        doctor = await storage.getDoctorById(caseData.doctorId);
      }
      
      const amount = doctor?.consultationFee || 500;
      
      const payment = await storage.createPayment({
        caseId: id,
        patientId: req.user!.id,
        amount,
        status: "pending",
      });
      
      res.json({ payment });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/patient/payment/:id/simulate-success", authMiddleware(["patient"]), async (req: AuthenticatedRequest, res) => {
    try {
      const { id } = req.params;
      
      const payment = await storage.getPaymentById(id);
      if (!payment || payment.patientId !== req.user!.id) {
        return res.status(404).json({ message: "Payment not found" });
      }
      
      await storage.updatePayment(id, { 
        status: "verified", 
        verifiedAt: new Date(),
        gatewayRef: `MOCK-${Date.now()}`,
      });
      
      await storage.updateCase(payment.caseId, { state: "payment_success_prescription_released" });
      
      await storage.createMessage({
        caseId: payment.caseId,
        senderType: "system",
        content: "Payment successful! Your prescription is now available for download.",
      });
      
      await storage.createAuditLog({
        action: "payment_verified",
        entityType: "payment",
        entityId: id,
        userId: req.user!.id,
        userRole: "patient",
        details: { amount: payment.amount },
      });
      
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/patient/prescription/:id/order", authMiddleware(["patient"]), async (req: AuthenticatedRequest, res) => {
    try {
      const { id } = req.params;
      
      const prescription = await storage.getPrescriptionByCase(id);
      if (!prescription) {
        return res.status(404).json({ message: "Prescription not found" });
      }
      
      const caseData = await storage.getCaseById(prescription.caseId);
      if (!caseData || caseData.patientId !== req.user!.id) {
        return res.status(403).json({ message: "Unauthorized" });
      }
      
      const pharmacies = await storage.getPharmacyPartners();
      const activePharmacy = pharmacies.find(p => p.isActive);
      
      await storage.createMedicineOrder({
        prescriptionId: prescription.id,
        patientId: req.user!.id,
        pharmacyPartnerId: activePharmacy?.id,
      });
      
      await storage.updateCase(caseData.id, { state: "medicine_order_offered" });
      
      await storage.createMessage({
        caseId: caseData.id,
        senderType: "system",
        content: activePharmacy 
          ? `Your medicine order has been placed and assigned to ${activePharmacy.name}. You will be contacted for delivery.`
          : "Your medicine order has been placed. A pharmacy will be assigned shortly.",
      });
      
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/doctor/profile", authMiddleware(["doctor"]), async (req: AuthenticatedRequest, res) => {
    try {
      const doctor = await storage.getDoctorById(req.user!.id);
      if (!doctor) {
        return res.status(404).json({ message: "Doctor not found" });
      }
      
      const { password, ...safeDoctor } = doctor;
      res.json(safeDoctor);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/doctor/profile", authMiddleware(["doctor"]), async (req: AuthenticatedRequest, res) => {
    try {
      const data = doctorOnboardingSchema.parse(req.body);
      
      await storage.updateDoctor(req.user!.id, {
        ...data,
        profileComplete: true,
      });
      
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/doctor/submit-for-review", authMiddleware(["doctor"]), async (req: AuthenticatedRequest, res) => {
    try {
      await storage.updateDoctor(req.user!.id, { status: "under_review" });
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/doctor/toggle-availability", authMiddleware(["doctor"]), async (req: AuthenticatedRequest, res) => {
    try {
      const doctor = await storage.getDoctorById(req.user!.id);
      if (!doctor) {
        return res.status(404).json({ message: "Doctor not found" });
      }
      
      await storage.updateDoctor(req.user!.id, { isAvailable: !doctor.isAvailable });
      res.json({ success: true, isAvailable: !doctor.isAvailable });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/doctor/cases", authMiddleware(["doctor"]), async (req: AuthenticatedRequest, res) => {
    try {
      const cases = await storage.getCasesByDoctor(req.user!.id);
      
      const casesWithPatients = await Promise.all(cases.map(async (c) => {
        const patient = await storage.getPatientById(c.patientId);
        return {
          ...c,
          patient: patient ? { id: patient.id, name: patient.name, age: patient.age, gender: patient.gender } : null,
        };
      }));
      
      res.json(casesWithPatients);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/doctor/case/:id", authMiddleware(["doctor"]), async (req: AuthenticatedRequest, res) => {
    try {
      const { id } = req.params;
      
      const caseData = await storage.getCaseById(id);
      if (!caseData || caseData.doctorId !== req.user!.id) {
        return res.status(404).json({ message: "Case not found" });
      }
      
      const patient = await storage.getPatientById(caseData.patientId);
      const messages = await storage.getMessagesByCase(id);
      const intakeAnswers = await storage.getIntakeAnswersByCase(id);
      const aiOutputs = await storage.getAiOutputsByCase(id);
      const prescription = await storage.getPrescriptionByCase(id);
      
      res.json({
        ...caseData,
        patient: patient ? { id: patient.id, name: patient.name, age: patient.age, gender: patient.gender, phone: patient.phone } : null,
        messages,
        intakeAnswers,
        aiOutputs,
        prescription,
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/doctor/case/:id/message", authMiddleware(["doctor"]), async (req: AuthenticatedRequest, res) => {
    try {
      const { id } = req.params;
      const { content } = req.body;
      
      const caseData = await storage.getCaseById(id);
      if (!caseData || caseData.doctorId !== req.user!.id) {
        return res.status(404).json({ message: "Case not found" });
      }
      
      if (caseData.state === "doctor_assigned") {
        await storage.updateCase(id, { state: "consult_in_progress" });
      }
      
      await storage.createMessage({
        caseId: id,
        senderType: "doctor",
        senderId: req.user!.id,
        content,
      });
      
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/doctor/case/:id/prescription", authMiddleware(["doctor"]), async (req: AuthenticatedRequest, res) => {
    try {
      const { id } = req.params;
      const { medicines, advice, followUpDays, expectedImprovementTimeline } = req.body;
      
      const caseData = await storage.getCaseById(id);
      if (!caseData || caseData.doctorId !== req.user!.id) {
        return res.status(404).json({ message: "Case not found" });
      }
      
      // Check if prescription is already locked (payment completed)
      if (caseData.state === "payment_success_prescription_released" || 
          caseData.state === "medicine_order_offered" ||
          caseData.state === "completed") {
        return res.status(400).json({ message: "Prescription is locked after payment. Cannot modify." });
      }
      
      const followUpDate = new Date();
      followUpDate.setDate(followUpDate.getDate() + (followUpDays || 14));
      
      const prescription = await storage.createPrescription({
        caseId: id,
        doctorId: req.user!.id,
        medicines,
        advice,
        followUpDate,
        expectedImprovementTimeline: expectedImprovementTimeline || null,
        isDraft: false,
      });
      
      const patient = await storage.getPatientById(caseData.patientId);
      const doctor = await storage.getDoctorById(req.user!.id);
      
      if (patient && doctor) {
        const pdfUrl = await generatePrescriptionPDF(prescription, caseData, patient, doctor);
        await storage.updatePrescription(prescription.id, { pdfUrl, submittedAt: new Date() });
      }
      
      const doctorData = await storage.getDoctorById(req.user!.id);
      const payment = await storage.createPayment({
        caseId: id,
        patientId: caseData.patientId,
        amount: doctorData?.consultationFee || 500,
        status: "pending",
      });
      
      await storage.updateCase(id, { state: "prescription_ready_payment_pending" });
      
      await storage.createMessage({
        caseId: id,
        senderType: "system",
        content: "Dr. " + (doctor?.name || "Your doctor") + " has prepared your prescription. Please complete the payment to access it.",
      });
      
      await storage.createAuditLog({
        action: "prescription_submitted",
        entityType: "prescription",
        entityId: prescription.id,
        userId: req.user!.id,
        userRole: "doctor",
      });
      
      res.json({ success: true, prescription });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/admin/stats", authMiddleware(["admin"]), async (req, res) => {
    try {
      const stats = await storage.getStats();
      res.json(stats);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/admin/doctors/pending", authMiddleware(["admin"]), async (req, res) => {
    try {
      const pending = await storage.getDoctorsByStatus("pending");
      const underReview = await storage.getDoctorsByStatus("under_review");
      
      const allPending = [...pending, ...underReview].map(d => {
        const { password, ...safe } = d;
        return safe;
      });
      
      res.json(allPending);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/admin/doctors", authMiddleware(["admin"]), async (req, res) => {
    try {
      const doctors = await storage.getAllDoctors();
      res.json(doctors.map(d => {
        const { password, ...safe } = d;
        return safe;
      }));
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/admin/doctor/:id/review", authMiddleware(["admin"]), async (req: AuthenticatedRequest, res) => {
    try {
      const { id } = req.params;
      const { decision, notes } = req.body;
      
      // Require notes for rejection or change requests
      if ((decision === "reject" || decision === "request_changes") && (!notes || !notes.trim())) {
        return res.status(400).json({ 
          message: decision === "reject" 
            ? "Please provide a reason for rejecting this doctor." 
            : "Please specify what changes are needed." 
        });
      }
      
      const newStatus = decision === "approve" ? "approved" : decision === "reject" ? "rejected" : "pending";
      
      await storage.updateDoctor(id, { 
        status: newStatus,
        isAvailable: decision === "approve" ? true : false,
      });
      
      await storage.createDoctorVerificationReview({
        doctorId: id,
        adminId: req.user!.id,
        decision,
        notes,
      });
      
      await storage.createAuditLog({
        action: `doctor_${decision}`,
        entityType: "doctor",
        entityId: id,
        userId: req.user!.id,
        userRole: "admin",
        details: { notes },
      });
      
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/admin/doctor/:id/suspend", authMiddleware(["admin"]), async (req: AuthenticatedRequest, res) => {
    try {
      const { id } = req.params;
      
      await storage.updateDoctor(id, { status: "suspended", isAvailable: false });
      
      await storage.createAuditLog({
        action: "doctor_suspended",
        entityType: "doctor",
        entityId: id,
        userId: req.user!.id,
        userRole: "admin",
      });
      
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/admin/doctor/:id/activate", authMiddleware(["admin"]), async (req: AuthenticatedRequest, res) => {
    try {
      const { id } = req.params;
      
      await storage.updateDoctor(id, { status: "approved", isAvailable: true });
      
      await storage.createAuditLog({
        action: "doctor_activated",
        entityType: "doctor",
        entityId: id,
        userId: req.user!.id,
        userRole: "admin",
      });
      
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/admin/pharmacies", authMiddleware(["admin"]), async (req, res) => {
    try {
      const pharmacies = await storage.getPharmacyPartners();
      res.json(pharmacies);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/admin/pharmacy", authMiddleware(["admin"]), async (req, res) => {
    try {
      const { name, address, phone } = req.body;
      const pharmacy = await storage.createPharmacyPartner({ name, address, phone });
      res.json(pharmacy);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.patch("/api/admin/pharmacy/:id", authMiddleware(["admin"]), async (req, res) => {
    try {
      const { id } = req.params;
      const { isActive } = req.body;
      const pharmacy = await storage.updatePharmacyPartner(id, { isActive });
      res.json(pharmacy);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  return httpServer;
}
