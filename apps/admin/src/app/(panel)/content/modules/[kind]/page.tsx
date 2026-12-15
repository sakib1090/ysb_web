"use client";
import { notFound, useParams } from "next/navigation";
import { ModuleScreen, type ModuleKind } from "@/components/cms/modules";

const KINDS: ModuleKind[] = ["programmes", "faqs", "testimonials", "partners", "team"];

export default function Page() {
  const { kind } = useParams<{ kind: string }>();
  if (!KINDS.includes(kind as ModuleKind)) notFound();
  return <ModuleScreen key={kind} kind={kind as ModuleKind} />;
}
