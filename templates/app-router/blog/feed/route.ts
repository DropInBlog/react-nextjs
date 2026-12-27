import { createNextServerClient, getRequestOrigin } from '@dropinblog/react-nextjs';

export async function GET(request: Request) {
  const client = createNextServerClient({ requestOrigin: getRequestOrigin(request.headers) });
  const data = await client.fetchFeed();
  const feedXml = (data as any).feed || data.body_html;

  return new Response(feedXml, {
    status: 200,
    headers: {
      'Content-Type': data.content_type ?? 'application/rss+xml',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
