import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { Heart, LogOut, User, MessageCircle } from "lucide-react";

interface PatientLayoutProps {
  children: ReactNode;
}

export function PatientLayout({ children }: PatientLayoutProps) {
  const { user, logout } = useAuth();
  const [location] = useLocation();

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="sticky top-0 z-50 border-b bg-card">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <Link href="/patient">
            <div className="flex items-center gap-2 cursor-pointer">
              <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center">
                <Heart className="w-5 h-5 text-primary-foreground" />
              </div>
              <div className="hidden sm:block">
                <h1 className="font-semibold text-lg leading-tight">HomeoHealth</h1>
                <p className="text-xs text-muted-foreground">Natural Healing</p>
              </div>
            </div>
          </Link>
          
          {user && (
            <div className="flex items-center gap-2">
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-muted rounded-md">
                <User className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm font-medium">{user.name}</span>
              </div>
              <Button 
                variant="ghost" 
                size="icon"
                onClick={() => logout()}
                data-testid="button-logout"
              >
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          )}
        </div>
      </header>
      
      <main className="flex-1 max-w-4xl mx-auto w-full">
        {children}
      </main>
      
      <footer className="border-t py-4 px-4">
        <div className="max-w-4xl mx-auto text-center text-xs text-muted-foreground">
          <p>HomeoHealth Consultation Platform</p>
          <p className="mt-1">All prescriptions require verification by a licensed homeopathic doctor.</p>
        </div>
      </footer>
    </div>
  );
}
