import Footer from "./Footer";
import Navbar from "./Navbar";
import "./globals.css";
import { Inter } from "next/font/google";
import { TournamentsProvider } from "../context/TournamentsContext";
import { Analytics } from "@vercel/analytics/react";
import { getCachedBroadcasts } from "@/lib/broadcastsCache";

const inter = Inter({ subsets: ["latin"] });

export const metadata = {
  title: "NV Chess",
  description:
    "Follow live chess events accessible for blind and visually impaired",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let initialTournaments = [];
  try {
    initialTournaments = await getCachedBroadcasts();
  } catch (err) {
    console.warn("[RootLayout] Failed to load initialTournaments:", err);
  }


  return (
    // <html lang="en" data-theme="black">
    <html lang="en">
      <body className={inter.className}>
        <TournamentsProvider initialTournaments={initialTournaments}>
          <div className="flex flex-col justify-between h-screen">
            <Navbar />
            <main className="container mt-14 mx-auto max-w-4xl">
              {children}
              <Analytics />
            </main>
            <Footer />
          </div>
        </TournamentsProvider>
      </body>
    </html>
  );
}
