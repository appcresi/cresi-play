import type { Metadata } from "next";
import ReelsClient from "./components/ReelsClient";

export const metadata: Metadata = {
  title: "ESI | Reels | CrESI",
  description:
    "Videos cortos de un minuto sobre Educación Sexual Integral: prevención, cuidado y derechos, para mirar en clase o en casa.",
  alternates: {
    canonical: "https://jugar.cresi.com.ar/reels",
  },
};

export default function ReelsPage(): JSX.Element {
  return <ReelsClient />;
}
