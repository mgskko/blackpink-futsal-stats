import { useIsFetching } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";

/** Thin indeterminate bar at the very top while any query refetches (FotMob-style). */
export default function FetchBar() {
  const fetching = useIsFetching() > 0;
  return (
    <AnimatePresence>
      {fetching && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { delay: 0.2 } }}
          className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2px] overflow-hidden"
          style={{ top: "env(safe-area-inset-top)" }}
          aria-hidden
        >
          <motion.div
            className="h-full w-1/3 gradient-pink"
            animate={{ x: ["-100%", "320%"] }}
            transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
