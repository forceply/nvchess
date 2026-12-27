import Link from "next/link";

function SettingsHeader() {
  return (
    <div className="navbar mb-4 shadow-lg bg-neutral text-neutral-content  ">
      <div className="container mx-auto">
        <h3 className="text-xl lg:text-2xl 2xl:text-3xl font-bold align-middle mx-auto">
          Settings
        </h3>
      </div>
    </div>
  );
}

export default SettingsHeader;
