import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { DocsSidebar } from "../components/DocsSidebar";
import { buttonVariants } from "../components/ui/button";
import { cn } from "../lib/utils";

const topNav = [
  { to: "/tutorials/installation", label: "설치" },
  { to: "/tutorials/usage", label: "사용" },
  { to: "/reference/cli", label: "레퍼런스" },
];

function AppShell() {
  const location = useLocation();
  const reducedMotion = useReducedMotion();
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const isLanding = location.pathname === "/";

  useEffect(() => {
    setIsMobileNavOpen(false);
  }, [location.pathname]);

  return (
    <div className="min-h-screen text-zinc-100">
      <header className="sticky top-0 z-30 border-b border-zinc-800/90 bg-zinc-950/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="text-lg font-semibold tracking-tight text-zinc-50">
            ProtoBuild Docs
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {topNav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    buttonVariants({ variant: "ghost", size: "sm" }),
                    isActive && "text-orange-200",
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {!isLanding ? (
            <button
              type="button"
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "md:hidden")}
              onClick={() => setIsMobileNavOpen((prev) => !prev)}
              aria-expanded={isMobileNavOpen}
              aria-label="문서 메뉴 열기"
            >
              {isMobileNavOpen ? <X className="size-4" /> : <Menu className="size-4" />}
            </button>
          ) : null}
        </div>
      </header>

      <AnimatePresence>
        {isMobileNavOpen && !isLanding ? (
          <motion.div
            initial={reducedMotion ? undefined : { opacity: 0 }}
            animate={reducedMotion ? undefined : { opacity: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0 }}
            className="fixed inset-0 z-20 overflow-y-auto bg-zinc-950/90 p-6 md:hidden"
          >
            <div className="mt-16 rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
              <DocsSidebar onNavigate={() => setIsMobileNavOpen(false)} />
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <main
        className={cn(
          "mx-auto max-w-7xl px-4 pb-16 pt-10 sm:px-6 lg:px-8",
          !isLanding && "lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-12",
        )}
      >
        {!isLanding ? (
          <aside className="hidden lg:block">
            <div className="sticky top-24">
              <DocsSidebar />
            </div>
          </aside>
        ) : null}

        <motion.section
          key={location.pathname}
          initial={reducedMotion ? undefined : { opacity: 0, y: 10 }}
          animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: "easeOut" }}
        >
          <Outlet />
        </motion.section>
      </main>
    </div>
  );
}

export { AppShell };
