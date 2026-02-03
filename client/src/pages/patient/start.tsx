import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Heart, Leaf, Shield, Clock, MessageCircle, Phone, Video, ArrowRight, Loader2, AlertTriangle } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { useAuth } from "@/lib/auth";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

const loginSchema = z.object({
  phone: z.string().min(10, "Enter valid phone number"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  phone: z.string().min(10, "Enter valid phone number"),
  email: z.string().email("Enter valid email").optional().or(z.literal("")),
  password: z.string().min(6, "Password must be at least 6 characters"),
  age: z.string().min(1, "Age is required"),
  gender: z.string().optional(),
  consentGiven: z.boolean().refine(val => val === true, { message: "You must consent to continue" }),
  guardianName: z.string().optional(),
  guardianPhone: z.string().optional(),
  guardianConsentGiven: z.boolean().optional(),
}).refine((data) => {
  const age = parseInt(data.age);
  if (age < 18) {
    return data.guardianName && data.guardianName.length >= 2 && 
           data.guardianPhone && data.guardianPhone.length >= 10 &&
           data.guardianConsentGiven === true;
  }
  return true;
}, {
  message: "Guardian details and consent are required for patients under 18",
  path: ["guardianConsentGiven"],
});

type LoginValues = z.infer<typeof loginSchema>;
type RegisterValues = z.infer<typeof registerSchema>;

export default function PatientStart() {
  const [, navigate] = useLocation();
  const { setUser } = useAuth();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [isMinor, setIsMinor] = useState(false);

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { phone: "", password: "" },
  });

  const registerForm = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { 
      name: "", 
      phone: "", 
      email: "", 
      password: "", 
      age: "", 
      gender: "",
      consentGiven: false,
      guardianName: "",
      guardianPhone: "",
      guardianConsentGiven: false,
    },
  });

  const watchedAge = registerForm.watch("age");
  
  useEffect(() => {
    const age = parseInt(watchedAge || "0");
    setIsMinor(age > 0 && age < 18);
  }, [watchedAge]);

  const onLogin = async (values: LoginValues) => {
    setIsLoading(true);
    try {
      const res = await apiRequest("POST", "/api/auth/patient/login", values);
      const data = await res.json();
      setUser(data.user);
      toast({ title: "Welcome back!", description: "Logged in successfully." });
      window.location.href = "/patient/app";
    } catch (error: any) {
      toast({ title: "Login failed", description: error.message, variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const onRegister = async (values: RegisterValues) => {
    setIsLoading(true);
    try {
      const payload = {
        ...values,
        age: values.age ? parseInt(values.age) : undefined,
        email: values.email || undefined,
        consentGiven: values.consentGiven,
        guardianName: isMinor ? values.guardianName : undefined,
        guardianPhone: isMinor ? values.guardianPhone : undefined,
        guardianConsentGiven: isMinor ? values.guardianConsentGiven : undefined,
      };
      const res = await apiRequest("POST", "/api/auth/patient/register", payload);
      const data = await res.json();
      setUser(data.user);
      toast({ title: "Welcome to HomeoHealth!", description: "Account created successfully." });
      window.location.href = "/patient/app";
    } catch (error: any) {
      toast({ title: "Registration failed", description: error.message, variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-primary/5 via-background to-background">
      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="text-center mb-12">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-primary mb-6">
            <Heart className="w-10 h-10 text-primary-foreground" />
          </div>
          <h1 className="text-4xl font-bold tracking-tight mb-4">HomeoHealth</h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Experience personalized homeopathic consultations with verified doctors from the comfort of your home.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6 mb-12">
          <Card className="border-0 shadow-sm bg-card/50">
            <CardContent className="pt-6 text-center">
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Leaf className="w-6 h-6 text-primary" />
              </div>
              <h3 className="font-semibold mb-2">Natural Remedies</h3>
              <p className="text-sm text-muted-foreground">
                Gentle, holistic treatments that work with your body's natural healing abilities.
              </p>
            </CardContent>
          </Card>
          
          <Card className="border-0 shadow-sm bg-card/50">
            <CardContent className="pt-6 text-center">
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Shield className="w-6 h-6 text-primary" />
              </div>
              <h3 className="font-semibold mb-2">Verified Doctors</h3>
              <p className="text-sm text-muted-foreground">
                All practitioners are licensed and verified with credentials you can trust.
              </p>
            </CardContent>
          </Card>
          
          <Card className="border-0 shadow-sm bg-card/50">
            <CardContent className="pt-6 text-center">
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Clock className="w-6 h-6 text-primary" />
              </div>
              <h3 className="font-semibold mb-2">Quick Consults</h3>
              <p className="text-sm text-muted-foreground">
                Get personalized treatment plans in minutes, not days.
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="max-w-md mx-auto">
          <Card className="shadow-lg">
            <CardHeader className="text-center pb-4">
              <CardTitle>Get Started</CardTitle>
              <CardDescription>Login or create an account to begin your consultation</CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="login" className="w-full">
                <TabsList className="grid w-full grid-cols-2 mb-6">
                  <TabsTrigger value="login" data-testid="tab-login">Login</TabsTrigger>
                  <TabsTrigger value="register" data-testid="tab-register">Register</TabsTrigger>
                </TabsList>
                
                <TabsContent value="login">
                  <Form {...loginForm}>
                    <form onSubmit={loginForm.handleSubmit(onLogin)} className="space-y-4">
                      <FormField
                        control={loginForm.control}
                        name="phone"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Phone Number</FormLabel>
                            <FormControl>
                              <Input placeholder="Enter your phone number" autoComplete="tel" {...field} data-testid="input-login-phone" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={loginForm.control}
                        name="password"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Password</FormLabel>
                            <FormControl>
                              <Input type="password" placeholder="Enter password" autoComplete="current-password" {...field} data-testid="input-login-password" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <Button type="submit" className="w-full" disabled={isLoading} data-testid="button-login">
                        {isLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                        Login
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </Button>
                    </form>
                  </Form>
                </TabsContent>
                
                <TabsContent value="register">
                  <Form {...registerForm}>
                    <form onSubmit={registerForm.handleSubmit(onRegister)} className="space-y-4">
                      <FormField
                        control={registerForm.control}
                        name="name"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Full Name</FormLabel>
                            <FormControl>
                              <Input placeholder="Your full name" autoComplete="name" {...field} data-testid="input-register-name" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={registerForm.control}
                        name="phone"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Phone Number</FormLabel>
                            <FormControl>
                              <Input placeholder="Your phone number" autoComplete="tel" {...field} data-testid="input-register-phone" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={registerForm.control}
                        name="email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Email (Optional)</FormLabel>
                            <FormControl>
                              <Input type="email" placeholder="your@email.com" autoComplete="email" {...field} data-testid="input-register-email" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={registerForm.control}
                        name="password"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Password</FormLabel>
                            <FormControl>
                              <Input type="password" placeholder="Create a password" autoComplete="new-password" {...field} data-testid="input-register-password" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <div className="grid grid-cols-2 gap-4">
                        <FormField
                          control={registerForm.control}
                          name="age"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Age *</FormLabel>
                              <FormControl>
                                <Input type="number" placeholder="Your age" {...field} data-testid="input-register-age" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={registerForm.control}
                          name="gender"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Gender (Optional)</FormLabel>
                              <FormControl>
                                <Input placeholder="Gender" {...field} data-testid="input-register-gender" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                      
                      {isMinor && (
                        <div className="p-4 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 space-y-4">
                          <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
                            <AlertTriangle className="w-4 h-4" />
                            <span className="font-medium text-sm">Guardian Information Required (Under 18)</span>
                          </div>
                          <FormField
                            control={registerForm.control}
                            name="guardianName"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Guardian Name *</FormLabel>
                                <FormControl>
                                  <Input placeholder="Guardian's full name" {...field} data-testid="input-register-guardian-name" />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={registerForm.control}
                            name="guardianPhone"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Guardian Phone *</FormLabel>
                                <FormControl>
                                  <Input placeholder="Guardian's phone number" {...field} data-testid="input-register-guardian-phone" />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={registerForm.control}
                            name="guardianConsentGiven"
                            render={({ field }) => (
                              <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                                <FormControl>
                                  <Checkbox 
                                    checked={field.value} 
                                    onCheckedChange={field.onChange}
                                    data-testid="checkbox-guardian-consent"
                                  />
                                </FormControl>
                                <div className="space-y-1 leading-none">
                                  <FormLabel className="text-sm font-normal">
                                    I am the parent/guardian and I consent to this minor receiving an online consultation.
                                  </FormLabel>
                                  <FormMessage />
                                </div>
                              </FormItem>
                            )}
                          />
                        </div>
                      )}
                      
                      <FormField
                        control={registerForm.control}
                        name="consentGiven"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                            <FormControl>
                              <Checkbox 
                                checked={field.value} 
                                onCheckedChange={field.onChange}
                                data-testid="checkbox-consent"
                              />
                            </FormControl>
                            <div className="space-y-1 leading-none">
                              <FormLabel className="text-sm font-normal">
                                I consent to an online consultation and to sharing my information with the doctor for medical advice. *
                              </FormLabel>
                              <FormMessage />
                            </div>
                          </FormItem>
                        )}
                      />
                      
                      <div className="p-3 bg-muted rounded-md flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                        <p className="text-xs text-muted-foreground">
                          Not for emergencies. If you have a medical emergency, please call emergency services.
                        </p>
                      </div>
                      
                      <Button type="submit" className="w-full" disabled={isLoading} data-testid="button-register">
                        {isLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                        Create Account
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </Button>
                    </form>
                  </Form>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>

        <div className="mt-12 text-center">
          <p className="text-sm text-muted-foreground mb-4">Consult via multiple channels</p>
          <div className="flex justify-center gap-6">
            <div className="flex items-center gap-2 text-muted-foreground">
              <MessageCircle className="w-5 h-5" />
              <span className="text-sm">Chat</span>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <Phone className="w-5 h-5" />
              <span className="text-sm">Call</span>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <Video className="w-5 h-5" />
              <span className="text-sm">Video</span>
            </div>
          </div>
        </div>

        <div className="mt-8 text-center space-y-2">
          <p className="text-sm text-muted-foreground">
            Are you a doctor?{" "}
            <Link href="/doctor" className="text-primary font-medium hover:underline">
              Join as a practitioner
            </Link>
          </p>
          <p className="text-sm text-muted-foreground">
            <Link href="/admin/login" className="text-muted-foreground hover:text-primary hover:underline" data-testid="link-admin-login">
              Admin Login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
