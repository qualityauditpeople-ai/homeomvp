import { db } from "./db";
import { eq, and, desc, sql, inArray } from "drizzle-orm";
import {
  patients, doctors, adminUsers, cases, messages, intakeAnswers,
  aiOutputs, prescriptions, payments, medicineOrders, pharmacyPartners,
  doctorDocuments, doctorVerificationReviews, auditLogs,
  type Patient, type InsertPatient, type Doctor, type InsertDoctor,
  type AdminUser, type InsertAdmin, type Case, type InsertCase,
  type Message, type InsertMessage, type Prescription, type InsertPrescription,
  type Payment, type InsertPayment, type PharmacyPartner, type IntakeAnswer,
  type AiOutput, type MedicineOrder, type DoctorDocument, type DoctorVerificationReview,
} from "@shared/schema";

export interface IStorage {
  getPatientById(id: string): Promise<Patient | undefined>;
  getPatientByPhone(phone: string): Promise<Patient | undefined>;
  createPatient(patient: InsertPatient): Promise<Patient>;
  
  getDoctorById(id: string): Promise<Doctor | undefined>;
  getDoctorByEmail(email: string): Promise<Doctor | undefined>;
  createDoctor(doctor: InsertDoctor): Promise<Doctor>;
  updateDoctor(id: string, data: Partial<Doctor>): Promise<Doctor | undefined>;
  getDoctorsByStatus(status: string): Promise<Doctor[]>;
  getAllDoctors(): Promise<Doctor[]>;
  getAvailableDoctor(): Promise<Doctor | undefined>;
  
  getAdminById(id: string): Promise<AdminUser | undefined>;
  getAdminByEmail(email: string): Promise<AdminUser | undefined>;
  createAdmin(admin: InsertAdmin): Promise<AdminUser>;
  
  getCaseById(id: string): Promise<Case | undefined>;
  getCasesByPatient(patientId: string): Promise<Case[]>;
  getCasesByDoctor(doctorId: string): Promise<Case[]>;
  getActiveCaseByPatient(patientId: string): Promise<Case | undefined>;
  createCase(caseData: InsertCase): Promise<Case>;
  updateCase(id: string, data: Partial<Case>): Promise<Case | undefined>;
  
  getMessagesByCase(caseId: string): Promise<Message[]>;
  createMessage(message: InsertMessage): Promise<Message>;
  
  getIntakeAnswersByCase(caseId: string): Promise<IntakeAnswer[]>;
  createIntakeAnswer(answer: { caseId: string; questionId: string; questionText: string; answer: string; skipped?: boolean }): Promise<IntakeAnswer>;
  
  getAiOutputsByCase(caseId: string): Promise<AiOutput[]>;
  createAiOutput(output: { caseId: string; outputType: string; content: any }): Promise<AiOutput>;
  
  getPrescriptionByCase(caseId: string): Promise<Prescription | undefined>;
  createPrescription(prescription: InsertPrescription): Promise<Prescription>;
  updatePrescription(id: string, data: Partial<Prescription>): Promise<Prescription | undefined>;
  
  getPaymentByCase(caseId: string): Promise<Payment | undefined>;
  getPaymentById(id: string): Promise<Payment | undefined>;
  createPayment(payment: InsertPayment): Promise<Payment>;
  updatePayment(id: string, data: Partial<Payment>): Promise<Payment | undefined>;
  
  getPharmacyPartners(): Promise<PharmacyPartner[]>;
  getPharmacyPartnerById(id: string): Promise<PharmacyPartner | undefined>;
  createPharmacyPartner(partner: { name: string; address: string; phone: string }): Promise<PharmacyPartner>;
  updatePharmacyPartner(id: string, data: Partial<PharmacyPartner>): Promise<PharmacyPartner | undefined>;
  
  createMedicineOrder(order: { prescriptionId: string; patientId: string; pharmacyPartnerId?: string; deliveryAddress?: string; totalAmount?: number }): Promise<MedicineOrder>;
  
  createDoctorVerificationReview(review: { doctorId: string; adminId: string; decision: string; notes?: string }): Promise<DoctorVerificationReview>;
  
  createAuditLog(log: { action: string; entityType: string; entityId: string; userId?: string; userRole?: string; details?: any }): Promise<void>;
  
  getStats(): Promise<{ totalDoctors: number; pendingVerifications: number; activeDoctors: number; totalPatients: number; totalCases: number; pharmacyPartners: number }>;
}

export class DatabaseStorage implements IStorage {
  async getPatientById(id: string): Promise<Patient | undefined> {
    const [patient] = await db.select().from(patients).where(eq(patients.id, id)).limit(1);
    return patient;
  }

