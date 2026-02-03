import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/lib/auth";
import NotFound from "@/pages/not-found";

import PatientStart from "@/pages/patient/start";
import PatientApp from "@/pages/patient/app";
import DoctorStart from "@/pages/doctor/start";
import DoctorOnboarding from "@/pages/doctor/onboarding";
import DoctorDashboard from "@/pages/doctor/dashboard";
import DoctorCase from "@/pages/doctor/case";
import AdminLogin from "@/pages/admin/login";
import AdminDashboard from "@/pages/admin/dashboard";
import AdminVerifications from "@/pages/admin/verifications";
import AdminDoctors from "@/pages/admin/doctors";
import AdminPharmacies from "@/pages/admin/pharmacies";

function Router() {
  return (
    <Switch>
      <Route path="/">
        <Redirect to="/patient" />
      </Route>
      
      <Route path="/patient" component={PatientStart} />
      <Route path="/patient/app" component={PatientApp} />
      
      <Route path="/doctor" component={DoctorStart} />
      <Route path="/doctor/onboarding" component={DoctorOnboarding} />
      <Route path="/doctor/dashboard" component={DoctorDashboard} />
      <Route path="/doctor/case/:id" component={DoctorCase} />
      <Route path="/doctor/profile" component={DoctorDashboard} />
      <Route path="/doctor/availability" component={DoctorDashboard} />
      <Route path="/doctor/settings" component={DoctorDashboard} />
      
      <Route path="/admin" component={AdminLogin} />
      <Route path="/admin/login" component={AdminLogin} />
      <Route path="/admin/dashboard" component={AdminDashboard} />
      <Route path="/admin/verifications" component={AdminVerifications} />
      <Route path="/admin/doctors" component={AdminDoctors} />
      <Route path="/admin/pharmacies" component={AdminPharmacies} />
      <Route path="/admin/settings" component={AdminDashboard} />
      
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
