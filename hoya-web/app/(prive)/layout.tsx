import Navbar from "@/components/Navbar";
import ScrollbarHoya from "@/components/ScrollbarHoya";
import { getProfil } from "@/lib/session";

export default async function LayoutPrive({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ScrollbarHoya />
      <Navbar profil={await getProfil()}>{children}</Navbar>
    </>
  );
}