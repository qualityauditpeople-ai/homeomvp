# HomeoHealth - WhatsApp-First Homeopathy Consultation Platform

## Overview
A comprehensive healthcare platform MVP featuring three portals (patient, doctor, admin) with AI-driven intake questionnaires, doctor assignment, prescription management with PDF generation, simulated payment flow, and pharmacy integration. The platform uses a state machine to orchestrate the consultation workflow from patient intake through prescription delivery.

## Recent Changes
- **February 2026**: Practo-style UX enhancements
  - **Verified Doctor Badge**: Green badge with BadgeCheck icon for approved doctors
  - **Intake Progress Indicator**: Shows "Question X of 8" during health assessment
  - **Waiting Screen ETA**: ~2 minute estimate with reassurance about verified practitioners
  - **Pricing Transparency**: ₹500 consultation fee shown upfront before starting
  - **Enhanced Prescription Summary**: Shows expected improvement timeline, doctor info with verified badge
  - **Doctor Assigned Card**: Visual confirmation when doctor is assigned
  - **Expected Improvement Timeline**: Doctors can set when patients should expect to feel better
  - **Prescription Locking**: Prescriptions cannot be edited after payment is released
  - **Admin Review Reasons**: Required notes for rejection/change requests with visibility notice
- **February 2026**: Initial MVP build complete with all three portals
- Database schema with 14+ tables for patients, doctors, cases, prescriptions, payments
- Healthcare-themed UI with green color palette (hsl 160 70% 38%)
- Deterministic AI logic for intake questions and case summarization
- PDF prescription generation using pdf-lib
- Red flag detection for emergency symptoms

## Architecture

### Tech Stack
- **Frontend**: React + Vite + TypeScript + Tailwind CSS + shadcn/ui
- **Backend**: Express.js + TypeScript
- **Database**: PostgreSQL with Drizzle ORM
- **Auth**: JWT with HTTP-only cookies

### Three Portals

#### Patient Portal (`/patient`)
- Registration/login via phone number
- Chat-based consultation intake
- AI-driven health assessment questions
- Payment simulation for prescription access
- PDF prescription download
- Medicine ordering through pharmacy partners

#### Doctor Portal (`/doctor`)
- Registration and multi-step onboarding wizard
- Profile management and availability toggle
- Case dashboard showing assigned patients
- Case detail view with intake summary
- Prescription writing with multiple medicines
- In-app messaging with patients

#### Admin Console (`/admin`)
- Dashboard with platform statistics
- Doctor verification workflow (approve/reject/request changes)
- Doctor management (suspend/activate)
- Pharmacy partner management

### State Machine (Case States)
1. `new_lead` - Initial state
2. `welcome_shown` - Welcome message displayed
3. `menu_shown` - Consultation type selection
4. `fresh_cc_captured` - Chief complaint received
5. `fresh_qa_in_progress` - Intake questions in progress
6. `case_ready_waiting_doctor_assign` - Ready for doctor assignment
7. `doctor_assigned` - Doctor assigned to case
8. `consult_in_progress` - Active consultation
9. `prescription_ready_payment_pending` - Prescription created, awaiting payment
10. `payment_success_prescription_released` - Payment complete, prescription available
11. `medicine_order_offered` - Medicine order placed
12. `follow_up_scheduled` - Follow-up date set
13. `completed` - Case completed

### AI Logic (Deterministic)
- **Category Detection**: Analyzes chief complaint to categorize (respiratory, skin, digestive, default)
- **Intake Questions**: 8 category-specific questions per consultation
- **Case Summary**: Auto-generates summary from intake answers
- **Draft Prescription**: Suggests remedies based on category (doctor must approve)
- **Red Flag Detection**: Identifies emergency symptoms requiring immediate care

## Key Files
- `shared/schema.ts` - Database schema and types
- `server/routes.ts` - All API endpoints
- `server/storage.ts` - Database operations
- `server/seed.ts` - Initial data seeding
- `client/src/lib/auth.tsx` - Authentication context
- `client/src/pages/patient/app.tsx` - Patient consultation interface
- `client/src/pages/doctor/case.tsx` - Doctor case management
- `client/src/pages/admin/verifications.tsx` - Admin verification workflow

## Default Credentials (Development Only)
- **Admin**: admin@homeohealth.com / admin123
- **Doctor**: priya@homeohealth.com / doctor123
- **Patient**: 9988776655 / patient123

## Environment Variables
- `DATABASE_URL` - PostgreSQL connection string (required)
- `SESSION_SECRET` - JWT signing secret (required)

## Running the Application
```bash
npm run dev          # Start development server
npm run db:push      # Push schema changes to database
```

## API Routes

### Authentication
- `POST /api/auth/patient/register` - Patient registration
- `POST /api/auth/patient/login` - Patient login
- `POST /api/auth/doctor/register` - Doctor registration
- `POST /api/auth/doctor/login` - Doctor login
- `POST /api/auth/admin/login` - Admin login
- `POST /api/auth/logout` - Logout
- `GET /api/auth/me` - Get current user

### Patient
- `GET /api/patient/current-case` - Get active case
- `POST /api/patient/case/start` - Start new consultation
- `POST /api/patient/case/:id/respond` - Submit response
- `POST /api/patient/case/:id/skip` - Skip question
- `POST /api/patient/payment/:id/simulate-success` - Simulate payment
- `POST /api/patient/prescription/:id/order` - Order medicines

### Doctor
- `GET /api/doctor/profile` - Get doctor profile
- `POST /api/doctor/profile` - Update profile
- `POST /api/doctor/submit-for-review` - Submit for verification
- `POST /api/doctor/toggle-availability` - Toggle availability
- `GET /api/doctor/cases` - Get assigned cases
- `GET /api/doctor/case/:id` - Get case details
- `POST /api/doctor/case/:id/message` - Send message
- `POST /api/doctor/case/:id/prescription` - Submit prescription

### Admin
- `GET /api/admin/stats` - Dashboard statistics
- `GET /api/admin/doctors/pending` - Pending verifications
- `GET /api/admin/doctors` - All doctors
- `POST /api/admin/doctor/:id/review` - Review doctor
- `POST /api/admin/doctor/:id/suspend` - Suspend doctor
- `POST /api/admin/doctor/:id/activate` - Activate doctor
- `GET /api/admin/pharmacies` - List pharmacies
- `POST /api/admin/pharmacy` - Add pharmacy
- `PATCH /api/admin/pharmacy/:id` - Update pharmacy

## User Preferences
- Healthcare green theme for trustworthy medical appearance
- Chat-based interface for patient consultations
- State machine for predictable workflow progression
- PDF prescriptions with professional formatting
