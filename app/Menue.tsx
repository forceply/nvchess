import Link from "next/link";
import { FaCog, FaHome, FaSearch, FaInfo } from "react-icons/fa";

function Menue() {
  const icon_size = 38;
  return (
    <ul className="mx-auto menu-horizontal rounded-box shadow-lg bg-neutral text-neutral-content max-w-xs">
      <li>
        <Link href="/">
          <FaHome size={icon_size + 6} />
          {/* <span className="text-xs lg:text-sm 2xl:text-md font-bold align-middle">
            Home
          </span> */}
        </Link>
      </li>
      <li>
        <Link href="/analyze">
          <FaSearch size={icon_size - 2} />
          {/* <span className="text-xs lg:text-sm 2xl:text-md font-bold align-middle">
            Analyze
          </span> */}
        </Link>
      </li>
      <li>
        <Link href="/about">
          <FaInfo size={icon_size} />
          {/* <span className="text-xs lg:text-sm 2xl:text-md font-bold align-middle">
            About
          </span> */}
        </Link>
      </li>
      <li>
        <Link href="/">
          <FaCog size={icon_size} />
          {/* <span className="text-xs lg:text-sm 2xl:text-md font-bold align-middle">
            Settings
          </span> */}
        </Link>
      </li>
    </ul>
  );
}

export default Menue;
