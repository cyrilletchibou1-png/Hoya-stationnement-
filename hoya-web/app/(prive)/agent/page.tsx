import { redirect } from "next/navigation";
import VerifierPlaque from "@/components/VerifierPlaque";
import { getProfil } from "@/lib/session";

export default async function Page() {
  if ((await getProfil()).role !== "agent") redirect("/home/");
  return <VerifierPlaque />;
}
