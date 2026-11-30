import type {NextRequest} from 'next/server';
import {updateSession} from './lib/proxy-session';
export async function proxy(req:NextRequest){return updateSession(req)}
export const config={matcher:['/admin/:path*','/login']};
