"use client";
import {useEffect} from "react";
import {useRouter} from "next/navigation";
import Link from "next/link";
import {api} from "@/lib/api";
const accounts=api.injectEndpoints({endpoints:build=>({accountStatus:build.query<{status:string},void>({query:()=>"me"})})});
export default function Status(){
  const router=useRouter();
  const {data,error,isLoading,refetch}=accounts.useAccountStatusQuery(undefined,{refetchOnMountOrArgChange:true});
  useEffect(()=>{
    if(!localStorage.getItem("rido.token") || (error && "status" in error && error.status===401)) router.replace("/login");
    else if(data?.status==="active") router.replace("/dashboard");
  },[data,error,router]);
  return <main className="auth-area"><section className="auth-panel"><h1>Account status</h1>
    {isLoading?<p>Checking your account…</p>:data?<p>Your account is <strong>{data.status}</strong>. {data.status==="pending"?"An administrator will review your driver account.":"Contact the Rido team to request a review."}</p>:<p role="alert">Could not load your account status.</p>}
    <p><Link href="/contact">Contact Rido</Link></p><button onClick={()=>refetch()}>Check again</button>{" "}<button onClick={()=>{localStorage.removeItem("rido.token");window.dispatchEvent(new Event("rido-auth"));router.replace("/login")}}>Log out</button></section></main>
}
