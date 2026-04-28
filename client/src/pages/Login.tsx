import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { loginSchema, type Login } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { User, Lock, Loader2, AlertTriangle, Timer, MessageSquare, RefreshCw, ArrowRight } from "lucide-react";
import { SiFacebook, SiWhatsapp, SiTelegram } from "react-icons/si";

/* ─── Captcha component ─────────────────────────────────── */
function CaptchaBox({ value, onChange, equation, expectedAnswer, onRefresh }: { value: string; onChange: (v: string) => void, equation: string, expectedAnswer: string, onRefresh: () => void }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {/* Display code */}
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        borderRadius: 14,
        background: "rgba(15,15,15,0.6)",
        border: "1.5px solid rgba(212,175,55,0.3)",
        padding: "10px 16px",
      }}>
        <span style={{
          fontFamily: "'Courier New', monospace",
          fontSize: 22, fontWeight: 900, letterSpacing: "0.1em",
          background: "linear-gradient(135deg, #D4AF37, #F2D16B)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          userSelect: "none",
        }}>
          {equation} = ?
        </span>
        <button
          type="button"
          onClick={onRefresh}
          style={{
            width: 34, height: 34, borderRadius: 10,
            background: "rgba(212,175,55,0.15)",
            border: "1px solid rgba(212,175,55,0.3)",
            cursor: "pointer",
            display: "flex", alignItems: "center", justifyContent: "center",
            color: "#D4AF37", transition: "all 0.2s",
          }}
          onMouseOver={e => (e.currentTarget.style.background = "rgba(212,175,55,0.25)")}
          onMouseOut={e => (e.currentTarget.style.background = "rgba(212,175,55,0.15)")}
        >
          <RefreshCw size={15} />
        </button>
      </div>
      {/* Input */}
      <div style={{ position: "relative" }}>
        <input
          type="text"
          maxLength={2}
          placeholder="أدخل الناتج • Result"
          value={value}
          onChange={e => onChange(e.target.value.replace(/\D/g, ""))}
          style={{
            width: "100%",
            height: 46,
            borderRadius: 14,
            background: "rgba(15,15,15,0.6)",
            border: `1.5px solid ${value === expectedAnswer ? "rgba(34,197,94,0.6)" : "rgba(212,175,55,0.25)"}`,
            color: "white",
            fontSize: 15,
            textAlign: "center",
            letterSpacing: "0.1em",
            outline: "none",
            boxSizing: "border-box",
            transition: "border-color 0.2s",
          }}
        />
      </div>
    </div>
  );
}

/* ─── Floating particle ──────────────────────────────────── */
function Particle({ style }: { style: React.CSSProperties }) {
  return <div style={style} />;
}

