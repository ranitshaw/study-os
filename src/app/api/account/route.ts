import { NextResponse } from 'next/server';
import { requireOwner } from '../../lib/auth-server';
export const dynamic = 'force-dynamic';
export async function GET(){const denied=await requireOwner();return denied ?? NextResponse.json({ok:true},{headers:{'Cache-Control':'private, no-store'}});}
