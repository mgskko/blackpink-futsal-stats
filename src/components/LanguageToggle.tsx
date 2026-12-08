import { motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import { haptic } from "@/lib/haptics";

/** KR / EN glass switch: the selected side is a glass lens that springs across. */
const LanguageToggle = () => {
  const { i18n, t } = useTranslation();
  const lang = (i18n.language ?? i18n.resolvedLanguage ?? "ko").startsWith("en") ? "en" : "ko";

  const set = (next: "ko" | "en") => {
    if (next === lang) return;
    haptic();
    void i18n.changeLanguage(next);
  };

  return (
    <div className="liquid-glass flex items-center gap-1 rounded-full p-1" role="group" aria-label="Language">
      {(["ko", "en"] as const).map(k => (
        <button
          key={k}
          type="button"
          onClick={() => set(k)}
          aria-label={k === "ko" ? t("language.switchToKR") : t("language.switchToEN")}
          aria-pressed={lang === k}
          className={`relative rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors active:scale-95 ${
            lang === k ? "text-foreground" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {lang === k && (
            <motion.span
              layoutId="lang-lens"
              className="glass-thumb absolute inset-0 rounded-full"
              transition={{ type: "spring", stiffness: 500, damping: 32 }}
            />
          )}
          <span className="relative z-10">{k === "ko" ? "KR" : "EN"}</span>
        </button>
      ))}
    </div>
  );
};

export default LanguageToggle;
