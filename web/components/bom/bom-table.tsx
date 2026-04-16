"use client";

import { useState } from "react";
import { Trash2, Minus, Plus } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableFooter,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { PriceDisplay } from "@/components/shared/price-display";
import type { BOMItem, VendorOption } from "@/lib/types";

interface BOMTableProps {
  items: BOMItem[];
  vendorOptions?: Record<string, VendorOption[]>;
  isLoading?: boolean;
  onUpdateItem?: (itemId: string, data: Partial<BOMItem>) => Promise<void>;
  onDeleteItem?: (itemId: string) => Promise<void>;
}

export function BOMTable({
  items,
  vendorOptions = {},
  isLoading,
  onUpdateItem,
  onDeleteItem,
}: BOMTableProps) {
  const [editingQuantity, setEditingQuantity] = useState<string | null>(null);
  const [tempQuantity, setTempQuantity] = useState<number>(1);

  const totalCost = items.reduce((sum, item) => {
    return sum + (item.unit_price || 0) * item.quantity;
  }, 0);

  const handleQuantityChange = async (itemId: string, newQuantity: number) => {
    if (newQuantity < 1) return;
    await onUpdateItem?.(itemId, { quantity: newQuantity });
    setEditingQuantity(null);
  };

  const handleVendorChange = async (itemId: string, vendor: string) => {
    const options = vendorOptions[itemId];
    const selected = options?.find((o) => o.vendor === vendor);
    await onUpdateItem?.(itemId, {
      selected_vendor: vendor,
      unit_price: selected?.price,
    });
  };

  if (isLoading) {
    return (
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Component</TableHead>
              <TableHead>Vendor</TableHead>
              <TableHead>Qty</TableHead>
              <TableHead>Unit Price</TableHead>
              <TableHead>Total</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: 3 }).map((_, i) => (
              <TableRow key={i}>
                <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                <TableCell><Skeleton className="h-8 w-32" /></TableCell>
                <TableCell><Skeleton className="h-8 w-20" /></TableCell>
                <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                <TableCell><Skeleton className="h-8 w-8" /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-lg border p-8 text-center">
        <p className="text-muted-foreground">
          No components in this project yet. Add components to start building
          your BOM.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Component</TableHead>
            <TableHead>Vendor</TableHead>
            <TableHead className="w-32">Quantity</TableHead>
            <TableHead className="text-right">Unit Price</TableHead>
            <TableHead className="text-right">Total</TableHead>
            <TableHead className="w-12"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => {
            const options = vendorOptions[item.id] || [];
            const lineTotal = (item.unit_price || 0) * item.quantity;

            return (
              <TableRow key={item.id}>
                <TableCell>
                  <div>
                    <p className="font-medium">{item.component_name}</p>
                    {item.notes && (
                      <p className="text-xs text-muted-foreground">{item.notes}</p>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  {options.length > 0 ? (
                    <Select
                      value={item.selected_vendor || ""}
                      onValueChange={(value) => handleVendorChange(item.id, value)}
                    >
                      <SelectTrigger className="w-40">
                        <SelectValue placeholder="Select vendor" />
                      </SelectTrigger>
                      <SelectContent>
                        {options.map((option) => (
                          <SelectItem key={option.vendor} value={option.vendor}>
                            <div className="flex items-center justify-between gap-2">
                              <span>{option.vendor}</span>
                              <span className="text-muted-foreground">
                                {option.price.toLocaleString()} UGX
                              </span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <span className="text-sm text-muted-foreground">
                      {item.selected_vendor || "No vendor data"}
                    </span>
                  )}
                </TableCell>
                <TableCell>
                  {editingQuantity === item.id ? (
                    <Input
                      type="number"
                      min={1}
                      value={tempQuantity}
                      onChange={(e) => setTempQuantity(parseInt(e.target.value) || 1)}
                      onBlur={() => handleQuantityChange(item.id, tempQuantity)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          handleQuantityChange(item.id, tempQuantity);
                        }
                      }}
                      className="w-20"
                      autoFocus
                    />
                  ) : (
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() =>
                          handleQuantityChange(item.id, item.quantity - 1)
                        }
                        disabled={item.quantity <= 1}
                      >
                        <Minus className="h-3 w-3" />
                      </Button>
                      <button
                        className="min-w-8 rounded px-2 py-1 text-center hover:bg-muted"
                        onClick={() => {
                          setTempQuantity(item.quantity);
                          setEditingQuantity(item.id);
                        }}
                      >
                        {item.quantity}
                      </button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() =>
                          handleQuantityChange(item.id, item.quantity + 1)
                        }
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                    </div>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  {item.unit_price ? (
                    <PriceDisplay amount={item.unit_price} size="sm" />
                  ) : (
                    <span className="text-muted-foreground">-</span>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <PriceDisplay amount={lineTotal} size="sm" />
                </TableCell>
                <TableCell>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive hover:text-destructive"
                    onClick={() => onDeleteItem?.(item.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={4} className="text-right font-medium">
              Total
            </TableCell>
            <TableCell className="text-right">
              <PriceDisplay amount={totalCost} size="lg" className="text-primary" />
            </TableCell>
            <TableCell></TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  );
}
