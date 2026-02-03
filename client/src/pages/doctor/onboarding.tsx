import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Stethoscope, User, FileText, Upload, CheckCircle2, ArrowRight, ArrowLeft, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { useAuth } from "@/lib/auth";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

const profileSchema = z.object({
  specialty: z.string().min(2, "Specialty is required"),
  experience: z.coerce.number().min(0, "Experience must be 0 or more"),
  qualification: z.string().min(2, "Qualification is required"),
  registrationNumber: z.string().min(2, "Registration number is required"),
  bio: z.string().optional(),
  consultationFee: z.coerce.number().min(100, "Minimum fee is ₹100"),
  languages: z.array(z.string()).min(1, "Select at least one language"),
  consultModes: z.array(z.string()).min(1, "Select at least one consult mode"),
});

type ProfileValues = z.infer<typeof profileSchema>;

const LANGUAGES = ["English", "Hindi", "Bengali", "Telugu", "Tamil", "Marathi", "Gujarati", "Kannada"];
const CONSULT_MODES = ["chat", "call", "video"];

const STEPS = [
  { id: 1, title: "Profile", icon: User, description: "Basic information" },
  { id: 2, title: "Documents", icon: FileText, description: "Upload credentials" },
  { id: 3, title: "Review", icon: CheckCircle2, description: "Submit for verification" },
];

