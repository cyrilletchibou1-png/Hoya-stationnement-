"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ReactLenis, type LenisRef } from "lenis/react";
import "lenis/dist/lenis.css";
import { useEffect, useRef, useState } from "react";

gsap.registerPlugin(ScrollTrigger);

// Défilement fluide (Lenis), synchronisé avec les animations GSAP
export default function DefilementFluide({ children }: { children: React.ReactNode }) {
  const lenis = useRef<LenisRef>(null);
  const [actif, setActif] = useState(false);

  // Désactivé si l’appareil demande de réduire les animations
  useEffect(() => {
    setActif(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    if (!actif) return;
    const avancer = (secondes: number) => lenis.current?.lenis?.raf(secondes * 100);
    gsap.ticker.add(avancer);
    gsap.ticker.lagSmoothing(0);
    const id = requestAnimationFrame(() => lenis.current?.lenis?.on("scroll", ScrollTrigger.update));
    return () => {
      cancelAnimationFrame(id);
      gsap.ticker.remove(avancer);
    };
  }, [actif]);

  return (
    <>
      {actif && <ReactLenis root ref={lenis} options={{ autoRaf: false, allowNestedScroll: true }} />}
      {children}
    </>
  );
}