import { useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AdminLayout } from "@/components/layouts/admin-layout";
import { useAuth } from "@/lib/auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { 
  User, BadgeCheck, XCircle, PlayCircle, PauseCircle, Loader2
} from "lucide-react";
import type { Doctor } from "@shared/schema";

const STATUS_CONFIG: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  pending: { label: "Pending", variant: "outline" },
  under_review: { label: "Under Review", variant: "secondary" },
  approved: { label: "Verified", variant: "default" },
  rejected: { label: "Rejected", variant: "destructive" },
  suspended: { label: "Suspended", variant: "destructive" },
};

export default function AdminDoctors() {
  const { user, isLoading: authLoading } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();

  useEffect(() => {
    if (!authLoading && (!user || user.role !== "admin")) {
      navigate("/admin/login");
    }
  }, [user, authLoading, navigate]);

  const { data: doctors, isLoading } = useQuery<Doctor[]>({
    queryKey: ["/api/admin/doctors"],
    enabled: !!user && user.role === "admin",
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async ({ doctorId, action }: { doctorId: string; action: "suspend" | "activate" }) => {
      const res = await apiRequest("POST", `/api/admin/doctor/${doctorId}/${action}`);
      return res.json();
    },
    onSuccess: (_, variables) => {
      toast({ 
        title: "Status Updated", 
        description: `Doctor has been ${variables.action === "suspend" ? "suspended" : "activated"}.` 
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/doctors"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stats"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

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
          <h1 className="text-2xl font-bold">Manage Doctors</h1>
          <p className="text-muted-foreground">View and manage all registered doctors</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>All Doctors</CardTitle>
            <CardDescription>{doctors?.length || 0} total doctors registered</CardDescription>
          </CardHeader>
          <CardContent>
            {!doctors || doctors.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <User className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>No doctors registered yet</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Doctor</TableHead>
                    <TableHead>Specialty</TableHead>
                    <TableHead>Experience</TableHead>
                    <TableHead>Fee</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Available</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {doctors.map((doctor) => (
                    <TableRow key={doctor.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                            <User className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="font-medium">{doctor.name}</p>
                            <p className="text-sm text-muted-foreground">{doctor.email}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{doctor.specialty || "-"}</TableCell>
                      <TableCell>{doctor.experience || 0} years</TableCell>
                      <TableCell>₹{doctor.consultationFee}</TableCell>
                      <TableCell>
                        <Badge variant={STATUS_CONFIG[doctor.status]?.variant || "outline"}>
                          {STATUS_CONFIG[doctor.status]?.label || doctor.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {doctor.status === "approved" && (
                          <Badge variant={doctor.isAvailable ? "default" : "secondary"}>
                            {doctor.isAvailable ? "Online" : "Offline"}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {doctor.status === "approved" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleStatusMutation.mutate({ 
                              doctorId: doctor.id, 
                              action: "suspend" 
                            })}
                            disabled={toggleStatusMutation.isPending}
                          >
                            <PauseCircle className="w-4 h-4 mr-1" />
                            Suspend
                          </Button>
                        )}
                        {doctor.status === "suspended" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleStatusMutation.mutate({ 
                              doctorId: doctor.id, 
                              action: "activate" 
                            })}
                            disabled={toggleStatusMutation.isPending}
                          >
                            <PlayCircle className="w-4 h-4 mr-1" />
                            Activate
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
