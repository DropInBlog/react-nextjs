import { createNextServerClient, getRequestOrigin } from '@dropinblog/react-nextjs';

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const client = createNextServerClient({ requestOrigin: getRequestOrigin(request.headers) });
  const data = await client.fetchCategoryFeed(slug);
  const feedXml = (data as any).feed || data.body_html;

  return new Response(feedXml, {
    status: 200,
    headers: {
      'Content-Type': data.content_type ?? 'application/rss+xml',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
