// Only study records are synced. Navigation, running timers and active attempts stay device-local.
export type Snapshot = Record<string,string>;
export const isStudyKey=(k:string)=>['study-os-notes','study-os-subjects','study-os-tasks','study-os-ai-chat','study-os-lecture-history','study-os-activity','study-os-theme'].includes(k)||['study-os-flashcards:','study-os-revision:','study-os-schedule:'].some(p=>k.startsWith(p));
export function snapshot():Snapshot {return Object.fromEntries(Object.keys(localStorage).filter(isStudyKey).sort().map(k=>[k,localStorage.getItem(k)!]));}
export function validate(value:unknown):Snapshot {
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Invalid cloud data. Nothing replaced.');
 const out:Snapshot={};for(const [k,v] of Object.entries(value)){if(!isStudyKey(k)||typeof v!=='string')throw new Error('Unexpected cloud data. Nothing replaced.');JSON.parse(v);out[k]=v;}return out;
}
export function canonical(s:Snapshot){return JSON.stringify(Object.fromEntries(Object.keys(s).sort().map(k=>[k,s[k]])));}
export async function fingerprint(s:Snapshot){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(s)));return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');}
export function applySnapshot(s:Snapshot){const old=snapshot();try{for(const k of Object.keys(old))if(!(k in s))localStorage.removeItem(k);for(const [k,v] of Object.entries(s))localStorage.setItem(k,v);}catch(e){for(const k of Object.keys(snapshot()))if(!(k in old))localStorage.removeItem(k);for(const [k,v] of Object.entries(old))localStorage.setItem(k,v);throw e;}}
export type Baseline={revision:string|null;hash:string};
export function baseline(uid:string):Baseline|null{try{const b=JSON.parse(localStorage.getItem('skywalker-sync:'+uid)||'null');return b&&typeof b.hash==='string'&&(b.revision===null||typeof b.revision==='string')?b:null;}catch{return null;}}
export function saveBaseline(uid:string,b:Baseline){localStorage.setItem('skywalker-sync:'+uid,JSON.stringify(b));}
export type SyncDecision='same'|'upload'|'download'|'conflict';
export function decide(localHash:string,remoteHash:string,base:Baseline|null,localEmpty:boolean,remoteExists:boolean):SyncDecision{
 if(localHash===remoteHash)return 'same';
 if(!base){if(!remoteExists)return 'upload';if(localEmpty)return 'download';return 'conflict';}
 if(localHash===base.hash)return 'download';if(remoteHash===base.hash)return 'upload';return 'conflict';
}
