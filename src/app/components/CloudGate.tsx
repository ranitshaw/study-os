'use client';
import {createBrowserClient} from '@supabase/ssr';
import type {SupabaseClient} from '@supabase/supabase-js';
import {useEffect,useRef,useState,type ReactNode,type FormEvent} from 'react';
import {snapshot,validate,fingerprint,applySnapshot,baseline,saveBaseline,decide,type Snapshot} from '../lib/cloud';
import {saveFile} from '../lib/store';

type Remote={data:Snapshot;updated_at:string|null};
const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishable=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const MAX=3*1024*1024;
export default function CloudGate({children}:{children:ReactNode}){
 const client=useRef<SupabaseClient|null>(null),uid=useRef(''),busy=useRef(false),initial=useRef(true);
 const [phase,setPhase]=useState<'loading'|'login'|'workspace'|'blocked'>('loading'),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[message,setMessage]=useState(''),[working,setWorking]=useState(false),[conflict,setConflict]=useState(false),[remotePending,setRemotePending]=useState(false),[epoch,setEpoch]=useState(0);
 function backup(){const data=Object.fromEntries(Object.keys(localStorage).filter(k=>k.startsWith('study-os-')).map(k=>[k,localStorage.getItem(k)]));saveFile('study-os-device-backup.json',JSON.stringify({version:1,data},null,2));}
 async function getRemote():Promise<Remote>{const {data,error}=await client.current!.from('study_data').select('data,updated_at').eq('user_id',uid.current).maybeSingle();if(error)throw new Error('Cloud read failed: '+error.message);return data?{data:validate(data.data),updated_at:data.updated_at}:{data:{},updated_at:null};}
 async function upload(local:Snapshot,remote:Remote){if(new TextEncoder().encode(JSON.stringify(local)).length>MAX)throw new Error('Cloud snapshot exceeds 3 MB. Export a backup; remove old records before syncing. Local data retained.');const revision=new Date(Math.max(Date.now(),remote.updated_at?Date.parse(remote.updated_at)+1:0)).toISOString();const row={data:local,updated_at:revision};const result=remote.updated_at?await client.current!.from('study_data').update(row).eq('user_id',uid.current).eq('updated_at',remote.updated_at).select('updated_at').maybeSingle():await client.current!.from('study_data').insert({...row,user_id:uid.current}).select('updated_at').single();if(result.error||!result.data)throw new Error('Cloud save not confirmed. Another device may have changed the data. Retry sync; local data retained.');saveBaseline(uid.current,{revision:result.data.updated_at,hash:await fingerprint(local)});}
 async function sync(options:{pull?:boolean;choice?:'local'|'cloud'}={}){
  if(!uid.current||!client.current||busy.current)return false;busy.current=true;setWorking(true);
  try{
   const remote=await getRemote(),local=snapshot(),lh=await fingerprint(local),rh=await fingerprint(remote.data);let decision=decide(lh,rh,baseline(uid.current),!Object.keys(local).length,remote.updated_at!==null);
   if(options.choice)decision=options.choice==='local'?'upload':'download';
   if(decision==='conflict'){setConflict(true);setRemotePending(false);setMessage('Both devices have different study data. Export a backup and choose which version to keep. Nothing has been overwritten.');return false;}
   if(decision==='download'&&!options.pull){setRemotePending(true);setConflict(false);setMessage('New cloud data is available. Finish your current activity, then select Sync now.');return false;}
   if(decision==='upload')await upload(local,remote);
   if(decision==='download'){
    if(!initial.current && !options.choice && phase==='workspace' && !remotePending && !window.confirm('Load cloud changes? This reopens the workspace; finish unsaved work first.'))return false;
    // Do not replace edits that arrived during the network request.
    if(await fingerprint(snapshot())!==lh)throw new Error('Local data changed during sync. Retry after finishing your activity.');
    applySnapshot(remote.data);saveBaseline(uid.current,{revision:remote.updated_at,hash:rh});setEpoch(n=>n+1);
   }
   if(decision==='same')saveBaseline(uid.current,{revision:remote.updated_at,hash:rh});
   setConflict(false);setRemotePending(false);setMessage('Cloud synced · '+new Date().toLocaleTimeString());return true;
  }catch(e){setMessage(e instanceof Error?e.message:'Sync failed. Local data retained.');return false;}finally{busy.current=false;setWorking(false);}
 }
 async function authorize(){
  const c=client.current!;const {data:{session}}=await c.auth.getSession();if(!session){uid.current='';setPhase('login');return;}
  const r=await fetch('/api/account',{cache:'no-store'});if(!r.ok){uid.current='';setPhase('blocked');const body=await r.json().catch(()=>({}));setMessage(body.error||'Account verification failed.');return;}
  const owner=session.user.id;const prior=localStorage.getItem('skywalker-device-owner');if(prior&&prior!==owner){setPhase('blocked');setMessage('This browser contains another workspace. Use a separate browser profile.');return;}
  localStorage.setItem('skywalker-device-owner',owner);uid.current=owner;
  await sync({pull:true});setPhase('workspace');
 }
 useEffect(()=>{if(!initial.current)return;initial.current=false;if(!url||!publishable){setPhase('blocked');setMessage('Set Supabase URL and publishable key in .env.local and restart.');return;}try{client.current=createBrowserClient(url,publishable);void authorize().catch(()=>{setPhase('blocked');setMessage('Could not reach the authentication service. Retry when online.');});}catch{setPhase('blocked');setMessage('Invalid Supabase configuration.');}},[]);
 useEffect(()=>{if(phase!=='workspace')return;const id=setInterval(()=>{if(navigator.onLine&&!busy.current)void sync();},15000);const online=()=>void sync();window.addEventListener('online',online);return()=>{clearInterval(id);window.removeEventListener('online',online);};},[phase]);
 async function login(e:FormEvent){e.preventDefault();if(!client.current||working)return;setWorking(true);setMessage('');try{const {error}=await client.current.auth.signInWithPassword({email:email.trim(),password});setPassword('');if(error)throw new Error(error.message);await authorize();}catch(e){setMessage((e as Error).message);}finally{setWorking(false);}}
 async function logout(){if(busy.current)return;const ok=await sync();if(!ok&&!window.confirm('Cloud sync is not confirmed. Your data will remain on this browser. Sign out anyway?'))return;const {error}=await client.current!.auth.signOut({scope:'local'});if(error){setMessage(error.message);return;}uid.current='';setPhase('login');setMessage('Signed out. Local study data remains on this device.');}
 async function choose(choice:'local'|'cloud'){if(!window.confirm(choice==='local'?'Replace the cloud study records with this device’s version? Export a backup first.':'Replace this device’s synced records with the cloud version? Export a backup first.'))return;await sync({pull:true,choice});}
 if(phase!=='workspace')return <main className="cloud-login"><div className="cloud-card"><span className="os-logo">S</span><p className="cloud-eyebrow">SKY WALKER · PRIVATE WORKSPACE</p><h1>Study OS 3.0</h1><p>Your learning workspace, across devices.</p>{phase==='login'?<form onSubmit={login}><label>Email<input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label><button disabled={working}>{working?'Signing in…':'Sign in'}</button></form>:phase==='loading'?<p>Checking account…</p>:<button onClick={()=>window.location.reload()}>Retry</button>}{phase==='blocked'&&client.current&&<button onClick={async()=>{await client.current!.auth.signOut({scope:'local'});window.location.reload();}}>Sign out / change account</button>}<p role="status">{message}</p><small>Only the configured owner may access AI features. Study data is cached locally on this device; use a personal browser.</small></div></main>;
 return <><div className="cloud-bar"><div><strong>STUDY OS CLOUD</strong><span role="status">{working?'Syncing…':message}</span></div><details className="cloud-controls"><summary>Account & sync</summary><div className="cloud-actions"><button disabled={working} onClick={()=>{if(!remotePending||window.confirm("Finish any active recording or unsaved work first. Loading cloud data will reopen the workspace. Continue?"))void sync({pull:true});}}>Sync now{remotePending?' •':''}</button><button onClick={backup}>Backup</button><button disabled={working} onClick={()=>void logout()}>Sign out</button></div></details></div>{conflict&&<div className="cloud-warning"><p>Sync conflict. Back up your device before selecting a version. Choosing one replaces the synced records on the other side.</p><button disabled={working} onClick={()=>void choose('local')}>Keep this device</button> <button disabled={working} onClick={()=>void choose('cloud')}>Keep cloud version</button></div>}<div key={epoch}>{children}</div></>;
}