/* ─── Login Page ─────────────────────────────────────────── */
export default function LoginPage() {
  const { t, isRTL } = useLanguage();
  const { setUser } = useAuth();
  const [, setLocation] = useLocation();

  const [loginError, setLoginError] = useState("");
  const [shakeKey, setShakeKey] = useState(0);
  const [entering, setEntering] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);

  const generateMathCaptcha = () => {
    const num1 = Math.floor(Math.random() * 20) + 1;
    const num2 = Math.floor(Math.random() * 20) + 1;
    return {
      equation: `${num1} + ${num2}`,
      answer: (num1 + num2).toString()
    };
  };

  const [captchaValue, setCaptchaValue] = useState("");
  const [captchaChallenge, setCaptchaChallenge] = useState(generateMathCaptcha);

  const refreshCaptcha = () => {
    setCaptchaChallenge(generateMathCaptcha());
    setCaptchaValue("");
  };

  const [workingHoursInfo, setWorkingHoursInfo] = useState<{
    activeFrom: string; activeTo: string; remainingSeconds: number;
  } | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { data: platformInfo } = useQuery<Record<string, string>>({
    queryKey: ["/api/platform-info"],
  });

  useEffect(() => {
    const t = setTimeout(() => setEntering(true), 80);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!workingHoursInfo?.remainingSeconds) return;
    countdownRef.current = setInterval(() => {
      setWorkingHoursInfo(prev => {
        if (!prev || prev.remainingSeconds <= 1) { clearInterval(countdownRef.current!); return null; }
        return { ...prev, remainingSeconds: prev.remainingSeconds - 1 };
      });
    }, 1000);
    return () => clearInterval(countdownRef.current!);
  }, [workingHoursInfo?.activeFrom]);

  const form = useForm<Login>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: "", password: "" },
  });

  const getErrorMessage = (error: any): string => {
    const code = error?.code;
    const apiData = error?.apiData;
    const status = error?.status;
    if (status === 429) return isRTL ? "محاولات كثيرة جداً. يرجى المحاولة بعد 15 دقيقة." : "Too many attempts. Please try again after 15 minutes.";
    if (code === "username_not_found") return isRTL ? "اسم المستخدم غير صحيح." : "Username is incorrect.";
    if (code === "invalid_password") return isRTL ? "كلمة المرور غير صحيحة." : "Password is incorrect.";
    if (code === "account_disabled") return isRTL ? "هذا الحساب معطل." : "This account is disabled.";
    if (apiData?.message === "outside_working_hours") return "";
    if (apiData?.message === "Account expired") return isRTL ? "هذا الحساب منتهي الصلاحية." : "This account has expired.";
    const msg = error?.message || "";
    if (msg.includes("Account expired")) return isRTL ? "هذا الحساب منتهي الصلاحية." : "This account has expired.";
    return isRTL ? "فشل تسجيل الدخول. يرجى المحاولة مرة أخرى." : "Login failed. Please try again.";
  };

  const loginMutation = useMutation({
    mutationFn: async (data: Login) => {
      const res = await apiRequest("POST", "/api/auth/login", data);
      return res.json();
    },
    onSuccess: (data) => {
      const u = data.user;
      setUser(u);
      setLocation(u.role === "tester" ? "/tester-dashboard" : "/dashboard");
    },
    onError: (error: any) => {
      const apiData = error?.apiData;
      if (apiData?.message === "outside_working_hours") {
        setWorkingHoursInfo({ activeFrom: apiData.activeFrom, activeTo: apiData.activeTo, remainingSeconds: apiData.totalRemainingSeconds });
        setLoginError("");
        return;
      }
      setWorkingHoursInfo(null);
      setLoginError(getErrorMessage(error));
      setShakeKey(k => k + 1);
    },
  });

  const onSubmit = (data: Login) => {
    setLoginError("");
    setWorkingHoursInfo(null);

    // Validate Captcha
    if (captchaValue !== captchaChallenge.answer) {
      setLoginError(isRTL ? "ناتج الجمع غير صحيح، يرجى المحاولة مرة أخرى." : "Incorrect result, please try again.");
      setShakeKey(k => k + 1);
      refreshCaptcha();
      return;
    }

    loginMutation.mutate(data);
  };

  const showEmail = !!platformInfo?.contactEmail;
  const showFacebook = !!platformInfo?.facebookUrl;
  const showWhatsapp = !!platformInfo?.whatsappNumber;
  const showTelegram = !!platformInfo?.telegramUsername;
  const hasContact = showEmail || showFacebook || showWhatsapp || showTelegram;

  const fmt12 = (t24: string) => {
    if (!t24) return "";
    const [h, m] = t24.split(":").map(Number);
    const p = h >= 12 ? (isRTL ? "م" : "PM") : (isRTL ? "ص" : "AM");
    const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
    return `${h12}:${String(m).padStart(2, "0")} ${p}`;
  };

  const formatTime = (s: number) => {
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return [h > 0 ? String(h).padStart(2, "0") : null, String(m).padStart(2, "0"), String(sec).padStart(2, "0")]
      .filter(Boolean).join(":");
  };

  // Particles for background (dark red/orange)
  const particles = Array.from({ length: 20 }, (_, i) => ({
    id: i,
    style: {
      position: "absolute" as const,
      width: Math.random() * 3 + 1,
      height: Math.random() * 3 + 1,
      borderRadius: "50%",
      background: i % 3 === 0 ? "#D4AF37" : i % 3 === 1 ? "#F2D16B" : "#C9A227",
      left: `${Math.random() * 100}%`,
      top: `${Math.random() * 100}%`,
      opacity: Math.random() * 0.6 + 0.1,
      animation: `float-particle ${4 + Math.random() * 6}s ease-in-out infinite`,
      animationDelay: `${Math.random() * 4}s`,
    },
  }));

  return (
    <>
      {/* Full-screen dark background */}
      <div
        dir={isRTL ? "rtl" : "ltr"}
        style={{
          minHeight: "100vh",
          background: "radial-gradient(ellipse at 20% 50%, #1a1605 0%, #0d0a00 40%, #050300 100%)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          position: "relative",
          overflow: "hidden",
          fontFamily: "'Inter', 'Segoe UI', sans-serif",
        }}
      >
        {/* Animated background glow */}
        <div style={{
          position: "absolute", inset: 0, pointerEvents: "none",
          backgroundImage: `
            radial-gradient(ellipse at 15% 50%, rgba(212,175,55,0.15) 0%, transparent 50%),
            radial-gradient(ellipse at 85% 50%, rgba(201,162,39,0.1) 0%, transparent 50%),
            radial-gradient(ellipse at 50% 10%, rgba(242,209,107,0.08) 0%, transparent 40%)
          `,
        }} />

        {/* Floating particles */}
        {particles.map(p => <Particle key={p.id} style={p.style} />)}

        {/* Ambient scan lines */}
        <div style={{
          position: "absolute", inset: 0, pointerEvents: "none", opacity: 0.03,
          backgroundImage: "repeating-linear-gradient(0deg,transparent,transparent 2px,rgba(212,175,55,1) 2px,rgba(212,175,55,1) 4px)",
        }} />

        {/* "Express sms" large watermark text */}
        <div style={{
          position: "absolute",
          fontSize: "clamp(80px, 15vw, 180px)",
          fontWeight: 900,
          color: "transparent",
          WebkitTextStroke: "1px rgba(212,175,55,0.06)",
          letterSpacing: "-0.05em",
          userSelect: "none",
          pointerEvents: "none",
          left: "5%",
          bottom: "5%",
          lineHeight: 1,
        }}>Ex</div>
        <div style={{
          position: "absolute",
          fontSize: "clamp(80px, 15vw, 180px)",
          fontWeight: 900,
          color: "transparent",
          WebkitTextStroke: "1px rgba(212,175,55,0.06)",
          letterSpacing: "-0.05em",
          userSelect: "none",
          pointerEvents: "none",
          right: "5%",
          bottom: "5%",
          lineHeight: 1,
        }}>ms</div>

        {/* Center card */}
        <div
          style={{
            width: "100%",
            maxWidth: 420,
            margin: "0 auto",
            padding: "0 16px",
            opacity: entering ? 1 : 0,
            transform: entering ? "translateY(0) scale(1)" : "translateY(30px) scale(0.97)",
            transition: "all 0.7s cubic-bezier(0.34, 1.56, 0.64, 1)",
            position: "relative",
            zIndex: 10,
          }}
        >
          <div style={{
            borderRadius: 28,
            background: "rgba(12,3,3,0.85)",
            backdropFilter: "blur(40px)",
            border: "1px solid rgba(212,175,55,0.2)",
            boxShadow: `
              0 0 0 1px rgba(212,175,55,0.1) inset,
              0 0 80px rgba(212,175,55,0.08),
              0 40px 80px rgba(0,0,0,0.6),
              0 20px 40px rgba(0,0,0,0.4)
            `,
            padding: "36px 32px 28px",
          }}>

            {/* Logo & Title */}
            <div style={{ textAlign: "center", marginBottom: 32 }}>
              <img 
                src="/express-logo.png" 
                alt="Gold SMS" 
                style={{ 
                  width: "180px", 
                  height: "auto", 
                  margin: "0 auto 16px",
                  filter: "drop-shadow(0px 4px 16px rgba(212,175,55,0.25))"
                }} 
              />
              <p style={{ fontSize: 13, color: "rgba(255,255,255,0.5)", margin: 0, letterSpacing: "0.08em", textTransform: "uppercase" }}>
                {isRTL ? "بوابة الإدارة الآمنة" : "Secure Management Portal"}
              </p>
            </div>

            {/* Working hours warning */}
            {workingHoursInfo && (
              <div style={{
                borderRadius: 14, padding: "12px 14px", marginBottom: 20,
                background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.25)",
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                  <Timer style={{ width: 14, height: 14, color: "#f59e0b", flexShrink: 0 }} />
                  <p style={{ fontSize: 12, fontWeight: 700, color: "#d97706", margin: 0 }}>
                    {isRTL ? "خارج ساعات العمل" : "Outside Working Hours"}
                  </p>
                </div>
                <p style={{ fontSize: 11, color: "#92400e", margin: "0 0 4px" }}>
                  {isRTL
                    ? `وقت العمل: ${fmt12(workingHoursInfo.activeFrom)} – ${fmt12(workingHoursInfo.activeTo)}`
                    : `Working hours: ${fmt12(workingHoursInfo.activeFrom)} – ${fmt12(workingHoursInfo.activeTo)}`}
                </p>
                <p style={{ fontSize: 13, fontWeight: 700, color: "#d97706", margin: 0, fontVariantNumeric: "tabular-nums" }}>
                  {isRTL ? "الوقت المتبقي: " : "Time remaining: "}
                  <span style={{ fontFamily: "monospace" }}>{formatTime(workingHoursInfo.remainingSeconds)}</span>
                </p>
              </div>
            )}

            {/* Error */}
            {loginError && (
              <div
                key={shakeKey}
                className="animate-shake"
                data-testid="text-login-error"
                style={{
                  display: "flex", alignItems: "center", gap: 10,
                  borderRadius: 14, padding: "10px 14px", marginBottom: 20,
                  background: "rgba(212,175,55,0.08)", border: "1px solid rgba(212,175,55,0.25)",
                }}
              >
                <AlertTriangle style={{ width: 14, height: 14, color: "#D4AF37", flexShrink: 0 }} />
                <p style={{ fontSize: 12, color: "#fcefc2", margin: 0 }}>{loginError}</p>
              </div>
            )}

            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} style={{ display: "flex", flexDirection: "column", gap: 14 }}>

                {/* Username */}
                <FormField control={form.control} name="username" render={({ field }) => (
                  <div>
                    <div style={{ position: "relative" }}>
                      <User style={{
                        position: "absolute", left: isRTL ? "auto" : 14, right: isRTL ? 14 : "auto",
                        top: "50%", transform: "translateY(-50%)",
                        width: 16, height: 16,
                        color: focusedField === "username" ? "#D4AF37" : "rgba(255,255,255,0.25)",
                        transition: "color 0.2s", zIndex: 1,
                      }} />
                      <Input
                        {...field}
                        id="login-username"
                        name="username"
                        placeholder={isRTL ? "اسم المستخدم" : "Username"}
                        data-testid="input-username"
                        autoComplete="username"
                        onFocus={() => setFocusedField("username")}
                        onBlur={() => setFocusedField(null)}
                        style={{
                          paddingLeft: isRTL ? 14 : 42, paddingRight: isRTL ? 42 : 14,
                          height: 50, borderRadius: 14, fontSize: 14,
                          background: focusedField === "username" ? "rgba(212,175,55,0.06)" : "rgba(255,255,255,0.04)",
                          border: `1.5px solid ${focusedField === "username" ? "rgba(212,175,55,0.5)" : "rgba(255,255,255,0.08)"}`,
                          color: "white",
                          boxShadow: focusedField === "username" ? "0 0 0 3px rgba(212,175,55,0.1)" : "none",
                          transition: "all 0.2s",
                          outline: "none",
                        }}
                      />
                    </div>
                    <FormMessage />
                  </div>
                )} />

                {/* Password */}
                <FormField control={form.control} name="password" render={({ field }) => (
                  <div>
                    <div style={{ position: "relative" }}>
                      <Lock style={{
                        position: "absolute", left: isRTL ? "auto" : 14, right: isRTL ? 14 : "auto",
                        top: "50%", transform: "translateY(-50%)",
                        width: 16, height: 16,
                        color: focusedField === "password" ? "#D4AF37" : "rgba(255,255,255,0.25)",
                        transition: "color 0.2s", zIndex: 1,
                      }} />
                      <Input
                        {...field}
                        id="login-password"
                        name="password"
                        type="password"
                        placeholder="••••••••"
                        data-testid="input-password"
                        autoComplete="current-password"
                        onFocus={() => setFocusedField("password")}
                        onBlur={() => setFocusedField(null)}
                        style={{
                          paddingLeft: isRTL ? 14 : 42, paddingRight: isRTL ? 42 : 14,
                          height: 50, borderRadius: 14, fontSize: 14,
                          background: focusedField === "password" ? "rgba(212,175,55,0.06)" : "rgba(255,255,255,0.04)",
                          border: `1.5px solid ${focusedField === "password" ? "rgba(212,175,55,0.5)" : "rgba(255,255,255,0.08)"}`,
                          color: "white",
                          boxShadow: focusedField === "password" ? "0 0 0 3px rgba(212,175,55,0.1)" : "none",
                          transition: "all 0.2s",
                          outline: "none",
                        }}
                      />
                    </div>
                    <FormMessage />
                  </div>
                )} />

                {/* Captcha */}
                <CaptchaBox value={captchaValue} onChange={setCaptchaValue} equation={captchaChallenge.equation} expectedAnswer={captchaChallenge.answer} onRefresh={refreshCaptcha} />

                {/* Submit */}
                <Button
                  type="submit"
                  disabled={loginMutation.isPending}
                  data-testid="button-login"
                  style={{
                    width: "100%", height: 52, borderRadius: 14, marginTop: 4,
                    backgroundImage: loginMutation.isPending
                      ? "linear-gradient(135deg, rgba(201,162,39,0.4), rgba(242,209,107,0.4))"
                      : "linear-gradient(135deg, #C9A227 0%, #D4AF37 50%, #F2D16B 100%)",
                    border: "none",
                    color: "white", fontWeight: 800, fontSize: 16,
                    letterSpacing: "0.02em",
                    boxShadow: loginMutation.isPending
                      ? "none"
                      : "0 4px 24px rgba(212,175,55,0.5), 0 1px 0 rgba(255,255,255,0.15) inset",
                    transition: "all 0.25s",
                    cursor: loginMutation.isPending ? "not-allowed" : "pointer",
                    display: "flex", alignItems: "center", justifyContent: "center", gap: 10,
                  }}
                >
                  {loginMutation.isPending ? (
                    <>
                      <Loader2 style={{ width: 18, height: 18, animation: "spin 1s linear infinite" }} />
                      <span>{isRTL ? "جارٍ الدخول..." : "Signing in..."}</span>
                    </>
                  ) : (
                    <>
                      <span>{isRTL ? "دخول / LOGIN" : "LOGIN / دخول"}</span>
                      <ArrowRight size={18} />
                    </>
                  )}
                </Button>

              </form>
            </Form>

            {/* Footer */}
            <div style={{ textAlign: "center", marginTop: 20 }}>
              <p style={{ fontSize: 10, color: "rgba(255,255,255,0.2)", letterSpacing: "0.05em", margin: "0 0 10px" }}>
                © {new Date().getFullYear()} Express sms. {isRTL ? "جميع الحقوق محفوظة" : "All rights reserved"}
              </p>

              {hasContact && (
                <div style={{ display: "flex", justifyContent: "center", gap: 8, flexWrap: "wrap" }}>
                  {showFacebook && (
                    <a href={platformInfo?.facebookUrl!} target="_blank" rel="noopener noreferrer" style={{ width: 32, height: 32, borderRadius: 8, background: "rgba(24,119,242,0.1)", border: "1px solid rgba(24,119,242,0.2)", display: "flex", alignItems: "center", justifyContent: "center", color: "#1877f2" }}>
                      <SiFacebook size={13} />
                    </a>
                  )}
                  {showWhatsapp && (
                    <a href={platformInfo?.whatsappNumber?.startsWith("http") ? platformInfo.whatsappNumber : `https://wa.me/${platformInfo?.whatsappNumber?.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer" style={{ width: 32, height: 32, borderRadius: 8, background: "rgba(37,211,102,0.1)", border: "1px solid rgba(37,211,102,0.2)", display: "flex", alignItems: "center", justifyContent: "center", color: "#25d366" }}>
                      <SiWhatsapp size={13} />
                    </a>
                  )}
                  {showTelegram && (
                    <a href={`https://t.me/${platformInfo?.telegramUsername}`} target="_blank" rel="noopener noreferrer" style={{ width: 32, height: 32, borderRadius: 8, background: "rgba(0,136,204,0.1)", border: "1px solid rgba(0,136,204,0.2)", display: "flex", alignItems: "center", justifyContent: "center", color: "#0088cc" }}>
                      <SiTelegram size={13} />
                    </a>
                  )}
                  {showEmail && (
                    <a href={`mailto:${platformInfo?.contactEmail}`} style={{ width: 32, height: 32, borderRadius: 8, background: "rgba(212,175,55,0.1)", border: "1px solid rgba(212,175,55,0.2)", display: "flex", alignItems: "center", justifyContent: "center", color: "#D4AF37" }}>
                      <span style={{ fontSize: 13 }}>✉</span>
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');
          @keyframes spin { to { transform: rotate(360deg); } }
          @keyframes animate-shake {
            0%,100%{ transform:translateX(0); }
            20%{ transform:translateX(-6px); }
            40%{ transform:translateX(6px); }
            60%{ transform:translateX(-4px); }
            80%{ transform:translateX(4px); }
          }
          @keyframes float-particle {
            0%,100%{ transform:translateY(0) translateX(0); opacity:0.15; }
            33%{ transform:translateY(-20px) translateX(10px); opacity:0.4; }
            66%{ transform:translateY(10px) translateX(-10px); opacity:0.2; }
          }
          .animate-shake { animation: animate-shake 0.45s ease both; }
          input::placeholder { color: rgba(255,255,255,0.25) !important; }
          input:-webkit-autofill { -webkit-box-shadow: 0 0 0 999px rgba(12,3,3,0.9) inset !important; -webkit-text-fill-color: white !important; }
        `}</style>
      </div>
    </>
  );
}
