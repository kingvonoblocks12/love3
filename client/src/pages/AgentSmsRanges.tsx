import { useState, useRef, useEffect, Fragment } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Globe, Search, UserPlus, ChevronDown, ChevronUp, Loader2, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";

interface SmsRangeSummary {
  id: string;
  name: string;
  provider: string;
  prefix: string;
  active: boolean;
  currency: string;
  agentPayout: string;
  payout: string;
  totalNumbers?: number;
}

interface AgentUser {
  id: string;
  username: string;
  firstName: string | null;
  secondName: string | null;
  role: string;
}

interface AddAgentState {
  agentSearch: string;
  selectedAgent: AgentUser | null;
  count: string;
  showDropdown: boolean;
}

export default function AgentSmsRanges() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [expandedRangeId, setExpandedRangeId] = useState<string | null>(null);
  const [addAgentState, setAddAgentState] = useState<AddAgentState>({
    agentSearch: "",
    selectedAgent: null,
    count: "",
    showDropdown: false,
  });
  const dropdownRef = useRef<HTMLDivElement>(null);

  const isAdminOrSubAdmin =
    user?.role === "admin" || user?.role === "sub_admin" || user?.role === "tester";

  const { data: ranges = [], isLoading } = useQuery<SmsRangeSummary[]>({
    queryKey: isAdminOrSubAdmin ? ["/api/sms-ranges-summary"] : ["/api/sms-ranges"],
  });

  const { data: allUsers = [] } = useQuery<AgentUser[]>({
    queryKey: [`/api/admin/all-users?adminId=${user?.id}`],
    enabled: isAdminOrSubAdmin,
  });

  const agents = (allUsers as AgentUser[]).filter((u) => u.role === "agent");

  const filteredAgents = agents.filter((a) => {
    const q = addAgentState.agentSearch.toLowerCase();
    return (
      !q ||
      a.username.toLowerCase().includes(q) ||
      (a.firstName || "").toLowerCase().includes(q) ||
      (a.secondName || "").toLowerCase().includes(q)
    );
  });

  const filtered = (ranges as SmsRangeSummary[]).filter((r) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      r.name.toLowerCase().includes(q) ||
      r.prefix.toLowerCase().includes(q) ||
      (r.provider || "").toLowerCase().includes(q)
    );
  });

  const assignMutation = useMutation({
    mutationFn: (data: { rangeId: string; agentId: string; count: number }) =>
      apiRequest("POST", "/api/sms-numbers/assign-agent-from-range", data),
    onSuccess: async (res: any) => {
      const data = await res.json();
      toast({
        title: "Numbers Assigned",
        description: `Successfully assigned ${data.assigned} number(s) to agent.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/sms-ranges-summary"] });
      setExpandedRangeId(null);
      setAddAgentState({ agentSearch: "", selectedAgent: null, count: "", showDropdown: false });
    },
    onError: async (err: any) => {
      let msg = "Failed to assign numbers";
      try {
        const d = await err.json?.();
        if (d?.message) msg = d.message;
      } catch {}
      toast({ title: "Error", description: msg, variant: "destructive" });
    },
  });

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setAddAgentState((s) => ({ ...s, showDropdown: false }));
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function handleToggleExpand(rangeId: string) {
    if (expandedRangeId === rangeId) {
      setExpandedRangeId(null);
      setAddAgentState({ agentSearch: "", selectedAgent: null, count: "", showDropdown: false });
    } else {
      setExpandedRangeId(rangeId);
      setAddAgentState({ agentSearch: "", selectedAgent: null, count: "", showDropdown: false });
    }
  }

  function handleAssign(rangeId: string) {
    if (!addAgentState.selectedAgent) {
      toast({ title: "Select an agent", variant: "destructive" });
      return;
    }
    const count = parseInt(addAgentState.count);
    if (!count || count < 1) {
      toast({ title: "Enter a valid number count", variant: "destructive" });
      return;
    }
    assignMutation.mutate({ rangeId, agentId: addAgentState.selectedAgent.id, count });
  }

  return (
    <MainLayout>
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div
            className="p-2.5 rounded-xl"
            style={{
              background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))",
              border: "1px solid hsl(var(--primary) / 0.25)",
            }}
          >
            <Globe className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-foreground">SMS Ranges</h1>
            <p className="text-xs text-muted-foreground">
              {isAdminOrSubAdmin ? "Manage ranges and assign numbers to agents" : "Available ranges and your payout rates"}
            </p>
          </div>
        </div>

        <Card className="border-border/40 shadow-sm">
          <CardHeader className="pb-3 border-b border-border/40">
            <div className="relative w-full max-w-xs">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Search ranges..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 h-9 text-xs"
                data-testid="input-search-ranges"
              />
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex justify-center py-12">
                <div className="animate-spin h-6 w-6 border-2 border-primary border-t-transparent rounded-full" />
              </div>
            ) : filtered.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground text-sm">
                No ranges found
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50 hover:bg-muted/50">
                      <TableHead className="text-xs font-semibold py-3 w-8">#</TableHead>
                      <TableHead className="text-xs font-semibold py-3">Name</TableHead>
                      <TableHead className="text-xs font-semibold py-3">Prefix</TableHead>
                      <TableHead className="text-xs font-semibold py-3">Provider</TableHead>
                      <TableHead className="text-xs font-semibold py-3">Status</TableHead>
                      <TableHead className="text-xs font-semibold py-3 text-amber-600 dark:text-amber-400">
                        Agent Payout
                      </TableHead>
                      {isAdminOrSubAdmin && (
                        <TableHead className="text-xs font-semibold py-3 text-blue-600 dark:text-blue-400">
                          Total Numbers
                        </TableHead>
                      )}
                      {isAdminOrSubAdmin && (
                        <TableHead className="text-xs font-semibold py-3 text-right">Actions</TableHead>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((range, idx) => (
                      <Fragment key={range.id}>
                        <TableRow
                          className={cn(
                            "hover:bg-muted/30 transition-colors",
                            idx % 2 === 0 ? "bg-background" : "bg-muted/10",
                            expandedRangeId === range.id && "bg-primary/5"
                          )}
                          data-testid={`row-range-${range.id}`}
                        >
                          <TableCell className="text-xs py-2.5 text-muted-foreground">{idx + 1}</TableCell>
                          <TableCell className="text-xs py-2.5 font-semibold">{range.name}</TableCell>
                          <TableCell className="text-xs py-2.5 font-mono text-muted-foreground">
                            {range.prefix || "-"}
                          </TableCell>
                          <TableCell className="text-xs py-2.5 text-muted-foreground">
                            {range.provider || "-"}
                          </TableCell>
                          <TableCell className="text-xs py-2.5">
                            <Badge
                              variant="outline"
                              className={cn(
                                "text-[10px] px-1.5 py-0 h-4",
                                range.active
                                  ? "border-emerald-500/40 text-emerald-600 bg-emerald-500/10"
                                  : "border-red-500/40 text-red-500 bg-red-500/10"
                              )}
                            >
                              {range.active ? "Active" : "Inactive"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs py-2.5 font-mono text-amber-600 dark:text-amber-400 font-semibold">
                            ${range.agentPayout || "0.00"}
                          </TableCell>
                          {isAdminOrSubAdmin && (
                            <TableCell className="text-xs py-2.5 font-semibold text-blue-600 dark:text-blue-400">
                              {range.totalNumbers ?? 0}
                            </TableCell>
                          )}
                          {isAdminOrSubAdmin && (
                            <TableCell className="text-xs py-2.5 text-right">
                              <Button
                                size="sm"
                                variant="outline"
                                className={cn(
                                  "h-7 px-2.5 text-xs gap-1.5",
                                  expandedRangeId === range.id &&
                                    "bg-primary text-primary-foreground border-primary hover:bg-primary/90 hover:text-primary-foreground"
                                )}
                                onClick={() => handleToggleExpand(range.id)}
                                data-testid={`btn-add-agent-${range.id}`}
                              >
                                <UserPlus className="h-3 w-3" />
                                Add Agent
                                {expandedRangeId === range.id ? (
                                  <ChevronUp className="h-3 w-3" />
                                ) : (
                                  <ChevronDown className="h-3 w-3" />
                                )}
                              </Button>
                            </TableCell>
                          )}
                        </TableRow>

                        {isAdminOrSubAdmin && expandedRangeId === range.id && (
                          <TableRow className="hover:bg-transparent bg-primary/5">
                            <TableCell colSpan={8} className="py-4 px-6">
                              <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-end">
                                <div className="flex flex-col gap-1 w-full sm:w-64">
                                  <label className="text-xs font-semibold text-muted-foreground">
                                    Select Agent
                                  </label>
                                  <div className="relative" ref={dropdownRef}>
                                    <Input
                                      placeholder="Type agent name..."
                                      value={
                                        addAgentState.selectedAgent
                                          ? addAgentState.selectedAgent.username
                                          : addAgentState.agentSearch
                                      }
                                      onChange={(e) => {
                                        setAddAgentState((s) => ({
                                          ...s,
                                          agentSearch: e.target.value,
                                          selectedAgent: null,
                                          showDropdown: true,
                                        }));
                                      }}
                                      onFocus={() =>
                                        setAddAgentState((s) => ({ ...s, showDropdown: true }))
                                      }
                                      className="h-9 text-xs"
                                      data-testid="input-agent-search"
                                    />
                                    {addAgentState.showDropdown && filteredAgents.length > 0 && (
                                      <div className="absolute z-50 w-full mt-1 bg-popover border border-border rounded-lg shadow-lg overflow-hidden max-h-48 overflow-y-auto">
                                        {filteredAgents.map((agent) => (
                                          <button
                                            key={agent.id}
                                            className={cn(
                                              "w-full text-left px-3 py-2 text-xs hover:bg-muted flex items-center justify-between gap-2",
                                              addAgentState.selectedAgent?.id === agent.id &&
                                                "bg-primary/10 text-primary font-semibold"
                                            )}
                                            onMouseDown={(e) => {
                                              e.preventDefault();
                                              setAddAgentState((s) => ({
                                                ...s,
                                                selectedAgent: agent,
                                                agentSearch: "",
                                                showDropdown: false,
                                              }));
                                            }}
                                            data-testid={`option-agent-${agent.id}`}
                                          >
                                            <span>
                                              <span className="font-medium">{agent.username}</span>
                                              {(agent.firstName || agent.secondName) && (
                                                <span className="text-muted-foreground ml-1">
                                                  ({[agent.firstName, agent.secondName]
                                                    .filter(Boolean)
                                                    .join(" ")})
                                                </span>
                                              )}
                                            </span>
                                            {addAgentState.selectedAgent?.id === agent.id && (
                                              <Check className="h-3 w-3 text-primary flex-shrink-0" />
                                            )}
                                          </button>
                                        ))}
                                      </div>
                                    )}
                                    {addAgentState.showDropdown &&
                                      filteredAgents.length === 0 &&
                                      addAgentState.agentSearch && (
                                        <div className="absolute z-50 w-full mt-1 bg-popover border border-border rounded-lg shadow-lg px-3 py-2 text-xs text-muted-foreground">
                                          No agents found
                                        </div>
                                      )}
                                  </div>
                                </div>

                                <div className="flex flex-col gap-1 w-full sm:w-44">
                                  <label className="text-xs font-semibold text-muted-foreground">
                                    Number of Numbers to Assign
                                  </label>
                                  <Input
                                    type="number"
                                    min={1}
                                    placeholder="e.g. 10"
                                    value={addAgentState.count}
                                    onChange={(e) =>
                                      setAddAgentState((s) => ({ ...s, count: e.target.value }))
                                    }
                                    className="h-9 text-xs"
                                    data-testid="input-assign-count"
                                  />
                                </div>

                                <Button
                                  size="sm"
                                  className="h-9 px-5 text-xs gap-1.5 flex-shrink-0"
                                  onClick={() => handleAssign(range.id)}
                                  disabled={assignMutation.isPending}
                                  data-testid="btn-confirm-assign"
                                >
                                  {assignMutation.isPending ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <UserPlus className="h-3.5 w-3.5" />
                                  )}
                                  Assign
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        )}
                      </Fragment>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
