import { getAllPosts } from '@/lib/blog/queries';
import PostNotFoundClient from './PostNotFoundClient';

/**
 * Shown when a post does not exist. Same UI as before (suggested posts), but
 * now behind a real 404 status: the page used to render it with a 200, which
 * search engines treat as a thin page worth indexing (a "soft 404").
 */
export default async function PostNotFound() {
  const posts = await getAllPosts();
  return <PostNotFoundClient posts={posts} />;
}
