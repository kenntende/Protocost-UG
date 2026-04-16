"use client";

import { Package } from "lucide-react";
import { ComponentCard } from "./component-card";
import { EmptyState } from "@/components/shared/empty-state";
import { ComponentGridSkeleton } from "@/components/shared/loading-skeleton";
import type { ComponentWithPrices } from "@/lib/types";

interface ComponentGridProps {
  components: ComponentWithPrices[];
  isLoading?: boolean;
  onCompare?: (component: ComponentWithPrices) => void;
  onAddToBom?: (component: ComponentWithPrices) => void;
}

export function ComponentGrid({
  components,
  isLoading,
  onCompare,
  onAddToBom,
}: ComponentGridProps) {
  if (isLoading) {
    return <ComponentGridSkeleton count={6} />;
  }

  if (components.length === 0) {
    return (
      <EmptyState
        icon={Package}
        title="No components found"
        description="Try adjusting your search or filters to find what you&apos;re looking for."
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {components.map((component) => (
        <ComponentCard
          key={component.id}
          component={component}
          onCompare={onCompare}
          onAddToBom={onAddToBom}
        />
      ))}
    </div>
  );
}
