import { NavLink } from "react-router-dom";
import { getDocsBySection } from "../app/docs-registry";
import { cn } from "../lib/utils";

interface DocsSidebarProps {
  className?: string;
  onNavigate?: () => void;
}

const sectionTitleMap = {
  tutorials: "튜토리얼",
  reference: "레퍼런스",
} as const;

function DocsSidebar({ className, onNavigate }: DocsSidebarProps) {
  const tutorialEntries = getDocsBySection("tutorials");
  const referenceEntries = getDocsBySection("reference");

  return (
    <nav className={cn("space-y-8", className)} aria-label="문서 메뉴">
      {(["tutorials", "reference"] as const).map((section) => {
        const entries =
          section === "tutorials" ? tutorialEntries : referenceEntries;

        return (
          <section key={section} className="space-y-2">
            <h2 className="text-xs font-semibold tracking-[0.14em] text-zinc-500 uppercase">
              {sectionTitleMap[section]}
            </h2>
            <ul className="space-y-1.5">
              {entries.map((entry) => (
                <li key={entry.slug}>
                  <NavLink
                    to={`/${entry.route}`}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        "block rounded-xl border px-3 py-2 text-sm transition",
                        isActive
                          ? "border-orange-300/35 bg-orange-400/10 text-orange-100"
                          : "border-transparent text-zinc-300 hover:border-zinc-700 hover:bg-zinc-900/70 hover:text-zinc-100",
                      )
                    }
                  >
                    {entry.title}
                  </NavLink>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </nav>
  );
}

export { DocsSidebar };
