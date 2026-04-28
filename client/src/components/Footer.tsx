import { Link } from "wouter";
import { useLanguage } from "@/contexts/LanguageContext";
import { ShieldCheck } from "lucide-react";

export function Footer() {
  const { isRTL, language } = useLanguage();
  const currentYear = new Date().getFullYear();
  
  return (
    <footer className="w-full border-t border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 py-6 mt-auto">
      <div className="container px-4 md:px-6 mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
        
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <ShieldCheck className="h-4 w-4 text-green-500" />
          <div className="flex flex-col">
            <span>
              {isRTL 
                ? `© ${currentYear} Express sms. جميع الحقوق محفوظة.` 
                : `© ${currentYear} Express sms. All rights reserved.` 
              }
            </span>
          </div>
        </div>

        <nav className="flex items-center gap-4 text-sm text-muted-foreground">
          <Link href="/privacy" className="hover:text-primary transition-colors">
            {isRTL ? "سياسة الخصوصية" : "Privacy Policy"}
          </Link>
          <span className="hidden md:inline text-border">•</span>
          <Link href="/terms" className="hover:text-primary transition-colors">
            {isRTL ? "شروط الاستخدام" : "Terms of Service"}
          </Link>
        </nav>
        
      </div>
    </footer>
  );
}
