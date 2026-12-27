import { GetServerSideProps } from 'next';
import Head from 'next/head';
import Script from 'next/script';
import { createElement } from 'react';
import { buildHeadDescriptors, DropInBlogContent, RenderedResponse } from '@dropinblog/react-core';
import { createNextServerClient, extractStylesAndScripts } from '@dropinblog/react-nextjs';

interface Props {
  data: RenderedResponse;
}

export const getServerSideProps: GetServerSideProps<Props> = async (context) => {
  const slug = context.params?.slug as string[] | undefined;
  const isMainList = !slug || slug.length === 0;

  let requestOrigin: string | undefined;
  if (isMainList) {
    const host = context.req.headers.host;
    const proto = context.req.headers['x-forwarded-proto'];
    const isLocal = !!host && (host.startsWith('localhost') || host.startsWith('127.0.0.1'));
    const scheme = (Array.isArray(proto) ? proto[0] : proto) ?? (isLocal ? 'http' : 'https');
    requestOrigin = host ? `${scheme}://${host}` : undefined;
  }
  const client = createNextServerClient(requestOrigin ? { requestOrigin } : {});

  try {
    let data: RenderedResponse;

    if (!slug || slug.length === 0) {
      // /blog - main list
      data = await client.fetchMainList(1);
    } else if (slug.length === 2 && slug[0] === 'page') {
      // /blog/page/{page} - main list pagination
      const page = parseInt(slug[1], 10);
      if (isNaN(page)) return { notFound: true };
      data = await client.fetchMainList(page);
    } else if (slug.length === 2 && slug[0] === 'category') {
      // /blog/category/{slug} - category list
      data = await client.fetchCategory(slug[1], 1);
    } else if (slug.length === 4 && slug[0] === 'category' && slug[2] === 'page') {
      // /blog/category/{slug}/page/{page} - category pagination
      const page = parseInt(slug[3], 10);
      if (isNaN(page)) return { notFound: true };
      data = await client.fetchCategory(slug[1], page);
    } else if (slug.length === 2 && slug[0] === 'author') {
      // /blog/author/{slug} - author list
      data = await client.fetchAuthor(slug[1], 1);
    } else if (slug.length === 4 && slug[0] === 'author' && slug[2] === 'page') {
      // /blog/author/{slug}/page/{page} - author pagination
      const page = parseInt(slug[3], 10);
      if (isNaN(page)) return { notFound: true };
      data = await client.fetchAuthor(slug[1], page);
    } else if (slug.length === 1) {
      // /blog/{postSlug} - single post
      // ?preview carries the token from the admin's Preview Post link for a draft or scheduled post
      const preview = typeof context.query.preview === 'string' ? context.query.preview : undefined;
      data = await client.fetchPost(slug[0], { preview });
    } else {
      return { notFound: true };
    }

    return { props: { data } };
  } catch (error) {
    console.error('Error fetching blog data:', error);
    return { notFound: true };
  }
};

export default function BlogPage({ data }: Props) {
  const descriptors = buildHeadDescriptors(data.head_data, data.head_items);
  const isStylesheet = ({ tag, attributes }: (typeof descriptors)[number]) =>
    tag === 'link' && attributes?.rel === 'stylesheet';
  const seoTags = descriptors.filter(
    d => ['title', 'meta', 'link'].includes(d.tag) && !isStylesheet(d)
  );
  const { styles, scripts } = extractStylesAndScripts({ data, blogBaseUrl: '/blog' });
  // The search script attaches to the search dialog and never runs again, so
  // it waits for the first page that has one.
  const hasSearchDialog = data.body_html?.includes('dib-search-dialog');
  const externalScripts = scripts.filter(
    s => s.src && (s.src !== data.head_data?.js_search || hasSearchDialog)
  );

  return (
    <>
      {/* next/head ignores components on client-side navigation, so these are plain elements */}
      <Head>
        {seoTags.map(({ tag, attributes, content }, index) =>
          createElement(tag, { key: `dib-${index}`, ...attributes }, content)
        )}
        {scripts.filter(s => s.content).map(({ type, content }, index) => (
          <script
            key={`dib-inline-${index}`}
            type={type}
            dangerouslySetInnerHTML={{ __html: content || '' }}
          />
        ))}
      </Head>
      {descriptors.filter(isStylesheet).map(({ attributes }) => (
        <link key={attributes?.href} rel="stylesheet" href={attributes?.href} />
      ))}
      <style dangerouslySetInnerHTML={{ __html: styles }} suppressHydrationWarning />
      <DropInBlogContent bodyHtml={data.body_html} />
      {externalScripts.map(({ src, type }) => (
        <Script key={src} src={src} type={type} strategy="afterInteractive" />
      ))}
    </>
  );
}
