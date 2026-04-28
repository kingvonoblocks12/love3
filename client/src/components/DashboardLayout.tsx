import { ReactNode } from "react";
import { motion } from "framer-motion";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { LanguageToggle } from "@/components/LanguageToggle";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";

interface DashboardLayoutProps {
  children: ReactNode;
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const { isRTL } = useLanguage();

  const style = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  };

  return (
    <SidebarProvider style={style as React.CSSProperties}>
      <div className={cn("flex h-screen w-full bg-background", isRTL && "flex-row-reverse")}>
        <AppSidebar />
        <div className="flex flex-col flex-1 overflow-hidden">
          <motion.header
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="flex items-center justify-between gap-4 flex-wrap px-5 py-3 border-b border-border/40 bg-card/60 backdrop-blur-xl sticky top-0 z-30"
          >
            <div className="flex items-center gap-3">
              <SidebarTrigger data-testid="button-sidebar-toggle" className="hover:bg-muted/80 rounded-lg transition-colors" />
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <LanguageToggle />
              <ThemeToggle />
            </div>
          </motion.header>
          <main className="flex-1 overflow-auto p-5 lg:p-6">
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
            >
              {children}
            </motion.div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
