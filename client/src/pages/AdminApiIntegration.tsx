import { motion } from "framer-motion";
import { MainLayout } from "@/components/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/contexts/LanguageContext";
import { Link as LinkIcon, Server, Cpu, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AdminApiIntegration() {
  const { t, isRTL } = useLanguage();

  const providers = [
    { name: "SmsActivate", status: "Disconnected" },
    { name: "5Sim", status: "Disconnected" },
    { name: "OnlineSim", status: "Disconnected" },
  ];

  return (
    <MainLayout>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-4 lg:space-y-6"
      >
        <div className="flex items-center gap-3 flex-wrap">
          <div className="p-3 rounded-xl bg-primary/10">
            <LinkIcon className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-xl lg:text-2xl font-bold">{t("apiIntegration")}</h1>
            <p className="text-muted-foreground">Manage external SMS providers and API connections</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 lg:gap-6">
          {providers.map((provider, index) => (
            <motion.div
              key={provider.name}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <Card className="hover-elevate">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">{provider.name}</CardTitle>
                  <Server className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-red-500">{provider.status}</div>
                  <Button variant="outline" size="sm" className="mt-4 w-full">
                    Configure
                  </Button>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Cpu className="h-5 w-5" />
              API Settings
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Configure your system to connect with external SMS providers. You can add API keys and endpoints here.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Button className="w-full justify-start gap-2">
                <Globe className="h-4 w-4" />
                Add New Provider
              </Button>
              <Button variant="secondary" className="w-full justify-start gap-2">
                <LinkIcon className="h-4 w-4" />
                Webhook Settings
              </Button>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </MainLayout>
  );
}
