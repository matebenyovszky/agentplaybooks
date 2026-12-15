"use client";

import React, { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { Home, ChevronDown, BookOpen, LogOut, Globe, Server, Star, Settings, LayoutDashboard, Rss, Sun, Moon, Laptop, UserCircle, Menu } from "lucide-react";
import { locales, localeNames, localeFlags, type Locale } from "@/i18n/config";
import { localeCookie } from "@/lib/locale-cookie";
import { useLocale, useTranslations } from "next-intl";
import { createBrowserClient } from "@/lib/supabase/client";
import type { User } from "@supabase/supabase-js";
import { useTheme } from "@/components/theme-provider";

export const FloatingNav = ({
  navItems: customNavItems,
  className,
}: {
  navItems?: {
    name: string;
    link: string;
    icon?: React.ReactNode;
  }[];
  className?: string;
}) => {
  const t = useTranslations();
  const { theme, setTheme } = useTheme();


  // State declarations - must come before useMemo that depends on them
  const [visible, setVisible] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [navMenuOpen, setNavMenuOpen] = useState(false);
  // The locale next-intl already resolved for this request. `src/i18n/request.ts`
  // reads the `NEXT_LOCALE` cookie server-side, so the value is identical on the
  // server and on the client — no state to hold, and nothing to hydrate around.
  //
  // This used to be `useState<Locale>("en")` seeded from the cookie in a mount
  // effect, which meant the first paint always showed the default locale and
  // then flipped to the real one. Reading the cookie in a lazy initializer would
  // have removed the flash but introduced a hydration mismatch instead: the
  // server has no `document`. Asking next-intl is the version with neither
  // problem.
  const currentLocale = useLocale() as Locale;
  const [user, setUser] = useState<User | null>(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  // Default nav items - used if no custom items provided
  const defaultNavItems = useMemo(() => [
    { name: t("common.explore"), link: "/explore", icon: <Globe className="h-4 w-4" /> },
    { name: t("common.selfHost"), link: "/enterprise", icon: <Server className="h-4 w-4" /> },
    { name: t("common.docs"), link: "/docs", icon: <BookOpen className="h-4 w-4" /> },
    { name: t("common.blog"), link: "/blog", icon: <Rss className="h-4 w-4" /> },
  ], [t]);

  // Nav items for logged-in users - includes Dashboard link
  const loggedInNavItems = useMemo(() => [
    { name: t("common.dashboard"), link: "/dashboard", icon: <LayoutDashboard className="h-4 w-4" /> },
    { name: t("common.explore"), link: "/explore", icon: <Globe className="h-4 w-4" /> },
    { name: t("common.selfHost"), link: "/enterprise", icon: <Server className="h-4 w-4" /> },
    { name: t("common.docs"), link: "/docs", icon: <BookOpen className="h-4 w-4" /> },
    { name: t("common.blog"), link: "/blog", icon: <Rss className="h-4 w-4" /> },
  ], [t]);

  // Dashboard menu items - used in user dropdown
  const dashboardItems = useMemo(() => [
    { name: t("dashboard.myPlaybooks"), link: "/dashboard", icon: <BookOpen className="h-4 w-4" /> },
    { name: t("dashboard.favorites"), link: "/dashboard/favorites", icon: <Star className="h-4 w-4" /> },
    { name: t("common.settings"), link: "/dashboard/settings", icon: <Settings className="h-4 w-4" /> },
  ], [t]);

  // Use logged-in nav items when user is authenticated, otherwise default
  const navItems = customNavItems || (user ? loggedInNavItems : defaultNavItems);

  // Check authentication status
  useEffect(() => {
    const supabase = createBrowserClient();

    // Get initial user
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUser(user);
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);



  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;

      if (currentScrollY < 100) {
        setVisible(true);
      } else if (currentScrollY > lastScrollY) {
        setVisible(false);
        setLangMenuOpen(false);
        setUserMenuOpen(false);
        setNavMenuOpen(false);
      } else {
        setVisible(true);
      }

      setLastScrollY(currentScrollY);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [lastScrollY]);

  // Close menus when clicking outside
  useEffect(() => {
    const handleClickOutside = () => {
      setLangMenuOpen(false);
      setUserMenuOpen(false);
      setNavMenuOpen(false);
    };
    if (langMenuOpen || userMenuOpen || navMenuOpen) {
      document.addEventListener("click", handleClickOutside);
      return () => document.removeEventListener("click", handleClickOutside);
    }
  }, [langMenuOpen, userMenuOpen, navMenuOpen]);

  const handleSignOut = async () => {
    const supabase = createBrowserClient();
    await supabase.auth.signOut();
    setUser(null);
    setUserMenuOpen(false);
    // A full document load, deliberately — not `router.push`. Signing out has to
    // leave nothing of the session behind, and a client-side transition keeps the
    // React tree, every component's state, and the router cache of pages rendered
    // for the signed-in user. `@next/next/no-location-assign-relative-destination`
    // flags this line; it is the one place where the reload is the feature.
    window.location.href = "/";
  };

  const handleLocaleSelect = (newLocale: Locale) => {
    setLangMenuOpen(false);
    // Set cookie and reload to apply new locale. The reload is the point: the
    // server re-resolves the locale from the cookie and re-renders with the new
    // messages, so there is no local copy of the choice to keep in step.
    document.cookie = localeCookie(newLocale, window.location.protocol === "https:");
    window.location.reload();
  };



  return (
    <AnimatePresence mode="wait">
      <motion.div
        initial={{
          opacity: 1,
          y: 0,
        }}
        animate={{
          y: visible ? 0 : -100,
          opacity: visible ? 1 : 0,
        }}
        transition={{
          duration: 0.2,
        }}
        // Never a scroll container: overflow-x would force overflow-y too and
        // clip the dropdowns below the bar. From md up the links sit in the bar;
        // below that they move into a menu, so the bar fits any phone and locale.
        className={cn(
          "fixed inset-x-0 top-4 z-[5000] mx-auto flex w-max max-w-[calc(100%-2rem)] items-center justify-center space-x-3 rounded-full border border-black/[0.1] bg-white py-2 pl-4 pr-2 shadow-[0px_2px_3px_-1px_rgba(0,0,0,0.1),0px_1px_0px_0px_rgba(25,28,33,0.02),0px_0px_0px_1px_rgba(25,28,33,0.08)] md:space-x-4 dark:border-white/[0.2] dark:bg-black",
          className
        )}
      >
        {/* Home link */}
        <Link
          href="/"
          className="relative dark:text-neutral-50 text-neutral-600 items-center flex space-x-1 dark:hover:text-amber-400 hover:text-amber-600 transition-colors"
          title="Home"
        >
          <Home className="h-4 w-4" />
        </Link>

        {navItems.map((navItem, idx) => (
          <Link
            key={`link-${idx}`}
            href={navItem.link}
            className="relative hidden md:flex text-sm dark:text-neutral-50 text-neutral-600 items-center dark:hover:text-amber-400 hover:text-amber-600 transition-colors"
          >
            {navItem.name}
          </Link>
        ))}

        {/* Phones and small tablets: the same links, in a menu */}
        <div className="relative md:hidden">
          <button
            aria-haspopup="menu"
            aria-expanded={navMenuOpen}
            aria-label={t("common.menu")}
            onClick={(e) => {
              e.stopPropagation();
              setLangMenuOpen(false);
              setUserMenuOpen(false);
              setNavMenuOpen(!navMenuOpen);
            }}
            className="flex items-center gap-1 text-sm dark:text-neutral-50 text-neutral-600 dark:hover:text-amber-400 hover:text-amber-600 transition-colors px-1 py-1"
          >
            <Menu className="h-4 w-4" />
            <span>{t("common.menu")}</span>
          </button>

          <AnimatePresence>
            {navMenuOpen && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.15 }}
                className="absolute top-full left-0 mt-2 py-2 dark:bg-neutral-900 bg-white border dark:border-neutral-700 border-neutral-200 rounded-lg shadow-xl min-w-[180px]"
                onClick={(e) => e.stopPropagation()}
              >
                {navItems.map((navItem, idx) => (
                  <Link
                    key={`menu-${idx}`}
                    href={navItem.link}
                    onClick={() => setNavMenuOpen(false)}
                    className="w-full px-4 py-2 text-left text-sm flex items-center gap-2 dark:hover:bg-neutral-800 hover:bg-neutral-100 transition-colors dark:text-neutral-300 text-neutral-600"
                  >
                    {navItem.icon}
                    <span>{navItem.name}</span>
                  </Link>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>



        {/* Auth section - show user menu or sign in */}
        {user ? (
          <div className="relative">
            <button
              aria-haspopup="menu"
              aria-expanded={userMenuOpen}
              onClick={(e) => {
                e.stopPropagation();
                setLangMenuOpen(false);
                setNavMenuOpen(false);
                setUserMenuOpen(!userMenuOpen);
              }}
              className="flex items-center gap-2 text-sm font-medium border border-amber-500/50 dark:text-white text-neutral-900 px-3 py-2 rounded-full hover:border-amber-400 hover:bg-amber-500/10 transition-all"
            >
              <span className="w-6 h-6 rounded-full bg-amber-500/30 flex items-center justify-center text-xs font-bold text-amber-400">
                {user.email?.charAt(0).toUpperCase() || "U"}
              </span>
              <ChevronDown className={cn("h-3 w-3 transition-transform", userMenuOpen && "rotate-180")} />
            </button>

            <AnimatePresence>
              {userMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.15 }}
                  className="absolute top-full right-0 mt-2 py-2 dark:bg-neutral-900 bg-white border dark:border-neutral-700 border-neutral-200 rounded-lg shadow-xl min-w-[180px]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="px-4 py-2 border-b dark:border-neutral-700 border-neutral-200">
                    <p className="text-xs dark:text-neutral-400 text-neutral-500 truncate">{user.email}</p>
                  </div>
                  {dashboardItems.map((item, idx) => (
                    <Link
                      key={idx}
                      href={item.link}
                      className="w-full px-4 py-2 text-left text-sm flex items-center gap-2 dark:hover:bg-neutral-800 hover:bg-neutral-100 transition-colors dark:text-neutral-300 text-neutral-600"
                      onClick={() => setUserMenuOpen(false)}
                    >
                      {item.icon}
                      <span>{item.name}</span>
                    </Link>
                  ))}
                  <div className="border-t dark:border-neutral-700 border-neutral-200 mt-1 pt-1">
                    <button
                      onClick={handleSignOut}
                      className="w-full px-4 py-2 text-left text-sm flex items-center gap-2 dark:hover:bg-neutral-800 hover:bg-neutral-100 transition-colors text-red-400"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>{t("dashboard.signOut")}</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ) : (
          <Link
            href="/login"
            className="text-sm font-medium relative border border-amber-500/50 dark:text-white text-neutral-900 px-3 md:px-4 py-2 rounded-full hover:border-amber-400 hover:bg-amber-500/10 transition-all flex items-center gap-2"
          >
            <UserCircle className="h-4 w-4 md:hidden" />
            <span className="hidden md:inline">{t("common.signIn")}</span>
          </Link>
        )}

        {/* Theme Toggle */}
        <button
          onClick={() => {
            if (theme === "light") setTheme("dark");
            else if (theme === "dark") setTheme("system");
            else setTheme("light");
          }}
          className="relative dark:text-neutral-50 text-neutral-600 dark:hover:text-amber-400 hover:text-amber-600 transition-colors p-1"
          title={`Theme: ${theme.charAt(0).toUpperCase() + theme.slice(1)}`}
        >
          {theme === "light" && <Sun className="h-4 w-4" />}
          {theme === "dark" && <Moon className="h-4 w-4" />}
          {theme === "system" && <Laptop className="h-4 w-4" />}
        </button>

        {/* Language selector */}
        <div className="relative">
          <button
            aria-haspopup="menu"
            aria-expanded={langMenuOpen}
            aria-label={localeNames[currentLocale]}
            onClick={(e) => {
              e.stopPropagation();
              setUserMenuOpen(false);
              setNavMenuOpen(false);
              setLangMenuOpen(!langMenuOpen);
            }}
            className="flex items-center gap-1 text-sm dark:text-neutral-50 text-neutral-600 dark:hover:text-amber-400 hover:text-amber-600 transition-colors px-2 py-1"
          >
            <span>{localeFlags[currentLocale]}</span>
            <ChevronDown className={cn("h-3 w-3 transition-transform", langMenuOpen && "rotate-180")} />
          </button>

          <AnimatePresence>
            {langMenuOpen && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.15 }}
                className="absolute top-full right-0 mt-2 py-2 dark:bg-neutral-900 bg-white border dark:border-neutral-700 border-neutral-200 rounded-lg shadow-xl min-w-[140px]"
                onClick={(e) => e.stopPropagation()}
              >
                {locales.map((locale) => (
                  <button
                    key={locale}
                    onClick={() => handleLocaleSelect(locale)}
                    className={cn(
                      "w-full px-4 py-2 text-left text-sm flex items-center gap-2 dark:hover:bg-neutral-800 hover:bg-neutral-100 transition-colors",
                      currentLocale === locale ? "text-amber-500" : "dark:text-neutral-300 text-neutral-600"
                    )}
                  >
                    <span>{localeFlags[locale]}</span>
                    <span>{localeNames[locale]}</span>
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};

