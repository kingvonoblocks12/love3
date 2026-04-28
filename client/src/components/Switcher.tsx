import { useState, useEffect } from "react";
import { Settings, Sun, Moon, Check, Globe, Languages, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTheme } from "@/contexts/ThemeContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";

const themeColors = [
  { name: "Gold", value: "gold", hue: "40", sat: "85%", color: "bg-amber-500" },
  { name: "Blue", value: "blue", hue: "217", sat: "91%", color: "bg-blue-500" },
  { name: "Green", value: "green", hue: "142", sat: "70%", color: "bg-emerald-500" },
  { name: "Purple", value: "purple", hue: "280", sat: "70%", color: "bg-purple-500" },
  { name: "Orange", value: "orange", hue: "25", sat: "95%", color: "bg-orange-500" },
  { name: "Rose", value: "rose", hue: "340", sat: "75%", color: "bg-rose-500" },
];

const themeStyles = [
  { name: "Light", value: "light", icon: Sun },
  { name: "Dark", value: "dark", icon: Moon },
];

export function Switcher() {
  const { theme, setTheme } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const [selectedColor, setSelectedColor] = useState(() => {
    return localStorage.getItem("theme-color") || "gold";
  });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const savedColor = localStorage.getItem("theme-color") || "gold";
    const colorConfig = themeColors.find(c => c.value === savedColor);
    if (colorConfig) {
      applyThemeColor(colorConfig.hue, colorConfig.sat);
      setSelectedColor(savedColor);
    }
  }, []);

  const applyThemeColor = (hue: string, sat: string) => {
    const root = document.documentElement;
    const lightness = theme === "dark" ? "45%" : "40%";
    root.style.setProperty("--primary", `${hue} ${sat} ${lightness}`);
    root.style.setProperty("--ring", `${hue} ${sat} ${lightness}`);
    root.style.setProperty("--sidebar-primary", `${hue} ${sat} ${lightness}`);
    root.style.setProperty("--sidebar-ring", `${hue} ${sat} ${lightness}`);
  };

  const handleColorChange = (colorValue: string, hue: string, sat: string) => {
    setSelectedColor(colorValue);
    localStorage.setItem("theme-color", colorValue);
    applyThemeColor(hue, sat);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button 
          variant="ghost" 
          size="icon" 
          className="h-9 w-9"
          data-testid="button-switcher"
        >
          <Settings className="h-5 w-5" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("displaySettings")}</DialogTitle>
        </DialogHeader>
        <Tabs defaultValue="styles" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="styles" data-testid="tab-theme-styles">
              {t("themeStyles")}
            </TabsTrigger>
            <TabsTrigger value="colors" data-testid="tab-theme-colors">
              {t("themeColors")}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="styles" className="space-y-4 pt-4">
            <div className="grid grid-cols-2 gap-3">
              {themeStyles.map((style) => {
                const isActive = theme === style.value;
                return (
                  <Button
                    key={style.value}
                    variant={isActive ? "default" : "outline"}
                    onClick={() => setTheme(style.value as "light" | "dark")}
                    className={cn(
                      "flex flex-col items-center gap-2 h-auto py-4",
                      isActive && "ring-2 ring-primary ring-offset-2"
                    )}
                    data-testid={`style-${style.value}`}
                  >
                    <style.icon className="h-6 w-6" />
                    <span className="text-sm font-medium">
                      {style.name}
                    </span>
                    {isActive && (
                      <Check className="h-4 w-4" />
                    )}
                  </Button>
                );
              })}
            </div>
            <div className="border-t pt-4">
              <p className="text-sm font-medium mb-3">{t("notifications") || "Notifications"}</p>
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-full bg-primary/10">
                    <Bell className="h-4 w-4 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">{t("pushNotifications") || "Push Notifications"}</p>
                    <p className="text-xs text-muted-foreground">{t("stayUpdated") || "Stay updated with latest activity"}</p>
                  </div>
                </div>
                <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
              </div>
            </div>
            <div className="border-t pt-4">
              <p className="text-sm font-medium mb-3">{t("language")}</p>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant={language === "en" ? "default" : "outline"}
                  onClick={() => setLanguage("en")}
                  className={cn(
                    "flex items-center justify-center gap-2",
                    language === "en" && "ring-2 ring-primary ring-offset-2"
                  )}
                  data-testid="lang-en"
                >
                  <Languages className="h-4 w-4" />
                  <span className="font-medium">English</span>
                  {language === "en" && <Check className="h-4 w-4" />}
                </Button>
                <Button
                  variant={language === "ar" ? "default" : "outline"}
                  onClick={() => setLanguage("ar")}
                  className={cn(
                    "flex items-center justify-center gap-2",
                    language === "ar" && "ring-2 ring-primary ring-offset-2"
                  )}
                  data-testid="lang-ar"
                >
                  <Globe className="h-4 w-4" />
                  <span className="font-medium">العربية</span>
                  {language === "ar" && <Check className="h-4 w-4" />}
                </Button>
              </div>
            </div>
          </TabsContent>
          <TabsContent value="colors" className="space-y-4 pt-4">
            <p className="text-sm text-muted-foreground">
              {t("selectAccentColor")}
            </p>
            <div className="grid grid-cols-3 gap-3">
              {themeColors.map((color) => {
                const isActive = selectedColor === color.value;
                return (
                  <Button
                    key={color.value}
                    variant="outline"
                    onClick={() => handleColorChange(color.value, color.hue, color.sat)}
                    className={cn(
                      "flex flex-col items-center gap-2 h-auto py-4",
                      isActive && "ring-2 ring-primary ring-offset-2 border-primary"
                    )}
                    data-testid={`color-${color.value}`}
                  >
                    <div className={cn("w-8 h-8 rounded-full shadow-md", color.color)} />
                    <span className="text-sm font-medium">
                      {color.name}
                    </span>
                    {isActive && (
                      <Check className="h-4 w-4 text-primary" />
                    )}
                  </Button>
                );
              })}
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
