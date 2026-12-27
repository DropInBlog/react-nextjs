import { GetServerSideProps } from 'next';
import { createNextServerClient, getRequestOrigin } from '@dropinblog/react-nextjs';

export const getServerSideProps: GetServerSideProps = async ({ req, res }) => {
  const client = createNextServerClient({ requestOrigin: getRequestOrigin(req.headers) });
  const data = await client.fetchSitemap();

  res.setHeader('Content-Type', 'application/xml');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.write(data.sitemap);
  res.end();

  return { props: {} };
};

export default function Sitemap() {
  return null;
}
