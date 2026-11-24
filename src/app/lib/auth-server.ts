import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

// Fail closed: no AI access until the single owner is configured and verified.
export async function requireOwner() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const owner = process.env.STUDY_OS_OWNER_ID?.trim();
  if (!url || !key || !owner) return NextResponse.json({error:'Private workspace configuration is incomplete.'},{status:503});
  try {
    const jar = await cookies();
    const supabase = createServerClient(url,key,{cookies:{getAll:()=>jar.getAll(),setAll(items){for(const {name,value,options} of items)jar.set(name,value,options);}}});
    const {data:{user},error} = await supabase.auth.getUser();
    if(error || !user) return NextResponse.json({error:'Sign in to Study OS first.'},{status:401});
    if(user.id !== owner) return NextResponse.json({error:'This account is not the workspace owner.'},{status:403});
    return null;
  } catch {return NextResponse.json({error:'Could not verify your account.'},{status:503});}
}
