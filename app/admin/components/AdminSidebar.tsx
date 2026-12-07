
"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import {
  SlTrophy,
} from "react-icons/sl";
import {
  LuLayoutDashboard,
  LuBuilding2,
  LuUsers,
  LuCalendarCheck,
  LuWallet,
  LuChartNoAxesCombined,
  LuShieldCheck,
  LuMenu,
  LuX,
  LuGlobe,
} from "react-icons/lu";

const navigation = [
  {
    title: "MAIN MENU",
    items: [
      {
        label: "Overview",
        href: "/admin",
        icon: LuLayoutDashboard,
      },
    ],
  },
  {
    title: "MANAGEMENT",
    items: [
      {
        label: "Venues",
        href: "/admin/venues",
        icon: LuBuilding2,
      },
      {
        label: "Users",
        href: "/admin/users",
        icon: LuUsers,
      },
      {
        label: "Bookings",
        href: "/admin/bookings",
        icon: LuCalendarCheck,
      },
      {
        label: "Payments",
        href: "/admin/payments",
        icon: LuWallet,
      },
    ],
  },
  {
    title: "ANALYTICS & SYSTEM",
    items: [
      {
        label: "Analytics",
        href: "/admin/analytics",
        icon: LuChartNoAxesCombined,
      },
      {
        label: "Verification",
        href: "/admin/verification",
        icon: LuShieldCheck,
      },
    ],
  },
];

export default function AdminSidebar() {
  const pathname = usePathname();

  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      {/* Mobile menu button */}
      <button
        onClick={() => setMobileOpen(true)}
        className="fixed left-4 top-4 z-[60] flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-800 bg-[#111820] text-white lg:hidden"
        aria-label="Open sidebar"
      >
        <LuMenu size={20} />
      </button>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-sm lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-[80] flex flex-col border-r border-zinc-800 bg-[#111820] transition-all duration-300
          ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
          w-[260px]
        `}
      >
        {/* Brand */}
        <div className="flex h-20 shrink-0 items-center justify-between border-b border-zinc-800 px-5">
          <Link
            href="/"
            aria-label="Go to MatchPoint home"
            className="flex min-w-0 items-center gap-3"
            onClick={() => setMobileOpen(false)}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-700 bg-[#1A252E]">
              <SlTrophy className="text-xl text-[#B7F34A]" />
            </div>

            <div className="min-w-0">
              <h1 className="text-base font-black uppercase tracking-tight text-white">
                Match<span className="text-[#B7F34A]">Point</span>
              </h1>
              <p className="text-[9px] font-bold uppercase tracking-[2px] text-zinc-500">
                Administration
              </p>
            </div>
          </Link>

          {/* Mobile close */}
          <button
            onClick={() => setMobileOpen(false)}
            className="text-zinc-400 hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <LuX size={20} />
          </button>

        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-7 overflow-y-auto px-3 py-7">
          {navigation.map((section) => (
            <div key={section.title}>
              <p className="mb-3 px-3 text-[10px] font-extrabold tracking-[1.5px] text-zinc-600">
                {section.title}
              </p>

              <div className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    pathname === item.href ||
                    (item.href !== "/admin" &&
                      pathname.startsWith(item.href + "/"));

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`group relative flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-all
                        ${
                          isActive
                            ? "bg-[#B7F34A]/10 text-[#B7F34A]"
                            : "text-zinc-400 hover:bg-[#1A252E] hover:text-white"
                        }
                      `}
                    >
                      {isActive && (
                        <span className="absolute bottom-2 left-0 top-2 w-[3px] rounded-r-full bg-[#B7F34A]" />
                      )}

                      <Icon
                        size={19}
                        className="shrink-0"
                      />

                      <span className="flex-1">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom section */}
        <div className="shrink-0 border-t border-zinc-800 p-4">
          <Link
            href="/"
            className="mb-4 flex h-10 items-center gap-3 rounded-xl px-3 text-xs font-semibold text-zinc-400 transition hover:bg-[#1A252E] hover:text-[#B7F34A]"
          >
            <LuGlobe size={18} />
            <span>Visit Public Site</span>
          </Link>

          <div
            className="flex items-center gap-3 rounded-xl border border-zinc-800 bg-[#0C1114] p-3"
          >
            <UserButton
              appearance={{
                elements: {
                  avatarBox: "h-9 w-9",
                },
              }}
            />

            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-white">
                Administrator
              </p>
              <p className="text-[10px] text-zinc-500">
                Platform Owner
              </p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
