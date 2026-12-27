import Image from "next/image";
import logo from "../assets/board-logo.svg";

function Logo({ className }) {
  return (
    <Image
      className={"lg:w-100 w-40 m-auto inline  " + className}
      src={logo}
      alt="NV Chess Logo"
      style={{ width: "30px", margin: "auto", display: "inline" }}
    />
  );
}

export default Logo;
