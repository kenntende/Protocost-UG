"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { SearchFilters } from "@/components/components/search-filters";
import { ComponentGrid } from "@/components/components/component-grid";
import { componentsApi } from "@/lib/api";
import type { ComponentFilters, ComponentWithPrices } from "@/lib/types";

export default function ComponentsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Initialize filters from URL
  const [filters, setFilters] = useState<ComponentFilters>(() => {
    const search = searchParams.get("search") || undefined;
    const category = searchParams.get("category") || undefined;
    const vendorsParam = searchParams.get("vendors");
    const vendors = vendorsParam ? vendorsParam.split(",") : undefined;

    return { search, category, vendors };
  });

  // Fetch components with filters
  const { data: components, isLoading } = useSWR<ComponentWithPrices[]>(
    ["components", filters],
    () => componentsApi.list(filters),
    {
      keepPreviousData: true,
    }
  );

  // Extract unique categories and vendors from data
  const categories = components
    ? [...new Set(components.map((c) => c.category))].filter(Boolean).sort()
    : [];

  const vendors = components
    ? [...new Set(components.flatMap((c) => c.prices.map((p) => p.vendor)))].sort()
    : [];

  // Update URL when filters change
  useEffect(() => {
    const params = new URLSearchParams();
    if (filters.search) params.set("search", filters.search);
    if (filters.category) params.set("category", filters.category);
    if (filters.vendors?.length) params.set("vendors", filters.vendors.join(","));

    const queryString = params.toString();
    const newUrl = queryString ? `/components?${queryString}` : "/components";
    router.replace(newUrl, { scroll: false });
  }, [filters, router]);

  const handleCompare = (component: ComponentWithPrices) => {
    router.push(`/compare?component=${encodeURIComponent(component.name)}`);
  };

  const handleAddToBom = (component: ComponentWithPrices) => {
    router.push(`/projects?add=${encodeURIComponent(component.id)}`);
  };

  return (
    <div className="container py-6 md:py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Component Catalog</h1>
        <p className="mt-2 text-muted-foreground">
          Browse and search our collection of electronic components from
          multiple vendors across Uganda.
        </p>
      </div>

      <div className="space-y-6">
        <SearchFilters
          filters={filters}
          onFiltersChange={setFilters}
          categories={categories}
          vendors={vendors}
        />

        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            {isLoading
              ? "Loading..."
              : `${components?.length ?? 0} component${
                  components?.length !== 1 ? "s" : ""
                } found`}
          </p>
        </div>

        <ComponentGrid
          components={components ?? []}
          isLoading={isLoading}
          onCompare={handleCompare}
          onAddToBom={handleAddToBom}
        />
      </div>
    </div>
  );
}
