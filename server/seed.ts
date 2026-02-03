import { db } from "./db";
import { adminUsers, doctors, patients, pharmacyPartners } from "@shared/schema";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";

export async function seedDatabase() {
  try {
    const existingAdmin = await db.select().from(adminUsers).where(eq(adminUsers.email, "admin@homeohealth.com")).limit(1);
    
    if (existingAdmin.length === 0) {
      console.log("Seeding database...");
      
      const hashedAdminPassword = await bcrypt.hash("admin123", 10);
      await db.insert(adminUsers).values({
        name: "Admin User",
        email: "admin@homeohealth.com",
        password: hashedAdminPassword,
      });
      console.log("Admin user created: admin@homeohealth.com / admin123");
      
      const hashedDoctorPassword = await bcrypt.hash("doctor123", 10);
      await db.insert(doctors).values({
        name: "Priya Sharma",
        email: "priya@homeohealth.com",
        phone: "9876543210",
        password: hashedDoctorPassword,
        status: "approved",
        profileComplete: true,
        specialty: "Classical Homeopathy",
        experience: 8,
        qualification: "BHMS, MD (Hom)",
        registrationNumber: "HOM-2015-12345",
        bio: "Dr. Priya Sharma is a dedicated homeopathic practitioner with over 8 years of experience treating chronic and acute conditions using classical homeopathic principles.",
        consultationFee: 500,
        languages: ["English", "Hindi"],
        consultModes: ["chat", "call", "video"],
        isAvailable: true,
        currentCaseCount: 0,
        maxCasesPerDay: 15,
      });
      console.log("Sample doctor created: priya@homeohealth.com / doctor123");
      
      await db.insert(doctors).values({
        name: "Rajesh Kumar",
        email: "rajesh@homeohealth.com",
        phone: "9876543211",
        password: hashedDoctorPassword,
        status: "under_review",
        profileComplete: true,
        specialty: "Pediatric Homeopathy",
        experience: 5,
        qualification: "BHMS",
        registrationNumber: "HOM-2018-54321",
        bio: "Specializing in pediatric care with a gentle approach to children's health.",
        consultationFee: 400,
        languages: ["English", "Hindi", "Bengali"],
        consultModes: ["chat", "video"],
        isAvailable: false,
        currentCaseCount: 0,
        maxCasesPerDay: 10,
      });
      console.log("Sample pending doctor created: rajesh@homeohealth.com / doctor123");
      
      const hashedPatientPassword = await bcrypt.hash("patient123", 10);
      await db.insert(patients).values({
        name: "Amit Patel",
        email: "amit@email.com",
        phone: "9988776655",
        password: hashedPatientPassword,
        age: 35,
        gender: "Male",
      });
      console.log("Sample patient created: 9988776655 / patient123");
      
      await db.insert(pharmacyPartners).values([
        {
          name: "MediCare Pharmacy",
          address: "123 Health Street, Medical Complex, Mumbai 400001",
          phone: "022-12345678",
          isActive: true,
        },
        {
          name: "Wellness Homeo Store",
          address: "456 Wellness Road, Pune 411001",
          phone: "020-87654321",
          isActive: true,
        },
      ]);
      console.log("Sample pharmacy partners created");
      
      console.log("Database seeding completed!");
    } else {
      console.log("Database already seeded.");
    }
  } catch (error) {
    console.error("Error seeding database:", error);
  }
}
