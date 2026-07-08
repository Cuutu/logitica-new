import Link from "next/link";
import { Download } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function LiquidacionPdfLink({ id }: { id: string }) {
  return (
    <Link
      href={`/api/cliente/liquidaciones/${id}/pdf`}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "h-8 gap-1")}
    >
      <Download className="size-3.5" />
      PDF
    </Link>
  );
}
