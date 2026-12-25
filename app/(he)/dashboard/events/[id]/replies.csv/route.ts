import { NextResponse } from 'next/server';

import { fetchAllRows } from '@/lib/server/allRows';
import { createUserClient } from '@/lib/server/supabase';
import { buildRepliesCsv } from '@/services/repliesCsv';

/** The replies of one event, for Excel. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;
  const supabase = await createUserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user === null) return NextResponse.redirect(new URL('/login', request.url));

  // RLS scopes both reads to events the caller owns, so a foreign id is simply not found.
  const { data: event } = await supabase.from('events').select('title').eq('id', id).maybeSingle();
  if (event === null) return new Response(null, { status: 404 });

  const replies = await fetchAllRows('replies', (from, to) =>
    supabase
      .from('rsvps')
      .select(
        'full_name, phone_normalized, attendance_status, adults_count, children_count, babies_count, family_side, dietary_requirements, notes, submitted_at',
      )
      .eq('event_id', id)
      .order('submitted_at', { ascending: false })
      .order('id')
      .range(from, to),
  );

  // An apostrophe ends the name in this header, and Hebrew titles are full of them.
  const fileName = encodeURIComponent(`אישורי הגעה - ${event.title}.csv`).replaceAll("'", '%27');
  return new Response(buildRepliesCsv(replies), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="replies.csv"; filename*=UTF-8''${fileName}`,
      // Names and phone numbers: nothing on the way may keep a copy.
      'Cache-Control': 'private, no-store',
    },
  });
}
