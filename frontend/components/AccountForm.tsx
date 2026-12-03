"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {useDispatch} from "react-redux";
import {api} from "@/lib/api";

type Session = {token:string;user:{status:string;role:string}};
const auth = api.injectEndpoints({
  endpoints: build => ({
    authenticate: build.mutation<Session, {register:boolean; fields:Record<string,string>}>({
      query: ({register,fields}) => ({url:register?"auth/register":"auth/login",method:"POST",body:fields})
    })
  })
});
export default function AccountForm({register=false}:{register?:boolean}) {
  const router = useRouter();
  const dispatch = useDispatch();
  const [authenticate,{isLoading}] = auth.useAuthenticateMutation();
  const [error,setError] = useState("");
  const [role,setRole] = useState("rider");
  useEffect(() => { if (new URLSearchParams(window.location.search).get("role")==="driver") setRole("driver"); }, []);
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget)) as Record<string,string>;
    setError("");
    try {
      const {user,token} = await authenticate({register,fields}).unwrap();
      dispatch(api.util.resetApiState());
      localStorage.setItem("rido.token",token);
      window.dispatchEvent(new Event("rido-auth"));
      router.replace(user.status==="active"?"/dashboard":"/status");
    } catch (failure) {
      const details = failure as {data?:{message?:string}};
      setError(details.data?.message || "Could not reach Rido. Check your connection and try again.");
    }
  }
  return <main className="auth-area"><section className="auth-panel">
    <h1>{register?"Create your account":"Welcome back"}</h1>
    <form onSubmit={submit}>
      {register && <><label>Full name<input name="name" required maxLength={100} autoComplete="name"/></label>
      <label>Account type<select name="role" value={role} onChange={event=>setRole(event.target.value)}><option value="rider">Rider</option><option value="driver">Driver</option></select></label></>}
      <label>Email address<input type="email" name="email" autoComplete="email" required/></label>
      <label>Password<input type="password" name="password" autoComplete={register?"new-password":"current-password"} minLength={register?8:1} required/></label>
      {error && <p role="alert">{error}</p>}
      <button disabled={isLoading}>{isLoading?"Please wait…":register?"Create account":"Log in"}</button>
    </form>
    <p>{register?"Already have an account?":"New to Rido?"} <Link href={register?"/login":"/register"}>{register?"Log in":"Create an account"}</Link></p>
  </section></main>;
}
