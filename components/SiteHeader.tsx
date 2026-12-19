import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { Menu, Home, LogIn, Plus } from "lucide-react";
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
          <Link to="/login" className={styles.loginLink}>
            <LogIn size={16} />
            Login / Register
          </Link>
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
                  <Link to="/login">Login / Register</Link>
                </Button>
              </SheetClose>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
};

