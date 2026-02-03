import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { PatientLayout } from "@/components/layouts/patient-layout";
import { useAuth } from "@/lib/auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { 
  MessageCircle, Stethoscope, RefreshCw, Phone, Video, Send, 
  CreditCard, Download, Pill, Calendar, ChevronRight, AlertTriangle, 
  CheckCircle2, Loader2, Clock, FileText, SkipForward
} from "lucide-react";
import type { Case, Message, Prescription, Payment } from "@shared/schema";

type CaseState = Case["state"];

interface CaseWithDetails extends Case {
  messages?: Message[];
  prescription?: Prescription;
  payment?: Payment;
  doctor?: { id: string; name: string; qualification: string };
}

const STATE_LABELS: Record<string, string> = {
  new_lead: "Getting Started",
  welcome_shown: "Welcome",
  menu_shown: "Choose Consultation Type",
  fresh_cc_captured: "Describe Your Symptoms",
  fresh_qa_in_progress: "Health Assessment",
  case_ready_waiting_doctor_assign: "Finding Your Doctor",
  doctor_assigned: "Doctor Assigned",
  consult_in_progress: "Consultation in Progress",
  prescription_ready_payment_pending: "Payment Required",
  payment_success_prescription_released: "Prescription Ready",
  medicine_order_offered: "Order Medicines",
  follow_up_scheduled: "Follow-up Scheduled",
  completed: "Consultation Complete",
};

