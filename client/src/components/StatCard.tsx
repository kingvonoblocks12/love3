import { motion } from "framer-motion";
import { ArrowUpRight, ArrowDownRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  gradient,
  border,
  glow,
  trend = "up",
  delay = 0,
  isLoading = false,
  testId,
}: {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: any;
  gradient: string;
  border: string;
  glow: string;
  trend?: "up" | "down";
  delay?: number;
  isLoading?: boolean;
  testId?: string;
}) {
  const TrendIcon = trend === "up" ? ArrowUpRight : ArrowDownRight;
  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay, duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
      data-testid={testId}
    >
      <div
        className={cn(
          "relative overflow-hidden rounded-2xl border p-5 group transition-all duration-300 hover:-translate-y-0.5",
          border
        )}
        style={{ boxShadow: `0 4px 24px -4px ${glow}` }}
      >
        <div className={cn("absolute inset-0 opacity-[0.07]", gradient)} />
        <div className={cn("absolute -top-6 -right-6 w-28 h-28 rounded-full opacity-[0.12] blur-2xl", gradient)} />

        <div className="relative flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-[0.65rem] font-bold uppercase tracking-[0.12em] text-muted-foreground mb-3">
              {title}
            </p>
            {isLoading ? (
              <Skeleton className="h-9 w-28 mb-2 rounded-lg" />
            ) : (
              <p className="text-3xl font-black text-foreground tracking-tight leading-none mb-1">
                {typeof value === "number" ? value.toLocaleString() : value}
              </p>
            )}
            {subtitle && (
              <p className="text-[0.7rem] text-muted-foreground mt-2 flex items-center gap-1">
                <TrendIcon className={cn("h-3.5 w-3.5", trend === "up" ? "text-emerald-500" : "text-rose-500")} />
                {subtitle}
              </p>
            )}
          </div>
          <div className={cn("p-3 rounded-xl shrink-0", gradient)}>
            <Icon className="h-5 w-5 text-white drop-shadow-sm" />
          </div>
        </div>
        <div className={cn("absolute inset-x-0 bottom-0 h-0.5 opacity-0 group-hover:opacity-100 transition-opacity duration-500", gradient)} />
      </div>
    </motion.div>
  );
}
