import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { discoverJobLeads } from "@/lib/job-search";
import { analyseJobLeads } from "@/lib/ai";
export const maxDuration = 60;
export async function POST(){
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)return NextResponse.json({error:"Sign in to search jobs."},{status:401});
 const {data:selected,error}=await supabase.from("user_selected_roles").select("role_id").eq("user_id",user.id);if(error)return NextResponse.json({error:`Could not read selected roles: ${error.message}. Run the Supabase repair migration.`},{status:503});
 if(!selected?.length)return NextResponse.json({error:"Select at least one job role on Resume & Roles before searching."},{status:400});
 const ids=selected.map(x=>x.role_id);const {data:roles, error:roleError}=await supabase.from("job_roles").select("title,category").in("id",ids);if(roleError||!roles?.length)return NextResponse.json({error:"Could not load your job-role catalogue. Run the Supabase repair migration."},{status:503});
 try{const found=await discoverJobLeads(roles.map(r=>r.title));const analysed=await analyseJobLeads(found.leads, roles.map(r => r.title));const byUrl=new Map(found.leads.map(x=>[x.url,x]));const leads=analysed.map((a:any)=>{const src=byUrl.get(a.url);if(!src)return null;return {title:a.title||src.title,url:src.url,company:a.company,location:a.location,summary:a.summary,score:a.relevance_score,source:src.source};}).filter(Boolean).slice(0,40);return NextResponse.json({leads,discovered:found.leads.length,analysed:leads.length,note:"Public web search results only; verify every vacancy on its original source."});}catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Job search provider failed."},{status:503});}
}
