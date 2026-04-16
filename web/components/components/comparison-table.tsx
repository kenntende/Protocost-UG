"use client";

import { ExternalLink, Check, X, Plus, TrendingDown } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PriceDisplay } from "@/components/shared/price-display";
import { Skeleton } from "@/components/ui/skeleton";
import type { ComponentPrice } from "@/lib/types";
import { formatRelativeDate } from "@/lib/utils";

interface ComparisonTableProps {
  componentName: string;
  prices: ComponentPrice[];
  isLoading?: boolean;
  onAddToBom?: (vendor: string, price: number) => void;
}

export function ComparisonTable({
  componentName,
  prices,
  isLoading,
  onAddToBom,
}: ComparisonTableProps) {
  // Sort by price, lowest first
  const sortedPrices = [...prices].sort((a, b) => a.price - b.price);
  const lowestPrice = sortedPrices[0]?.price;

  if (isLoading) {
    return (
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Vendor</TableHead>
              <TableHead>Price</TableHead>
              <TableHead>Stock</TableHead>
              <TableHead>Updated</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: 4 }).map((_, i) => (
              <TableRow key={i}>
                <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                <TableCell><Skeleton className="h-8 w-24" /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  }

  if (prices.length === 0) {
    return (
      <div className="rounded-lg border p-8 text-center">
        <p className="text-muted-foreground">
          No price data available for this component.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <h2 className="text-xl font-semibold">{componentName}</h2>
        <Badge variant="secondary">{prices.length} vendors</Badge>
      </div>

      {/* Best Price Highlight */}
      {lowestPrice && (
        <div className="flex items-center gap-3 rounded-lg bg-success/10 p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-success/20">
            <TrendingDown className="h-5 w-5 text-success" />
          </div>
          <div>
            <p className="text-sm font-medium text-success">Best Price</p>
            <PriceDisplay amount={lowestPrice} size="lg" />
            <p className="text-sm text-muted-foreground">
              at {sortedPrices[0].vendor}
            </p>
          </div>
        </div>
      )}

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Vendor</TableHead>
              <TableHead>Price</TableHead>
              <TableHead>Stock</TableHead>
              <TableHead className="hidden sm:table-cell">Updated</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedPrices.map((price, index) => {
              const isLowest = price.price === lowestPrice;
              const savingsPercent =
                lowestPrice && !isLowest
                  ? Math.round(((price.price - lowestPrice) / lowestPrice) * 100)
                  : 0;

              return (
                <TableRow
                  key={`${price.vendor}-${price.component_id}`}
                  className={isLowest ? "bg-success/5" : undefined}
                >
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{price.vendor}</span>
                      {isLowest && (
                        <Badge variant="success" className="text-xs">
                          Best
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div>
                      <PriceDisplay
                        amount={price.price}
                        className={isLowest ? "text-success" : undefined}
                      />
                      {savingsPercent > 0 && (
                        <p className="text-xs text-muted-foreground">
                          +{savingsPercent}% more
                        </p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    {price.in_stock ? (
                      <div className="flex items-center gap-1 text-success">
                        <Check className="h-4 w-4" />
                        <span className="text-sm">In Stock</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 text-destructive">
                        <X className="h-4 w-4" />
                        <span className="text-sm">Out of Stock</span>
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="hidden text-sm text-muted-foreground sm:table-cell">
                    {formatRelativeDate(price.last_updated)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        asChild
                      >
                        <a
                          href={price.url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <ExternalLink className="h-4 w-4" />
                          <span className="sr-only">View on vendor site</span>
                        </a>
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => onAddToBom?.(price.vendor, price.price)}
                      >
                        <Plus className="mr-1 h-4 w-4" />
                        <span className="hidden sm:inline">Add to BOM</span>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
