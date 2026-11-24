import { NextResponse } from 'next/server';
import { verifyAccount } from '../../lib/auth-server';
export const dynamic='force-dynamic';
export async function GET(){const a=await verifyAccount();if('error' in a && a.error)return a.error;if(!a.user)return NextResponse.json({error:'Sign in first.'},{status:401});return NextResponse.json({ok:true,userId:a.user.id,isOwner:a.user.id===process.env.STUDY_OS_OWNER_ID?.trim()},{headers:{'Cache-Control':'private, no-store'}});}
