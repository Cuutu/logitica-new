"use client";

import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAdminTheme, type AdminTheme } from "@/components/admin/admin-theme";
import { cn } from "@/lib/utils";

const options: { value: Exclude<AdminTheme, "system">; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Claro", icon: Sun },
  { value: "dark", label: "Oscuro", icon: Moon },
];

export function AdminThemeToggle({
  className,
  variant = "outline",
}: {
  className?: string;
  variant?: "outline" | "ghost";
}) {
  const { theme, resolved, setTheme } = useAdminTheme();
  const displayTheme = theme === "system" ? resolved : theme;
  const active = options.find((o) => o.value === displayTheme) ?? options[0]!;
  const Icon = active.icon;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant={variant}
            size="sm"
            className={cn("min-h-9 gap-1.5", className)}
            aria-label="Tema de interfaz"
          />
        }
      >
        <Icon className="size-4" />
        <span>{active.label}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {options.map(({ value, label, icon: OptionIcon }) => (
          <DropdownMenuItem
            key={value}
            onClick={() => setTheme(value)}
            className={cn(displayTheme === value && "bg-accent")}
          >
            <OptionIcon className="size-4" />
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
