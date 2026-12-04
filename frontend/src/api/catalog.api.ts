import { apiRequest } from './client';

export type ProductStatus = 'ACTIVE' | 'ARCHIVED';

export interface CategoryItem {
  id: string;
  name: string;
  description: string | null;
  productCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProductItem {
  id: string;
  name: string;
  sku: string;
  categoryId: string;
  categoryName: string;
  unit: string;
  minimumStock: number;
  description: string | null;
  status: ProductStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  meta: PaginationMeta;
}

export interface ListResponse<T> {
  items: T[];
}

export interface ProductsQueryParams {
  categoryId?: string;
  search?: string;
  status?: ProductStatus | '';
  page?: number;
  limit?: number;
}

export interface CreateProductPayload {
  name: string;
  sku: string;
  categoryId: string;
  unit: string;
  minimumStock: number;
  description?: string;
}

export interface UpdateProductPayload {
  name?: string;
  sku?: string;
  categoryId?: string;
  unit?: string;
  minimumStock?: number;
  description?: string;
  status?: ProductStatus;
}

export interface CreateCategoryPayload {
  name: string;
  description?: string;
}

export interface UpdateCategoryPayload {
  name?: string;
  description?: string;
}

export function fetchCategories(): Promise<ListResponse<CategoryItem>> {
  return apiRequest<ListResponse<CategoryItem>>('/categories');
}

export function createCategory(payload: CreateCategoryPayload): Promise<CategoryItem> {
  return apiRequest<CategoryItem>('/categories', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateCategory(
  id: string,
  payload: UpdateCategoryPayload,
): Promise<CategoryItem> {
  return apiRequest<CategoryItem>(`/categories/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function fetchProducts(
  params: ProductsQueryParams = {},
): Promise<PaginatedResponse<ProductItem>> {
  const qs = new URLSearchParams();
  if (params.categoryId) qs.set('categoryId', params.categoryId);
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.status) qs.set('status', params.status);
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));

  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<PaginatedResponse<ProductItem>>(`/products${suffix}`);
}

export function fetchProductById(id: string): Promise<ProductItem> {
  return apiRequest<ProductItem>(`/products/${id}`);
}

export function createProduct(payload: CreateProductPayload): Promise<ProductItem> {
  return apiRequest<ProductItem>('/products', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateProduct(
  id: string,
  payload: UpdateProductPayload,
): Promise<ProductItem> {
  return apiRequest<ProductItem>(`/products/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}
