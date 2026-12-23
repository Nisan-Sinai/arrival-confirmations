import { previewReturnTarget } from '@/lib/previewSignIn';

/** Passes a Google sign-in on to the preview it started from. See lib/previewSignIn.ts. */
export function GET(request: Request) {
  return new Response(null, {
    status: 307,
    headers: {
      Location: previewReturnTarget(request.url, process.env),
      'Cache-Control': 'private, no-store',
    },
  });
}
