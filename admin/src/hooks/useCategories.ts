import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../api/client';

export interface CategoryOption {
  id: string;
  name: string;
  slug: string;
  color: string;
  postCount: number;
}

interface UseCategoriesResult {
  categories: CategoryOption[];
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

/** Loads the category list once for select inputs in the post editor. */
export function useCategories(): UseCategoriesResult {
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await apiFetch<CategoryOption[]>('/categories');
      setCategories(response.data);
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not load categories');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { categories, isLoading, error, refetch };
}

export default useCategories;
