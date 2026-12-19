import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { runRoleDiscovery } from "@/lib/role-discovery";
export const maxDuration=60;
export async function POST(){
 const db=await createClient();const {data:{user}}=await db.auth.getUser();
 if(!user)return NextResponse.json({error:"Sign in required"},{status:401});
 if(user.app_metadata?.role!=="admin")return NextResponse.json({error:"Administrator access required"},{status:403});
 try{return NextResponse.json({ok:true,...await runRoleDiscovery(db,user.id,true)});}
 catch(e){const message=e instanceof Error?e.message:"Role discovery failed";await db.from("role_discovery_runs").insert({triggered_by:user.id,source_count:0,roles_added:0,status:"failed",summary:message.slice(0,1000)});return NextResponse.json({error:message},{status:503});}
}
