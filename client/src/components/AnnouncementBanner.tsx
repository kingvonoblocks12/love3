import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { X, Megaphone, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

const DISMISSED_KEY = "dismissed_announcements";

function getDismissed(): string[] {
  try {
    return JSON.parse(localStorage.getItem(DISMISSED_KEY) || "[]");
  } catch {
    return [];
  }
}

function addDismissed(id: string) {
  const current = getDismissed();
  if (!current.includes(id)) {
    localStorage.setItem(DISMISSED_KEY, JSON.stringify([...current, id]));
  }
}

export function AnnouncementBanner() {
  const { user } = useAuth();
  const { data: items = [] } = useQuery<any[]>({
    queryKey: ["/api/announcements"],
    enabled: !!user,
    refetchInterval: 60000,
  });

  const [dismissed, setDismissed] = useState<string[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    setDismissed(getDismissed());
  }, []);

  const visible = items.filter((item) => !dismissed.includes(item.id));

  useEffect(() => {
    if (currentIndex >= visible.length && visible.length > 0) {
      setCurrentIndex(visible.length - 1);
    }
  }, [visible.length, currentIndex]);

  if (visible.length === 0) return null;

  const item = visible[currentIndex];
  if (!item) return null;

  const handleDismiss = () => {
    addDismissed(item.id);
    setDismissed(getDismissed());
    if (currentIndex >= visible.length - 1) {
      setCurrentIndex(Math.max(0, visible.length - 2));
    }
  };

  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex < visible.length - 1;

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={item.id}
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -12 }}
        transition={{ duration: 0.28, ease: "easeOut" }}
        className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/8 via-primary/5 to-transparent shadow-lg mb-5"
        style={{
          background:
            "linear-gradient(135deg, hsl(var(--primary) / 0.12) 0%, hsl(var(--primary) / 0.05) 60%, transparent 100%)",
          borderColor: "hsl(var(--primary) / 0.25)",
        }}
        data-testid="announcement-banner"
      >
        {item.imageUrl ? (
          <div className="flex flex-col sm:flex-row">
            <div className="sm:w-56 shrink-0">
              <img
                src={item.imageUrl}
                alt={item.title}
                className="w-full h-48 sm:h-full object-cover rounded-t-2xl sm:rounded-l-2xl sm:rounded-tr-none"
              />
            </div>
            <div className="flex-1 p-5 flex flex-col justify-between">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg shrink-0" style={{ background: "hsl(var(--primary) / 0.15)" }}>
                    <Megaphone className="h-4 w-4 text-primary" />
                  </div>
                  <div>
                    <p className="font-bold text-sm text-foreground leading-snug">{item.title}</p>
                    {item.body && (
                      <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed">{item.body}</p>
                    )}
                  </div>
                </div>
                <button
                  onClick={handleDismiss}
                  className="p-1.5 rounded-lg hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors shrink-0"
                  data-testid="button-dismiss-announcement"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {visible.length > 1 && (
                <div className="flex items-center gap-2 mt-4">
                  <button
                    onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                    disabled={!hasPrev}
                    className="p-1 rounded-md hover:bg-muted/60 disabled:opacity-30 transition-all"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <div className="flex gap-1.5">
                    {visible.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => setCurrentIndex(i)}
                        className={cn(
                          "rounded-full transition-all",
                          i === currentIndex
                            ? "w-5 h-1.5 bg-primary"
                            : "w-1.5 h-1.5 bg-primary/30 hover:bg-primary/60"
                        )}
                      />
                    ))}
                  </div>
                  <button
                    onClick={() => setCurrentIndex((i) => Math.min(visible.length - 1, i + 1))}
                    disabled={!hasNext}
                    className="p-1 rounded-md hover:bg-muted/60 disabled:opacity-30 transition-all"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg shrink-0" style={{ background: "hsl(var(--primary) / 0.15)" }}>
                  <Megaphone className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <p className="font-bold text-sm text-foreground">{item.title}</p>
                  {item.body && (
                    <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed">{item.body}</p>
                  )}
                </div>
              </div>
              <button
                onClick={handleDismiss}
                className="p-1.5 rounded-lg hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors shrink-0"
                data-testid="button-dismiss-announcement"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {visible.length > 1 && (
              <div className="flex items-center gap-2 mt-4 pl-11">
                <button
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                  disabled={!hasPrev}
                  className="p-1 rounded-md hover:bg-muted/60 disabled:opacity-30 transition-all"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <div className="flex gap-1.5">
                  {visible.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => setCurrentIndex(i)}
                      className={cn(
                        "rounded-full transition-all",
                        i === currentIndex
                          ? "w-5 h-1.5 bg-primary"
                          : "w-1.5 h-1.5 bg-primary/30 hover:bg-primary/60"
                      )}
                    />
                  ))}
                </div>
                <button
                  onClick={() => setCurrentIndex((i) => Math.min(visible.length - 1, i + 1))}
                  disabled={!hasNext}
                  className="p-1 rounded-md hover:bg-muted/60 disabled:opacity-30 transition-all"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
