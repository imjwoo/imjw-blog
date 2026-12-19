import type { Metadata } from "next";
import { Studio } from "@/components/studio/studio";

export const metadata: Metadata = {
  title: "그림 작업실 | IMJW",
  robots: { index: false, follow: false },
};

export default function StudioPage() {
  return <Studio />;
}
