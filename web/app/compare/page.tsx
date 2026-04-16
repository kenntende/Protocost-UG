"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { Search, Scale } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ComparisonTable } from "@/components/components/comparison-table";
import { EmptyState } from "@/components/shared/empty-state";
import { componentsApi } from "@/lib/api";
import type { CompareResponse } from "@/lib/types";

export default function ComparePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialComponent = searchParams.get("component") || "";

  const [searchQuery, setSearchQuery] = useState(initialComponent);
  const [componentName, setComponentName] = useState(initialComponent);

  // Fetch comparison data
  const { data, isLoading, error } = useSWR<CompareResponse>(
    componentName ? ["compare", componentName] : null,
    () => componentsApi.compare(componentName),
    {
      revalidateOnFocus: false,
    }
  );

  // Update URL when component changes
  useEffect(() => {
    if (componentName) {
      router.replace(`/compare?component=${encodeURIComponent(componentName)}`, {
        scroll: false,
      });
    }
  }, [componentName, router]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setComponentName(searchQuery.trim());
    }
  };

  const handleAddToBom = (vendor: string, price: number) => {
    // Navigate to projects with component info
    const params = new URLSearchParams({
      addComponent: componentName,
      vendor,
      price: price.toString(),
    });
    router.push(`/projects?${params}`);
  };

  return (
    <div className="container py-6 md:py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Compare Prices</h1>
        <p className="mt-2 text-muted-foreground">
          Search for a component and compare prices across multiple vendors in
          Uganda.
        </p>
      </div>

      {/* Search Form */}
      <form onSubmit={handleSearch} className="mb-8">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Enter component name (e.g., Arduino Uno, ESP32, 10K Resistor)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Button type="submit" disabled={!searchQuery.trim()}>
            Compare
          </Button>
        </div>
      </form>

      {/* Results */}
      {!componentName ? (
        <EmptyState
          icon={Scale}
          title="Start comparing prices"
          description="Enter a component name above to see prices from different vendors side by side."
        />
      ) : error ? (
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-6 text-center">
          <p className="text-destructive">
            Failed to load comparison data. Please try again.
          </p>
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => setComponentName(componentName)}
          >
            Retry
          </Button>
        </div>
      ) : (
        <ComparisonTable
          componentName={data?.component_name || componentName}
          prices={data?.prices || []}
          isLoading={isLoading}
          onAddToBom={handleAddToBom}
        />
      )}

      {/* Popular Comparisons */}
      {!componentName && (
        <div className="mt-12">
          <h2 className="mb-4 text-lg font-semibold">Popular Components</h2>
          <div className="flex flex-wrap gap-2">
            {[
              "Arduino Uno",
              "ESP32",
              "Raspberry Pi 4",
              "10K Resistor",
              "16x2 LCD",
              "DHT22 Sensor",
              "L298N Motor Driver",
              "HC-SR04 Ultrasonic",
            ].map((name) => (
              <Button
                key={name}
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchQuery(name);
                  setComponentName(name);
                }}
              >
                {name}
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
