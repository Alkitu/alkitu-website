import { NextRequest } from 'next/server';
import { ApiSuccess, ApiError } from '@/lib/api/response';
import { getPublicProject } from '@/lib/projects/public-project';

/**
 * GET /api/projects/[slug]
 * Get a single project by slug (public endpoint)
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const project = await getPublicProject(slug);

    if (!project) {
      return ApiError.notFound('Project not found');
    }

    return ApiSuccess.ok({ project }, 'Project retrieved successfully');
  } catch (error) {
    console.error('Error in GET /api/projects/[slug]:', error);
    return ApiError.internal('Internal server error', error);
  }
}