  async getPatientByPhone(phone: string): Promise<Patient | undefined> {
    const [patient] = await db.select().from(patients).where(eq(patients.phone, phone)).limit(1);
    return patient;
  }

  async createPatient(patient: InsertPatient): Promise<Patient> {
    const [created] = await db.insert(patients).values(patient).returning();
    return created;
  }

  async getDoctorById(id: string): Promise<Doctor | undefined> {
    const [doctor] = await db.select().from(doctors).where(eq(doctors.id, id)).limit(1);
    return doctor;
  }

  async getDoctorByEmail(email: string): Promise<Doctor | undefined> {
    const [doctor] = await db.select().from(doctors).where(eq(doctors.email, email)).limit(1);
    return doctor;
  }

  async createDoctor(doctor: InsertDoctor): Promise<Doctor> {
    const [created] = await db.insert(doctors).values(doctor).returning();
    return created;
  }

  async updateDoctor(id: string, data: Partial<Doctor>): Promise<Doctor | undefined> {
    const [updated] = await db.update(doctors).set(data).where(eq(doctors.id, id)).returning();
    return updated;
  }

  async getDoctorsByStatus(status: string): Promise<Doctor[]> {
    return db.select().from(doctors).where(eq(doctors.status, status as any));
  }

  async getAllDoctors(): Promise<Doctor[]> {
    return db.select().from(doctors).orderBy(desc(doctors.createdAt));
  }

  async getAvailableDoctor(): Promise<Doctor | undefined> {
    const [doctor] = await db
      .select()
      .from(doctors)
      .where(
        and(
          eq(doctors.status, "approved"),
          eq(doctors.isAvailable, true)
        )
      )
      .orderBy(doctors.currentCaseCount)
      .limit(1);
    return doctor;
  }

  async getAdminById(id: string): Promise<AdminUser | undefined> {
    const [admin] = await db.select().from(adminUsers).where(eq(adminUsers.id, id)).limit(1);
    return admin;
  }

  async getAdminByEmail(email: string): Promise<AdminUser | undefined> {
    const [admin] = await db.select().from(adminUsers).where(eq(adminUsers.email, email)).limit(1);
    return admin;
  }

  async createAdmin(admin: InsertAdmin): Promise<AdminUser> {
    const [created] = await db.insert(adminUsers).values(admin).returning();
    return created;
  }

  async getCaseById(id: string): Promise<Case | undefined> {
    const [c] = await db.select().from(cases).where(eq(cases.id, id)).limit(1);
    return c;
  }

  async getCasesByPatient(patientId: string): Promise<Case[]> {
    return db.select().from(cases).where(eq(cases.patientId, patientId)).orderBy(desc(cases.createdAt));
  }

  async getCasesByDoctor(doctorId: string): Promise<Case[]> {
    return db.select().from(cases).where(eq(cases.doctorId, doctorId)).orderBy(desc(cases.createdAt));
  }

  async getActiveCaseByPatient(patientId: string): Promise<Case | undefined> {
    const [c] = await db
      .select()
      .from(cases)
      .where(
        and(
          eq(cases.patientId, patientId),
          sql`${cases.state} NOT IN ('completed', 'follow_up_scheduled')`
        )
      )
      .orderBy(desc(cases.createdAt))
      .limit(1);
    return c;
  }

  async createCase(caseData: InsertCase): Promise<Case> {
    const [created] = await db.insert(cases).values(caseData).returning();
    return created;
  }

  async updateCase(id: string, data: Partial<Case>): Promise<Case | undefined> {
    const [updated] = await db.update(cases).set({ ...data, updatedAt: new Date() }).where(eq(cases.id, id)).returning();
    return updated;
  }

  async getMessagesByCase(caseId: string): Promise<Message[]> {
    return db.select().from(messages).where(eq(messages.caseId, caseId)).orderBy(messages.createdAt);
  }

  async createMessage(message: InsertMessage): Promise<Message> {
    const [created] = await db.insert(messages).values(message).returning();
    return created;
  }

  async getIntakeAnswersByCase(caseId: string): Promise<IntakeAnswer[]> {
    return db.select().from(intakeAnswers).where(eq(intakeAnswers.caseId, caseId)).orderBy(intakeAnswers.createdAt);
  }

  async createIntakeAnswer(answer: { caseId: string; questionId: string; questionText: string; answer: string; skipped?: boolean }): Promise<IntakeAnswer> {
    const [created] = await db.insert(intakeAnswers).values(answer).returning();
    return created;
  }

