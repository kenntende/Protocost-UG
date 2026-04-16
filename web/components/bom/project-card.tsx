"use client";

import Link from "next/link";
import { MoreHorizontal, Trash2, Edit, Package } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PriceDisplay } from "@/components/shared/price-display";
import { formatRelativeDate } from "@/lib/utils";
import type { BOMProject } from "@/lib/types";

interface ProjectCardProps {
  project: BOMProject;
  itemCount?: number;
  totalCost?: number;
  onDelete?: (id: string) => void;
  onEdit?: (project: BOMProject) => void;
}

export function ProjectCard({
  project,
  itemCount = 0,
  totalCost = 0,
  onDelete,
  onEdit,
}: ProjectCardProps) {
  return (
    <Card className="transition-shadow hover:shadow-md">
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <div className="min-w-0 flex-1">
            <Link href={`/projects/${project.id}`}>
              <CardTitle className="truncate hover:text-primary">
                {project.name}
              </CardTitle>
            </Link>
            {project.description && (
              <CardDescription className="mt-1 line-clamp-2">
                {project.description}
              </CardDescription>
            )}
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="shrink-0">
                <MoreHorizontal className="h-4 w-4" />
                <span className="sr-only">Project options</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onEdit?.(project)}>
                <Edit className="mr-2 h-4 w-4" />
                Edit
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive"
                onClick={() => onDelete?.(project.id)}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-1 text-muted-foreground">
            <Package className="h-4 w-4" />
            <span>
              {itemCount} item{itemCount !== 1 ? "s" : ""}
            </span>
          </div>
          <PriceDisplay amount={totalCost} size="sm" />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Updated {formatRelativeDate(project.updated_at)}
        </p>
      </CardContent>
    </Card>
  );
}
