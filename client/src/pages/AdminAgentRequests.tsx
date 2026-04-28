import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { MainLayout } from "@/components/MainLayout";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, XCircle, Clock, User, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { formatDate } from "@/lib/utils";
import type { AgentNumberRequest, User as UserType, SmsRange } from "@shared/schema";

export default function AdminAgentRequests() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();

  const { data: requests = [], isLoading } = useQuery<AgentNumberRequest[]>({
    queryKey: [`/api/admin/agent-requests?adminId=${user?.id}`],
    enabled: !!user?.id,
  });

  const { data: users = [] } = useQuery<UserType[]>({
    queryKey: [`/api/admin/all-users?adminId=${user?.id}`],
    enabled: !!user?.id,
  });

  const { data: smsRanges = [] } = useQuery<SmsRange[]>({
    queryKey: [`/api/admin/sms-ranges?adminId=${user?.id}`],
    enabled: !!user?.id,
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      return apiRequest("PATCH", `/api/admin/agent-requests/${id}`, { adminId: user?.id, status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/admin/agent-requests?adminId=${user?.id}`] });
      toast({ title: t("agentRequests"), description: "Request updated successfully" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update request", variant: "destructive" });
    },
  });

  const getUserName = (userId: string | null) => {
    if (!userId) return "-";
    const foundUser = users.find((u) => u.id === userId);
    return foundUser ? `${foundUser.firstName} ${foundUser.secondName}` : "-";
  };

  const getApproverName = (approvedBy: string | null | undefined) => {
    if (!approvedBy) return null;
    const foundUser = users.find((u) => u.id === approvedBy);
    if (!foundUser) return null;
    return foundUser.username || `${foundUser.firstName} ${foundUser.secondName}`;
  };

  const getRangeName = (rangeId: string | null) => {
    if (!rangeId) return "-";
    const range = smsRanges.find((r) => r.id === rangeId);
    return range?.name || "-";
  };

  const getStatusBadge = (status: string | null) => {
    switch (status) {
      case "approved":
        return <Badge className="bg-green-600">{t("approved")}</Badge>;
      case "rejected":
        return <Badge variant="destructive">{t("rejected")}</Badge>;
      default:
        return <Badge variant="secondary">{t("pending")}</Badge>;
    }
  };

  const pendingRequests = requests.filter((r) => r.status === "pending");

  return (
    <MainLayout>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-4"
      >
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / 0.2), hsl(var(--primary) / 0.08))", border: "1px solid hsl(var(--primary) / 0.25)" }}>
              <User className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-lg font-bold">{t("agentRequests")}</h1>
              <p className="text-xs text-muted-foreground">Review &amp; manage agent account requests</p>
            </div>
          </div>
          {pendingRequests.length > 0 && (
            <Badge variant="secondary" className="gap-1">
              <Clock className="h-3 w-3" />
              {pendingRequests.length} {t("pending")}
            </Badge>
          )}
        </div>

        <Card className="border-border/40 shadow-sm">
          <CardHeader className="border-b border-border/40">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <User className="h-4 w-4 text-primary" />
              {t("agentRequests")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-8 text-muted-foreground">
                {t("loading")}
              </div>
            ) : requests.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                {t("noData")}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("users")}</TableHead>
                      <TableHead>{t("rangeName")}</TableHead>
                      <TableHead>{t("quantity")}</TableHead>
                      <TableHead>{t("status")}</TableHead>
                      <TableHead>{t("requestDate")}</TableHead>
                      <TableHead>{t("approvedBy") || "Approved By"}</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {requests.map((request) => (
                      <TableRow key={request.id} data-testid={`row-request-${request.id}`}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <User className="h-4 w-4 text-muted-foreground" />
                            {getUserName(request.userId)}
                          </div>
                        </TableCell>
                        <TableCell>{getRangeName(request.rangeId)}</TableCell>
                        <TableCell>{request.quantity}</TableCell>
                        <TableCell>{getStatusBadge(request.status)}</TableCell>
                        <TableCell>
                          {request.createdAt
                            ? formatDate(request.createdAt)
                            : "-"}
                        </TableCell>
                        <TableCell>
                          {(request as any).approvedBy ? (
                            <div className="flex items-center gap-1 text-xs">
                              <User className="h-3 w-3 text-muted-foreground" />
                              <span>{getApproverName((request as any).approvedBy) || "-"}</span>
                            </div>
                          ) : request.status !== "pending" ? (
                            <span className="text-xs text-muted-foreground">-</span>
                          ) : null}
                        </TableCell>
                        <TableCell>
                          {request.status === "pending" && (
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                onClick={() =>
                                  updateStatusMutation.mutate({
                                    id: request.id,
                                    status: "approved",
                                  })
                                }
                                disabled={updateStatusMutation.isPending}
                                data-testid={`button-approve-${request.id}`}
                              >
                                {updateStatusMutation.isPending ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <>
                                    <CheckCircle className="h-4 w-4 mr-1" />
                                    {t("approve")}
                                  </>
                                )}
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() =>
                                  updateStatusMutation.mutate({
                                    id: request.id,
                                    status: "rejected",
                                  })
                                }
                                disabled={updateStatusMutation.isPending}
                                data-testid={`button-reject-${request.id}`}
                              >
                                {updateStatusMutation.isPending ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <>
                                    <XCircle className="h-4 w-4 mr-1" />
                                    {t("reject")}
                                  </>
                                )}
                              </Button>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </MainLayout>
  );
}
