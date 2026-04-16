"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import useSWR, { mutate } from "swr";
import { ArrowLeft, Plus, Edit, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { BOMTable } from "@/components/bom/bom-table";
import { AddItemDialog } from "@/components/bom/add-item-dialog";
import { ExportMenu } from "@/components/bom/export-menu";
import { CreateProjectDialog } from "@/components/bom/create-project-dialog";
import { PriceDisplay } from "@/components/shared/price-display";
import { projectsApi } from "@/lib/api";
import { formatRelativeDate } from "@/lib/utils";
import type { BOMProjectWithItems, BOMItem, VendorOption } from "@/lib/types";

export default function ProjectDetailPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params.id as string;

  const [isAddItemOpen, setIsAddItemOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);

  // Fetch project with items
  const { data: project, isLoading } = useSWR<BOMProjectWithItems>(
    ["project", projectId],
    () => projectsApi.get(projectId)
  );

  // Fetch vendor options for BOM items
  const { data: vendorOptions } = useSWR<Record<string, VendorOption[]>>(
    project && project.items.length > 0
      ? ["vendor-options", projectId]
      : null,
    () => projectsApi.getVendorOptions(projectId)
  );

  const handleAddItem = async (data: {
    component_id: string;
    component_name: string;
    quantity: number;
    selected_vendor?: string;
    unit_price?: number;
  }) => {
    await projectsApi.addItem(projectId, data);
    mutate(["project", projectId]);
    mutate(["vendor-options", projectId]);
  };

  const handleUpdateItem = async (itemId: string, data: Partial<BOMItem>) => {
    await projectsApi.updateItem(projectId, itemId, data);
    mutate(["project", projectId]);
  };

  const handleDeleteItem = async (itemId: string) => {
    if (confirm("Remove this component from the project?")) {
      await projectsApi.deleteItem(projectId, itemId);
      mutate(["project", projectId]);
    }
  };

  const handleEditProject = async (data: {
    name: string;
    description?: string;
  }) => {
    await projectsApi.update(projectId, data);
    mutate(["project", projectId]);
    mutate("projects");
  };

  if (isLoading) {
    return (
      <div className="container py-6 md:py-10">
        <div className="mb-6">
          <Skeleton className="h-4 w-24" />
        </div>
        <div className="mb-8">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="mt-2 h-5 w-96" />
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="container py-6 md:py-10">
        <div className="text-center">
          <h1 className="text-2xl font-bold">Project not found</h1>
          <p className="mt-2 text-muted-foreground">
            This project may have been deleted or doesn&apos;t exist.
          </p>
          <Button asChild className="mt-4">
            <Link href="/projects">Back to Projects</Link>
          </Button>
        </div>
      </div>
    );
  }

  const totalCost = project.items.reduce(
    (sum, item) => sum + (item.unit_price || 0) * item.quantity,
    0
  );
  const totalQuantity = project.items.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  return (
    <div className="container py-6 md:py-10">
      {/* Back Link */}
      <Link
        href="/projects"
        className="mb-6 inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="mr-2 h-4 w-4" />
        Back to Projects
      </Link>

      {/* Project Header */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">{project.name}</h1>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsEditOpen(true)}
            >
              <Edit className="h-4 w-4" />
            </Button>
          </div>
          {project.description && (
            <p className="mt-2 text-muted-foreground">{project.description}</p>
          )}
          <p className="mt-2 text-sm text-muted-foreground">
            Last updated {formatRelativeDate(project.updated_at)}
          </p>
        </div>
        <div className="flex gap-2">
          <ExportMenu project={project} items={project.items} />
          <Button onClick={() => setIsAddItemOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Component
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Cost
            </CardTitle>
          </CardHeader>
          <CardContent>
            <PriceDisplay amount={totalCost} size="lg" className="text-primary" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Line Items
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Package className="h-5 w-5 text-muted-foreground" />
              <span className="text-2xl font-bold">{project.items.length}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Components
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Badge variant="secondary">{totalQuantity} units</Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* BOM Table */}
      <BOMTable
        items={project.items}
        vendorOptions={vendorOptions}
        onUpdateItem={handleUpdateItem}
        onDeleteItem={handleDeleteItem}
      />

      {/* Dialogs */}
      <AddItemDialog
        open={isAddItemOpen}
        onOpenChange={setIsAddItemOpen}
        onAddItem={handleAddItem}
      />

      <CreateProjectDialog
        open={isEditOpen}
        onOpenChange={setIsEditOpen}
        onSubmit={handleEditProject}
        editProject={project}
      />
    </div>
  );
}