  async getAiOutputsByCase(caseId: string): Promise<AiOutput[]> {
    return db.select().from(aiOutputs).where(eq(aiOutputs.caseId, caseId));
  }

  async createAiOutput(output: { caseId: string; outputType: string; content: any }): Promise<AiOutput> {
    const [created] = await db.insert(aiOutputs).values(output).returning();
    return created;
  }

  async getPrescriptionByCase(caseId: string): Promise<Prescription | undefined> {
    const [p] = await db.select().from(prescriptions).where(eq(prescriptions.caseId, caseId)).orderBy(desc(prescriptions.version)).limit(1);
    return p;
  }

  async createPrescription(prescription: InsertPrescription): Promise<Prescription> {
    const [created] = await db.insert(prescriptions).values(prescription).returning();
    return created;
  }

  async updatePrescription(id: string, data: Partial<Prescription>): Promise<Prescription | undefined> {
    const [updated] = await db.update(prescriptions).set(data).where(eq(prescriptions.id, id)).returning();
    return updated;
  }

  async getPaymentByCase(caseId: string): Promise<Payment | undefined> {
    const [p] = await db.select().from(payments).where(eq(payments.caseId, caseId)).limit(1);
    return p;
  }

  async getPaymentById(id: string): Promise<Payment | undefined> {
    const [p] = await db.select().from(payments).where(eq(payments.id, id)).limit(1);
    return p;
  }

  async createPayment(payment: InsertPayment): Promise<Payment> {
    const [created] = await db.insert(payments).values(payment).returning();
    return created;
  }

  async updatePayment(id: string, data: Partial<Payment>): Promise<Payment | undefined> {
    const [updated] = await db.update(payments).set(data).where(eq(payments.id, id)).returning();
    return updated;
  }

  async getPharmacyPartners(): Promise<PharmacyPartner[]> {
    return db.select().from(pharmacyPartners);
  }

  async getPharmacyPartnerById(id: string): Promise<PharmacyPartner | undefined> {
    const [p] = await db.select().from(pharmacyPartners).where(eq(pharmacyPartners.id, id)).limit(1);
    return p;
  }

  async createPharmacyPartner(partner: { name: string; address: string; phone: string }): Promise<PharmacyPartner> {
    const [created] = await db.insert(pharmacyPartners).values(partner).returning();
    return created;
  }

  async updatePharmacyPartner(id: string, data: Partial<PharmacyPartner>): Promise<PharmacyPartner | undefined> {
    const [updated] = await db.update(pharmacyPartners).set(data).where(eq(pharmacyPartners.id, id)).returning();
    return updated;
  }

  async createMedicineOrder(order: { prescriptionId: string; patientId: string; pharmacyPartnerId?: string; deliveryAddress?: string; totalAmount?: number }): Promise<MedicineOrder> {
    const [created] = await db.insert(medicineOrders).values(order).returning();
    return created;
  }

  async createDoctorVerificationReview(review: { doctorId: string; adminId: string; decision: string; notes?: string }): Promise<DoctorVerificationReview> {
    const [created] = await db.insert(doctorVerificationReviews).values(review).returning();
    return created;
  }

  async createAuditLog(log: { action: string; entityType: string; entityId: string; userId?: string; userRole?: string; details?: any }): Promise<void> {
    await db.insert(auditLogs).values(log);
  }

  async getStats(): Promise<{ totalDoctors: number; pendingVerifications: number; activeDoctors: number; totalPatients: number; totalCases: number; pharmacyPartners: number }> {
    const [doctorStats] = await db.select({ count: sql<number>`count(*)` }).from(doctors);
    const [pendingStats] = await db.select({ count: sql<number>`count(*)` }).from(doctors).where(inArray(doctors.status, ["pending", "under_review"]));
    const [activeStats] = await db.select({ count: sql<number>`count(*)` }).from(doctors).where(eq(doctors.status, "approved"));
    const [patientStats] = await db.select({ count: sql<number>`count(*)` }).from(patients);
    const [caseStats] = await db.select({ count: sql<number>`count(*)` }).from(cases);
    const [pharmacyStats] = await db.select({ count: sql<number>`count(*)` }).from(pharmacyPartners);

    return {
      totalDoctors: Number(doctorStats.count),
      pendingVerifications: Number(pendingStats.count),
      activeDoctors: Number(activeStats.count),
      totalPatients: Number(patientStats.count),
      totalCases: Number(caseStats.count),
      pharmacyPartners: Number(pharmacyStats.count),
    };
  }
}

export const storage = new DatabaseStorage();
