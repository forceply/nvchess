import Link from "next/link";
import { useState } from "react";

function Settings() {
  const [announcementType, setAnnouncementType] = useState("short");

  const handleAnnouncementTypeChange = (event) => {
    setAnnouncementType(event.target.value);
  };

  return (
    <div className="justify-center mx-auto text-center">
      <div className=" mx-auto rounded-box shadow-lg bg-neutral text-neutral-content max-w-xl">
        <h4 className="text-md lg:text-lg 2xl:text-2xl font-bold align-middle mx-auto">
          Anouncment
        </h4>
        <div className="container flex items-center justify-center">
          <div className="flex items-center mr-10">
            <input
              type="radio"
              id="short"
              name="announcementType"
              value="short"
              checked={announcementType === "short"}
              onChange={handleAnnouncementTypeChange}
              className="mr-2"
            />
            <label htmlFor="short">Short</label>
          </div>
          <div className=" items-center">
            <input
              type="radio"
              id="full"
              name="announcementType"
              value="full"
              checked={announcementType === "full"}
              onChange={handleAnnouncementTypeChange}
              className="mr-2"
            />
            <label htmlFor="full">Full</label>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Settings;
