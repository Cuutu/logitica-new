import Link from "next/link";
import type { RankingRow } from "@/lib/informes/types";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function InformesRankingTable({
  rows,
  linkPrefix,
  emptyLabel,
}: {
  rows: RankingRow[];
  linkPrefix?: string;
  emptyLabel: string;
}) {
  if (!rows.length) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        {emptyLabel}
      </p>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Nombre</TableHead>
          <TableHead className="text-right">Entregados</TableHead>
          <TableHead className="text-right">Fallidos</TableHead>
          <TableHead className="text-right">Tasa</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.id}>
            <TableCell className="font-medium">
              {linkPrefix ? (
                <Link
                  href={`${linkPrefix}/${row.id}`}
                  className="hover:text-primary hover:underline"
                >
                  {row.nombre}
                </Link>
              ) : (
                row.nombre
              )}
            </TableCell>
            <TableCell className="text-right tabular-nums text-emerald-700">
              {row.entregados}
            </TableCell>
            <TableCell className="text-right tabular-nums text-red-600">
              {row.fallidos}
            </TableCell>
            <TableCell className="text-right tabular-nums">{row.tasa}%</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
