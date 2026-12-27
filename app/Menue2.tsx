import Link from "next/link";
import { FaHome, FaSearch, FaInfo } from "react-icons/fa";

function Menue() {
  return (
    <div className="justify-center container mx-auto">
      <ul className="mx-auto menu rounded-box shadow-lg bg-neutral text-neutral-content max-w-xs">
        <li>
          <Link
            href="/"
            className="text-xl lg:text-2xl 2xl:text-3xl font-bold align-middle"
          >
            <FaHome className="mr-2" />
            Home
          </Link>
        </li>
        <li>
          <Link
            href="/analyze"
            className="text-xl lg:text-2xl 2xl:text-3xl font-bold align-middle"
          >
            <FaSearch className="mr-2" />
            Analyze
          </Link>
        </li>
        <li>
          <Link
            href="/about"
            className="text-xl lg:text-2xl 2xl:text-3xl font-bold align-middle"
          >
            <FaInfo className="mr-2" />
            About
          </Link>
        </li>
      </ul>
    </div>
  );
}

export default Menue;