export default function DoctorOnboarding() {
  const { user, isLoading: authLoading } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [step, setStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [documents, setDocuments] = useState<{type: string; name: string}[]>([]);

  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      specialty: "Classical Homeopathy",
      experience: 5,
      qualification: "",
      registrationNumber: "",
      bio: "",
      consultationFee: 500,
      languages: ["English"],
      consultModes: ["chat"],
    },
  });

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/doctor");
    }
  }, [user, authLoading, navigate]);

  const onSubmitProfile = async (values: ProfileValues) => {
    setIsLoading(true);
    try {
      await apiRequest("POST", "/api/doctor/profile", values);
      toast({ title: "Profile saved!", description: "Please upload your documents." });
      setStep(2);
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDocumentUpload = (type: string) => {
    setDocuments(prev => [...prev.filter(d => d.type !== type), { type, name: `${type}.pdf` }]);
    toast({ title: "Document uploaded", description: `${type} uploaded successfully (simulated).` });
  };

  const submitForReview = async () => {
    setIsLoading(true);
    try {
      await apiRequest("POST", "/api/doctor/submit-for-review");
      toast({ title: "Submitted!", description: "Your profile is now under review." });
      setStep(3);
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-primary/5 via-background to-background py-8">
      <div className="max-w-3xl mx-auto px-4">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary mb-4">
            <Stethoscope className="w-8 h-8 text-primary-foreground" />
          </div>
          <h1 className="text-3xl font-bold mb-2">Complete Your Profile</h1>
          <p className="text-muted-foreground">
            Fill in your details to get verified and start accepting patients
          </p>
        </div>

        <div className="flex items-center justify-center gap-4 mb-8">
          {STEPS.map((s, idx) => (
            <div key={s.id} className="flex items-center">
              <div className={`flex items-center gap-2 ${step >= s.id ? "text-primary" : "text-muted-foreground"}`}>
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                  step > s.id ? "bg-primary text-primary-foreground" : 
                  step === s.id ? "bg-primary text-primary-foreground" : "bg-muted"
                }`}>
                  {step > s.id ? <CheckCircle2 className="w-5 h-5" /> : <s.icon className="w-5 h-5" />}
                </div>
                <div className="hidden sm:block">
                  <p className="text-sm font-medium">{s.title}</p>
                  <p className="text-xs text-muted-foreground">{s.description}</p>
                </div>
              </div>
              {idx < STEPS.length - 1 && (
                <div className={`w-12 h-0.5 mx-4 ${step > s.id ? "bg-primary" : "bg-muted"}`} />
              )}
            </div>
          ))}
        </div>

        <Progress value={(step / STEPS.length) * 100} className="mb-8" />

        {step === 1 && (
          <Card>
            <CardHeader>
              <CardTitle>Professional Profile</CardTitle>
              <CardDescription>Tell us about your qualifications and practice</CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmitProfile)} className="space-y-6">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="specialty"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Specialty</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g. Classical Homeopathy" {...field} data-testid="input-specialty" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="experience"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Years of Experience</FormLabel>
                          <FormControl>
                            <Input type="number" {...field} data-testid="input-experience" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="qualification"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Qualification</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. BHMS, MD (Hom)" {...field} data-testid="input-qualification" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="registrationNumber"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Registration Number</FormLabel>
                        <FormControl>
                          <Input placeholder="Medical council registration number" {...field} data-testid="input-registration" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="bio"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Bio (Optional)</FormLabel>
                        <FormControl>
                          <Textarea 
                            placeholder="Tell patients about yourself and your approach..." 
                            className="min-h-[100px]"
                            {...field} 
                            data-testid="input-bio" 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="consultationFee"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Consultation Fee (₹)</FormLabel>
                        <FormControl>
                          <Input type="number" {...field} data-testid="input-fee" />
                        </FormControl>
                        <FormDescription>Minimum ₹100. You can change this later.</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="languages"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Languages</FormLabel>
                        <div className="flex flex-wrap gap-2">
                          {LANGUAGES.map((lang) => (
                            <label
                              key={lang}
                              className={`flex items-center gap-2 px-3 py-2 rounded-md border cursor-pointer transition-colors ${
                                field.value.includes(lang) ? "bg-primary text-primary-foreground border-primary" : "hover:bg-muted"
                              }`}
                            >
                              <Checkbox
                                checked={field.value.includes(lang)}
                                onCheckedChange={(checked) => {
                                  if (checked) {
                                    field.onChange([...field.value, lang]);
                                  } else {
                                    field.onChange(field.value.filter((l: string) => l !== lang));
                                  }
                                }}
                                className="sr-only"
                              />
                              <span className="text-sm">{lang}</span>
                            </label>
                          ))}
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="consultModes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Consultation Modes</FormLabel>
                        <div className="flex gap-2">
                          {CONSULT_MODES.map((mode) => (
                            <label
                              key={mode}
                              className={`flex items-center gap-2 px-4 py-2 rounded-md border cursor-pointer transition-colors ${
                                field.value.includes(mode) ? "bg-primary text-primary-foreground border-primary" : "hover:bg-muted"
                              }`}
                            >
                              <Checkbox
                                checked={field.value.includes(mode)}
                                onCheckedChange={(checked) => {
                                  if (checked) {
                                    field.onChange([...field.value, mode]);
                                  } else {
                                    field.onChange(field.value.filter((m: string) => m !== mode));
                                  }
                                }}
                                className="sr-only"
                              />
                              <span className="text-sm capitalize">{mode}</span>
                            </label>
                          ))}
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="flex justify-end">
                    <Button type="submit" disabled={isLoading} data-testid="button-save-profile">
                      {isLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                      Save & Continue
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </div>
                </form>
              </Form>
            </CardContent>
          </Card>
        )}

        {step === 2 && (
          <Card>
            <CardHeader>
              <CardTitle>Document Upload</CardTitle>
              <CardDescription>Upload your credentials for verification</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                {[
                  { type: "degree", label: "Degree Certificate", required: true },
                  { type: "registration", label: "Medical Council Registration", required: true },
                  { type: "id", label: "Government ID (Aadhar/Passport)", required: true },
                ].map((doc) => (
                  <div key={doc.type} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center gap-3">
                      <FileText className="w-5 h-5 text-muted-foreground" />
                      <div>
                        <p className="font-medium">{doc.label}</p>
                        {doc.required && <Badge variant="secondary" className="text-xs">Required</Badge>}
                      </div>
                    </div>
                    {documents.find(d => d.type === doc.type) ? (
                      <div className="flex items-center gap-2 text-green-600">
                        <CheckCircle2 className="w-5 h-5" />
                        <span className="text-sm">Uploaded</span>
                      </div>
                    ) : (
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => handleDocumentUpload(doc.type)}
                        data-testid={`button-upload-${doc.type}`}
                      >
                        <Upload className="w-4 h-4 mr-2" />
                        Upload
                      </Button>
                    )}
                  </div>
                ))}
              </div>

              <p className="text-sm text-muted-foreground">
                Note: In production, documents would be uploaded to secure storage. This is a simulation.
              </p>

              <div className="flex justify-between">
                <Button variant="ghost" onClick={() => setStep(1)}>
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back
                </Button>
                <Button 
                  onClick={submitForReview} 
                  disabled={documents.length < 3 || isLoading}
                  data-testid="button-submit-review"
                >
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  Submit for Review
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {step === 3 && (
          <Card className="text-center">
            <CardContent className="pt-8 pb-8">
              <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-6">
                <CheckCircle2 className="w-10 h-10 text-primary" />
              </div>
              <h2 className="text-2xl font-bold mb-2">Submitted for Review!</h2>
              <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                Your profile and documents have been submitted. Our admin team will review and verify your credentials within 24-48 hours.
              </p>
              <Badge variant="secondary" className="text-sm mb-6">Status: Under Review</Badge>
              <div className="space-y-2">
                <Button onClick={() => navigate("/doctor/dashboard")} data-testid="button-go-dashboard">
                  Go to Dashboard
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
