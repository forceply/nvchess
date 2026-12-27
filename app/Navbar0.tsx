import Link from "next/link";
import Logo from "../components/shared/Logo";

interface NavbarProps {
  title: string;
}

function Navbar({ title }: NavbarProps) {
  return (
    <nav className="navbar mb-4 shadow-lg bg-neutral text-neutral-content ">
      <div className="container mx-auto ">
        <div className="flex-none px-2 mx-2">
          <Logo className="inline px-2" />
          <Link
            href="/"
            className="text-xl lg:text-2xl 2xl:text-3xl font-bold align-middle"
          >
            {title}
          </Link>
        </div>

        <div className="flex-1 px-2 mx-2">
          <div className="flex justify-end ">
            <Link
              href="/"
              className="btn btn-ghost btn-sm rounded-btn text-lg lg:text-xl 2xl:text-2xl"
            >
              Live
            </Link>
            <Link
              href="/analyze"
              className="btn btn-ghost btn-sm rounded-btn text-lg lg:text-xl 2xl:text-2xl"
            >
              Analyze
            </Link>
          </div>
        </div>
      </div>
    </nav>
  );
}

Navbar.defaultProps = {
  title: "NV Chess",
};

export default Navbar;
