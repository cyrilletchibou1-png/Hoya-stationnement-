"use client";
import { useEffect } from "react";
import { initHoyaScrollbar } from "@/lib/scrollbar";

export default function ScrollbarHoya() {
  useEffect(() => initHoyaScrollbar(), []);
  return null;
}