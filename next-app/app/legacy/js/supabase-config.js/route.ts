import { NextResponse } from 'next/server';
import { TURNSTILE_SITE_KEY } from '@/lib/turnstile';

export const dynamic = 'force-dynamic';

function asJavaScriptString(value: string) {
  return JSON.stringify(value);
}

export function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';

  if (!url || !publishableKey) {
    return new NextResponse(
      'throw new Error("As variaveis publicas do Supabase nao estao configuradas.");',
      {
        status: 503,
        headers: {
          'content-type': 'application/javascript; charset=utf-8',
          'cache-control': 'no-store',
        },
      },
    );
  }

  return new NextResponse(
    `export const SUPABASE_URL=${asJavaScriptString(url)};\nexport const SUPABASE_ANON_KEY=${asJavaScriptString(publishableKey)};\nexport const TURNSTILE_SITE_KEY=${asJavaScriptString(TURNSTILE_SITE_KEY)};\n`,
    {
      headers: {
        'content-type': 'application/javascript; charset=utf-8',
        'cache-control': 'public, max-age=300, s-maxage=300',
      },
    },
  );
}
