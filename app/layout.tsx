import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Footer from "./components/Footer";
import HomeLoader from "./components/HomeLoader";
import Navbar from "./components/Navbar";
import PersistentFractal from "./components/PersistentFractal";
import ExperienceController from "./components/ExperienceController";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "RGB Design Studio",
  description: "RGB — a multidisciplinary design practice exploring material, computation, and space.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Navbar />
        <HomeLoader />
        <PersistentFractal />
        <ExperienceController>{children}</ExperienceController>
        <Footer />
      </body>
    </html>
  );
}
