import { useEffect, useState } from "react";
import { Result, shareText, useBackup } from "./Workspace";
import { trackEvent } from "./lib/track";
type Settings={capacity:8|16|32;padded:boolean};
type Op="produce"|"consume";
type Queue={head:number;tail:number;slots:(number|null)[];operations:number;crossings:number;owner:Op|null;message:string};
const initial=():Settings=>({capacity:16,padded:false});
function valid(v:unknown):v is Settings{
 if(!v||typeof v!=="object")return false;const s=v as Settings;
 return [8,16,32].includes(s.capacity)&&typeof s.padded==="boolean";
}
const fresh=(n:number):Queue=>({head:0,tail:0,slots:Array(n).fill(null),operations:0,crossings:0,owner:null,message:"Queue empty"});
export function step(q:Queue,op:Op):Queue{
 const n=q.slots.length,head=q.head&(n-1),tail=q.tail&(n-1);
 const slots=[...q.slots],crossing=q.owner!==null&&op!==q.owner?1:0;
 if(op==="produce"){
  if(q.head-q.tail===n)return {...q,message:"Queue full · producer waits"};
  slots[head]=q.head+1;return {...q,slots,head:q.head+1,operations:q.operations+1,crossings:q.crossings+crossing,owner:op,message:"Produced tick "+(q.head+1)+" at slot "+head};
 }
 if(q.head===q.tail)return {...q,message:"Queue empty · consumer waits"};
 const value=slots[tail];slots[tail]=null;return {...q,slots,tail:q.tail+1,operations:q.operations+1,crossings:q.crossings+crossing,owner:op,message:"Consumed tick "+value+" from slot "+tail};
}
const rust=[
 '// Cargo.toml: rtrb = "0.3"',
 'use rtrb::RingBuffer;',
 'use std::sync::atomic::AtomicUsize;',
 '',
 '#[repr(align(64))]',
 'struct CachePaddedCursor(AtomicUsize);',
 '',
 'fn main() {',
 '    let (mut producer, mut consumer) = RingBuffer::new(16);',
 '    assert!(producer.push(42_u64).is_ok());',
 '    assert_eq!(consumer.pop().ok(), Some(42));',
 '}',
].join("\n");
export default function Tool(){
 const {value,save,controls,setNotice}=useBackup(valid,initial),[q,setQ]=useState(()=>fresh(value.capacity)),[auto,setAuto]=useState(false);
 useEffect(()=>{setQ(fresh(value.capacity));},[value.capacity]);
 useEffect(()=>{
  if(!auto)return;
  const timer=setInterval(()=>setQ(prev=>step(prev,prev.head-prev.tail<prev.slots.length/2?"produce":"consume")),220);
  return()=>clearInterval(timer);
 },[auto]);
 const n=q.slots.length,head=q.head&(n-1),tail=q.tail&(n-1);
 const invalid=value.padded?0:q.crossings;
 const avg=q.operations?+(14+68*invalid/q.operations).toFixed(2):14;
 return <><section className="ui-card tool-panel"><h2>SPSC queue</h2>
 <div className="tool-actions"><label>Capacity <select aria-label="Capacity" value={value.capacity} onChange={e=>{setAuto(false);save({...value,capacity:Number(e.target.value) as Settings["capacity"]});}}>{[8,16,32].map(n=><option key={n}>{n}</option>)}</select></label>
 <label><input type="checkbox" checked={value.padded} onChange={e=>{setAuto(false);setQ(fresh(value.capacity));save({...value,padded:e.target.checked});trackEvent("activate");}}/> Cache-line padding</label></div>
 <div className="tool-actions"><button className="ui-btn-primary" onClick={()=>setQ(old=>step(old,"produce"))}>Produce Tick</button>
 <button className="button-outline" onClick={()=>setQ(old=>step(old,"consume"))}>Consume Tick</button>
 <button className="button-outline" onClick={()=>{setQ(old=>Array.from({length:8}).reduce<Queue>(next=>step(next,"produce"),old));trackEvent("activate");}}>Burst 8 Ticks</button>
 <button className="button-outline" aria-pressed={auto} onClick={()=>setAuto(!auto)}>{auto?"Stop auto-run":"Auto-run"}</button></div>
 <div className="ring-layout" data-padded={value.padded}>
 <div><small>Producer · Core 0</small><strong>Head {q.head}</strong><span>{q.owner==="produce"?"Modified":q.owner==="consume"&&!value.padded?"Invalid":"Ready"}</span></div>
 <div><small>Consumer · Core 1</small><strong>Tail {q.tail}</strong><span>{q.owner==="consume"?"Modified":q.owner==="produce"&&!value.padded?"Invalid":"Ready"}</span></div>
 </div><p className="tool-help">{value.padded?"Two independent 64-byte cursor lines.":"Both cursors occupy one modeled 64-byte cache line."} Slot index = cursor &amp; {n-1}.</p>
 <div className="ring-slots">{q.slots.map((item,i)=><div className="ring-slot" key={i} data-filled={item!==null}><small>{i}</small><strong>{item??"—"}</strong><span>{head===i?"H":""}{tail===i?"T":""}</span></div>)}</div>
 <p role="status">{q.message}</p>
 <div className="tool-result-grid"><Result label="Buffered ticks">{q.head-q.tail}/{n}</Result><Result label="Modeled L1 invalidations">{invalid}</Result>
 <Result label="Estimated mean cost">{avg} ns/op</Result><Result label="Padded baseline">14 ns/op</Result></div>
 <p className="tool-help">The model adds 68 ns for transfers of the shared cursor line between cores. Separate cursor lines avoid that modeled penalty. Measurements depend on the CPU and workload. A real queue publishes slot writes before a release update and reads published cursors with acquire ordering.</p>
 </section><section className="ui-card tool-panel"><h2>Rust example</h2><pre className="tool-code">{rust}</pre><button className="button-outline" onClick={async()=>{try{await shareText(rust);setNotice("Rust example copied.");}catch{setNotice("Couldn’t copy the example.");}}}>Copy Rust example</button></section>{controls}</>;
}
