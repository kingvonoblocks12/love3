import { useEffect, useState } from "react";

function Lantern({ left, delay, size }: { left: string; delay: number; size: number }) {
  return (
    <div
      className="absolute top-0 z-20 pointer-events-none"
      style={{
        left,
        animation: `lanternFloat ${6 + delay}s ease-in-out infinite`,
        animationDelay: `${delay}s`,
      }}
    >
      <svg
        width={size}
        height={size * 1.6}
        viewBox="0 0 60 96"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <line x1="30" y1="0" x2="30" y2="20" stroke="#d4a853" strokeWidth="1.5" />
        <path d="M25 18 L35 18 L35 22 L25 22 Z" fill="#d4a853" />
        <ellipse cx="30" cy="22" rx="3" ry="2" fill="#f0c040" opacity="0.8" />
        <path
          d="M20 24 C16 34, 16 54, 20 68 L40 68 C44 54, 44 34, 40 24 Z"
          fill="url(#lanternGrad)"
          stroke="#d4a853"
          strokeWidth="1"
          opacity="0.85"
        />
        <path
          d="M22 30 C20 40, 20 52, 22 62"
          stroke="#f0c040"
          strokeWidth="0.5"
          opacity="0.4"
        />
        <path
          d="M38 30 C40 40, 40 52, 38 62"
          stroke="#f0c040"
          strokeWidth="0.5"
          opacity="0.4"
        />
        <path d="M22 68 L38 68 L36 74 L24 74 Z" fill="#d4a853" />
        <circle cx="30" cy="46" r="8" fill="#f8d86a" opacity="0.15" />
        <circle cx="30" cy="46" r="14" fill="#f8d86a" opacity="0.06" />
        <defs>
          <linearGradient id="lanternGrad" x1="30" y1="24" x2="30" y2="68" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#f0c040" stopOpacity="0.7" />
            <stop offset="50%" stopColor="#d4a853" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#b8860b" stopOpacity="0.6" />
          </linearGradient>
        </defs>
      </svg>
      <div
        className="absolute rounded-full"
        style={{
          bottom: "20%",
          left: "50%",
          transform: "translateX(-50%)",
          width: size * 0.6,
          height: size * 0.6,
          background: "radial-gradient(circle, rgba(248,216,106,0.3) 0%, transparent 70%)",
          animation: `lanternGlow ${4 + delay}s ease-in-out infinite`,
        }}
      />
    </div>
  );
}

function Star({ top, left, delay, size }: { top: string; left: string; delay: number; size: number }) {
  return (
    <div
      className="absolute pointer-events-none z-10"
      style={{
        top,
        left,
        animation: `twinkle ${3 + delay * 0.5}s ease-in-out infinite`,
        animationDelay: `${delay}s`,
      }}
    >
      <svg width={size} height={size} viewBox="0 0 20 20" fill="none">
        <circle cx="10" cy="10" r="1.5" fill="#f8d86a" opacity="0.8" />
        <line x1="10" y1="5" x2="10" y2="15" stroke="#f8d86a" strokeWidth="0.3" opacity="0.4" />
        <line x1="5" y1="10" x2="15" y2="10" stroke="#f8d86a" strokeWidth="0.3" opacity="0.4" />
      </svg>
    </div>
  );
}

function CrescentMoon() {
  return (
    <div
      className="absolute pointer-events-none z-0"
      style={{
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
        opacity: 0.04,
      }}
    >
      <svg width="320" height="320" viewBox="0 0 200 200" fill="none">
        <circle cx="100" cy="100" r="80" fill="#f8d86a" />
        <circle cx="125" cy="85" r="65" fill="#0a1520" />
      </svg>
    </div>
  );
}

export default function RamadanDecorations() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 300);
    return () => clearTimeout(timer);
  }, []);

  const lanterns = [
    { left: "5%", delay: 0, size: 36 },
    { left: "18%", delay: 1.5, size: 28 },
    { left: "75%", delay: 0.8, size: 32 },
    { left: "90%", delay: 2, size: 26 },
    { left: "45%", delay: 1.2, size: 30 },
  ];

  const stars = [
    { top: "15%", left: "10%", delay: 0, size: 14 },
    { top: "25%", left: "85%", delay: 1.2, size: 12 },
    { top: "60%", left: "8%", delay: 0.6, size: 10 },
    { top: "40%", left: "92%", delay: 2, size: 16 },
    { top: "70%", left: "78%", delay: 1.5, size: 11 },
    { top: "20%", left: "55%", delay: 0.3, size: 13 },
    { top: "80%", left: "20%", delay: 1.8, size: 10 },
    { top: "35%", left: "30%", delay: 2.5, size: 12 },
  ];

  return (
    <div
      className="absolute inset-0 pointer-events-none overflow-hidden z-20"
      style={{
        opacity: visible ? 1 : 0,
        transition: "opacity 1.5s ease-in-out",
      }}
    >
      <style>{`
        @keyframes lanternFloat {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          25% { transform: translateY(4px) rotate(0.5deg); }
          50% { transform: translateY(-3px) rotate(-0.5deg); }
          75% { transform: translateY(2px) rotate(0.3deg); }
        }
        @keyframes lanternGlow {
          0%, 100% { opacity: 0.3; }
          50% { opacity: 0.6; }
        }
        @keyframes twinkle {
          0%, 100% { opacity: 0.3; transform: scale(1); }
          50% { opacity: 1; transform: scale(1.3); }
        }
      `}</style>

      {lanterns.map((l, i) => (
        <Lantern key={i} {...l} />
      ))}

      {stars.map((s, i) => (
        <Star key={i} {...s} />
      ))}

      <CrescentMoon />

      <div
        className="absolute top-0 left-0 right-0 z-30 text-center py-2.5 px-4"
        style={{
          background: "linear-gradient(135deg, rgba(180,140,40,0.15) 0%, rgba(14,165,197,0.1) 100%)",
          borderBottom: "1px solid rgba(212,168,83,0.15)",
          backdropFilter: "blur(8px)",
        }}
      >
        <div className="flex items-center justify-center gap-2">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className="shrink-0">
            <circle cx="12" cy="12" r="9" fill="#f0c040" opacity="0.8" />
            <circle cx="15" cy="10" r="7" fill="currentColor" className="text-[#0a1520]" />
          </svg>
          <p
            className="text-sm font-medium tracking-wide"
            style={{
              background: "linear-gradient(135deg, #f0c040, #0ea5c5)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            رمضان كريم &ndash; تقبل الله منا ومنكم
          </p>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className="shrink-0">
            <circle cx="12" cy="12" r="9" fill="#f0c040" opacity="0.8" />
            <circle cx="9" cy="10" r="7" fill="currentColor" className="text-[#0a1520]" />
          </svg>
        </div>
      </div>
    </div>
  );
}
