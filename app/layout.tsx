import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import Footer from "./components/Footer";
import HomeLoader from "./components/HomeLoader";
import Navbar from "./components/Navbar";
import PersistentFractal from "./components/PersistentFractal";
import ExperienceController from "./components/ExperienceController";

const ranade = localFont({
  src: [
    { path: "./fonts/Ranade-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/Ranade-Medium.woff2", weight: "500", style: "normal" },
    { path: "./fonts/Ranade-Bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-ranade",
  display: "swap",
});

export const metadata: Metadata = {
  title: "RGB Design Studio",
  description: "RGB — a multidisciplinary design practice exploring material, computation, and space.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${ranade.variable} ${ranade.className} h-full antialiased`}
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
