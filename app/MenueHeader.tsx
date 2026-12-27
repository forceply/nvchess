import Link from "next/link";

function MenueHeader() {
  return (
    <div className="navbar mb-4 shadow-lg bg-neutral text-neutral-content  ">
      <div className="container mx-auto">
        <h2 className="text-xl lg:text-2xl 2xl:text-3xl font-bold align-middle mx-auto">
          <Link href="/"> NV Chess</Link>
        </h2>
      </div>
    </div>
  );
}

export default MenueHeader;
