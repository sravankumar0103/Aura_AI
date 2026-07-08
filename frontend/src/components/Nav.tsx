import { NavLink } from "react-router-dom";
import { AuraWordmark } from "./AuraLogo";

const links = [
  { to: "/", label: "Attendance", end: true },
  { to: "/register", label: "Register" },
  { to: "/admin", label: "Admin" },
];

export function Nav() {
  return (
    <header className="sticky top-0 z-40 px-5 md:px-8 py-3.5 backdrop-blur-xl bg-[rgba(10,11,15,0.6)] border-b border-[var(--border)]">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <AuraWordmark />
        <nav className="flex items-center gap-1">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              className={({ isActive }) =>
                `px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? "text-white bg-white/[0.07]"
                    : "text-[var(--text-dim)] hover:text-white hover:bg-white/[0.04]"
                }`
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  );
}
