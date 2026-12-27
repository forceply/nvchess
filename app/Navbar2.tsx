import Link from "next/link";
import Logo from "../components/shared/Logo";
import { useContext } from "react";
import TournamentsContext from "@/context/TournamentsContext";

interface NavbarProps {
  menueOpen: boolean;
}

function Navbar({ menueOpen }: NavbarProps) {
  const { pageTitle } = useContext(TournamentsContext);
  return (
    <nav className="navbar mb-4 shadow-lg bg-neutral text-neutral-content  ">
      <div className={`${menueOpen ? "" : "ml-20"}`}>
        <Link href="/">
          <Logo className="inline px-2" />
        </Link>
      </div>
      <div className="container mx-auto">
        <h1 className="text-xl lg:text-2xl 2xl:text-3xl font-bold align-middle mx-auto">
          {pageTitle}
        </h1>
      </div>
    </nav>
  );
}

Navbar.defaultProps = {
  title: "Live Tournaments",
  menueOpen: true,
};

export default Navbar;
