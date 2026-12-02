import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Locale } from '@/i18n.config';
import { pageMetadata, toMetaDescription, ORGANIZATION_REF } from '@/lib/seo';
import { absoluteUrl } from '@/lib/site';
import { getPublicProject } from '@/lib/projects/public-project';
import ProjectPageClient from './ProjectPageClient';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: Locale; project: string }>;
}): Promise<Metadata> {
  const { lang, project: slug } = await params;
  const project = await getPublicProject(slug);

  // The page answers 404 (see below); this only titles that response.
  if (!project) {
    return { title: lang === 'es' ? 'Proyecto no encontrado' : 'Project not found', robots: { index: false } };
  }

  const title = (lang === 'es' ? project.title_es : project.title_en) || project.slug;
  // Many projects have no short description; fall back to the "about" text
  // so no project page ships without a meta description.
  const description =
    toMetaDescription(lang === 'es' ? project.description_es : project.description_en) ??
    toMetaDescription(lang === 'es' ? project.about_es : project.about_en) ??
    (lang === 'es'
      ? `${title}: proyecto de Alkitu${project.tags?.length ? ` (${project.tags.join(', ')})` : ''}.`
      : `${title}: an Alkitu project${project.tags?.length ? ` (${project.tags.join(', ')})` : ''}.`);

  return pageMetadata({
    lang,
    path: `/projects/${slug}`,
    title,
    description,
    type: 'article',
    images: project.image ? [{ url: project.image, alt: title }] : undefined,
  });
}

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ lang: Locale; project: string }>;
}) {
  const { lang, project: slug } = await params;
  const project = await getPublicProject(slug);

  // Previously a missing project rendered "Project Not Found" with status 200
  // (a soft 404 that search engines index as a thin page).
  if (!project) notFound();

  const title = (lang === 'es' ? project.title_es : project.title_en) || project.slug;
  const description =
    (lang === 'es' ? project.description_es : project.description_en) ||
    (lang === 'es' ? project.about_es : project.about_en) ||
    undefined;

  // Server-side JSON-LD so bots without JS can see structured data
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    "name": title,
    ...(description ? { "description": toMetaDescription(description, 300) } : {}),
    ...(project.image ? { "image": absoluteUrl(project.image) } : {}),
    "url": absoluteUrl(`/${lang}/projects/${slug}`),
    "inLanguage": lang,
    "creator": { "@type": "Organization", ...ORGANIZATION_REF, "name": "Alkitu" },
    ...(project.tags?.length ? { "keywords": project.tags.join(', ') } : {}),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {/* The project is passed in so its content is part of the server HTML;
          before, the page shipped an empty spinner and fetched it in the browser. */}
      <ProjectPageClient key={slug} initialProject={project} />
    </>
  );
}
