"use client";

import type { ReactNode } from "react";
import {
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export const formFieldLabelClass =
  "text-xs font-semibold uppercase tracking-wide text-muted-foreground";

export function FormFieldLabel({
  className,
  ...props
}: React.ComponentProps<typeof Label>) {
  return <Label className={cn(formFieldLabelClass, className)} {...props} />;
}

type FormDialogContentProps = {
  icon: ReactNode;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
  showCloseButton?: boolean;
  tone?: "default" | "destructive";
};

const toneStyles = {
  default: {
    header:
      "border-b bg-gradient-to-br from-primary/12 via-primary/5 to-transparent",
    icon: "bg-primary text-primary-foreground shadow-lg shadow-primary/25",
  },
  destructive: {
    header:
      "border-b border-destructive/15 bg-gradient-to-br from-destructive/12 via-destructive/5 to-transparent",
    icon: "bg-destructive text-white shadow-lg shadow-destructive/25",
  },
} as const;

/** Contenido de modal admin — header con ícono + gradiente tukit. */
export function FormDialogContent({
  icon,
  title,
  description,
  children,
  className,
  showCloseButton = false,
  tone = "default",
}: FormDialogContentProps) {
  const styles = toneStyles[tone];

  return (
    <DialogContent
      className={cn("gap-0 overflow-hidden p-0 sm:max-w-md", className)}
      showCloseButton={showCloseButton}
    >
      <div className={cn("px-6 pb-5 pt-6", styles.header)}>
        <DialogHeader className="gap-3 text-left">
          <div className="flex items-start gap-3">
            <div
              className={cn(
                "flex size-11 shrink-0 items-center justify-center rounded-xl [&_svg]:size-5",
                styles.icon,
              )}
            >
              {icon}
            </div>
            <div className="min-w-0 space-y-1">
              <DialogTitle className="text-xl font-semibold tracking-tight">
                {title}
              </DialogTitle>
              {description ? (
                <DialogDescription className="text-sm leading-relaxed">
                  {description}
                </DialogDescription>
              ) : null}
            </div>
          </div>
        </DialogHeader>
      </div>
      {children}
    </DialogContent>
  );
}

export function FormDialogBody({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "max-h-[min(70vh,640px)] space-y-5 overflow-y-auto px-6 py-5",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function FormDialogActions({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <DialogFooter
      className={cn(
        "mt-0 gap-2 border-t bg-muted/20 px-6 py-4 sm:justify-end",
        className,
      )}
    >
      {children}
    </DialogFooter>
  );
}
