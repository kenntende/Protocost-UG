"use client";

import Image from "next/image";
import Link from "next/link";
import { Scale, Plus, ExternalLink } from "lucide-react";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PriceDisplay } from "@/components/shared/price-display";
import type { ComponentWithPrices } from "@/lib/types";

interface ComponentCardProps {
  component: ComponentWithPrices;
  onCompare?: (component: ComponentWithPrices) => void;
  onAddToBom?: (component: ComponentWithPrices) => void;
}

export function ComponentCard({
  component,
  onCompare,
  onAddToBom,
}: ComponentCardProps) {
  const lowestPrice = component.lowest_price ?? 
    (component.prices.length > 0
      ? Math.min(...component.prices.map((p) => p.price))
      : null);

  const vendorCount = component.prices.length;
  const inStock = component.prices.some((p) => p.in_stock);

  return (
    <Card className="flex flex-col overflow-hidden transition-shadow hover:shadow-md">
      <CardHeader className="p-0">
        <div className="relative aspect-square bg-muted">
          {component.image_url ? (
            <Image
              src={component.image_url}
              alt={component.name}
              fill
              className="object-contain p-4"
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            />
          ) : (
            <div className="flex h-full items-center justify-center">
              <span className="text-4xl text-muted-foreground/50">IC</span>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent className="flex-1 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-semibold leading-tight" title={component.name}>
              {component.name}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {component.category}
            </p>
          </div>
          {inStock ? (
            <Badge variant="success" className="shrink-0">In Stock</Badge>
          ) : (
            <Badge variant="secondary" className="shrink-0">Check Stock</Badge>
          )}
        </div>
        
        <div className="mt-3">
          {lowestPrice !== null ? (
            <div>
              <span className="text-xs text-muted-foreground">From </span>
              <PriceDisplay amount={lowestPrice} size="lg" className="text-primary" />
            </div>
          ) : (
            <span className="text-sm text-muted-foreground">Price not available</span>
          )}
          {vendorCount > 0 && (
            <p className="mt-1 text-xs text-muted-foreground">
              {vendorCount} vendor{vendorCount !== 1 ? "s" : ""}
            </p>
          )}
        </div>
      </CardContent>
      <CardFooter className="gap-2 border-t p-3">
        <Button
          variant="outline"
          size="sm"
          className="flex-1"
          onClick={() => onCompare?.(component)}
        >
          <Scale className="mr-1 h-4 w-4" />
          Compare
        </Button>
        <Button
          size="sm"
          className="flex-1"
          onClick={() => onAddToBom?.(component)}
        >
          <Plus className="mr-1 h-4 w-4" />
          Add to BOM
        </Button>
      </CardFooter>
    </Card>
  );
}
