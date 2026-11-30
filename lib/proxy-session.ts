import {createServerClient, type CookieOptions} from '@supabase/ssr';
import {NextResponse, type NextRequest} from 'next/server';
export async function updateSession(request:NextRequest){
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if(!url||!key) return NextResponse.next({request});
  let response=NextResponse.next({request});
  const supabase=createServerClient(url,key,{
    cookies:{
      getAll(){return request.cookies.getAll()},
      setAll(pieces:{name:string;value:string;options:CookieOptions}[]){
        pieces.forEach(({name,value})=>request.cookies.set(name,value));
        response=NextResponse.next({request});
        pieces.forEach(({name,value,options})=>response.cookies.set(name,value,options));
      }
    }
  });
  const {data}=await supabase.auth.getClaims();
  if(request.nextUrl.pathname.startsWith('/admin') && !data?.claims){
    const destination=request.nextUrl.clone();destination.pathname='/login';
    return NextResponse.redirect(destination);
  }
  return response;
}
