import { GetServerSideProps } from 'next';
import { createNextServerClient, getRequestOrigin } from '@dropinblog/react-nextjs';

export const getServerSideProps: GetServerSideProps = async ({ req, res, params }) => {
  const slug = params?.slug as string;
  const client = createNextServerClient({ requestOrigin: getRequestOrigin(req.headers) });
  const data = await client.fetchCategoryFeed(slug);

  res.setHeader('Content-Type', data.content_type ?? 'application/rss+xml');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.write(data.feed);
  res.end();

  return { props: {} };
};

export default function CategoryFeed() {
  return null;
}
