import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
export async function GET(){
 const db=await createClient();const {data:{user}}=await db.auth.getUser();
 if(!user)return NextResponse.json({error:"Sign in required"},{status:401});
 if(user.app_metadata?.role!=="admin")return NextResponse.json({error:"Administrator access required"},{status:403});
 const {data,error}=await db.from("job_roles").select("id,category,title,active,created_at").order("category").order("title").limit(1000);
 if(error)return NextResponse.json({error:error.message},{status:503});
 return NextResponse.json({roles:data??[]});
}
