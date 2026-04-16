// Component types matching backend schemas
export interface Component {
  id: string;
  name: string;
  category: string;
  description?: string;
  image_url?: string;
  specifications?: Record<string, string>;
}

export interface ComponentPrice {
  component_id: string;
  vendor: string;
  price: number;
  currency: string;
  url: string;
  in_stock: boolean;
  last_updated: string;
}

export interface ComponentWithPrices extends Component {
  prices: ComponentPrice[];
  lowest_price?: number;
}

// BOM Project types
export interface BOMProject {
  id: string;
  name: string;
  description?: string;
  created_at: string;
  updated_at: string;
}

export interface BOMItem {
  id: string;
  project_id: string;
  component_id: string;
  component_name: string;
  quantity: number;
  selected_vendor?: string;
  unit_price?: number;
  notes?: string;
}

export interface BOMProjectWithItems extends BOMProject {
  items: BOMItem[];
  total_cost: number;
  item_count: number;
}

// API Response types
export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  per_page: number;
  pages: number;
}

export interface CompareRequest {
  component_name: string;
  vendors?: string[];
}

export interface CompareResponse {
  component_name: string;
  prices: ComponentPrice[];
}

// Filter types
export interface ComponentFilters {
  search?: string;
  category?: string;
  vendors?: string[];
  min_price?: number;
  max_price?: number;
}

// Vendor options for BOM items
export interface VendorOption {
  vendor: string;
  price: number;
  currency: string;
  in_stock: boolean;
  url: string;
}
