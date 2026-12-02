import { createAnalyticsClient } from '@/lib/supabase/analytics';

/**
 * Data access for `app/sitemap.ts`.
 *
 * Uses the anonymous client (no cookies) so the sitemap can be cached and
 * revalidated instead of being rebuilt on every request. Every reader returns
 * an empty list on error: a partial sitemap is better than a 500.
 */

/** Active projects with their real last-modified date. */
export async function getProjectsForSitemap(): Promise<Array<{ slug: string; updated_at: string | null }>> {
  const supabase = createAnalyticsClient();

  const { data: projects, error } = await supabase
    .from('projects')
    .select('slug, updated_at')
    .eq('is_active', true)
    .order('updated_at', { ascending: false });

  if (error) {
    console.error('[sitemap] projects:', error.message);
    return [];
  }
  return projects || [];
}

/** Published glossary terms with their real last-modified date. */
export async function getTermsForSitemap(): Promise<Array<{ slug: string; updated_at: string | null }>> {
  const supabase = createAnalyticsClient();

  const { data, error } = await supabase
    .from('glossary_terms')
    .select('slug, updated_at')
    .eq('published', true);

  if (error) {
    console.error('[sitemap] glossary:', error.message);
    return [];
  }
  return data || [];
}

/**
 * Public profiles that exist, restricted to the given usernames (the authors
 * of published posts, whose pages the blog already links to).
 */
export async function getExistingProfiles(usernames: string[]): Promise<string[]> {
  if (!usernames.length) return [];
  const supabase = createAnalyticsClient();

  const { data, error } = await supabase
    .from('user_profiles')
    .select('username')
    .in('username', usernames);

  if (error) {
    console.error('[sitemap] profiles:', error.message);
    return [];
  }
  return (data || []).map((r) => r.username as string).filter(Boolean);
}

/** Newest of a list of dates, or undefined when none is known. */
export function newest(dates: Array<string | Date | null | undefined>): Date | undefined {
  let best: Date | undefined;
  for (const d of dates) {
    if (!d) continue;
    const date = d instanceof Date ? d : new Date(d);
    if (Number.isNaN(date.getTime())) continue;
    if (!best || date > best) best = date;
  }
  return best;
}
