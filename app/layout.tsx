import Footer from "./Footer";
import Navbar from "./Navbar";
import "./globals.css";
import { Inter } from "next/font/google";
import { TournamentsProvider } from "../context/TournamentsContext";
import { Analytics } from "@vercel/analytics/react";


const inter = Inter({ subsets: ["latin"] });

export const metadata = {
  title: "NVChess",
  robots: {index:false,follow:false},
  description:
    "Follow live chess events accessible for blind and visually impaired",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {


  return (
    // <html lang="en" data-theme="black">
    <html lang="en">
      <body className={inter.className}>
        <TournamentsProvider>
          <div className="nv-app-shell">
            <Navbar />
            <main id="main-content" className="nv-main" tabIndex={-1}>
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
