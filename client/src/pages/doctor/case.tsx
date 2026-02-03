import { useState, useEffect } from "react";
import { useRoute, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DoctorLayout } from "@/components/layouts/doctor-layout";
import { useAuth } from "@/lib/auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { 
  User, FileText, MessageCircle, Pill, AlertTriangle, 
  Plus, Trash2, Send, Loader2, ArrowLeft, CheckCircle2, Calendar
} from "lucide-react";
import type { Case, Message, IntakeAnswer, AiOutput, Prescription, Medicine } from "@shared/schema";

interface CaseDetails extends Case {
  patient?: { id: string; name: string; age?: number; gender?: string; phone: string };
  messages?: Message[];
  intakeAnswers?: IntakeAnswer[];
  aiOutputs?: AiOutput[];
  prescription?: Prescription;
}

export default function DoctorCaseView() {
  const [, params] = useRoute("/doctor/case/:id");
  const [, navigate] = useLocation();
  const { user, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  
  const [medicines, setMedicines] = useState<Medicine[]>([
    { name: "", potency: "", dose: "", frequency: "", duration: "", instructions: "" }
  ]);
  const [advice, setAdvice] = useState("");
  const [followUpDays, setFollowUpDays] = useState(14);
  const [expectedImprovement, setExpectedImprovement] = useState("2-3 weeks");
  const [chatMessage, setChatMessage] = useState("");

  const caseId = params?.id;

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/doctor");
    }
  }, [user, authLoading, navigate]);

  const { data: caseDetails, isLoading } = useQuery<CaseDetails>({
    queryKey: ["/api/doctor/case", caseId],
    enabled: !!caseId && !!user,
    refetchInterval: 5000,
  });

  useEffect(() => {
    if (caseDetails?.prescription?.medicines) {
      setMedicines(caseDetails.prescription.medicines as Medicine[]);
    }
    if (caseDetails?.prescription?.advice) {
      setAdvice(caseDetails.prescription.advice);
    }
    if ((caseDetails?.prescription as any)?.expectedImprovementTimeline) {
      setExpectedImprovement((caseDetails?.prescription as any).expectedImprovementTimeline);
    }
  }, [caseDetails?.prescription]);

  const sendMessageMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/doctor/case/${caseId}/message`, { content: chatMessage });
      return res.json();
    },
    onSuccess: () => {
      setChatMessage("");
      queryClient.invalidateQueries({ queryKey: ["/api/doctor/case", caseId] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const submitPrescriptionMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/doctor/case/${caseId}/prescription`, {
        medicines: medicines.filter(m => m.name.trim()),
        advice,
        followUpDays,
        expectedImprovementTimeline: expectedImprovement,
      });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Prescription Submitted!", description: "The patient can now proceed to payment." });
      queryClient.invalidateQueries({ queryKey: ["/api/doctor/case", caseId] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const addMedicine = () => {
    setMedicines([...medicines, { name: "", potency: "", dose: "", frequency: "", duration: "", instructions: "" }]);
  };

  const updateMedicine = (index: number, field: keyof Medicine, value: string) => {
    const updated = [...medicines];
    updated[index] = { ...updated[index], [field]: value };
    setMedicines(updated);
  };

  const removeMedicine = (index: number) => {
    if (medicines.length > 1) {
      setMedicines(medicines.filter((_, i) => i !== index));
    }
  };

  if (authLoading || isLoading) {
    return (
      <DoctorLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </DoctorLayout>
    );
  }

  if (!caseDetails) {
    return (
      <DoctorLayout>
        <div className="text-center py-12">
          <p className="text-muted-foreground">Case not found</p>
          <Button className="mt-4" onClick={() => navigate("/doctor/dashboard")}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </Button>
        </div>
      </DoctorLayout>
    );
  }

  const caseSummary = caseDetails.aiOutputs?.find(o => o.outputType === "case_summary")?.content as any;
  const draftPrescription = caseDetails.aiOutputs?.find(o => o.outputType === "draft_prescription")?.content as any;
  const isPrescriptionSubmitted = caseDetails.prescription && !caseDetails.prescription.isDraft;

  return (
    <DoctorLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/doctor/dashboard")}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold">Case #{caseDetails.id.slice(0, 8)}</h1>
            <p className="text-muted-foreground">
              {caseDetails.patient?.name} • {caseDetails.patient?.age && `${caseDetails.patient.age} years`}
              {caseDetails.patient?.gender && ` • ${caseDetails.patient.gender}`}
            </p>
          </div>
          <Badge variant={isPrescriptionSubmitted ? "default" : "secondary"}>
            {isPrescriptionSubmitted ? "Prescription Sent" : "In Progress"}
          </Badge>
        </div>

        <Tabs defaultValue="summary" className="space-y-4">
          <TabsList>
            <TabsTrigger value="summary">Case Summary</TabsTrigger>
            <TabsTrigger value="chat">Chat</TabsTrigger>
            <TabsTrigger value="prescription">Prescription</TabsTrigger>
          </TabsList>

          <TabsContent value="summary" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="w-5 h-5" />
                  Chief Complaint
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-lg">{caseDetails.chiefComplaint || "Not provided"}</p>
                {caseDetails.complaintCategory && (
                  <Badge variant="outline" className="mt-2">{caseDetails.complaintCategory}</Badge>
                )}
              </CardContent>
            </Card>

            {caseSummary && (
              <Card>
                <CardHeader>
                  <CardTitle>AI-Generated Case Summary</CardTitle>
                  <CardDescription>Auto-generated from patient intake</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {caseSummary.redFlags && caseSummary.redFlags.length > 0 && (
                    <div className="p-4 bg-destructive/10 border border-destructive/30 rounded-lg">
                      <div className="flex items-center gap-2 text-destructive font-medium mb-2">
                        <AlertTriangle className="w-5 h-5" />
                        Red Flags Detected
                      </div>
                      <ul className="list-disc list-inside text-sm space-y-1">
                        {caseSummary.redFlags.map((flag: string, idx: number) => (
                          <li key={idx}>{flag}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="grid md:grid-cols-2 gap-4">
                    {caseSummary.onset && (
                      <div>
                        <Label className="text-muted-foreground">Onset</Label>
                        <p>{caseSummary.onset}</p>
                      </div>
                    )}
                    {caseSummary.duration && (
                      <div>
                        <Label className="text-muted-foreground">Duration</Label>
                        <p>{caseSummary.duration}</p>
                      </div>
                    )}
                    {caseSummary.modalities && (
                      <div className="md:col-span-2">
                        <Label className="text-muted-foreground">Modalities</Label>
                        <p>{caseSummary.modalities}</p>
                      </div>
                    )}
                    {caseSummary.associatedSymptoms && (
                      <div className="md:col-span-2">
                        <Label className="text-muted-foreground">Associated Symptoms</Label>
                        <p>{caseSummary.associatedSymptoms}</p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

            {draftPrescription && (
              <Card className="border-amber-300 dark:border-amber-700">
                <CardHeader className="bg-amber-50 dark:bg-amber-950/20">
                  <CardTitle className="flex items-center gap-2 text-amber-800 dark:text-amber-200">
                    <Pill className="w-5 h-5" />
                    AI Draft Prescription
                  </CardTitle>
                  <CardDescription className="text-amber-700 dark:text-amber-300">
                    Doctor-only draft. Requires your approval and modification.
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-4 space-y-3">
                  {draftPrescription.remedies?.map((remedy: any, idx: number) => (
                    <div key={idx} className="p-3 bg-muted rounded-lg">
                      <p className="font-medium">{remedy.name} - {remedy.potency}</p>
                      <p className="text-sm text-muted-foreground">{remedy.reasoning}</p>
                    </div>
                  ))}
                  <p className="text-xs text-muted-foreground italic mt-4">
                    This is a computer-generated suggestion based on symptom analysis. 
                    Doctor must verify and finalize prescription.
                  </p>
                </CardContent>
              </Card>
            )}

            {caseDetails.intakeAnswers && caseDetails.intakeAnswers.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Intake Responses</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {caseDetails.intakeAnswers.map((answer) => (
                      <div key={answer.id} className="p-3 bg-muted/50 rounded-lg">
                        <p className="text-sm text-muted-foreground">{answer.questionText}</p>
                        <p className="font-medium mt-1">
                          {answer.skipped ? <span className="text-muted-foreground italic">Skipped</span> : answer.answer}
                        </p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="chat" className="space-y-4">
            <Card className="h-[500px] flex flex-col">
              <CardHeader className="border-b">
                <CardTitle className="flex items-center gap-2">
                  <MessageCircle className="w-5 h-5" />
                  Consultation Chat
                </CardTitle>
              </CardHeader>
              <CardContent className="flex-1 overflow-y-auto py-4 space-y-4">
                {caseDetails.messages?.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.senderType === "doctor" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-lg p-3 ${
                        msg.senderType === "doctor"
                          ? "bg-primary text-primary-foreground"
                          : msg.senderType === "system" || msg.senderType === "ai"
                          ? "bg-muted"
                          : "bg-card border"
                      }`}
                    >
                      <p className="text-xs font-medium mb-1 opacity-70 capitalize">{msg.senderType}</p>
                      <p className="text-sm">{msg.content}</p>
                    </div>
                  </div>
                ))}
              </CardContent>
              <CardFooter className="border-t pt-4">
                <div className="flex w-full gap-2">
                  <Textarea
                    value={chatMessage}
                    onChange={(e) => setChatMessage(e.target.value)}
                    placeholder="Type a message to the patient..."
                    className="min-h-[60px] resize-none"
                    data-testid="input-doctor-chat"
                  />
                  <Button 
                    onClick={() => sendMessageMutation.mutate()} 
                    disabled={!chatMessage.trim() || sendMessageMutation.isPending}
                    data-testid="button-send-doctor-message"
                  >
                    {sendMessageMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                  </Button>
                </div>
              </CardFooter>
            </Card>
          </TabsContent>

          <TabsContent value="prescription" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Pill className="w-5 h-5" />
                  Prescription
                </CardTitle>
                <CardDescription>
                  {isPrescriptionSubmitted 
                    ? "Prescription has been submitted and sent to patient." 
                    : "Add medicines and submit prescription for this consultation."}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <Label className="text-base font-semibold">Medicines</Label>
                  {medicines.map((med, idx) => (
                    <div key={idx} className="p-4 border rounded-lg space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="font-medium">Medicine {idx + 1}</span>
                        {medicines.length > 1 && (
                          <Button 
                            variant="ghost" 
                            size="icon"
                            onClick={() => removeMedicine(idx)}
                            disabled={isPrescriptionSubmitted}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                      <div className="grid sm:grid-cols-2 gap-4">
                        <div>
                          <Label>Remedy Name</Label>
                          <Input
                            value={med.name}
                            onChange={(e) => updateMedicine(idx, "name", e.target.value)}
                            placeholder="e.g. Arnica Montana"
                            disabled={isPrescriptionSubmitted}
                            data-testid={`input-medicine-name-${idx}`}
                          />
                        </div>
                        <div>
                          <Label>Potency</Label>
                          <Input
                            value={med.potency}
                            onChange={(e) => updateMedicine(idx, "potency", e.target.value)}
                            placeholder="e.g. 30C, 200C"
                            disabled={isPrescriptionSubmitted}
                            data-testid={`input-medicine-potency-${idx}`}
                          />
                        </div>
                        <div>
                          <Label>Dose</Label>
                          <Input
                            value={med.dose}
                            onChange={(e) => updateMedicine(idx, "dose", e.target.value)}
                            placeholder="e.g. 3 pills"
                            disabled={isPrescriptionSubmitted}
                            data-testid={`input-medicine-dose-${idx}`}
                          />
                        </div>
                        <div>
                          <Label>Frequency</Label>
                          <Input
                            value={med.frequency}
                            onChange={(e) => updateMedicine(idx, "frequency", e.target.value)}
                            placeholder="e.g. 3 times daily"
                            disabled={isPrescriptionSubmitted}
                          />
                        </div>
                        <div>
                          <Label>Duration</Label>
                          <Input
                            value={med.duration}
                            onChange={(e) => updateMedicine(idx, "duration", e.target.value)}
                            placeholder="e.g. 2 weeks"
                            disabled={isPrescriptionSubmitted}
                          />
                        </div>
                        <div>
                          <Label>Instructions (Optional)</Label>
                          <Input
                            value={med.instructions || ""}
                            onChange={(e) => updateMedicine(idx, "instructions", e.target.value)}
                            placeholder="e.g. Take on empty stomach"
                            disabled={isPrescriptionSubmitted}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                  
                  {!isPrescriptionSubmitted && (
                    <Button variant="outline" onClick={addMedicine} className="w-full">
                      <Plus className="w-4 h-4 mr-2" />
                      Add Another Medicine
                    </Button>
                  )}
                </div>

                <Separator />

                <div className="space-y-4">
                  <div>
                    <Label>Advice / Instructions</Label>
                    <Textarea
                      value={advice}
                      onChange={(e) => setAdvice(e.target.value)}
                      placeholder="General advice and lifestyle recommendations..."
                      className="min-h-[100px]"
                      disabled={isPrescriptionSubmitted}
                      data-testid="input-prescription-advice"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Expected Improvement Timeline</Label>
                      <Input
                        value={expectedImprovement}
                        onChange={(e) => setExpectedImprovement(e.target.value)}
                        disabled={isPrescriptionSubmitted}
                        placeholder="e.g., 2-3 weeks"
                        data-testid="input-expected-improvement"
                      />
                      <p className="text-xs text-muted-foreground mt-1">
                        When patient should expect to feel better
                      </p>
                    </div>
                    <div>
                      <Label>Follow-up After (Days)</Label>
                      <Input
                        type="number"
                        value={followUpDays}
                        onChange={(e) => setFollowUpDays(parseInt(e.target.value) || 14)}
                        disabled={isPrescriptionSubmitted}
                        className="w-32"
                      />
                    </div>
                  </div>
                </div>
              </CardContent>
              {!isPrescriptionSubmitted && (
                <CardFooter>
                  <Button 
                    className="w-full"
                    onClick={() => submitPrescriptionMutation.mutate()}
                    disabled={
                      submitPrescriptionMutation.isPending || 
                      !medicines.some(m => m.name.trim())
                    }
                    data-testid="button-submit-prescription"
                  >
                    {submitPrescriptionMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 mr-2" />
                    )}
                    Submit Prescription
                  </Button>
                </CardFooter>
              )}
              {isPrescriptionSubmitted && (
                <CardFooter className="bg-green-50 dark:bg-green-950/20 border-t">
                  <div className="flex items-center gap-2 text-green-600">
                    <CheckCircle2 className="w-5 h-5" />
                    <span>Prescription submitted successfully</span>
                  </div>
                </CardFooter>
              )}
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DoctorLayout>
  );
}
