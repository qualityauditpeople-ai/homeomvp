import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, boolean, timestamp, jsonb, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const userRoleEnum = pgEnum("user_role", ["patient", "doctor", "admin"]);
export const doctorStatusEnum = pgEnum("doctor_status", ["pending", "under_review", "approved", "rejected", "suspended"]);
export const caseStateEnum = pgEnum("case_state", [
  "new_lead", "welcome_shown", "registration_pending", "registered", "menu_shown",
  "fresh_cc_captured", "fresh_qa_in_progress", "case_ready_waiting_doctor_assign",
  "doctor_assigned", "consult_in_progress", "prescription_ready_payment_pending",
  "payment_success_prescription_released", "medicine_order_offered", "delivery_in_progress",
  "follow_up_scheduled", "completed"
]);
export const paymentStatusEnum = pgEnum("payment_status", ["pending", "verified", "failed", "refunded"]);
export const consultModeEnum = pgEnum("consult_mode", ["chat", "call", "video"]);
export const messageTypeEnum = pgEnum("message_type", ["system", "patient", "doctor", "ai"]);

export const patients = pgTable("patients", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  email: text("email").unique(),
  phone: text("phone").notNull().unique(),
  age: integer("age"),
  dateOfBirth: text("date_of_birth"),
  gender: text("gender"),
  password: text("password").notNull(),
  consentGiven: boolean("consent_given").default(false),
  consentTimestamp: timestamp("consent_timestamp"),
  guardianName: text("guardian_name"),
  guardianPhone: text("guardian_phone"),
  guardianConsentGiven: boolean("guardian_consent_given").default(false),
  guardianConsentTimestamp: timestamp("guardian_consent_timestamp"),
  languagePreference: text("language_preference").default("english"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const doctors = pgTable("doctors", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  phone: text("phone").notNull().unique(),
  password: text("password").notNull(),
  status: doctorStatusEnum("status").default("pending").notNull(),
  profileComplete: boolean("profile_complete").default(false),
  specialty: text("specialty"),
  experience: integer("experience"),
  qualification: text("qualification"),
  registrationNumber: text("registration_number"),
  bio: text("bio"),
  consultationFee: integer("consultation_fee").default(500),
  languages: text("languages").array(),
  consultModes: text("consult_modes").array(),
  isAvailable: boolean("is_available").default(false),
  currentCaseCount: integer("current_case_count").default(0),
  maxCasesPerDay: integer("max_cases_per_day").default(10),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const adminUsers = pgTable("admin_users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const doctorDocuments = pgTable("doctor_documents", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  doctorId: varchar("doctor_id").references(() => doctors.id).notNull(),
  documentType: text("document_type").notNull(),
  fileName: text("file_name").notNull(),
  fileUrl: text("file_url").notNull(),
  uploadedAt: timestamp("uploaded_at").defaultNow().notNull(),
});

export const doctorVerificationReviews = pgTable("doctor_verification_reviews", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  doctorId: varchar("doctor_id").references(() => doctors.id).notNull(),
  adminId: varchar("admin_id").references(() => adminUsers.id).notNull(),
  decision: text("decision").notNull(),
  reason: text("reason"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const doctorNotifications = pgTable("doctor_notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  doctorId: varchar("doctor_id").references(() => doctors.id).notNull(),
  type: text("type").notNull(),
  title: text("title").notNull(),
  message: text("message").notNull(),
  isRead: boolean("is_read").default(false),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const platformConfig = pgTable("platform_config", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  key: text("key").notNull().unique(),
  value: text("value").notNull(),
  description: text("description"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const doctorAvailability = pgTable("doctor_availability", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  doctorId: varchar("doctor_id").references(() => doctors.id).notNull(),
  dayOfWeek: integer("day_of_week").notNull(),
  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),
});

export const cases = pgTable("cases", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  patientId: varchar("patient_id").references(() => patients.id).notNull(),
  doctorId: varchar("doctor_id").references(() => doctors.id),
  caseType: text("case_type").default("fresh").notNull(),
  state: caseStateEnum("state").default("new_lead").notNull(),
  chiefComplaint: text("chief_complaint"),
  complaintCategory: text("complaint_category"),
  priority: integer("priority").default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const messages = pgTable("messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  caseId: varchar("case_id").references(() => cases.id).notNull(),
  senderType: messageTypeEnum("sender_type").notNull(),
  senderId: varchar("sender_id"),
  content: text("content").notNull(),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const intakeAnswers = pgTable("intake_answers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  caseId: varchar("case_id").references(() => cases.id).notNull(),
  questionId: text("question_id").notNull(),
  questionText: text("question_text").notNull(),
  answer: text("answer").notNull(),
  skipped: boolean("skipped").default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const aiOutputs = pgTable("ai_outputs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  caseId: varchar("case_id").references(() => cases.id).notNull(),
  outputType: text("output_type").notNull(),
  content: jsonb("content").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const prescriptions = pgTable("prescriptions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  caseId: varchar("case_id").references(() => cases.id).notNull(),
  doctorId: varchar("doctor_id").references(() => doctors.id).notNull(),
  version: integer("version").default(1).notNull(),
  isDraft: boolean("is_draft").default(true),
  isLocked: boolean("is_locked").default(false),
  medicines: jsonb("medicines").notNull(),
  advice: text("advice"),
  expectedImprovementTimeline: text("expected_improvement_timeline"),
  followUpDate: timestamp("follow_up_date"),
  pdfUrl: text("pdf_url"),
  revisionReason: text("revision_reason"),
  previousVersionId: varchar("previous_version_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  submittedAt: timestamp("submitted_at"),
});

export const payments = pgTable("payments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  caseId: varchar("case_id").references(() => cases.id).notNull(),
  patientId: varchar("patient_id").references(() => patients.id).notNull(),
  amount: integer("amount").notNull(),
  status: paymentStatusEnum("status").default("pending").notNull(),
  gatewayRef: text("gateway_ref"),
  verifiedAt: timestamp("verified_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const medicineOrders = pgTable("medicine_orders", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  prescriptionId: varchar("prescription_id").references(() => prescriptions.id).notNull(),
  patientId: varchar("patient_id").references(() => patients.id).notNull(),
  pharmacyPartnerId: varchar("pharmacy_partner_id").references(() => pharmacyPartners.id),
  status: text("status").default("pending").notNull(),
  deliveryAddress: text("delivery_address"),
  totalAmount: integer("total_amount"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const pharmacyPartners = pgTable("pharmacy_partners", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  address: text("address").notNull(),
  phone: text("phone").notNull(),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const auditLogs = pgTable("audit_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: varchar("entity_id").notNull(),
  userId: varchar("user_id"),
  userRole: text("user_role"),
  details: jsonb("details"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertPatientSchema = createInsertSchema(patients).omit({ id: true, createdAt: true });
export const insertDoctorSchema = createInsertSchema(doctors).omit({ id: true, createdAt: true, status: true, profileComplete: true, currentCaseCount: true });
export const insertAdminSchema = createInsertSchema(adminUsers).omit({ id: true, createdAt: true });
export const insertCaseSchema = createInsertSchema(cases).omit({ id: true, createdAt: true, updatedAt: true });
export const insertMessageSchema = createInsertSchema(messages).omit({ id: true, createdAt: true });
export const insertPrescriptionSchema = createInsertSchema(prescriptions).omit({ id: true, createdAt: true });
export const insertPaymentSchema = createInsertSchema(payments).omit({ id: true, createdAt: true });
export const insertPharmacyPartnerSchema = createInsertSchema(pharmacyPartners).omit({ id: true, createdAt: true });

export type Patient = typeof patients.$inferSelect;
export type InsertPatient = z.infer<typeof insertPatientSchema>;
export type Doctor = typeof doctors.$inferSelect;
export type InsertDoctor = z.infer<typeof insertDoctorSchema>;
export type AdminUser = typeof adminUsers.$inferSelect;
export type InsertAdmin = z.infer<typeof insertAdminSchema>;
export type Case = typeof cases.$inferSelect;
export type InsertCase = z.infer<typeof insertCaseSchema>;
export type Message = typeof messages.$inferSelect;
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type Prescription = typeof prescriptions.$inferSelect;
export type InsertPrescription = z.infer<typeof insertPrescriptionSchema>;
export type Payment = typeof payments.$inferSelect;
export type InsertPayment = z.infer<typeof insertPaymentSchema>;
export type DoctorDocument = typeof doctorDocuments.$inferSelect;
export type DoctorVerificationReview = typeof doctorVerificationReviews.$inferSelect;
export type DoctorAvailability = typeof doctorAvailability.$inferSelect;
export type IntakeAnswer = typeof intakeAnswers.$inferSelect;
export type AiOutput = typeof aiOutputs.$inferSelect;
export type MedicineOrder = typeof medicineOrders.$inferSelect;
export type PharmacyPartner = typeof pharmacyPartners.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;
export type DoctorNotification = typeof doctorNotifications.$inferSelect;
export type PlatformConfig = typeof platformConfig.$inferSelect;

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export const patientRegisterSchema = z.object({
  name: z.string().min(2),
  phone: z.string().min(10),
  email: z.string().email().optional(),
  password: z.string().min(6),
  age: z.number().min(1).max(120).optional(),
  dateOfBirth: z.string().optional(),
  gender: z.string().optional(),
  consentGiven: z.boolean(),
  guardianName: z.string().optional(),
  guardianPhone: z.string().optional(),
  guardianConsentGiven: z.boolean().optional(),
});

export const doctorRegisterSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  phone: z.string().min(10),
  password: z.string().min(6),
});

export const doctorOnboardingSchema = z.object({
  specialty: z.string().min(2),
  experience: z.number().min(0),
  qualification: z.string().min(2),
  registrationNumber: z.string().min(2),
  bio: z.string().optional(),
  consultationFee: z.number().min(100),
  languages: z.array(z.string()),
  consultModes: z.array(z.string()),
});

export const medicineSchema = z.object({
  name: z.string(),
  potency: z.string(),
  dose: z.string(),
  frequency: z.string(),
  duration: z.string(),
  instructions: z.string().optional(),
});

export type Medicine = z.infer<typeof medicineSchema>;
