import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import type { ProjectWithCategories } from '@/lib/types';

/**
 * A single active project with its categories, read on the server.
 *
 * Shared by the project page (metadata, JSON-LD and the server-rendered
 * content) and `GET /api/projects/[slug]`. Wrapped in `cache()` so
 * `generateMetadata` and the page hit the database once per request.
 */
export const getPublicProject = cache(async (slug: string): Promise<ProjectWithCategories | null> => {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('projects')
    .select(`
      *,
      project_categories (
        category_id,
        categories (
          id,
          name_en,
          name_es,
          slug
        )
      )
    `)
    .eq('slug', slug)
    .eq('is_active', true)
    .single();

  if (error || !data) return null;
  return toProjectWithCategories(data);
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toProjectWithCategories(data: any): ProjectWithCategories {
  return {
    id: data.id,
    legacy_id: data.legacy_id,
    slug: data.slug,
    title_en: data.title_en,
    title_es: data.title_es,
    description_en: data.description_en,
    description_es: data.description_es,
    about_en: data.about_en,
    about_es: data.about_es,
    image: data.image,
    gallery: data.gallery || [],
    tags: data.tags || [],
    urls: data.urls || [],
    authors: data.authors || [],
    is_active: data.is_active,
    display_order: data.display_order,
    created_at: data.created_at,
    updated_at: data.updated_at,
    categories: (data.project_categories || [])
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((pc: any) => pc.categories)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .filter((c: any) => c !== null),
  };
}
