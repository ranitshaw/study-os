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
 const [accountEmail,setAccountEmail]=useState('');
 const signingOut=useRef(false);
 const [mode,setMode]=useState<'signin'|'signup'|'forgot'|'reset'>('signin'),[confirmPassword,setConfirmPassword]=useState(''),[visible,setVisible]=useState(false);
 function switchMode(next:typeof mode){setMode(next);setPassword('');setConfirmPassword('');setMessage('');setVisible(false);}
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
  const c=client.current!;const {data:{session}}=await c.auth.getSession();if(new URLSearchParams(window.location.search).get('reset')==='1'){uid.current='';setPhase('login');setMode(session?'reset':'forgot');if(!session)setMessage('Recovery link expired or opened in a different browser. Request a new link.');return;}if(!session){uid.current='';setPhase('login');const params=new URLSearchParams(window.location.search);if(params.has('error')||params.has('code')){setMessage('Google sign-in could not be completed. Retry in the same browser.');window.history.replaceState(null,'',window.location.pathname);}return;}
  const r=await fetch('/api/account',{cache:'no-store'});if(!r.ok){uid.current='';setPhase('blocked');const body=await r.json().catch(()=>({}));setMessage(body.error||'Account verification failed.');return;}
  const verified=await r.json();const owner=session.user.id;
  if(verified.userId!==owner){setPhase('blocked');setMessage('Account changed. Sign out and retry.');return;}
  const prior=localStorage.getItem('skywalker-device-owner');
  const hasLocal=Object.keys(localStorage).some(k=>k.startsWith('study-os-'));
  if((prior&&prior!==owner)||(!prior&&hasLocal&&!verified.isOwner)){setPhase('blocked');setMessage('This browser contains another workspace. Sign into the previous account and sync and sign out, or use a separate browser profile.');return;}
  setAccountEmail(session.user.email||'');
  localStorage.setItem('skywalker-device-owner',owner);uid.current=owner;
  await sync({pull:true});setPhase('workspace');
 }
 useEffect(()=>{if(!initial.current)return;initial.current=false;if(!url||!publishable){setPhase('blocked');setMessage('Set Supabase URL and publishable key in .env.local and restart.');return;}if(!navigator.locks){setPhase('blocked');setMessage('Use an updated Chrome or Edge browser over HTTPS for safe account isolation.');return;}
 void navigator.locks.request('study-os-workspace-v34',{ifAvailable:true},async lock=>{
  if(!lock){setPhase('blocked');setMessage('Study OS is open in another tab. Close that tab, then Retry.');return;}
  try{client.current=createBrowserClient(url,publishable);await authorize();}catch{setPhase('blocked');setMessage('Could not reach the authentication service. Retry when online.');}
  await new Promise<void>(resolve=>window.addEventListener('pagehide',()=>resolve(),{once:true}));
 }).catch(()=>{setPhase('blocked');setMessage('Could not acquire a safe workspace session. Retry.');});},[]);
 useEffect(()=>{const restore=(e:PageTransitionEvent)=>{if(e.persisted)window.location.reload();};window.addEventListener('pageshow',restore);return()=>window.removeEventListener('pageshow',restore);},[]);
 useEffect(()=>{if(phase!=='workspace')return;const id=setInterval(()=>{if(navigator.onLine&&!busy.current)void sync();},15000);const online=()=>void sync();window.addEventListener('online',online);return()=>{clearInterval(id);window.removeEventListener('online',online);};},[phase]);
 useEffect(()=>{if(phase!=='workspace'||!client.current)return;const {data:{subscription}}=client.current.auth.onAuthStateChange((_event,session)=>{if(!signingOut.current&&session?.user.id!==uid.current){uid.current='';setPhase('blocked');setMessage('Session changed. Retry to verify the account.');}});return()=>subscription.unsubscribe();},[phase]);
 async function googleLogin(){
  const c=client.current;if(!c||working)return;setWorking(true);setMessage('');
  try{
   const {data,error}=await c.auth.signInWithOAuth({provider:'google',options:{redirectTo:window.location.origin+'/',queryParams:{prompt:'select_account'},skipBrowserRedirect:true}});
   if(error)throw error;if(!data.url)throw new Error('Google sign-in could not start.');
   window.location.assign(data.url);
  }catch(e){setMessage(e instanceof Error?e.message:'Google sign-in failed. Try again.');setWorking(false);}
 }
 async function login(e:FormEvent){
  e.preventDefault();const c=client.current;if(!c||working)return;setWorking(true);setMessage('');
  try{
   if(mode==='forgot'){
    const {error}=await c.auth.resetPasswordForEmail(email.trim(),{redirectTo:window.location.origin+'/?reset=1'});
    if(error)throw error;setMessage('If this address has an account, check your inbox and spam folder. Open the recovery link in this same browser.');return;
   }
   if(mode==='signup'||mode==='reset'){
    if(password.length<8)throw new Error('Use at least 8 characters.');
    if(password!==confirmPassword)throw new Error('Passwords do not match.');
   }
   if(mode==='signup'){
    const {data,error}=await c.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:window.location.origin+'/'}});
    if(error)throw error;
    if(data.session){const signedOut=await c.auth.signOut({scope:'local'});if(signedOut.error)throw signedOut.error;}
    switchMode('signin');setMessage('Check your email for confirmation. After confirming your email, sign in to open your own workspace.');return;
   }
   if(mode==='reset'){
    const {data:{session}}=await c.auth.getSession();if(!session)throw new Error('Recovery session expired. Request a new link.');
    const {error}=await c.auth.updateUser({password});if(error)throw error;
    const signedOut=await c.auth.signOut({scope:'local'});if(signedOut.error)throw signedOut.error;
    window.history.replaceState(null,'',window.location.pathname);switchMode('signin');setMessage('Password updated. Sign in with your new password.');return;
   }
   const {error}=await c.auth.signInWithPassword({email:email.trim(),password});setPassword('');if(error)throw error;await authorize();
  }catch(e){setMessage(e instanceof Error?e.message:typeof e==='object'&&e!==null&&'message' in e?String(e.message):'Authentication request failed. Try again.');}finally{setWorking(false);}
 }
 async function logout(){
  if(busy.current||!uid.current)return;
  const current=uid.current;
  if(!window.confirm('Sign out? Synced study records will be removed from this browser. Export a backup first if you have unsaved or device-only work.'))return;
  const ok=await sync();
  const base=baseline(current);
  if(!ok||!base||await fingerprint(snapshot())!==base.hash){setMessage('Sign out stopped: cloud data is not confirmed. Resolve sync or export a backup before retrying.');return;}
  signingOut.current=true;setPhase('loading');setWorking(true);
  try{
   const {error}=await client.current!.auth.signOut({scope:'local'});if(error)throw error;
   // Keep owner marker until ALL local records are cleared. Interrupted cleanup fails closed.
   for(const k of Object.keys(localStorage))if(k.startsWith('study-os-')||k==='skywalker-sync:'+current)localStorage.removeItem(k);
   localStorage.removeItem('skywalker-device-owner');uid.current='';window.location.reload();
  }catch(e){uid.current='';setPhase('blocked');setMessage(e instanceof Error?e.message:'Sign-out cleanup failed. Retry with the same account.');}finally{signingOut.current=false;setWorking(false);}
 }
 async function choose(choice:'local'|'cloud'){if(!window.confirm(choice==='local'?'Replace the cloud study records with this device’s version? Export a backup first.':'Replace this device’s synced records with the cloud version? Export a backup first.'))return;await sync({pull:true,choice});}
 if(phase!=='workspace')return <main className="cloud-login"><div className="cloud-card"><span className="os-logo">S</span><p className="cloud-eyebrow">STUDY OS · PRIVATE WORKSPACE</p><h1>{phase==='login'?(mode==='signup'?'Create account':mode==='forgot'?'Forgot password?':mode==='reset'?'New password':'Welcome back'):'Study OS'}</h1><p>{mode==='signup'?'Create your own private study workspace.':mode==='forgot'?'Enter your email to receive a recovery link.':mode==='reset'?'Choose a new password for your account.':'Your learning workspace, across devices.'}</p>
 {phase==='login'?<><form onSubmit={login}>
 {mode!=='reset'&&<label>Email<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>}
 {mode!=='forgot'&&<><label>{mode==='reset'?'New password':'Password'}<input type={visible?'text':'password'} autoComplete={mode==='signin'?'current-password':'new-password'} required value={password} onChange={e=>setPassword(e.target.value)}/></label><label style={{display:'flex',alignItems:'center',gap:8,fontSize:13}}><input style={{width:18}} type="checkbox" checked={visible} onChange={e=>setVisible(e.target.checked)}/> Show password</label></>}
 {(mode==='signup'||mode==='reset')&&<label>Confirm password<input type={visible?'text':'password'} autoComplete="new-password" required value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)}/></label>}
 <p role="status" aria-live="polite" style={{color:"#a5d8ed",overflowWrap:"anywhere"}}>{message}</p><button disabled={working}>{working?'Please wait…':mode==='signup'?'Create account':mode==='forgot'?'Send reset link':mode==='reset'?'Update password':'Sign in'}</button></form>
 {(mode==='signin'||mode==='signup')&&<><div style={{display:'flex',alignItems:'center',gap:12,margin:'18px 0 12px',fontSize:12,opacity:.7}}><span style={{height:1,background:'currentColor',flex:1,opacity:.3}}/>or continue with<span style={{height:1,background:'currentColor',flex:1,opacity:.3}}/></div><button type="button" disabled={working} onClick={()=>void googleLogin()} style={{display:'flex',justifyContent:'center',alignItems:'center',gap:12,background:'#fff',color:'#202124',border:'1px solid #dadce0',width:'100%',minHeight:46,borderRadius:10}}><svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 1.9-6.9 1.9-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44z"/><path fill="#FBBC05" d="M12.6 27.5a12 12 0 0 1 0-7v-5.3H5.8a20 20 0 0 0 0 17.6z"/><path fill="#EA4335" d="M24 12.1c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6.1 29.5 4 24 4A20 20 0 0 0 5.8 15.2l6.8 5.3c1.6-4.8 6.1-8.4 11.4-8.4z"/></svg>Continue with Google</button></>}{mode==='signin'?<><button disabled={working} onClick={()=>switchMode('forgot')}>Forgot password?</button><button disabled={working} onClick={()=>switchMode('signup')}>Create account</button></>:mode!=='reset'?<button disabled={working} onClick={()=>{window.history.replaceState(null,'',window.location.pathname);switchMode('signin');}}>Back to sign in</button>:<button disabled={working} onClick={async()=>{await client.current!.auth.signOut({scope:'local'});window.history.replaceState(null,'',window.location.pathname);switchMode('signin');}}>Cancel reset</button>}</>:phase==='loading'?<p>Checking account…</p>:<button onClick={()=>window.location.reload()}>Retry</button>}
 {phase==='blocked'&&client.current&&<button onClick={async()=>{await client.current!.auth.signOut({scope:'local'});window.location.reload();}}>Sign out / change account</button>}<p role="status">{phase!=='login'?message:''}</p><small>Your study data is private to your account. AI availability depends on the provider’s quota. Use a personal browser.</small></div></main>;
 return <><div className="cloud-bar"><div><strong>STUDY OS CLOUD</strong><span role="status">{working?'Syncing…':message}</span></div><details className="cloud-controls"><summary>Account & sync</summary><div className="cloud-actions"><p style={{overflowWrap:"anywhere"}}>{accountEmail}</p><button disabled={working} onClick={()=>{if(!remotePending||window.confirm("Finish any active recording or unsaved work first. Loading cloud data will reopen the workspace. Continue?"))void sync({pull:true});}}>Sync now{remotePending?' •':''}</button><button onClick={backup}>Backup</button><button disabled={working} onClick={()=>void logout()}>Sign out</button></div></details></div>{conflict&&<div className="cloud-warning"><p>Sync conflict. Back up your device before selecting a version. Choosing one replaces the synced records on the other side.</p><button disabled={working} onClick={()=>void choose('local')}>Keep this device</button> <button disabled={working} onClick={()=>void choose('cloud')}>Keep cloud version</button></div>}<div key={epoch}>{children}</div></>;
}
