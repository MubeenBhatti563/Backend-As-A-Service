import type { Metadata } from "next";
import { HelpView } from "./HelpView";

export const metadata: Metadata = { title: "Help & Support" };

export default function HelpPage() {
  return <HelpView />;
}
