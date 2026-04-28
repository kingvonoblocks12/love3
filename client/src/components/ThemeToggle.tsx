import { useTheme } from "@/contexts/ThemeContext";
import { motion, AnimatePresence } from "framer-motion";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      onClick={toggleTheme}
      data-testid="button-theme-toggle"
      title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
      className="relative flex items-center w-[52px] h-[28px] rounded-full transition-colors duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      style={{
        backgroundColor: isDark ? "hsl(var(--primary) / 0.9)" : "hsl(220 15% 85%)",
        border: isDark ? "1px solid hsl(var(--primary) / 0.5)" : "1px solid hsl(220 15% 78%)",
      }}
    >
      {/* Track icons */}
      <div className="absolute inset-0 flex items-center justify-between px-1.5 pointer-events-none">
        <Moon className="h-3 w-3 text-white opacity-80" />
        <Sun className="h-3 w-3 text-amber-500 opacity-80" />
      </div>

      {/* Thumb */}
      <motion.div
        layout
        initial={false}
        animate={{ x: isDark ? 24 : 2 }}
        transition={{ type: "spring", stiffness: 500, damping: 35 }}
        className="relative z-10 flex items-center justify-center w-[22px] h-[22px] rounded-full shadow-md"
        style={{
          backgroundColor: "white",
          boxShadow: isDark
            ? "0 1px 6px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.1)"
            : "0 1px 4px rgba(0,0,0,0.18)",
        }}
      >
        <AnimatePresence mode="wait">
          {isDark ? (
            <motion.div key="moon" initial={{ rotate: -30, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 30, opacity: 0 }} transition={{ duration: 0.2 }}>
              <Moon className="h-3 w-3 text-primary" />
            </motion.div>
          ) : (
            <motion.div key="sun" initial={{ rotate: 30, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: -30, opacity: 0 }} transition={{ duration: 0.2 }}>
              <Sun className="h-3 w-3 text-amber-500" />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </button>
  );
}
