import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Menu, Home, LayoutDashboard, LogIn, LogOut, Plus, ShieldCheck, UserRound } from "lucide-react";
import { useAuth } from "../helpers/useAuth";
import { toast } from "../helpers/toast";
import { Button } from "./Button";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
  SheetClose,
} from "./Sheet";
import styles from "./SiteHeader.module.css";

const NAV_ITEMS = [
  { label: "Home", to: "/" },
  { label: "Buy Property", to: "/properties?listing=buy" },
  { label: "Rent Property", to: "/properties?listing=rent" },
  { label: "Shortlets", to: "/properties?listing=shortlet" },
  { label: "Sell Property", to: "/list-property" },
  { label: "Agents", to: "/agents" },
  { label: "About Us", to: "/about" },
  { label: "Contact", to: "/contact" },
];

export const SiteHeader = () => {
  const [open, setOpen] = useState(false);
  const { user, profile, signOut } = useAuth();
  const navigate = useNavigate();
  const isLister = profile?.role === "agent" || profile?.role === "owner" || profile?.role === "admin";
  const firstName = (profile?.full_name || user?.email || "Account").split(/[\s@]/)[0];
  const handleSignOut = async () => {
    await signOut();
    toast("You have been signed out.");
    navigate("/");
  };

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link to="/" className={styles.logo} aria-label="PrimeNest home">
          <span className={styles.logoMark}>
            <Home size={18} />
          </span>
          <span className={styles.logoText}>
            Prime<span className={styles.logoAccent}>Nest</span>
          </span>
        </Link>

        <nav className={styles.desktopNav} aria-label="Main">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.label}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `${styles.navLink} ${isActive && item.to === "/" ? styles.navLinkActive : ""}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className={styles.actions}>
          {user ? (
            <>
              {isLister && (
                <Link to="/dashboard" className={styles.loginLink}>
                  <LayoutDashboard size={16} />
                  Dashboard
                </Link>
              )}
              {profile?.role === "admin" && (
                <Link to="/admin" className={styles.loginLink}>
                  <ShieldCheck size={16} />
                  Admin
                </Link>
              )}
              <Link to="/account" className={styles.loginLink}>
                <UserRound size={16} />
                {firstName}
              </Link>
              <button type="button" className={styles.signOut} onClick={handleSignOut} aria-label="Sign out" title="Sign out">
                <LogOut size={16} />
              </button>
            </>
          ) : (
            <Link to="/login" className={styles.loginLink}>
              <LogIn size={16} />
              Login / Register
            </Link>
          )}
          <Button asChild shape="pill" className={styles.listButton}>
            <Link to="/list-property">
              <Plus size={16} />
              List a Property
            </Link>
          </Button>
        </div>

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button
              variant="ghost"
              size="icon-md"
              className={styles.burger}
              aria-label="Open menu"
            >
              <Menu size={22} />
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className={styles.sheet}>
            <SheetTitle className={styles.sheetTitle}>Menu</SheetTitle>
            <nav className={styles.mobileNav} aria-label="Mobile">
              {NAV_ITEMS.map((item) => (
                <SheetClose asChild key={item.label}>
                  <Link to={item.to} className={styles.mobileLink}>
                    {item.label}
                  </Link>
                </SheetClose>
              ))}
            </nav>
            <div className={styles.mobileActions}>
              <SheetClose asChild>
                <Button asChild shape="pill" size="lg">
                  <Link to="/list-property">
                    <Plus size={16} />
                    List a Property
                  </Link>
                </Button>
              </SheetClose>
              <SheetClose asChild>
                <Button asChild variant="outline" shape="pill" size="lg">
                  {user ? <Link to="/account">My account</Link> : <Link to="/login">Login / Register</Link>}
                </Button>
              </SheetClose>
              {isLister && (
                <SheetClose asChild>
                  <Button asChild variant="outline" shape="pill" size="lg">
                    <Link to="/dashboard">Dashboard</Link>
                  </Button>
                </SheetClose>
              )}
              {profile?.role === "admin" && (
                <SheetClose asChild>
                  <Button asChild variant="outline" shape="pill" size="lg">
                    <Link to="/admin">Admin</Link>
                  </Button>
                </SheetClose>
              )}
              {user && (
                <SheetClose asChild>
                  <Button variant="ghost" shape="pill" size="lg" onClick={handleSignOut}>
                    Sign out
                  </Button>
                </SheetClose>
              )}
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
};

