"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import {
  Search,
  Scale,
  FolderKanban,
  Package,
  Store,
  ArrowRight,
  TrendingDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ComponentGrid } from "@/components/components/component-grid";
import { StatCardSkeleton } from "@/components/shared/loading-skeleton";
import { componentsApi, projectsApi } from "@/lib/api";
import type { ComponentWithPrices, BOMProject } from "@/lib/types";

export default function DashboardPage() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");

  // Fetch components and projects
  const { data: components, isLoading: componentsLoading } = useSWR<ComponentWithPrices[]>(
    "components",
    () => componentsApi.list()
  );

  const { data: projects, isLoading: projectsLoading } = useSWR<BOMProject[]>(
    "projects",
    () => projectsApi.list()
  );

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/components?search=${encodeURIComponent(searchQuery)}`);
    }
  };

  const handleCompare = (component: ComponentWithPrices) => {
    router.push(`/compare?component=${encodeURIComponent(component.name)}`);
  };

  const handleAddToBom = (component: ComponentWithPrices) => {
    router.push(`/projects?add=${encodeURIComponent(component.id)}`);
  };

  // Calculate stats
  const totalComponents = components?.length ?? 0;
  const uniqueVendors = components
    ? new Set(components.flatMap((c) => c.prices.map((p) => p.vendor))).size
    : 0;
  const totalProjects = projects?.length ?? 0;

  return (
    <div className="container py-6 md:py-10">
      {/* Hero Section */}
      <section className="mb-10 text-center">
        <h1 className="text-balance text-3xl font-bold tracking-tight md:text-4xl lg:text-5xl">
          Find the Best Prices for
          <span className="text-primary"> Electronic Components</span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-pretty text-muted-foreground md:text-lg">
          Compare prices across Uganda&apos;s top electronics vendors. Build your Bill
          of Materials and save on your next hardware project.
        </p>

        {/* Search Bar */}
        <form
          onSubmit={handleSearch}
          className="mx-auto mt-8 flex max-w-xl gap-2"
        >
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search components (e.g., Arduino Uno, ESP32, resistor)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Button type="submit">Search</Button>
        </form>
      </section>

      {/* Stats */}
      <section className="mb-10 grid grid-cols-2 gap-4 md:grid-cols-4">
        {componentsLoading || projectsLoading ? (
          <>
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </>
        ) : (
          <>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Components</CardTitle>
                <Package className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{totalComponents}</div>
                <p className="text-xs text-muted-foreground">
                  Items in catalog
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Vendors</CardTitle>
                <Store className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{uniqueVendors}</div>
                <p className="text-xs text-muted-foreground">
                  Price sources
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Projects</CardTitle>
                <FolderKanban className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{totalProjects}</div>
                <p className="text-xs text-muted-foreground">
                  Your BOMs
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Savings</CardTitle>
                <TrendingDown className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">Compare</div>
                <p className="text-xs text-muted-foreground">
                  To find best prices
                </p>
              </CardContent>
            </Card>
          </>
        )}
      </section>

      {/* Quick Actions */}
      <section className="mb-10 grid gap-4 md:grid-cols-3">
        <Card className="transition-shadow hover:shadow-md">
          <CardHeader>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Search className="h-5 w-5 text-primary" />
            </div>
            <CardTitle className="mt-4">Browse Components</CardTitle>
            <CardDescription>
              Search our catalog of electronic components with filters by
              category and vendor.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" className="w-full">
              <Link href="/components">
                Browse Catalog
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="transition-shadow hover:shadow-md">
          <CardHeader>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Scale className="h-5 w-5 text-primary" />
            </div>
            <CardTitle className="mt-4">Compare Prices</CardTitle>
            <CardDescription>
              See prices from different vendors side-by-side and find the best
              deal.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" className="w-full">
              <Link href="/compare">
                Compare Now
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="transition-shadow hover:shadow-md">
          <CardHeader>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <FolderKanban className="h-5 w-5 text-primary" />
            </div>
            <CardTitle className="mt-4">Build Your BOM</CardTitle>
            <CardDescription>
              Create and manage Bill of Materials for your hardware projects.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" className="w-full">
              <Link href="/projects">
                My Projects
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </section>

      {/* Recent Components */}
      <section>
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">
              Recent Components
            </h2>
            <p className="text-muted-foreground">
              Browse the latest additions to our catalog
            </p>
          </div>
          <Button asChild variant="ghost">
            <Link href="/components">
              View All
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>

        <ComponentGrid
          components={components?.slice(0, 6) ?? []}
          isLoading={componentsLoading}
          onCompare={handleCompare}
          onAddToBom={handleAddToBom}
        />
      </section>
    </div>
  );
}
