"use client";

import { useState } from "react";
import useSWR, { mutate } from "swr";
import { Plus, FolderKanban } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProjectCard } from "@/components/bom/project-card";
import { CreateProjectDialog } from "@/components/bom/create-project-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { ProjectCardSkeleton } from "@/components/shared/loading-skeleton";
import { projectsApi } from "@/lib/api";
import type { BOMProject } from "@/lib/types";

export default function ProjectsPage() {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editProject, setEditProject] = useState<BOMProject | null>(null);

  // Fetch projects
  const { data: projects, isLoading } = useSWR<BOMProject[]>(
    "projects",
    () => projectsApi.list()
  );

  const handleCreateProject = async (data: {
    name: string;
    description?: string;
  }) => {
    if (editProject) {
      await projectsApi.update(editProject.id, data);
    } else {
      await projectsApi.create(data);
    }
    mutate("projects");
    setEditProject(null);
  };

  const handleDeleteProject = async (id: string) => {
    if (confirm("Are you sure you want to delete this project?")) {
      await projectsApi.delete(id);
      mutate("projects");
    }
  };

  const handleEditProject = (project: BOMProject) => {
    setEditProject(project);
    setIsCreateOpen(true);
  };

  return (
    <div className="container py-6 md:py-10">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Projects</h1>
          <p className="mt-2 text-muted-foreground">
            Manage your Bill of Materials projects and track component costs.
          </p>
        </div>
        <Button onClick={() => setIsCreateOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          New Project
        </Button>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <ProjectCardSkeleton key={i} />
          ))}
        </div>
      ) : projects && projects.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              onDelete={handleDeleteProject}
              onEdit={handleEditProject}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={FolderKanban}
          title="No projects yet"
          description="Create your first Bill of Materials project to start tracking components and costs."
          action={
            <Button onClick={() => setIsCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Create Project
            </Button>
          }
        />
      )}

      <CreateProjectDialog
        open={isCreateOpen}
        onOpenChange={(open) => {
          setIsCreateOpen(open);
          if (!open) setEditProject(null);
        }}
        onSubmit={handleCreateProject}
        editProject={editProject}
      />
    </div>
  );
}
