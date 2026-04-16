"use client";

import { useState } from "react";
import useSWR from "swr";
import { Search, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PriceDisplay } from "@/components/shared/price-display";
import { componentsApi } from "@/lib/api";
import type { ComponentWithPrices } from "@/lib/types";

interface AddItemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAddItem: (data: {
    component_id: string;
    component_name: string;
    quantity: number;
    selected_vendor?: string;
    unit_price?: number;
  }) => Promise<void>;
}

export function AddItemDialog({
  open,
  onOpenChange,
  onAddItem,
}: AddItemDialogProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedComponent, setSelectedComponent] = useState<ComponentWithPrices | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch components for search
  const { data: components, isLoading } = useSWR<ComponentWithPrices[]>(
    open ? ["components-search", searchQuery] : null,
    () => componentsApi.list({ search: searchQuery || undefined }),
    {
      dedupingInterval: 500,
    }
  );

  const handleSelectComponent = (component: ComponentWithPrices) => {
    setSelectedComponent(component);
  };

  const handleSubmit = async () => {
    if (!selectedComponent) return;

    setIsSubmitting(true);
    try {
      // Find the lowest price vendor
      const lowestPriceOption = selectedComponent.prices.sort(
        (a, b) => a.price - b.price
      )[0];

      await onAddItem({
        component_id: selectedComponent.id,
        component_name: selectedComponent.name,
        quantity,
        selected_vendor: lowestPriceOption?.vendor,
        unit_price: lowestPriceOption?.price,
      });

      // Reset state
      setSearchQuery("");
      setSelectedComponent(null);
      setQuantity(1);
      onOpenChange(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setSearchQuery("");
    setSelectedComponent(null);
    setQuantity(1);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Add Component to BOM</DialogTitle>
          <DialogDescription>
            Search for a component and add it to your project.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search components..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>

          {/* Component List */}
          {!selectedComponent && (
            <div className="max-h-64 space-y-2 overflow-y-auto">
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : components && components.length > 0 ? (
                components.slice(0, 10).map((component) => {
                  const lowestPrice =
                    component.lowest_price ??
                    (component.prices.length > 0
                      ? Math.min(...component.prices.map((p) => p.price))
                      : null);

                  return (
                    <Card
                      key={component.id}
                      className="cursor-pointer transition-colors hover:bg-muted"
                      onClick={() => handleSelectComponent(component)}
                    >
                      <CardContent className="flex items-center justify-between p-3">
                        <div>
                          <p className="font-medium">{component.name}</p>
                          <p className="text-sm text-muted-foreground">
                            {component.category}
                          </p>
                        </div>
                        <div className="text-right">
                          {lowestPrice !== null ? (
                            <PriceDisplay amount={lowestPrice} size="sm" />
                          ) : (
                            <span className="text-sm text-muted-foreground">
                              No price
                            </span>
                          )}
                          <p className="text-xs text-muted-foreground">
                            {component.prices.length} vendor
                            {component.prices.length !== 1 ? "s" : ""}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })
              ) : searchQuery ? (
                <p className="py-8 text-center text-muted-foreground">
                  No components found for &quot;{searchQuery}&quot;
                </p>
              ) : (
                <p className="py-8 text-center text-muted-foreground">
                  Start typing to search components
                </p>
              )}
            </div>
          )}

          {/* Selected Component */}
          {selectedComponent && (
            <div className="space-y-4">
              <Card className="bg-primary/5">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-semibold">{selectedComponent.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {selectedComponent.category}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {selectedComponent.prices.map((price) => (
                          <Badge key={price.vendor} variant="secondary">
                            {price.vendor}: {price.price.toLocaleString()} UGX
                          </Badge>
                        ))}
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedComponent(null)}
                    >
                      Change
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <div className="flex items-center gap-4">
                <label htmlFor="quantity" className="text-sm font-medium">
                  Quantity
                </label>
                <Input
                  id="quantity"
                  type="number"
                  min={1}
                  value={quantity}
                  onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
                  className="w-24"
                />
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!selectedComponent || isSubmitting}
          >
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Add to BOM
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
