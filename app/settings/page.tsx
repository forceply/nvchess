"use client";
import Link from "next/link";
import Card from "../../components/shared/Card";
import { use, useContext, useEffect } from "react";
import TournamentsContext from "@/context/TournamentsContext";

function AboutPage() {
  const { setPageTitle } = useContext(TournamentsContext);

  useEffect(() => {
    setPageTitle("Settings");
  }, [setPageTitle]);

  return (
    <Card>
      <h2 className="text-6xl mb-1">Settings</h2>
    </Card>
  );
}

export default AboutPage;
