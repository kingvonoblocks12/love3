import { useState, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { MainLayout } from "@/components/MainLayout";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Search, Smartphone, CheckCircle2, XCircle, Zap, Layers, PauseCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

interface SourceRange {
  id: string;
  rangeId: string;
  rangeName: string;
  rangePrefix: string;
  rangePayout: string;
  isActive: boolean;
  deliveryPercentage: string;
}

interface Source {
  id: string;
  name: string;
  image: string | null;
  description: string;
  counterIncrement: number;
  counterBase: number;
  isCounterActive: boolean;
  ranges: SourceRange[];
}

function SourceCounter({ base, increment, isActive }: { base: number; increment: number; isActive: boolean }) {
  const [count, setCount] = useState(() => base + Math.floor(Math.random() * 500));

  useEffect(() => {
    if (!isActive) return;
    const interval = setInterval(() => {
      setCount(c => c + increment);
    }, 1000);
    return () => clearInterval(interval);
  }, [increment, isActive]);

  return (
    <div className="flex items-center gap-1.5">
      {isActive ? (
        <Zap className="h-3.5 w-3.5 text-amber-400 animate-pulse" />
      ) : (
        <PauseCircle className="h-3.5 w-3.5 text-gray-400" />
      )}
      <span className={cn("font-mono font-bold text-sm tabular-nums", isActive ? "text-amber-400" : "text-gray-400")}>
        {count.toLocaleString()} SMS
      </span>
      {isActive
        ? <Badge className="bg-emerald-600/70 text-white text-[9px] px-1 py-0 font-bold">LIVE</Badge>
        : <Badge className="bg-gray-700/70 text-gray-300 text-[9px] px-1 py-0">PAUSED</Badge>
      }
    </div>
  );
}

export default function AgentLatestSources() {
  const [search, setSearch] = useState("");
  const [selectedSource, setSelectedSource] = useState<Source | null>(null);

  const { data: sourcesRaw = [], isLoading } = useQuery<Source[]>({
    queryKey: ["/api/sources"],
  });

  const filtered = useMemo(() => {
    if (!search.trim()) return sourcesRaw;
    const q = search.toLowerCase();
    return sourcesRaw.filter(s => s.name.toLowerCase().includes(q) || s.description?.toLowerCase().includes(q));
  }, [sourcesRaw, search]);

  return (
    <MainLayout>
      <div className="space-y-6">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-gradient-to-br from-violet-500/20 to-violet-500/8 border border-violet-500/20">
                <Smartphone className="h-5 w-5 text-violet-500" />
              </div>
              <div>
                <h1 className="text-xl font-black text-foreground tracking-tight">Latest Sources</h1>
                <p className="text-xs text-muted-foreground">{sourcesRaw.length} sources available</p>
              </div>
            </div>
            <div className="relative max-w-xs w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search sources..."
                className="pl-9 rounded-xl"
                data-testid="input-search-sources"
              />
            </div>
          </div>
        </motion.div>

        {/* Sources Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-72 rounded-2xl" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-24 text-muted-foreground">
            <Smartphone className="h-12 w-12 mx-auto mb-3 opacity-10" />
            <p className="font-semibold">No sources found</p>
            <p className="text-xs mt-1 opacity-60">Try a different search</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            <AnimatePresence>
              {filtered.map((src, i) => (
                <motion.div
                  key={src.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ delay: i * 0.05 }}
                  className="cursor-pointer group"
                  onClick={() => setSelectedSource(src)}
                  data-testid={`card-source-${src.id}`}
                >
                  <div className={cn(
                    "rounded-2xl border overflow-hidden bg-card shadow-sm transition-all duration-300 hover:-translate-y-1",
                    src.isCounterActive
                      ? "border-border/50 hover:shadow-lg hover:border-violet-300/50 dark:hover:border-violet-700/50"
                      : "border-border/30 hover:shadow-md opacity-80"
                  )}>
                    {/* App Image */}
                    <div className="relative w-full aspect-square bg-gradient-to-br from-muted/60 to-muted overflow-hidden">
                      {src.image ? (
                        <img
                          src={src.image}
                          alt={src.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Smartphone className="h-16 w-16 text-muted-foreground/20" />
                        </div>
                      )}
                      {/* Overlay gradient */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />

                      {/* Counter badge at bottom */}
                      <div className="absolute bottom-3 left-3 right-3">
                        <div className={cn(
                          "backdrop-blur-sm rounded-xl px-2.5 py-1.5 border",
                          src.isCounterActive ? "bg-black/60 border-white/10" : "bg-black/70 border-gray-600/30"
                        )}>
                          <SourceCounter
                            base={src.counterBase ?? 0}
                            increment={src.counterIncrement ?? 2}
                            isActive={src.isCounterActive ?? true}
                          />
                        </div>
                      </div>

                      {/* Ranges badge at top-right */}
                      {src.ranges.length > 0 && (
                        <div className="absolute top-3 right-3">
                          <div className="bg-violet-600/90 backdrop-blur-sm text-white text-[10px] font-bold px-2 py-1 rounded-lg flex items-center gap-1">
                            <Layers className="h-3 w-3" />
                            {src.ranges.filter(r => r.isActive).length} ranges
                          </div>
                        </div>
                      )}
                    </div>

                    {/* App Name & Info */}
                    <div className="p-4">
                      <h3 className="font-bold text-base text-foreground leading-tight truncate">{src.name}</h3>
                      {src.description && (
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-2 leading-relaxed">{src.description}</p>
                      )}
                      <div className="mt-3 flex items-center justify-between">
                        <span className="text-[10px] text-muted-foreground uppercase tracking-wide font-semibold">
                          {src.ranges.filter(r => r.isActive).length} active range{src.ranges.filter(r => r.isActive).length !== 1 ? "s" : ""}
                        </span>
                        <span className="text-[10px] text-violet-500 font-bold group-hover:underline">View details →</span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}

        {/* Source Detail Dialog */}
        <Dialog open={!!selectedSource} onOpenChange={() => setSelectedSource(null)}>
          {selectedSource && (
            <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
              {/* Hero Image */}
              <div className="relative w-full aspect-video bg-muted overflow-hidden">
                {selectedSource.image ? (
                  <img src={selectedSource.image} alt={selectedSource.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Smartphone className="h-16 w-16 text-muted-foreground/20" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4">
                  <h2 className="text-xl font-black text-white">{selectedSource.name}</h2>
                  <div className="mt-1 bg-black/50 backdrop-blur-sm w-fit rounded-xl px-2.5 py-1 border border-white/10">
                    <SourceCounter
                      base={selectedSource.counterBase ?? 0}
                      increment={selectedSource.counterIncrement ?? 2}
                      isActive={selectedSource.isCounterActive ?? true}
                    />
                  </div>
                </div>
              </div>

              <div className="p-5 space-y-4">
                {selectedSource.description && (
                  <p className="text-sm text-muted-foreground leading-relaxed">{selectedSource.description}</p>
                )}

                {/* Ranges */}
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3">
                    Available Ranges ({selectedSource.ranges.length})
                  </h3>
                  {selectedSource.ranges.length === 0 ? (
                    <p className="text-xs text-muted-foreground italic">No ranges assigned yet.</p>
                  ) : (
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {selectedSource.ranges.map(r => (
                        <div key={r.id} className={cn(
                          "flex items-center justify-between p-3 rounded-xl border transition-colors",
                          r.isActive
                            ? "bg-emerald-50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800/40"
                            : "bg-muted/40 border-border/40"
                        )}>
                          <div className="flex items-center gap-2.5">
                            {r.isActive
                              ? <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                              : <XCircle className="h-4 w-4 text-muted-foreground shrink-0" />
                            }
                            <div>
                              <p className="text-sm font-semibold text-foreground">{r.rangeName || "Unknown"}</p>
                              {r.rangePrefix && (
                                <p className="text-[10px] text-muted-foreground font-mono">{r.rangePrefix}</p>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {r.isActive && (
                              <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 text-[10px] px-2 py-0.5 font-bold">
                                ✔ {r.deliveryPercentage}%
                              </Badge>
                            )}
                            <Badge variant="outline" className={cn("text-[10px] px-2", r.isActive ? "text-emerald-600" : "text-muted-foreground")}>
                              {r.isActive ? "Active" : "Inactive"}
                            </Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </DialogContent>
          )}
        </Dialog>
      </div>
    </MainLayout>
  );
}
