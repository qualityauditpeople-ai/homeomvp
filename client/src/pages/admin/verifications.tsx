import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AdminLayout } from "@/components/layouts/admin-layout";
import { useAuth } from "@/lib/auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { 
  User, FileText, CheckCircle2, XCircle, AlertCircle, 
  Clock, ChevronRight, Loader2, BadgeCheck, Eye
} from "lucide-react";
import type { Doctor, DoctorDocument } from "@shared/schema";

interface DoctorForVerification extends Doctor {
  documents?: DoctorDocument[];
}

export default function AdminVerifications() {
  const { user, isLoading: authLoading } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [selectedDoctor, setSelectedDoctor] = useState<DoctorForVerification | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");
  const [dialogAction, setDialogAction] = useState<"approve" | "reject" | "request_changes" | null>(null);

  useEffect(() => {
    if (!authLoading && (!user || user.role !== "admin")) {
      navigate("/admin/login");
    }
  }, [user, authLoading, navigate]);

  const { data: pendingDoctors, isLoading } = useQuery<DoctorForVerification[]>({
    queryKey: ["/api/admin/doctors/pending"],
    enabled: !!user && user.role === "admin",
  });

  const reviewMutation = useMutation({
    mutationFn: async ({ doctorId, decision, notes }: { doctorId: string; decision: string; notes: string }) => {
      const res = await apiRequest("POST", `/api/admin/doctor/${doctorId}/review`, { decision, notes });
      return res.json();
    },
    onSuccess: (_, variables) => {
      toast({ 
        title: "Review Submitted!", 
        description: `Doctor has been ${variables.decision}.` 
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/doctors/pending"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stats"] });
      setSelectedDoctor(null);
      setDialogAction(null);
      setReviewNotes("");
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const handleAction = (action: "approve" | "reject" | "request_changes") => {
    if (!selectedDoctor) return;
    
    // Require reason for rejection or change requests
    if ((action === "reject" || action === "request_changes") && !reviewNotes.trim()) {
      toast({ 
        title: "Reason Required", 
        description: action === "reject" 
          ? "Please provide a reason for rejecting this doctor."
          : "Please specify what changes are needed.",
        variant: "destructive"
      });
      return;
    }
    
    setDialogAction(action);
    reviewMutation.mutate({
      doctorId: selectedDoctor.id,
      decision: action,
      notes: reviewNotes,
    });
  };

  if (authLoading || isLoading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Doctor Verifications</h1>
          <p className="text-muted-foreground">Review and verify doctor registrations</p>
        </div>

        {!pendingDoctors || pendingDoctors.length === 0 ? (
          <Card>
            <CardContent className="pt-8 pb-8 text-center">
              <CheckCircle2 className="w-16 h-16 mx-auto mb-4 text-green-500 opacity-50" />
              <h3 className="text-lg font-semibold mb-2">All Caught Up!</h3>
              <p className="text-muted-foreground">No pending verifications at the moment.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {pendingDoctors.map((doctor) => (
              <Card key={doctor.id} className="hover-elevate transition-all">
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-4">
                      <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center">
                        <User className="w-7 h-7" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-lg">{doctor.name}</h3>
                        <p className="text-sm text-muted-foreground">{doctor.email}</p>
                        <div className="flex items-center gap-2 mt-2">
                          <Badge variant="outline">{doctor.specialty || "General"}</Badge>
                          <Badge variant="secondary">{doctor.experience || 0} years exp.</Badge>
                          <Badge variant="secondary">₹{doctor.consultationFee}</Badge>
                        </div>
                        <div className="mt-3 text-sm">
                          <p><span className="text-muted-foreground">Qualification:</span> {doctor.qualification || "Not provided"}</p>
                          <p><span className="text-muted-foreground">Reg. No:</span> {doctor.registrationNumber || "Not provided"}</p>
                          <p><span className="text-muted-foreground">Languages:</span> {doctor.languages?.join(", ") || "Not specified"}</p>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="gap-1">
                        <Clock className="w-3 h-3" />
                        {doctor.status === "under_review" ? "Under Review" : "Pending"}
                      </Badge>
                      <Button 
                        onClick={() => setSelectedDoctor(doctor)}
                        data-testid={`button-review-${doctor.id}`}
                      >
                        <Eye className="w-4 h-4 mr-2" />
                        Review
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <Dialog open={!!selectedDoctor} onOpenChange={() => setSelectedDoctor(null)}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Review Doctor Application</DialogTitle>
              <DialogDescription>
                Review the doctor's credentials and make a verification decision
              </DialogDescription>
            </DialogHeader>

            {selectedDoctor && (
              <div className="space-y-6">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center">
                    <User className="w-8 h-8" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-xl">{selectedDoctor.name}</h3>
                    <p className="text-muted-foreground">{selectedDoctor.email}</p>
                    <p className="text-sm">{selectedDoctor.phone}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-muted-foreground">Specialty</Label>
                    <p className="font-medium">{selectedDoctor.specialty || "Not provided"}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Experience</Label>
                    <p className="font-medium">{selectedDoctor.experience || 0} years</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Qualification</Label>
                    <p className="font-medium">{selectedDoctor.qualification || "Not provided"}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Registration Number</Label>
                    <p className="font-medium">{selectedDoctor.registrationNumber || "Not provided"}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Consultation Fee</Label>
                    <p className="font-medium">₹{selectedDoctor.consultationFee}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Languages</Label>
                    <p className="font-medium">{selectedDoctor.languages?.join(", ") || "Not specified"}</p>
                  </div>
                </div>

                {selectedDoctor.bio && (
                  <div>
                    <Label className="text-muted-foreground">Bio</Label>
                    <p className="mt-1">{selectedDoctor.bio}</p>
                  </div>
                )}

                <div>
                  <Label className="text-muted-foreground">Documents</Label>
                  <div className="mt-2 space-y-2">
                    {selectedDoctor.documents && selectedDoctor.documents.length > 0 ? (
                      selectedDoctor.documents.map((doc) => (
                        <div key={doc.id} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4" />
                            <span className="capitalize">{doc.documentType}</span>
                          </div>
                          <Badge variant="outline">Uploaded</Badge>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-muted-foreground italic">Documents uploaded (simulated)</p>
                    )}
                  </div>
                </div>

                <div>
                  <Label>
                    Review Notes 
                    <span className="text-muted-foreground font-normal ml-1">
                      (Required for rejection or change requests)
                    </span>
                  </Label>
                  <Textarea
                    value={reviewNotes}
                    onChange={(e) => setReviewNotes(e.target.value)}
                    placeholder="For rejection: Explain why the application was rejected. For changes: Specify what documents or information are needed."
                    className="mt-2 min-h-[100px]"
                    data-testid="input-review-notes"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    These notes will be visible to the doctor
                  </p>
                </div>
              </div>
            )}

            <DialogFooter className="flex-col sm:flex-row gap-2">
              <Button
                variant="destructive"
                onClick={() => handleAction("reject")}
                disabled={reviewMutation.isPending}
                data-testid="button-reject-doctor"
              >
                {reviewMutation.isPending && dialogAction === "reject" ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : (
                  <XCircle className="w-4 h-4 mr-2" />
                )}
                Reject
              </Button>
              <Button
                variant="outline"
                onClick={() => handleAction("request_changes")}
                disabled={reviewMutation.isPending}
              >
                {reviewMutation.isPending && dialogAction === "request_changes" ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : (
                  <AlertCircle className="w-4 h-4 mr-2" />
                )}
                Request Changes
              </Button>
              <Button
                onClick={() => handleAction("approve")}
                disabled={reviewMutation.isPending}
                data-testid="button-approve-doctor"
              >
                {reviewMutation.isPending && dialogAction === "approve" ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 mr-2" />
                )}
                Approve
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
}
