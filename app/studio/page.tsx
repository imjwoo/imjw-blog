import type { Metadata } from "next";
import { Studio } from "@/components/studio/studio";

export const metadata: Metadata = {
  title: "그림 작업실 | IMJW",
  manifest: "/studio.webmanifest",
  appleWebApp: { capable: true, title: "IMJW 작업실", statusBarStyle: "default" },
  icons: { apple: "/icons/studio-180.png" },
  robots: { index: false, follow: false },
};

export default function StudioPage() {
  return <Studio />;
}
