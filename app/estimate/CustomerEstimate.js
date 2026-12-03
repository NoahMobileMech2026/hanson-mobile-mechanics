"use client";
import { useEffect,useState } from "react";
import { createClient } from "@supabase/supabase-js";
const money = new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"});
export default function CustomerEstimate() {
  const [estimate,setEstimate]=useState(null);
  const [loading,setLoading]=useState(true);
  useEffect(()=>{
    let active=true;
    async function load(){
      try{
        const token=window.location.hash.slice(1);
        if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token))return;
        const client=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:(url,options)=>fetch(url,{...options,cache:"no-store"})}});
        const {data,error}=await client.rpc("read_shared_estimate",{p_token:token});
        if(active&&!error&&data)setEstimate(data);
      }catch{}finally{if(active)setLoading(false);}
    }
    load();
    return()=>{active=false;};
  },[]);
  if(loading)return <main className="admin-loading">Loading your estimate...</main>;
  if(!estimate)return <main style={{padding:"2rem",maxWidth:640,margin:"auto"}}><h1>Estimate unavailable</h1><p>This link may have expired or been replaced. Contact Hanson’s Mobile Mechanics for a new copy.</p><a href="tel:+15152273331">Call 515-227-3331</a></main>;
  return <main style={{maxWidth:960,margin:"auto",padding:"16px"}}>
    <div className="no-print" style={{display:"flex",justifyContent:"space-between",flexWrap:"wrap",gap:12,marginBottom:16}}>
      <a className="btn btn-secondary" href="tel:+15152273331">Questions? Call us</a>
      <button className="btn btn-primary" onClick={()=>window.print()}>Print / Save PDF</button>
    </div>
    <section className="invoice-sheet">
      <div className="invoice-brand-row"><div><h1>Hanson’s Mobile Mechanics</h1><p>Webster City, Iowa · 515-227-3331</p></div><div className="invoice-number-block"><strong>ESTIMATE</strong><span>#{estimate.number}</span></div></div>
      <div className="invoice-meta-grid">
        <div><span className="invoice-label">Prepared for</span><strong>{estimate.customer || "Customer"}</strong></div>
        <div><span className="invoice-label">Vehicle</span><strong>{estimate.vehicle || "To be confirmed"}</strong></div>
        <div><span className="invoice-label">Valid until</span><strong>{estimate.valid_until || "Contact us to confirm"}</strong></div>
      </div>
      <div style={{overflowX:"auto"}}><table className="invoice-table"><thead><tr><th>Description</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead><tbody>
        {estimate.items.map((item,index)=><tr key={index}><td><strong>{item.description}</strong><small>{item.type}</small></td><td>{item.quantity}</td><td>{money.format(Number(item.unit_price))}</td><td>{money.format(Number(item.line_total))}</td></tr>)}
      </tbody></table></div>
      <div className="invoice-totals"><div><span>Subtotal</span><strong>{money.format(Number(estimate.subtotal))}</strong></div><div><span>Tax</span><strong>{money.format(Number(estimate.tax))}</strong></div><div className="invoice-grand"><span>Estimated Total</span><strong>{money.format(Number(estimate.total))}</strong></div></div>
      {estimate.notes&&<div className="invoice-note"><strong>Notes</strong><p style={{whiteSpace:"pre-wrap"}}>{estimate.notes}</p></div>}
      <p style={{color:"#555",fontSize:14}}>Estimate shared {new Date(estimate.shared_at).toLocaleDateString()}. This is an estimate, not an invoice or payment request. Contact us to confirm or discuss the work.</p>
    </section>
  </main>;
}
