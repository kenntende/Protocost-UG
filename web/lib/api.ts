import type {
  Component,
  ComponentWithPrices,
  BOMProject,
  BOMItem,
  BOMProjectWithItems,
  CompareResponse,
  PaginatedResponse,
  ComponentFilters,
  VendorOption,
} from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function fetchApi<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const url = `${API_URL}${endpoint}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });

  if (!response.ok) {
    const error = await response.text();
    throw new ApiError(response.status, error || response.statusText);
  }

  return response.json();
}

// Components API
export const componentsApi = {
  list: (filters?: ComponentFilters) => {
    const params = new URLSearchParams();
    if (filters?.search) params.set("search", filters.search);
    if (filters?.category) params.set("category", filters.category);
    if (filters?.vendors?.length) params.set("vendors", filters.vendors.join(","));
    if (filters?.min_price) params.set("min_price", filters.min_price.toString());
    if (filters?.max_price) params.set("max_price", filters.max_price.toString());
    
    const query = params.toString();
    return fetchApi<ComponentWithPrices[]>(`/v1/components/${query ? `?${query}` : ""}`);
  },

  search: (query: string, vendor?: string) => {
    const params = new URLSearchParams({ q: query });
    if (vendor) params.set("vendor", vendor);
    return fetchApi<Component[]>(`/v1/components/search?${params}`);
  },

  compare: (componentName: string, vendors?: string[]) => {
    return fetchApi<CompareResponse>("/v1/components/compare", {
      method: "POST",
      body: JSON.stringify({ component_name: componentName, vendors }),
    });
  },

  scrape: (componentName: string, vendor: string) => {
    return fetchApi<ComponentWithPrices>("/v1/components/scrape", {
      method: "POST",
      body: JSON.stringify({ component_name: componentName, vendor }),
    });
  },
};

// BOM Projects API
export const projectsApi = {
  list: () => {
    return fetchApi<BOMProject[]>("/v1/bom/projects");
  },

  get: (id: string) => {
    return fetchApi<BOMProjectWithItems>(`/v1/bom/projects/${id}`);
  },

  create: (data: { name: string; description?: string }) => {
    return fetchApi<BOMProject>("/v1/bom/projects", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  update: (id: string, data: { name?: string; description?: string }) => {
    return fetchApi<BOMProject>(`/v1/bom/projects/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  delete: (id: string) => {
    return fetchApi<void>(`/v1/bom/projects/${id}`, {
      method: "DELETE",
    });
  },

  // BOM Items
  listItems: (projectId: string) => {
    return fetchApi<BOMItem[]>(`/v1/bom/projects/${projectId}/items`);
  },

  addItem: (
    projectId: string,
    data: {
      component_id: string;
      component_name: string;
      quantity: number;
      selected_vendor?: string;
      unit_price?: number;
      notes?: string;
    }
  ) => {
    return fetchApi<BOMItem>(`/v1/bom/projects/${projectId}/items`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  updateItem: (
    projectId: string,
    itemId: string,
    data: {
      quantity?: number;
      selected_vendor?: string;
      unit_price?: number;
      notes?: string;
    }
  ) => {
    return fetchApi<BOMItem>(`/v1/bom/projects/${projectId}/items/${itemId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  deleteItem: (projectId: string, itemId: string) => {
    return fetchApi<void>(`/v1/bom/projects/${projectId}/items/${itemId}`, {
      method: "DELETE",
    });
  },

  getVendorOptions: (projectId: string) => {
    return fetchApi<Record<string, VendorOption[]>>(
      `/v1/bom/projects/${projectId}/options`
    );
  },
};

export { ApiError };
