"use client";

import { useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import type { ComponentFilters } from "@/lib/types";

interface SearchFiltersProps {
  filters: ComponentFilters;
  onFiltersChange: (filters: ComponentFilters) => void;
  categories: string[];
  vendors: string[];
}

const CATEGORIES = [
  "Microcontrollers",
  "Sensors",
  "Displays",
  "Power",
  "Connectors",
  "Passive Components",
  "Communication",
  "Motors",
  "LEDs",
  "Tools",
];

const VENDORS = [
  "ElectroMart UG",
  "TechParts Kampala",
  "Maker Hub",
  "Arduino Store UG",
  "Component World",
];

export function SearchFilters({
  filters,
  onFiltersChange,
  categories = CATEGORIES,
  vendors = VENDORS,
}: SearchFiltersProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState(filters.search || "");

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onFiltersChange({ ...filters, search: localSearch });
  };

  const handleCategoryChange = (value: string) => {
    onFiltersChange({
      ...filters,
      category: value === "all" ? undefined : value,
    });
  };

  const handleVendorToggle = (vendor: string) => {
    const currentVendors = filters.vendors || [];
    const newVendors = currentVendors.includes(vendor)
      ? currentVendors.filter((v) => v !== vendor)
      : [...currentVendors, vendor];
    onFiltersChange({
      ...filters,
      vendors: newVendors.length > 0 ? newVendors : undefined,
    });
  };

  const clearFilters = () => {
    setLocalSearch("");
    onFiltersChange({});
  };

  const activeFilterCount =
    (filters.search ? 1 : 0) +
    (filters.category ? 1 : 0) +
    (filters.vendors?.length || 0);

  return (
    <div className="space-y-4">
      {/* Search Bar */}
      <form onSubmit={handleSearchSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search components..."
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <Button type="submit">Search</Button>

        {/* Mobile Filters Button */}
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" className="md:hidden">
              <SlidersHorizontal className="h-4 w-4" />
              {activeFilterCount > 0 && (
                <Badge variant="secondary" className="ml-2">
                  {activeFilterCount}
                </Badge>
              )}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Filters</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div>
                <label className="text-sm font-medium">Category</label>
                <Select
                  value={filters.category || "all"}
                  onValueChange={handleCategoryChange}
                >
                  <SelectTrigger className="mt-2">
                    <SelectValue placeholder="All Categories" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {categories.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium">Vendors</label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {vendors.map((vendor) => (
                    <Badge
                      key={vendor}
                      variant={
                        filters.vendors?.includes(vendor)
                          ? "default"
                          : "outline"
                      }
                      className="cursor-pointer"
                      onClick={() => handleVendorToggle(vendor)}
                    >
                      {vendor}
                    </Badge>
                  ))}
                </div>
              </div>
              <Button
                variant="outline"
                className="w-full"
                onClick={clearFilters}
              >
                Clear All Filters
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </form>

      {/* Desktop Filters */}
      <div className="hidden items-center gap-4 md:flex">
        <Select
          value={filters.category || "all"}
          onValueChange={handleCategoryChange}
        >
          <SelectTrigger className="w-48">
            <SelectValue placeholder="All Categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categories.map((cat) => (
              <SelectItem key={cat} value={cat}>
                {cat}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex flex-wrap gap-2">
          {vendors.map((vendor) => (
            <Badge
              key={vendor}
              variant={filters.vendors?.includes(vendor) ? "default" : "outline"}
              className="cursor-pointer transition-colors"
              onClick={() => handleVendorToggle(vendor)}
            >
              {vendor}
            </Badge>
          ))}
        </div>

        {activeFilterCount > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={clearFilters}
            className="text-muted-foreground"
          >
            <X className="mr-1 h-4 w-4" />
            Clear
          </Button>
        )}
      </div>

      {/* Active Filters Display */}
      {activeFilterCount > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>Active filters:</span>
          {filters.search && (
            <Badge variant="secondary">
              Search: {filters.search}
              <button
                onClick={() => {
                  setLocalSearch("");
                  onFiltersChange({ ...filters, search: undefined });
                }}
                className="ml-1"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}
          {filters.category && (
            <Badge variant="secondary">
              {filters.category}
              <button
                onClick={() =>
                  onFiltersChange({ ...filters, category: undefined })
                }
                className="ml-1"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}
          {filters.vendors?.map((vendor) => (
            <Badge key={vendor} variant="secondary">
              {vendor}
              <button onClick={() => handleVendorToggle(vendor)} className="ml-1">
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
