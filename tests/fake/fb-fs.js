const S = window.__DB;
export const getFirestore = () => ({});
const P = a => a.join("/");
export const doc = (db, ...p) => ({path:P(p), id:p[p.length-1]});
export const collection = (db, ...p) => ({path:P(p), col:true, cons:[]});
export const where = (f,op,v)=>({t:"w",f,op,v}); export const orderBy=(f,d)=>({t:"o",f,d}); export const limit=n=>({t:"l",n});
export const query = (c, ...cons) => ({...c, cons:[...(c.cons||[]),...cons]});
export class Timestamp{constructor(d){this.d=d} toDate(){return this.d} toString(){return this.d.toISOString()} static fromDate(d){return new Timestamp(d)}}
export const serverTimestamp = () => new Timestamp(new Date());
const snap = (id,d,path)=>({id, ref:{path,id}, exists:()=>d!==undefined, data:()=>d});
const J=v=>JSON.parse(JSON.stringify(v??null,(k,x)=>x&&x.toDate?"@"+x.d.toISOString():x,0));
const OPS=(window.__OPS=window.__OPS||[]); const log=(op,r,b,a,cons)=>{ try{ OPS.push({op,path:r.path,before:J(b),after:J(a),cons:cons||[],now:Date.now(),user:localStorage.getItem("t_user")}); }catch(e){} };
const NOW=Symbol(); const app=(o,d,merge)=>{ const x=merge?{...(o||{})}:{}; for(const k in d){ const v=d[k]; if(merge&&k.includes(".")){ const [p,q]=k.split("."); x[p]=app(o?.[p],{[q]:v},true); continue; } if(v&&v.__inc!==undefined) x[k]=(+o?.[k]||0)+v.__inc; else if(v&&v.__del) delete x[k]; else if(v&&v.__un) x[k]=[...(o?.[k]||[]).filter(z=>!v.__un.includes(z)),...v.__un]; else if(v&&v.__rm) x[k]=(o?.[k]||[]).filter(z=>!v.__rm.includes(z)); else x[k]=v; } return x; };
const w=(op,r,d,merge)=>{ const b=S[r.path], a=op==="delete"?undefined:app(b,d,merge); log(op==="delete"?"delete":b===undefined?"create":"update",r,b,a); if(a===undefined) delete S[r.path]; else S[r.path]=a; };
// window.__lag: شبكة بطيئة للفحص
export const getDoc = async r => { await window.__lag?.(r.path); log("get",r,S[r.path]); return snap(r.id, S[r.path], r.path); };
export async function getDocs(q){ await window.__lag?.("["+q.path+"]"); log("list",q,null,null,q.cons);
  let rows = Object.keys(S).filter(k=>k.startsWith(q.path+"/") && !k.slice(q.path.length+1).includes("/")).map(k=>({id:k.split("/").pop(), d:S[k]}));
  for(const c of q.cons){ if(c.t==="w") rows=rows.filter(r=>c.op==="array-contains"?(r.d[c.f]||[]).includes(c.v):c.op==="=="?r.d[c.f]===c.v:c.op==="<="?(r.d[c.f]!=null&&r.d[c.f]<=c.v):(r.d[c.f]!=null&&r.d[c.f]>=c.v));
    if(c.t==="o") rows.sort((a,b)=>String(a.d[c.f]).localeCompare(String(b.d[c.f]))*(c.d==="desc"?-1:1));
    if(c.t==="l") rows=rows.slice(0,c.n); }
  const docs=rows.map(r=>snap(r.id,r.d,q.path+"/"+r.id)); return {docs, empty:!docs.length};
}
export const setDoc=async(r,d,o)=>w("set",r,d,o?.merge); export const addDoc=async(c,d)=>{const id=("x"+String(Math.random()).slice(2)+"00000000000000000000").slice(0,20); const r={id,path:c.path+"/"+id}; w("set",r,d); return r;};
export const updateDoc=async(r,d)=>{ if(!S[r.path]) throw new Error("no doc"); w("set",r,d,true); }; export const deleteDoc=async r=>w("delete",r);
export const runTransaction=async(db,fn)=>{ const q=[]; const v=await fn({get:getDoc,set:(r,d,o)=>q.push(()=>w("set",r,d,o?.merge)),update:(r,d)=>q.push(()=>w("set",r,d,true)),delete:r=>q.push(()=>w("delete",r))}); const n=OPS.length, b=J(S); q.forEach(f=>f()); const a2=J(S); OPS.slice(n).forEach(o=>{ o.db=b; o.dbAfter=a2; o.now=Date.now(); }); return v; };
export const writeBatch=()=>{ const q=[]; return { set:(r,d,o)=>{q.push(()=>w("set",r,d,o?.merge))}, update:(r,d)=>{q.push(()=>{ if(!S[r.path]) throw new Error("no doc"); w("set",r,d,true); })}, delete:r=>{q.push(()=>w("delete",r))}, commit:async()=>{ const n=OPS.length, b=J(S); q.forEach(f=>f()); const a=J(S); OPS.slice(n).forEach(o=>{ o.db=b; o.dbAfter=a; o.now=Date.now(); }); } }; };
export const arrayUnion=(...a)=>({__un:a}); export const arrayRemove=(...a)=>({__rm:a});
export const increment=n=>({__inc:n}); export const deleteField=()=>({__del:1});

export const onSnapshot=(r,cb)=>{ let last; const go=()=>{ const j=JSON.stringify(S[r.path]); if(j===last) return; if(last===undefined) log("get",r,S[r.path]); last=j; cb(snap(r.id,S[r.path]===undefined?undefined:{...S[r.path]},r.path)); }; const t=setInterval(go,200); setTimeout(go,30); return ()=>clearInterval(t); };