export default function PatientApp() {
  const { user, isLoading: authLoading } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [inputValue, setInputValue] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/patient");
    }
  }, [user, authLoading, navigate]);

  const { data: currentCase, isLoading: caseLoading, refetch: refetchCase } = useQuery<CaseWithDetails>({
    queryKey: ["/api/patient/current-case"],
    enabled: !!user,
    refetchInterval: 5000,
  });

  const startCaseMutation = useMutation({
    mutationFn: async (type: "fresh" | "followup") => {
      const res = await apiRequest("POST", "/api/patient/case/start", { type });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patient/current-case"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const submitResponseMutation = useMutation({
    mutationFn: async (response: string) => {
      const res = await apiRequest("POST", `/api/patient/case/${currentCase?.id}/respond`, { response });
      return res.json();
    },
    onSuccess: () => {
      setInputValue("");
      queryClient.invalidateQueries({ queryKey: ["/api/patient/current-case"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const skipQuestionMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/patient/case/${currentCase?.id}/skip`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patient/current-case"] });
    },
  });

  const initiatePaymentMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/patient/case/${currentCase?.id}/payment/initiate`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patient/current-case"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const simulatePaymentMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/patient/payment/${currentCase?.payment?.id}/simulate-success`);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Payment Successful!", description: "Your prescription is now available." });
      queryClient.invalidateQueries({ queryKey: ["/api/patient/current-case"] });
    },
    onError: (error: Error) => {
      toast({ title: "Payment Failed", description: error.message, variant: "destructive" });
    },
  });

  const orderMedicinesMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/patient/prescription/${currentCase?.prescription?.id}/order`);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Order Placed!", description: "Your medicines will be delivered soon." });
      queryClient.invalidateQueries({ queryKey: ["/api/patient/current-case"] });
    },
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [currentCase?.messages]);

  if (authLoading || caseLoading) {
    return (
      <PatientLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </PatientLayout>
    );
  }

  const handleSend = () => {
    if (inputValue.trim()) {
      submitResponseMutation.mutate(inputValue.trim());
    }
  };

  const renderMainContent = () => {
    if (!currentCase) {
      return (
        <div className="p-6 space-y-6">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-bold mb-2">Welcome, {user?.name}!</h2>
            <p className="text-muted-foreground">How can we help you today?</p>
          </div>
          
          <div className="grid gap-4 max-w-md mx-auto">
            <Card 
              className="cursor-pointer hover-elevate transition-all border-2 hover:border-primary"
              onClick={() => startCaseMutation.mutate("fresh")}
              data-testid="button-fresh-consult"
            >
              <CardContent className="p-6 flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                  <Stethoscope className="w-6 h-6 text-primary" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold">Fresh Consultation</h3>
                  <p className="text-sm text-muted-foreground">Start a new consultation with a doctor</p>
                </div>
                <ChevronRight className="w-5 h-5 text-muted-foreground" />
              </CardContent>
            </Card>
            
            <Card 
              className="cursor-pointer hover-elevate transition-all border-2 hover:border-primary"
              onClick={() => startCaseMutation.mutate("followup")}
              data-testid="button-followup-consult"
            >
              <CardContent className="p-6 flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-accent flex items-center justify-center">
                  <RefreshCw className="w-6 h-6 text-accent-foreground" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold">Follow-up Consultation</h3>
                  <p className="text-sm text-muted-foreground">Continue from a previous consultation</p>
                </div>
                <ChevronRight className="w-5 h-5 text-muted-foreground" />
              </CardContent>
            </Card>
            
            <Card className="cursor-pointer hover-elevate transition-all opacity-60">
              <CardContent className="p-6 flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
                  <Phone className="w-6 h-6 text-muted-foreground" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold">Speak to Doctor</h3>
                  <p className="text-sm text-muted-foreground">Request a call (Coming soon)</p>
                </div>
                <ChevronRight className="w-5 h-5 text-muted-foreground" />
              </CardContent>
            </Card>
          </div>
        </div>
      );
    }

    return (
      <div className="flex flex-col h-[calc(100vh-10rem)]">
        <div className="px-4 py-3 border-b bg-card flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Badge variant="secondary" className="gap-1">
              <Clock className="w-3 h-3" />
              {STATE_LABELS[currentCase.state] || currentCase.state}
            </Badge>
            {currentCase.doctor && (
              <span className="text-sm text-muted-foreground">
                Dr. {currentCase.doctor.name}
              </span>
            )}
          </div>
          <Button variant="ghost" size="sm" onClick={() => refetchCase()}>
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {currentCase.messages?.map((msg, idx) => (
            <div
              key={msg.id || idx}
              className={`flex ${msg.senderType === "patient" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[80%] rounded-lg p-3 ${
                  msg.senderType === "patient"
                    ? "bg-primary text-primary-foreground"
                    : msg.senderType === "system" || msg.senderType === "ai"
                    ? "bg-muted"
                    : "bg-card border"
                }`}
              >
                {msg.senderType !== "patient" && (
                  <p className="text-xs font-medium mb-1 opacity-70">
                    {msg.senderType === "system" ? "System" : msg.senderType === "ai" ? "Health Assistant" : "Doctor"}
                  </p>
                )}
                <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
              </div>
            </div>
          ))}

          {currentCase.state === "case_ready_waiting_doctor_assign" && (
            <Card className="bg-primary/5 border-primary/20">
              <CardContent className="p-4 text-center">
                <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto mb-2" />
                <p className="font-medium">Finding the best doctor for you...</p>
                <p className="text-sm text-muted-foreground mt-1">This usually takes a few moments</p>
              </CardContent>
            </Card>
          )}

          {currentCase.state === "prescription_ready_payment_pending" && currentCase.payment && (
            <Card className="border-2 border-primary">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2">
                  <CreditCard className="w-5 h-5" />
                  Payment Required
                </CardTitle>
                <CardDescription>
                  Complete payment to unlock your prescription
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-between items-center p-3 bg-muted rounded-md">
                  <span className="font-medium">Consultation Fee</span>
                  <span className="text-lg font-bold">₹{currentCase.payment.amount}</span>
                </div>
                <Button 
                  className="w-full" 
                  onClick={() => simulatePaymentMutation.mutate()}
                  disabled={simulatePaymentMutation.isPending}
                  data-testid="button-simulate-payment"
                >
                  {simulatePaymentMutation.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  ) : null}
                  Simulate Payment Success
                </Button>
                <p className="text-xs text-muted-foreground text-center">
                  (In production, this would redirect to a payment gateway)
                </p>
              </CardContent>
            </Card>
          )}

          {currentCase.state === "payment_success_prescription_released" && currentCase.prescription && (
            <Card className="border-2 border-green-500">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-green-600">
                  <CheckCircle2 className="w-5 h-5" />
                  Prescription Ready
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="bg-muted p-4 rounded-md space-y-3">
                  {(currentCase.prescription.medicines as any[])?.map((med: any, idx: number) => (
                    <div key={idx} className="flex items-start gap-3">
                      <Pill className="w-4 h-4 mt-1 text-primary" />
                      <div>
                        <p className="font-medium">{med.name} - {med.potency}</p>
                        <p className="text-sm text-muted-foreground">
                          {med.dose}, {med.frequency} for {med.duration}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
                {currentCase.prescription.advice && (
                  <div className="p-3 bg-accent/50 rounded-md">
                    <p className="text-sm font-medium mb-1">Advice:</p>
                    <p className="text-sm">{currentCase.prescription.advice}</p>
                  </div>
                )}
                <div className="flex gap-3">
                  {currentCase.prescription.pdfUrl && (
                    <Button asChild className="flex-1" data-testid="button-download-prescription">
                      <a href={currentCase.prescription.pdfUrl} target="_blank" rel="noopener noreferrer">
                        <Download className="w-4 h-4 mr-2" />
                        Download PDF
                      </a>
                    </Button>
                  )}
                  <Button 
                    variant="outline" 
                    className="flex-1"
                    onClick={() => orderMedicinesMutation.mutate()}
                    disabled={orderMedicinesMutation.isPending}
                    data-testid="button-order-medicines"
                  >
                    <Pill className="w-4 h-4 mr-2" />
                    Order Medicines
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {currentCase.state === "medicine_order_offered" && (
            <Card className="border-primary/30 bg-primary/5">
              <CardContent className="p-4 text-center">
                <CheckCircle2 className="w-8 h-8 text-primary mx-auto mb-2" />
                <p className="font-medium">Medicine Order Placed!</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Your order has been assigned to a partner pharmacy
                </p>
              </CardContent>
            </Card>
          )}

          <div ref={messagesEndRef} />
        </div>

        {(currentCase.state === "fresh_cc_captured" || 
          currentCase.state === "fresh_qa_in_progress" ||
          currentCase.state === "consult_in_progress") && (
          <div className="p-4 border-t bg-card">
            {currentCase.state === "fresh_qa_in_progress" && (
              <div className="mb-3">
                <Progress 
                  value={((currentCase.messages?.filter(m => m.senderType === "patient").length || 0) / 8) * 100} 
                  className="h-2"
                />
                <p className="text-xs text-muted-foreground mt-1 text-center">
                  Health assessment in progress
                </p>
              </div>
            )}
            <div className="flex gap-2">
              <Textarea
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="Type your response..."
                className="min-h-[60px] resize-none"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                data-testid="input-chat-message"
              />
              <div className="flex flex-col gap-2">
                <Button 
                  onClick={handleSend} 
                  disabled={!inputValue.trim() || submitResponseMutation.isPending}
                  data-testid="button-send-message"
                >
                  {submitResponseMutation.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </Button>
                {currentCase.state === "fresh_qa_in_progress" && (
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => skipQuestionMutation.mutate()}
                    disabled={skipQuestionMutation.isPending}
                    data-testid="button-skip-question"
                  >
                    <SkipForward className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <PatientLayout>
      {renderMainContent()}
    </PatientLayout>
  );
}
