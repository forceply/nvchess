"use client";
import React, { useState, useContext } from "react";
import { BiMenuAltRight } from "react-icons/bi";
import { AiOutlineClose } from "react-icons/ai";
import Link from "next/link";
import "./navbar.scss";
import Logo from "../components/shared/Logo";
import TournamentsContext from "../context/TournamentsContext";
import { usePathname } from "next/navigation";

function Navbar() {
  const { pageTitle } = useContext(TournamentsContext);
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuToggleHandler = () => {
    setMenuOpen((p) => !p);
  };

  const handleNavClick = (href: string) => (event: React.MouseEvent) => {
    if (pathname === href) {
      event.preventDefault();
      setMenuOpen(false);
      setTimeout(() => {
        const current =
          document.querySelector<HTMLAnchorElement>(
            ".text-display[aria-current='true']"
          ) ||
          document.querySelector<HTMLAnchorElement>(".text-display");
        current?.focus();
      }, 0);
      return;
    }
    setMenuOpen(false);
  };

  return (
    <header className="header fixed z-10  bg-neutral text-neutral-content">
      <div className="header__content">
        <div className="pr-2">
          <Link href="/" className="header__content__logo">
            <Logo className="inline pb-1" />
          </Link>
        </div>
        <h1 className="text-center text-md italic lg:text-lg 2xl:text-xl sm:text-xs align-middle mx-auto">
          {pageTitle}
        </h1>
        <div className="header__content__toggle">
          {!menuOpen ? (
            <BiMenuAltRight
              aria-label={"open menu"}
              className="z-10"
              tabIndex={0}
              onClick={menuToggleHandler}
            />
          ) : (
            <AiOutlineClose
              aria-label={"close menu"}
              className="z-10"
              tabIndex={0}
              onClick={menuToggleHandler}
            />
          )}
        </div>
        <nav className={`header__content__nav ${menuOpen ? "isMenu" : ""}`}>
          <ul>
            <li>
              <Link onClick={handleNavClick("/")} href="/">
                live
              </Link>
            </li>
            <li>
              <Link onClick={handleNavClick("/future")} href="/future">
                future
              </Link>
            </li>
            <li>
              <Link onClick={handleNavClick("/archive")} href="/archive">
                archive
              </Link>
            </li>
            {/* <li>
              <Link onClick={() => setMenuOpen(false)} href="/settings">
                settings
              </Link>
            </li>*/}
            <li>
              <Link onClick={handleNavClick("/analyze")} href="/analyze">
                analyze
              </Link>
            </li>

            {/* <Link href="/about">
              <button className="btn">about</button>
            </Link> */}
            {/* <Link to="/login">
              <button className="btn btn__login">Login</button>
            </Link> */}
          </ul>
        </nav>
      </div>
    </header>
  );
}

export default Navbar;
