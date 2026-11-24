import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export async function verifyAccount() {
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL, key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if(!url||!key||!process.env.STUDY_OS_OWNER_ID?.trim()) return {error:NextResponse.json({error:'Workspace configuration is incomplete.'},{status:503})} as const;
  try {
    const jar=await cookies();
    const supabase=createServerClient(url,key,{cookies:{getAll:()=>jar.getAll(),setAll(items){for(const {name,value,options} of items)jar.set(name,value,options);}}});
    const {data:{user},error}=await supabase.auth.getUser();
    if(error||!user||user.is_anonymous||!user.email_confirmed_at) return {error:NextResponse.json({error:'Sign in with a verified email first.'},{status:401})} as const;
    return {supabase,user} as const;
  } catch {return {error:NextResponse.json({error:'Could not verify your account.'},{status:503})} as const;}
}
export async function requireAIUser(){
  const account=await verifyAccount();
  if('error' in account && account.error) return account.error;
  if(!account.supabase) return NextResponse.json({error:'Authentication unavailable.'},{status:503});
  try {
    const {data,error}=await account.supabase.rpc('study_os_consume_ai');
    if(error) return NextResponse.json({error:'AI usage service unavailable. Contact the administrator.'},{status:503});
    if(data!==true) return NextResponse.json({error:'Daily Study OS AI request limit reached. Try again tomorrow (UTC). Notes and offline tools still work.'},{status:429});
    return null;
  } catch {return NextResponse.json({error:'AI usage service unavailable.'},{status:503});}
}
