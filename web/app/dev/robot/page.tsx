import { notFound } from "next/navigation";
import { Simulator } from "@/app/dev/robot/Simulator";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Robot simulator",
  robots: { index: false, follow: false },
};

export default function DevRobotPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Simulator />;
}
