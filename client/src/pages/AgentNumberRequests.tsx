import { useState } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Plus, Clock, CheckCircle, XCircle, Send, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { AgentNumberRequest, SmsRange } from "@shared/schema";
import { format } from "date-fns";

export default function AgentNumberRequests() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedRange, setSelectedRange] = useState("");
  const [quantity, setQuantity] = useState("1");

  const { data: myRequests = [], isLoading } = useQuery<AgentNumberRequest[]>({
    queryKey: ["/api/agent-requests", user?.id],
    queryFn: async () => {
      const res = await fetch(`/api/agent-requests?userId=${user?.id}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch requests");
      return res.json();
    },
    enabled: !!user?.id,
  });

  const { data: smsRanges = [] } = useQuery<SmsRange[]>({
    queryKey: ["/api/sms-ranges"],
  });

  const createRequestMutation = useMutation({
    mutationFn: async (data: { userId: string; rangeId: string; quantity: number }) => {
      return apiRequest("POST", "/api/agent-requests", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agent-requests", user?.id] });
      toast({
        title: t("requests"),
        description: t("requestSubmitted") || "Request submitted successfully",
      });
      setIsDialogOpen(false);
      setSelectedRange("");
      setQuantity("1");
    },
    onError: () => {
      toast({
        title: t("error"),
        description: t("requestFailed") || "Failed to submit request",
        variant: "destructive",
      });
    },
  });

  const handleSubmitRequest = () => {
    if (!user?.id || !selectedRange || !quantity) return;
    createRequestMutation.mutate({
      userId: user.id,
      rangeId: selectedRange,
      quantity: parseInt(quantity),
    });
  };

  const getRangeName = (rangeId: string | null) => {
    if (!rangeId) return "-";
    const range = smsRanges.find((r) => r.id === rangeId);
    return range?.name || "-";
  };

  const getStatusBadge = (status: string | null) => {
    switch (status) {
      case "approved":
        return (
          <Badge className="bg-green-600">
            <CheckCircle className="h-3 w-3 mr-1" />
            {t("approved")}
          </Badge>
        );
      case "rejected":
        return (
          <Badge variant="destructive">
            <XCircle className="h-3 w-3 mr-1" />
            {t("rejected")}
          </Badge>
        );
      default:
        return (
          <Badge variant="secondary">
            <Clock className="h-3 w-3 mr-1" />
            {t("pending")}
          </Badge>
        );
    }
  };

  return (
    <MainLayout>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="p-3 sm:p-4 lg:p-6"
      >
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <CardTitle className="flex items-center gap-2">
              <Send className="h-5 w-5" />
              {t("requests")}
            </CardTitle>
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button data-testid="button-new-request">
                  <Plus className="h-4 w-4 mr-2" />
                  {t("newRequest") || "New Request"}
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{t("requestNumbers") || "Request Numbers"}</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 pt-4">
                  <div className="space-y-2">
                    <Label>{t("range")}</Label>
                    <Select value={selectedRange} onValueChange={setSelectedRange}>
                      <SelectTrigger data-testid="select-range">
                        <SelectValue placeholder={t("selectRange") || "Select Range"} />
                      </SelectTrigger>
                      <SelectContent>
                        {smsRanges.map((range) => (
                          <SelectItem key={range.id} value={range.id}>
                            {range.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>{t("quantity")}</Label>
                    <Input
                      type="number"
                      min="1"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      data-testid="input-quantity"
                    />
                  </div>
                  <Button
                    className="w-full"
                    onClick={handleSubmitRequest}
                    disabled={createRequestMutation.isPending || !selectedRange}
                    data-testid="button-submit-request"
                  >
                    {createRequestMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <Send className="h-4 w-4 mr-2" />
                    )}
                    {t("submit")}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : myRequests.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                {t("noData")}
              </div>
            ) : (
              <div className="border rounded-md overflow-hidden overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50">
                      <TableHead>{t("date")}</TableHead>
                      <TableHead>{t("range")}</TableHead>
                      <TableHead>{t("quantity")}</TableHead>
                      <TableHead>{t("status")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {myRequests.map((request) => (
                      <TableRow key={request.id} data-testid={`row-request-${request.id}`}>
                        <TableCell>
                          {request.createdAt
                            ? format(new Date(request.createdAt), "yyyy-MM-dd HH:mm")
                            : "-"}
                        </TableCell>
                        <TableCell>{getRangeName(request.rangeId)}</TableCell>
                        <TableCell>{request.quantity}</TableCell>
                        <TableCell>{getStatusBadge(request.status)}</TableCell>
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
