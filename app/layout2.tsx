// "use client";
// import Footer from "./Footer";
// import Navbar from "./Navbar";
// import MenueHeader from "./MenueHeader";
// import SettingsHeader from "./SettingsHeader";
// import Menue from "./Menue";
// import Settings from "./Settings";
// import "./globals.css";
// import "./layout.scss";
// import { Inter } from "next/font/google";
// import { TournamentsProvider } from "../context/TournamentsContext";
// import { Analytics } from "@vercel/analytics/react";
// import { useState } from "react";
// import { FaCog, FaBars } from "react-icons/fa";
// import { CgClose } from "react-icons/cg";

// const inter = Inter({ subsets: ["latin"] });

// // export const metadata = {
// //   title: "NV Chess",
// //   description:
// //     "Follow live chess events accessible for blind and visually impaired",
// // };

// export default function RootLayout({
//   children,
// }: {
//   children: React.ReactNode;
// }) {
//   const [leftOpen, setLeftOpen] = useState(true);
//   const [rightOpen, setRightOpen] = useState(false);

//   function toggleSidebar(event) {
//     const target = `${event.currentTarget.parentNode.id}`;
//     if (target === "left") {
//       setLeftOpen(!leftOpen);
//     } else if (target === "right") {
//       setRightOpen(!rightOpen);
//     }
//   }

//   return (
//     // <html lang="en" data-theme="black">
//     <html lang="en">
//       <head>
//         <title>NV Chess</title>
//         <meta
//           name="description"
//           content="Follow live chess events accessible for blind and visually impaired"
//         />
//       </head>
//       <body className={inter.className}>
//         <TournamentsProvider>
//           <div id="layout">
//             <div id="left" className={leftOpen ? "open" : "closed"}>
//               <div className="icon bg-neutral" onClick={toggleSidebar}>
//                 {leftOpen ? (
//                   <CgClose className="inline px-3 mb-4" />
//                 ) : (
//                   <FaBars className="inline px-3 mb-4" />
//                 )}
//               </div>
//               <div className={`sidebar ${leftOpen ? "open" : "closed"}`}>
//                 <div className="header">
//                   <MenueHeader />
//                 </div>
//                 <div className="content">
//                   <Menue />
//                 </div>
//               </div>
//             </div>

//             <div id="main">
//               <div className="header">
//                 <Navbar menueOpen={leftOpen} />
//               </div>

//               <main className="content">
//                 <div className="container mx-auto px-3 pb-12 max-w-6xl">
//                   {children}
//                   <Analytics />
//                 </div>
//               </main>
//             </div>

//             <div id="right" className={rightOpen ? "open" : "closed"}>
//               <div className="icon bg-neutral" onClick={toggleSidebar}>
//                 {rightOpen ? (
//                   <CgClose className="inline px-3 mb-4" />
//                 ) : (
//                   <FaCog className="inline px-3 mb-4" />
//                 )}
//               </div>
//               <div className={`sidebar ${rightOpen ? "open" : "closed"}`}>
//                 <div className="header">
//                   <SettingsHeader />
//                 </div>
//                 <div className="content">
//                   <Settings />
//                 </div>
//               </div>
//             </div>
//           </div>
//         </TournamentsProvider>
//       </body>
//     </html>
//   );
// }
