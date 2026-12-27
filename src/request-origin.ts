import type { IncomingHttpHeaders } from 'node:http';

type RequestHeaders = Pick<Headers, 'get'> | IncomingHttpHeaders;

function readHeader(headers: RequestHeaders, name: string): string | undefined {
  const value =
    typeof headers.get === 'function'
      ? headers.get(name)
      : (headers as IncomingHttpHeaders)[name];
  return (Array.isArray(value) ? value[0] : value) ?? undefined;
}

/**
 * Public origin of the current request, from App Router or Pages Router
 * headers. DropInBlog saves it as the Blog URL when none is set and builds
 * every link from it, so all routes send it. It comes from the headers because
 * behind a proxy `request.url` holds the server's own address (such as
 * localhost:3000). DROPINBLOG_BLOG_URL overrides it when the public URL
 * differs from the Host header.
 */
export function getRequestOrigin(headers: RequestHeaders): string | undefined {
  const host = readHeader(headers, 'host');
  if (!host) return undefined;
  const isLocal = host.startsWith('localhost') || host.startsWith('127.0.0.1');
  const proto = readHeader(headers, 'x-forwarded-proto') ?? (isLocal ? 'http' : 'https');
  return `${proto}://${host}`;
}
