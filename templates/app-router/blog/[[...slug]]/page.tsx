import { DropInBlogContent } from '@dropinblog/react-core';
import {
  createNextServerClient,
  extractStylesAndScripts,
  getHeadElementDescriptors,
  getMetadata,
} from '@dropinblog/react-nextjs';
import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { connection } from 'next/server';
import Script from 'next/script';

interface PageParams {
  params: Promise<{
    slug?: string[];
  }>;
  searchParams: Promise<{
    preview?: string | string[];
  }>;
}

async function getRequestOrigin() {
  const h = await headers();
  const host = h.get('host');
  if (!host) return undefined;
  const isLocal = host.startsWith('localhost') || host.startsWith('127.0.0.1');
  const proto = h.get('x-forwarded-proto') ?? (isLocal ? 'http' : 'https');
  return `${proto}://${host}`;
}

async function fetchData(slug?: string[], preview?: string) {
  if (!slug || slug.length === 0) {
    const client = createNextServerClient({ requestOrigin: await getRequestOrigin() });
    return await client.fetchMainList(1);
  }

  const client = createNextServerClient();

  if (slug.length === 2 && slug[0] === 'page') {
    // /blog/page/{page} - main list pagination
    const page = parseInt(slug[1], 10);
    if (isNaN(page)) return notFound();
    return await client.fetchMainList(page);
  }

  if (slug.length === 2 && slug[0] === 'category') {
    // /blog/category/{slug} - category list
    return await client.fetchCategory(slug[1], 1);
  }

  if (slug.length === 4 && slug[0] === 'category' && slug[2] === 'page') {
    // /blog/category/{slug}/page/{page} - category pagination
    const page = parseInt(slug[3], 10);
    if (isNaN(page)) return notFound();
    return await client.fetchCategory(slug[1], page);
  }

  if (slug.length === 2 && slug[0] === 'author') {
    // /blog/author/{slug} - author list
    return await client.fetchAuthor(slug[1], 1);
  }

  if (slug.length === 4 && slug[0] === 'author' && slug[2] === 'page') {
    // /blog/author/{slug}/page/{page} - author pagination
    const page = parseInt(slug[3], 10);
    if (isNaN(page)) return notFound();
    return await client.fetchAuthor(slug[1], page);
  }

  if (slug.length === 1) {
    // /blog/{postSlug} - single post
    // ?preview carries the token from the admin's Preview Post link for a draft or scheduled post
    return await client.fetchPost(slug[0], { preview });
  }

  return notFound();
}

async function getPreview(searchParams: PageParams['searchParams']) {
  const { preview } = await searchParams;
  return typeof preview === 'string' ? preview : undefined;
}

// The API answers 404 for a missing post, category or author. Show the site's
// not-found page for those and let other failures through.
async function getBlogData({ params, searchParams }: PageParams) {
  // The client's cache reads the clock, which Cache Components allows only at request time
  await connection();
  const { slug } = await params;
  try {
    return await fetchData(slug, await getPreview(searchParams));
  } catch (error) {
    if (error instanceof Error && /\(404\)/.test(error.message)) notFound();
    throw error;
  }
}

export async function generateMetadata(props: PageParams) {
  const data = await getBlogData(props);
  return getMetadata({ data, blogBaseUrl: '/blog' });
}

export default async function BlogPage(props: PageParams) {
  const data = await getBlogData(props);
  const { styles, scripts } = extractStylesAndScripts({ data, blogBaseUrl: '/blog' });

  const stylesheets = getHeadElementDescriptors({ data, blogBaseUrl: '/blog' }).filter(
    ({ tag }) => tag === 'link'
  );
  // The search script attaches to the search dialog and never runs again, so
  // it waits for the first page that has one.
  const hasSearchDialog = data.body_html?.includes('dib-search-dialog');
  const externalScripts = scripts.filter(
    s => s.src && (s.src !== data.head_data?.js_search || hasSearchDialog)
  );

  return (
    <>
      {stylesheets.map(({ attributes }) => (
        <link
          key={String(attributes?.href)}
          rel="stylesheet"
          href={String(attributes?.href)}
          precedence="default"
        />
      ))}
      <style dangerouslySetInnerHTML={{ __html: styles }} suppressHydrationWarning />
      <DropInBlogContent as="div" bodyHtml={data.body_html} />
      {externalScripts.map(({ src, type }) => (
        <Script key={src} src={src} type={type} strategy="afterInteractive" />
      ))}
      {scripts.filter(s => s.content).map((script, index) => (
        <Script
          key={`inline-${index}`}
          id={`inline-script-${index}`}
          strategy="afterInteractive"
          type={script.type}
          dangerouslySetInnerHTML={{ __html: script.content || '' }}
        />
      ))}
    </>
  );
}
