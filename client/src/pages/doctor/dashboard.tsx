import { useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { DoctorLayout } from "@/components/layouts/doctor-layout";
import { useAuth } from "@/lib/auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { 
  Clock, User, FileText, AlertCircle, ChevronRight, 
  CheckCircle2, Calendar, MessageCircle, Loader2
} from "lucide-react";
import type { Case, Doctor } from "@shared/schema";

interface DoctorWithStatus extends Doctor {
  pendingCases?: number;
}

interface CaseWithPatient extends Case {
  patient?: { id: string; name: string; age?: number; gender?: string };
}

const STATUS_BADGES: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  pending: { label: "Pending Verification", variant: "outline" },
  under_review: { label: "Under Review", variant: "secondary" },
  approved: { label: "Verified", variant: "default" },
  rejected: { label: "Rejected", variant: "destructive" },
  suspended: { label: "Suspended", variant: "destructive" },
};

export default function DoctorDashboard() {
  const { user, isLoading: authLoading } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/doctor");
    }
  }, [user, authLoading, navigate]);

  const { data: doctorProfile, isLoading: profileLoading } = useQuery<DoctorWithStatus>({
    queryKey: ["/api/doctor/profile"],
    enabled: !!user,
  });

  const { data: cases, isLoading: casesLoading } = useQuery<CaseWithPatient[]>({
    queryKey: ["/api/doctor/cases"],
    enabled: !!user && doctorProfile?.status === "approved",
    refetchInterval: 10000,
  });

  const toggleAvailability = async () => {
    try {
      await apiRequest("POST", "/api/doctor/toggle-availability");
      queryClient.invalidateQueries({ queryKey: ["/api/doctor/profile"] });
      toast({ 
        title: doctorProfile?.isAvailable ? "You're now offline" : "You're now available",
        description: doctorProfile?.isAvailable ? "You won't receive new cases" : "You can now receive new cases"
      });
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  if (authLoading || profileLoading) {
    return (
      <DoctorLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </DoctorLayout>
    );
  }

  const pendingCases = cases?.filter(c => 
    c.state === "doctor_assigned" || c.state === "consult_in_progress"
  ) || [];

  const completedCases = cases?.filter(c => 
    c.state === "payment_success_prescription_released" || 
    c.state === "completed" ||
    c.state === "medicine_order_offered"
  ) || [];

  return (
    <DoctorLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Dashboard</h1>
            <p className="text-muted-foreground">Manage your consultations</p>
          </div>
          {doctorProfile?.status === "approved" && (
            <div className="flex items-center gap-3 bg-card p-3 rounded-lg border">
              <span className="text-sm">
                {doctorProfile.isAvailable ? "Available" : "Offline"}
              </span>
              <Switch
                checked={doctorProfile.isAvailable || false}
                onCheckedChange={toggleAvailability}
                data-testid="switch-availability"
              />
            </div>
          )}
        </div>

        {doctorProfile?.status !== "approved" && (
          <Card className="border-amber-300 bg-amber-50 dark:bg-amber-950/20">
            <CardContent className="pt-6">
              <div className="flex items-start gap-4">
                <AlertCircle className="w-6 h-6 text-amber-600 flex-shrink-0" />
                <div>
                  <h3 className="font-semibold text-amber-800 dark:text-amber-200">
                    Account Status: {STATUS_BADGES[doctorProfile?.status || "pending"].label}
                  </h3>
                  <p className="text-sm text-amber-700 dark:text-amber-300 mt-1">
                    {doctorProfile?.status === "pending" && "Please complete your onboarding to start accepting patients."}
                    {doctorProfile?.status === "under_review" && "Your profile is being reviewed by our admin team. This usually takes 24-48 hours."}
                    {doctorProfile?.status === "rejected" && "Your verification was rejected. Please contact support."}
                    {doctorProfile?.status === "suspended" && "Your account has been suspended. Please contact support."}
                  </p>
                  {doctorProfile?.status === "pending" && (
                    <Button 
                      className="mt-3" 
                      size="sm"
                      onClick={() => navigate("/doctor/onboarding")}
                    >
                      Complete Onboarding
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {doctorProfile?.status === "approved" && (
          <>
            <div className="grid sm:grid-cols-3 gap-4">
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                      <Clock className="w-6 h-6 text-primary" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold">{pendingCases.length}</p>
                      <p className="text-sm text-muted-foreground">Active Cases</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-green-100 dark:bg-green-950 flex items-center justify-center">
                      <CheckCircle2 className="w-6 h-6 text-green-600" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold">{completedCases.length}</p>
                      <p className="text-sm text-muted-foreground">Completed</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-950 flex items-center justify-center">
                      <Calendar className="w-6 h-6 text-blue-600" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold">₹{doctorProfile.consultationFee}</p>
                      <p className="text-sm text-muted-foreground">Per Consult</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessageCircle className="w-5 h-5" />
                  Active Cases
                </CardTitle>
                <CardDescription>Cases requiring your attention</CardDescription>
              </CardHeader>
              <CardContent>
                {casesLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-primary" />
                  </div>
                ) : pendingCases.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Clock className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>No active cases at the moment</p>
                    <p className="text-sm mt-1">New cases will appear here when assigned</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {pendingCases.map((caseItem) => (
                      <Link key={caseItem.id} href={`/doctor/case/${caseItem.id}`}>
                        <div className="flex items-center justify-between p-4 rounded-lg border hover-elevate cursor-pointer transition-all" data-testid={`case-item-${caseItem.id}`}>
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                              <User className="w-5 h-5" />
                            </div>
                            <div>
                              <p className="font-medium">{caseItem.patient?.name || "Patient"}</p>
                              <p className="text-sm text-muted-foreground">
                                {caseItem.chiefComplaint?.slice(0, 50) || "Consultation"}
                                {caseItem.chiefComplaint && caseItem.chiefComplaint.length > 50 ? "..." : ""}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <Badge variant={caseItem.state === "doctor_assigned" ? "default" : "secondary"}>
                              {caseItem.state === "doctor_assigned" ? "New" : "In Progress"}
                            </Badge>
                            <ChevronRight className="w-5 h-5 text-muted-foreground" />
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {completedCases.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="w-5 h-5" />
                    Recent Completed Cases
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {completedCases.slice(0, 5).map((caseItem) => (
                      <Link key={caseItem.id} href={`/doctor/case/${caseItem.id}`}>
                        <div className="flex items-center justify-between p-4 rounded-lg border hover-elevate cursor-pointer">
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-full bg-green-100 dark:bg-green-950 flex items-center justify-center">
                              <CheckCircle2 className="w-5 h-5 text-green-600" />
                            </div>
                            <div>
                              <p className="font-medium">{caseItem.patient?.name || "Patient"}</p>
                              <p className="text-sm text-muted-foreground">
                                Completed on {new Date(caseItem.updatedAt).toLocaleDateString()}
                              </p>
                            </div>
                          </div>
                          <ChevronRight className="w-5 h-5 text-muted-foreground" />
                        </div>
                      </Link>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </DoctorLayout>
  );
}
