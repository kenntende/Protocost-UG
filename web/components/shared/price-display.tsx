import { cn, formatCurrency } from "@/lib/utils";

interface PriceDisplayProps {
  amount: number;
  currency?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
  showCurrency?: boolean;
}

export function PriceDisplay({
  amount,
  currency = "UGX",
  size = "md",
  className,
  showCurrency = true,
}: PriceDisplayProps) {
  const formatted = showCurrency
    ? formatCurrency(amount, currency)
    : amount.toLocaleString("en-UG");

  return (
    <span
      className={cn(
        "font-semibold tabular-nums",
        {
          "text-sm": size === "sm",
          "text-base": size === "md",
          "text-xl": size === "lg",
        },
        className
      )}
    >
      {formatted}
    </span>
  );
}
