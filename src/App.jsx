import { useState, useEffect, useRef } from "react";
import { api, setAuthToken, loadStoredToken } from "./api.js";

/* ============================================================
   STAYMITRA — Hotel Management System
   Design language: Indian heritage hospitality.
   Obsidian + brass + ivory. Serif numerals, hairline rules,
   ledger-style tables. No emoji, no neon glow, no gradients
   except the single brass accent used sparingly.
   ============================================================ */

const uid = () => Math.random().toString(36).slice(2,8).toUpperCase();
const today = () => new Date().toISOString().split("T")[0];
const fmt = n => "₹" + Number(n||0).toLocaleString("en-IN");
const fmtD = d => d ? new Date(d).toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"}) : "—";
const nts = (a,b) => Math.max(1,Math.round((new Date(b)-new Date(a))/86400000));
const GST = 0.18;
const TYPES = ["Standard","Deluxe","Suite","Premium","Executive"];
const PRICES = {Standard:1500,Deluxe:2500,Suite:5000,Premium:3500,Executive:4000};
const FLOORS = [1,2,3,4];
const PAY = ["Cash","UPI","Card","Net Banking","Wallet","Cheque"];
const SOURCES = ["Walk-in","OTA","Direct Call","WhatsApp","Agent","Website"];

/* ---------- Design tokens ---------- */
const C = {
  bg:      "#0B0E12",   // obsidian base
  panel:   "#12161D",   // sidebar / header panel
  card:    "#161B23",   // card surface
  cardAlt: "#1A2029",   // alternating row
  line:    "#262C36",   // hairline border
  lineLt:  "#323A46",   // slightly stronger rule
  ivory:   "#F2EEE4",   // primary text on dark
  parch:   "#D9D2C0",   // secondary text (parchment)
  fade:    "#7C8390",   // muted/tertiary text
  ghost:   "#4B5160",   // disabled/quiet
  brass:   "#C9A227",   // signature accent — luxury brass
  brassLt: "#E2C158",
  brassDk: "#8F6F12",
  emerald: "#1F6E52",   // secondary accent — heritage green
  emeraldLt:"#3C9874",
  wine:    "#8C3A35",   // alerts / negative — deep wine, not neon red
  wineLt:  "#C2564E",
  slate:   "#3E5A78",   // info blue, desaturated
  slateLt: "#6E92B5",
  amber:   "#A87B2A",   // warning, warm not neon
};

const SERIF = "'Source Serif 4','Georgia','Iowan Old Style',serif";
const SANS  = "'Inter','Helvetica Neue',Arial,sans-serif";

/* status -> token color */
const SC = {
  Available:C.emerald, Occupied:C.brass, Blocked:C.wine, Maintenance:C.amber, Cleaning:C.slate,
  "Checked In":C.emerald, "Expected":C.slate, "Checked Out":C.fade, "Cancelled":C.wine, "Due Out":C.amber,
  Online:C.emerald, Offline:C.wine, Active:C.emerald, Inactive:C.wine,
  Present:C.emerald, Absent:C.wine, Open:C.wine, Resolved:C.emerald,
  Unclaimed:C.amber, Returned:C.emerald, Done:C.emerald,
  Preparing:C.amber, Ready:C.emerald, Placed:C.slate, Served:C.fade,
  Received:C.slate, Washing:C.slate, Ironing:C.brass, Delivered:C.emerald,
};

/* NOTE: useLS (localStorage hook) and the local seedRooms/seedGuests/
   seedBookings/seedStaff generators that used to live here have been
   removed. All of that data now comes from the real backend API
   (see src/api.js and server/db/seed.js) — this frontend file is no
   longer the source of truth for any hotel data. */

const USERS=[
  {id:"U001",name:"Rajesh Verma",username:"superadmin",password:"super123",role:"superadmin",hotel:"All Branches",active:true,lastLogin:"Just now",avatar:"RV"},
  {id:"U002",name:"Anita Sharma",username:"admin",password:"admin123",role:"admin",hotel:"Staymitra Delhi",active:true,lastLogin:"2h ago",avatar:"AS"},
  {id:"U003",name:"Ravi Kumar",username:"reception",password:"recep123",role:"receptionist",hotel:"Staymitra Delhi",active:true,lastLogin:"30m ago",avatar:"RK"},
  {id:"U004",name:"Sunita Devi",username:"housekeep",password:"house123",role:"housekeeping",hotel:"Staymitra Delhi",active:true,lastLogin:"1h ago",avatar:"SD"},
];

const ROLES={
  superadmin:{label:"Super Admin",color:C.brass,mark:"SA",pages:["dash","book","rooms","guests","billing","pos","hk","staff","crm","nightaudit","reports","ai","cctv","admin"]},
  admin:{label:"Admin",color:C.emerald,mark:"AD",pages:["dash","book","rooms","guests","billing","pos","hk","staff","crm","nightaudit","reports","ai","cctv"]},
  receptionist:{label:"Receptionist",color:C.slateLt,mark:"RC",pages:["dash","book","rooms","guests","billing","pos","crm"]},
  housekeeping:{label:"Housekeeping",color:C.amber,mark:"HK",pages:["dash","rooms","hk"]},
  chef:{label:"Chef",color:C.wineLt,mark:"CH",pages:["dash","kitchen"]},
};
/* ============================================================
   MICRO COMPONENTS — the visual signature lives here
   ============================================================ */

/* Eyebrow label — small caps, letter-spaced, brass rule beneath */
const Eyebrow = ({children,color=C.brass})=>(
  <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:14}}>
    <span style={{width:14,height:1,background:color}}/>
    <span style={{fontSize:10.5,letterSpacing:"0.16em",textTransform:"uppercase",color,fontWeight:600,fontFamily:SANS}}>{children}</span>
  </div>
);

/* Ledger number — serif, tabular, the core visual signature */
const Ledger = ({value,size=34,color=C.ivory,money=false})=>(
  <span style={{fontFamily:SERIF,fontSize:size,fontWeight:600,color,letterSpacing:"-0.01em",fontVariantNumeric:"tabular-nums",lineHeight:1}}>
    {money?fmt(value):value}
  </span>
);

const Badge = ({s,sm})=>(
  <span style={{
    display:"inline-flex",alignItems:"center",gap:5,
    fontFamily:SANS,fontSize:sm?9.5:10.5,fontWeight:600,letterSpacing:"0.04em",textTransform:"uppercase",
    color:SC[s]||C.fade, padding:sm?"2px 0":"3px 0"
  }}>
    <span style={{width:5,height:5,borderRadius:"50%",background:SC[s]||C.fade,flexShrink:0}}/>
    {s}
  </span>
);

const Chip = ({children,color=C.slateLt})=>(
  <span style={{fontFamily:SANS,fontSize:10,fontWeight:600,letterSpacing:"0.03em",color,
    border:`1px solid ${color}55`,borderRadius:3,padding:"2px 8px",whiteSpace:"nowrap"}}>{children}</span>
);

/* Card — flat panel, hairline border, no shadow/glow by default */
const Card = ({children,style={},onClick,accent})=>(
  <div onClick={onClick} style={{
    background:C.card, border:`1px solid ${C.line}`,
    borderTop: accent?`2px solid ${accent}`:`1px solid ${C.line}`,
    borderRadius:3, padding:20, cursor:onClick?"pointer":"default", ...style
  }}>{children}</div>
);

const Btn = ({children,onClick,color=C.brass,sm,outline,disabled,full,style={}})=>{
  const [hov,setHov]=useState(false);
  const [down,setDown]=useState(false);
  const isDark = color===C.brass; // brass needs dark text; every other token gets light text
  const baseFill = outline ? "transparent" : color;
  const fillColor = disabled ? C.ghost : (hov && !outline ? shade(color, isDark?-12:14) : baseFill);
  const textColor = disabled ? C.ghost
    : outline ? (hov?shade(color,isDark?-10:18):color)
    : (isDark ? "#0B0E12" : C.ivory);
  return (
    <button
      onClick={onClick} disabled={disabled}
      onMouseEnter={()=>setHov(true)} onMouseLeave={()=>{setHov(false);setDown(false);}}
      onMouseDown={()=>setDown(true)} onMouseUp={()=>setDown(false)}
      style={{
        fontFamily:SANS,
        background: disabled ? "transparent" : fillColor,
        border:`1px solid ${disabled?C.ghost:color}`,
        color:textColor,
        borderRadius:1,
        padding:sm?"7px 15px":"11px 22px",
        fontSize:sm?10.5:12,
        fontWeight:600,
        letterSpacing:"0.07em",
        textTransform: sm ? "uppercase" : "none",
        cursor:disabled?"not-allowed":"pointer",
        opacity:disabled?0.4:1,
        width:full?"100%":"auto",
        display:"inline-flex",alignItems:"center",justifyContent:"center",gap:7,
        transform: down && !disabled ? "translateY(1px)" : "translateY(0)",
        boxShadow: !outline && !disabled
          ? (down ? "none" : `0 1px 0 ${shade(color,-30)}, 0 ${hov?3:1}px ${hov?8:2}px #00000055`)
          : "none",
        transition:"background 120ms ease, box-shadow 120ms ease, transform 80ms ease, color 120ms ease, border-color 120ms ease",
        ...style
      }}>{children}</button>
  );
};
/* darken/lighten a hex color by pct (-100..100) */
function shade(hex, pct){
  const n = hex.replace("#","");
  const num = parseInt(n.length===3 ? n.split("").map(c=>c+c).join("") : n, 16);
  let r=(num>>16)&255, g=(num>>8)&255, b=num&255;
  const amt = Math.round(2.55*pct);
  r=Math.max(0,Math.min(255,r+amt)); g=Math.max(0,Math.min(255,g+amt)); b=Math.max(0,Math.min(255,b+amt));
  return "#"+[r,g,b].map(v=>v.toString(16).padStart(2,"0")).join("");
}

const Inp = ({label,value,onChange,type="text",options,placeholder,req,style={}})=>(
  <div style={{display:"flex",flexDirection:"column",gap:6,...style}}>
    {label&&<label style={{fontFamily:SANS,fontSize:10.5,color:C.fade,fontWeight:600,letterSpacing:"0.05em",textTransform:"uppercase"}}>{label}{req&&<span style={{color:C.wineLt}}> *</span>}</label>}
    {options
      ?<select value={value} onChange={e=>onChange(e.target.value)} style={{fontFamily:SANS,background:C.bg,border:`1px solid ${C.line}`,borderRadius:2,padding:"10px 12px",color:C.ivory,fontSize:13}}>
         <option value="">Select…</option>
         {options.map(o=><option key={o.v??o} value={o.v??o}>{o.l??o}</option>)}
       </select>
      :<input type={type} value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder}
         style={{fontFamily:SANS,background:C.bg,border:`1px solid ${C.line}`,borderRadius:2,padding:"10px 12px",color:C.ivory,fontSize:13,outline:"none",width:"100%",boxSizing:"border-box"}}/>}
  </div>
);

const Modal = ({title,sub,onClose,children,wide})=>(
  <div style={{position:"fixed",inset:0,background:"#000000cc",zIndex:9999,display:"flex",alignItems:"center",justifyContent:"center",padding:20}}>
    <div style={{background:C.panel,border:`1px solid ${C.lineLt}`,borderRadius:3,width:wide?780:480,maxWidth:"95vw",maxHeight:"92vh",overflowY:"auto",boxShadow:"0 30px 80px #000000aa"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",padding:"22px 28px",borderBottom:`1px solid ${C.line}`,position:"sticky",top:0,background:C.panel,zIndex:1}}>
        <div>
          <div style={{fontFamily:SERIF,fontWeight:600,fontSize:19,color:C.ivory}}>{title}</div>
          {sub&&<div style={{fontFamily:SANS,fontSize:11,color:C.fade,marginTop:4}}>{sub}</div>}
        </div>
        <button onClick={onClose} style={{background:"transparent",border:`1px solid ${C.line}`,color:C.fade,fontSize:14,cursor:"pointer",width:30,height:30,borderRadius:2,display:"flex",alignItems:"center",justifyContent:"center"}}>✕</button>
      </div>
      <div style={{padding:28}}>{children}</div>
    </div>
  </div>
);

const G = ({cols=2,gap=16,children,style={}})=>(
  <div style={{display:"grid",gridTemplateColumns:`repeat(${cols},1fr)`,gap,...style}}>{children}</div>
);

/* Hairline divider with optional label, used to break sections like a ledger */
const Rule = ({label})=>(
  <div style={{display:"flex",alignItems:"center",gap:10,margin:"4px 0 14px"}}>
    {label && <span style={{fontFamily:SANS,fontSize:10,letterSpacing:"0.12em",textTransform:"uppercase",color:C.fade,whiteSpace:"nowrap"}}>{label}</span>}
    <span style={{flex:1,height:1,background:C.line}}/>
  </div>
);

/* Thin sparkline, brass or token-colored, no fill glow */
function Spark({data,color=C.brass,h=30}){
  const max=Math.max(...data,1),min=Math.min(...data),range=max-min||1;
  const W=100,H=h,pts=data.map((v,i)=>`${(i/(data.length-1))*W},${H-((v-min)/range)*(H-4)+2}`).join(" ");
  return(
    <svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.25" strokeLinejoin="round" opacity="0.85"/>
    </svg>
  );
}

/* Ring gauge — thin brass arc, serif number center, no glow */
function Ring({pct,size=104,color=C.brass}){
  const r=(size/2)-7,circ=2*Math.PI*r,dash=(pct/100)*circ,cx=size/2,cy=size/2;
  return(
    <div style={{position:"relative",width:size,height:size,flexShrink:0}}>
      <svg width={size} height={size} style={{transform:"rotate(-90deg)"}}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={C.line} strokeWidth="1.5"/>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth="2"
          strokeDasharray={`${dash} ${circ}`} strokeLinecap="butt"/>
      </svg>
      <div style={{position:"absolute",inset:0,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center"}}>
        <Ledger value={pct} size={24} color={color}/>
        <span style={{fontFamily:SANS,fontSize:8.5,color:C.fade,letterSpacing:"0.1em",marginTop:2}}>PERCENT</span>
      </div>
    </div>
  );
}

function LiveClock(){
  const [t,st]=useState(new Date());
  useEffect(()=>{const iv=setInterval(()=>st(new Date()),1000);return()=>clearInterval(iv);},[]);
  return(
    <div style={{textAlign:"center"}}>
      <div style={{fontFamily:SERIF,fontSize:34,fontWeight:600,color:C.ivory,letterSpacing:"0.02em",fontVariantNumeric:"tabular-nums"}}>
        {t.toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false})}
      </div>
      <div style={{fontFamily:SANS,fontSize:10.5,color:C.fade,letterSpacing:"0.04em",marginTop:6,textTransform:"uppercase"}}>
        {t.toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric"})}
      </div>
    </div>
  );
}

/* Initial avatar — brass-ringed circle, no photo/emoji */
const Avatar = ({name,size=34,color=C.brass})=>(
  <div style={{width:size,height:size,borderRadius:"50%",border:`1px solid ${color}`,
    display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,
    fontFamily:SERIF,fontWeight:600,fontSize:size*0.4,color}}>
    {(name||"").charAt(0).toUpperCase()}
  </div>
);
/* ============================================================
   DASHBOARD
   ============================================================ */
function Dashboard({rooms,bookings,guests}){
  const inH=bookings.filter(b=>b.status==="Checked In");
  const exp=bookings.filter(b=>b.status==="Expected"&&b.checkin===today());
  const due=bookings.filter(b=>b.status==="Due Out"||(b.checkout===today()&&b.status==="Checked In"));
  const occ=rooms.filter(r=>r.status==="Occupied");
  const avl=rooms.filter(r=>r.status==="Available");
  const rev=bookings.filter(b=>b.paid).reduce((s,b)=>s+b.total,0);
  const pnd=bookings.filter(b=>!b.paid&&b.status!=="Cancelled").reduce((s,b)=>s+b.balance,0);
  const op=Math.round((occ.length/rooms.length)*100);
  const weekRev=[42000,58000,51000,67000,73000,89000,rev];

  const kpis=[
    {label:"In-House",v:inH.length,sub:`${inH.reduce((s,b)=>s+b.pax,0)} guests`,spark:[62,71,68,74,80,87,op]},
    {label:"Arrivals Today",v:exp.length,sub:"Expected",spark:[3,5,2,8,4,6,exp.length]},
    {label:"Checkouts Today",v:due.length,sub:"Due out",spark:[8,6,10,5,7,9,due.length]},
    {label:"Available",v:avl.length,sub:`of ${rooms.length} rooms`,spark:[14,12,18,10,15,11,avl.length]},
  ];

  const rb=[
    {label:"Occupied",v:occ.length,color:C.brass},
    {label:"Available",v:avl.length,color:C.emerald},
    {label:"Blocked",v:rooms.filter(r=>r.status==="Blocked").length,color:C.wine},
    {label:"Cleaning",v:rooms.filter(r=>r.status==="Cleaning").length,color:C.slateLt},
    {label:"Maintenance",v:rooms.filter(r=>r.status==="Maintenance").length,color:C.amber},
  ];

  return(
    <div style={{display:"flex",flexDirection:"column",gap:24}}>
      <Eyebrow>Overview · {fmtD(today())}</Eyebrow>

      <G cols={4} gap={1} style={{background:C.line,border:`1px solid ${C.line}`}}>
        {kpis.map(k=>(
          <div key={k.label} style={{background:C.card,padding:"20px 22px"}}>
            <div style={{fontFamily:SANS,fontSize:10.5,color:C.fade,letterSpacing:"0.06em",textTransform:"uppercase",marginBottom:10}}>{k.label}</div>
            <Ledger value={k.v} size={36}/>
            <div style={{fontFamily:SANS,fontSize:11,color:C.fade,marginTop:6,marginBottom:12}}>{k.sub}</div>
            <Spark data={k.spark} color={C.brass}/>
          </div>
        ))}
      </G>

      <G cols={3} gap={1} style={{background:C.line,border:`1px solid ${C.line}`}}>
        <div style={{background:C.card,padding:"20px 22px"}}>
          <div style={{fontFamily:SANS,fontSize:10.5,color:C.fade,letterSpacing:"0.06em",textTransform:"uppercase",marginBottom:6}}>Revenue Today</div>
          <Ledger value={rev} money size={28} color={C.emeraldLt}/>
        </div>
        <div style={{background:C.card,padding:"20px 22px"}}>
          <div style={{fontFamily:SANS,fontSize:10.5,color:C.fade,letterSpacing:"0.06em",textTransform:"uppercase",marginBottom:6}}>Pending Collection</div>
          <Ledger value={pnd} money size={28} color={C.wineLt}/>
        </div>
        <div style={{background:C.card,padding:"20px 22px"}}>
          <div style={{fontFamily:SANS,fontSize:10.5,color:C.fade,letterSpacing:"0.06em",textTransform:"uppercase",marginBottom:6}}>GST Collected</div>
          <Ledger value={bookings.filter(b=>b.paid).reduce((s,b)=>s+(b.gst||0),0)} money size={28} color={C.slateLt}/>
        </div>
      </G>

      <G cols={3} gap={18}>
        <Card>
          <Eyebrow color={C.fade}>Room Status</Eyebrow>
          <div style={{display:"flex",alignItems:"center",gap:20}}>
            <Ring pct={op}/>
            <div style={{flex:1}}>
              {rb.map(r=>(
                <div key={r.label} style={{display:"flex",alignItems:"center",gap:10,padding:"7px 0",borderBottom:`1px solid ${C.line}`}}>
                  <span style={{width:7,height:7,borderRadius:1,background:r.color,flexShrink:0}}/>
                  <span style={{fontFamily:SANS,fontSize:12,color:C.parch,flex:1}}>{r.label}</span>
                  <span style={{fontFamily:SERIF,fontSize:14,fontWeight:600,color:C.ivory}}>{r.v}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:8}}>
            <Eyebrow color={C.fade}>Weekly Revenue</Eyebrow>
            <span style={{fontFamily:SERIF,fontSize:13,color:C.emeraldLt}}>{fmt(weekRev.reduce((a,b)=>a+b,0))}</span>
          </div>
          <div style={{display:"flex",alignItems:"flex-end",gap:8,height:96,marginTop:10}}>
            {weekRev.map((v,i)=>{
              const isT=i===6,h=Math.round((v/Math.max(...weekRev))*84);
              return(
                <div key={i} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:6}}>
                  <div style={{width:"100%",height:h,background:isT?C.brass:C.lineLt,marginTop:"auto"}}/>
                  <div style={{fontFamily:SANS,fontSize:9,color:isT?C.brass:C.fade,letterSpacing:"0.05em"}}>{"MTWTFST"[i]}</div>
                </div>
              );
            })}
          </div>
        </Card>

        <div style={{display:"flex",flexDirection:"column",gap:18}}>
          <Card><LiveClock/></Card>
          <Card>
            <Eyebrow color={C.fade}>Key Metrics</Eyebrow>
            {[["RevPAR",fmt(Math.round(rev/rooms.length))],["VIP Guests",guests.filter(g=>g.vip).length],["Staff on Duty",4]].map(([k,v])=>(
              <div key={k} style={{display:"flex",justifyContent:"space-between",padding:"7px 0",borderBottom:`1px solid ${C.line}`,fontSize:12}}>
                <span style={{fontFamily:SANS,color:C.fade}}>{k}</span>
                <span style={{fontFamily:SERIF,fontWeight:600,color:C.ivory}}>{v}</span>
              </div>
            ))}
          </Card>
        </div>
      </G>

      <G cols={2} gap={18}>
        <Card>
          <Eyebrow color={C.fade}>Today's Activity</Eyebrow>
          {[
            {time:"13:26",ev:"Check-in — Rahul Sharma → Room 101"},
            {time:"12:45",ev:"Booking BK-2042 created via OTA"},
            {time:"12:10",ev:"Payment ₹8,850 received via UPI"},
            {time:"11:30",ev:"Room 205 marked for maintenance"},
            {time:"10:15",ev:"Check-out — Mohammed Ali, Room 302"},
            {time:"09:00",ev:"Night audit completed"},
          ].map((a,i)=>(
            <div key={i} style={{display:"flex",gap:16,padding:"10px 0",borderBottom:i<5?`1px solid ${C.line}`:"none"}}>
              <span style={{fontFamily:SANS,fontSize:11,color:C.fade,minWidth:38,fontVariantNumeric:"tabular-nums"}}>{a.time}</span>
              <span style={{fontFamily:SANS,fontSize:12.5,color:C.parch}}>{a.ev}</span>
            </div>
          ))}
        </Card>
        <Card>
          <Eyebrow color={C.fade}>Operations Summary</Eyebrow>
          {[["Total Rooms",rooms.length],["Occupancy Rate",`${op}%`],
            ["ADR",fmt(inH.length?Math.round(inH.reduce((s,b)=>s+b.price,0)/inH.length):0)],
            ["Blacklisted Guests",guests.filter(g=>g.blacklisted).length],
            ["GST This Month",fmt(bookings.filter(b=>b.paid).reduce((s,b)=>s+(b.gst||0),0))],
          ].map(([k,v])=>(
            <div key={k} style={{display:"flex",justifyContent:"space-between",padding:"9px 0",borderBottom:`1px solid ${C.line}`}}>
              <span style={{fontFamily:SANS,fontSize:12,color:C.fade}}>{k}</span>
              <span style={{fontFamily:SERIF,fontSize:14,fontWeight:600,color:C.ivory}}>{v}</span>
            </div>
          ))}
        </Card>
      </G>
    </div>
  );
}
/* ============================================================
   BOOKINGS
   ============================================================ */
function Bookings({bookings,rooms,refresh}){
  const [modal,setModal]=useState(null);
  const [filter,setFilter]=useState("All");
  const [search,setSearch]=useState("");
  const [receipt,setReceipt]=useState(null);
  const empty={guestName:"",phone:"",roomId:"",checkin:today(),checkout:"",pax:1,source:"Walk-in",payMethod:"Cash",advance:0,notes:""};
  const [form,setForm]=useState(empty);
  const [err,setErr]=useState("");
  const [busy,setBusy]=useState(false);
  const avR=rooms.filter(r=>r.status==="Available");
  const sR=rooms.find(r=>r.id===form.roomId);
  const n=form.checkin&&form.checkout?nts(form.checkin,form.checkout):1;
  const base=sR?sR.price*n:0,gst=Math.round(base*GST),total=base+gst,balance=total-Number(form.advance||0);
  const filtered=bookings.filter(b=>(filter==="All"||b.status===filter)&&(!search||b.guestName.toLowerCase().includes(search.toLowerCase())||b.id.includes(search.toUpperCase())||String(b.roomNumber).includes(search)));

  const submit=async()=>{
    if(!form.guestName||!form.roomId||!form.checkin||!form.checkout){setErr("Please complete the required fields.");return;}
    setBusy(true);setErr("");
    try{
      await api.createBooking({
        guestName:form.guestName, phone:form.phone, roomId:form.roomId,
        checkin:form.checkin, checkout:form.checkout, pax:+form.pax,
        source:form.source, payMethod:form.payMethod, advance:+form.advance||0, notes:form.notes,
      });
      await refresh();
      setModal(null);setForm(empty);
    }catch(e){
      setErr(e.message||"Could not create booking.");
    }finally{
      setBusy(false);
    }
  };

  const action=async(id,status)=>{
    try{
      await api.setBookingStatus(id,status);
      await refresh();
    }catch(e){
      setErr(e.message||"Could not update booking status.");
    }
  };

  return(
    <div style={{display:"flex",flexDirection:"column",gap:18}}>
      <Eyebrow>Reservations</Eyebrow>
      <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}>
        <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search ID, guest, or room…"
          style={{fontFamily:SANS,flex:1,minWidth:200,background:C.card,border:`1px solid ${C.line}`,borderRadius:2,padding:"10px 14px",color:C.ivory,fontSize:13}}/>
        <select value={filter} onChange={e=>setFilter(e.target.value)} style={{fontFamily:SANS,background:C.card,border:`1px solid ${C.line}`,borderRadius:2,padding:"10px 12px",color:C.ivory,fontSize:12}}>
          {["All","Expected","Checked In","Due Out","Checked Out","Cancelled"].map(f=><option key={f}>{f}</option>)}
        </select>
        <Btn onClick={()=>{setModal("new");setForm(empty);setErr("");}}>New Booking</Btn>
      </div>

      <Card style={{padding:0,overflow:"hidden"}}>
        <table style={{width:"100%",borderCollapse:"collapse",fontSize:12.5}}>
          <thead>
            <tr style={{borderBottom:`1px solid ${C.lineLt}`}}>
              {["Booking","Guest","Room","Dates","Amount","Source","Status","Actions"].map(h=>(
                <th key={h} style={{fontFamily:SANS,textAlign:"left",padding:"13px 18px",color:C.fade,fontWeight:600,fontSize:10.5,letterSpacing:"0.06em",textTransform:"uppercase"}}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {!filtered.length&&<tr><td colSpan={8} style={{textAlign:"center",color:C.fade,padding:44,fontFamily:SANS}}>No bookings found</td></tr>}
            {filtered.map((b,i)=>(
              <tr key={b.id} style={{borderBottom:`1px solid ${C.line}`,background:i%2===0?C.card:C.cardAlt}}>
                <td style={{padding:"14px 18px"}}><div style={{fontFamily:SERIF,color:C.brass,fontWeight:600,fontSize:13.5}}>{b.id}</div><div style={{fontFamily:SANS,fontSize:10,color:C.fade,marginTop:2}}>{fmtD(b.createdAt)}</div></td>
                <td style={{padding:"0 18px",fontFamily:SANS}}><div style={{fontWeight:600,color:C.ivory}}>{b.guestName}</div><div style={{fontSize:10,color:C.fade}}>{b.phone} · {b.pax} pax</div></td>
                <td style={{padding:"0 18px",fontFamily:SANS}}><div style={{fontWeight:600,color:C.ivory}}>{b.roomNumber}</div><div style={{fontSize:10,color:C.fade}}>{b.roomType}</div></td>
                <td style={{padding:"0 18px",fontFamily:SANS,fontSize:11,color:C.parch}}>{fmtD(b.checkin)}<br/>{fmtD(b.checkout)}</td>
                <td style={{padding:"0 18px"}}><div style={{fontFamily:SERIF,fontWeight:600,color:C.emeraldLt}}>{fmt(b.total)}</div>{b.balance>0&&<div style={{fontFamily:SANS,fontSize:10,color:C.wineLt}}>Due {fmt(b.balance)}</div>}</td>
                <td style={{padding:"0 18px"}}><Chip>{b.source}</Chip></td>
                <td style={{padding:"0 18px"}}><Badge s={b.status}/></td>
                <td style={{padding:"0 18px"}}>
                  <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                    {b.status==="Expected"&&<Btn sm color={C.emerald} onClick={()=>action(b.id,"Checked In")}>Check In</Btn>}
                    {b.status==="Checked In"&&<Btn sm color={C.slateLt} onClick={()=>action(b.id,"Checked Out")}>Check Out</Btn>}
                    {b.status==="Expected"&&<Btn sm outline color={C.wineLt} onClick={()=>action(b.id,"Cancelled")}>Cancel</Btn>}
                    <Btn sm outline color={C.fade} onClick={()=>setModal(b)}>View</Btn>
                    <Btn sm outline color={C.brass} onClick={()=>setReceipt(b)}>Invoice</Btn>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {modal==="new"&&(
        <Modal title="New Booking" sub="Create a reservation and assign a room" onClose={()=>setModal(null)} wide>
          {err&&<div style={{fontFamily:SANS,border:`1px solid ${C.wine}`,color:C.wineLt,borderRadius:2,padding:"10px 14px",fontSize:12,marginBottom:16}}>{err}</div>}
          <G cols={3} gap={14}>
            <Inp label="Guest Name" req value={form.guestName} onChange={v=>setForm(f=>({...f,guestName:v}))}/>
            <Inp label="Phone" value={form.phone} onChange={v=>setForm(f=>({...f,phone:v}))}/>
            <Inp label="Guests" type="number" value={form.pax} onChange={v=>setForm(f=>({...f,pax:v}))}/>
            <Inp label="Room" req value={form.roomId} onChange={v=>setForm(f=>({...f,roomId:v}))} options={avR.map(r=>({v:r.id,l:`${r.number} · ${r.type} · ${fmt(r.price)}/night`}))}/>
            <Inp label="Check-in" req type="date" value={form.checkin} onChange={v=>setForm(f=>({...f,checkin:v}))}/>
            <Inp label="Check-out" req type="date" value={form.checkout} onChange={v=>setForm(f=>({...f,checkout:v}))}/>
            <Inp label="Source" value={form.source} onChange={v=>setForm(f=>({...f,source:v}))} options={SOURCES}/>
            <Inp label="Payment Method" value={form.payMethod} onChange={v=>setForm(f=>({...f,payMethod:v}))} options={PAY}/>
            <Inp label="Advance (₹)" type="number" value={form.advance} onChange={v=>setForm(f=>({...f,advance:v}))}/>
          </G>
          <Inp label="Notes" value={form.notes} onChange={v=>setForm(f=>({...f,notes:v}))} placeholder="Special requests…" style={{marginTop:14}}/>
          {sR&&(
            <div style={{marginTop:20}}>
              <Rule label="Billing Preview"/>
              <G cols={4} gap={14}>
                {[["Room",sR.number+" · "+sR.type],["Nights",n],["Base",fmt(base)],["GST 18%",fmt(gst)],["Total",fmt(total)],["Advance",fmt(form.advance||0)],["Balance",fmt(Math.max(0,balance))]].map(([k,v])=>(
                  <div key={k}><div style={{fontFamily:SANS,fontSize:9.5,color:C.fade,letterSpacing:"0.06em",textTransform:"uppercase",marginBottom:4}}>{k}</div>
                    <div style={{fontFamily:SERIF,fontWeight:600,fontSize:15,color:["Total","Balance"].includes(k)?C.emeraldLt:C.ivory}}>{v}</div></div>
                ))}
              </G>
            </div>
          )}
          <div style={{display:"flex",gap:10,marginTop:24,justifyContent:"flex-end"}}>
            <Btn outline color={C.fade} onClick={()=>setModal(null)}>Cancel</Btn>
            <Btn onClick={submit} disabled={busy}>{busy?"Saving…":"Confirm Booking"}</Btn>
          </div>
        </Modal>
      )}

      {modal&&modal!=="new"&&(
        <Modal title={modal.id} sub={modal.guestName} onClose={()=>setModal(null)} wide>
          <G cols={3} gap={16}>
            {[["Phone",modal.phone||"—"],["Room",`${modal.roomNumber} · ${modal.roomType}`],["Floor","Floor "+modal.floor],
              ["Guests",modal.pax],["Nights",modal.nights],["Source",modal.source],
              ["Check-in",fmtD(modal.checkin)],["Check-out",fmtD(modal.checkout)],["Payment",modal.payMethod],
              ["Base Amount",fmt(modal.price*modal.nights)],["GST 18%",fmt(modal.gst)],["Total",fmt(modal.total)]].map(([k,v])=>(
              <div key={k}><div style={{fontFamily:SANS,fontSize:9.5,color:C.fade,letterSpacing:"0.06em",textTransform:"uppercase",marginBottom:4}}>{k}</div><div style={{fontFamily:SERIF,fontWeight:600,color:C.ivory}}>{v}</div></div>
            ))}
          </G>
          {modal.notes&&<div style={{marginTop:16,fontFamily:SANS,fontSize:12,color:C.parch,borderLeft:`2px solid ${C.brass}`,paddingLeft:12}}>{modal.notes}</div>}
          <div style={{display:"flex",gap:10,marginTop:24,justifyContent:"flex-end"}}>
            {modal.status==="Expected"&&<Btn color={C.emerald} onClick={()=>{action(modal.id,"Checked In");setModal(null);}}>Check In</Btn>}
            {modal.status==="Checked In"&&<Btn color={C.slateLt} onClick={()=>{action(modal.id,"Checked Out");setModal(null);}}>Check Out</Btn>}
            <Btn outline color={C.fade} onClick={()=>setModal(null)}>Close</Btn>
          </div>
        </Modal>
      )}

      {receipt&&(
        <Modal title="Tax Invoice" sub={receipt.id} onClose={()=>setReceipt(null)}>
          <div style={{border:`1px solid ${C.line}`,padding:24}}>
            <div style={{textAlign:"center",borderBottom:`1px solid ${C.line}`,paddingBottom:16,marginBottom:16}}>
              <div style={{fontFamily:SERIF,fontSize:22,fontWeight:600,color:C.brass,letterSpacing:"0.05em"}}>STAYMITRA</div>
              <div style={{fontFamily:SANS,fontSize:10,color:C.fade,marginTop:6}}>GSTIN 07AABCS1234K1ZO</div>
              <div style={{fontFamily:SANS,fontSize:10,color:C.fade}}>{receipt.id} · {fmtD(receipt.createdAt)}</div>
            </div>
            <div style={{fontFamily:SANS,fontSize:12,marginBottom:16}}>
              <div style={{color:C.ivory,fontWeight:600,marginBottom:4}}>{receipt.guestName}</div>
              <div style={{color:C.fade}}>Room {receipt.roomNumber} ({receipt.roomType}) · {receipt.nights} night{receipt.nights>1?"s":""}</div>
              <div style={{color:C.fade}}>{fmtD(receipt.checkin)} → {fmtD(receipt.checkout)}</div>
            </div>
            <Rule/>
            {[["Room Charges",fmt(receipt.price*receipt.nights)],["CGST 9%",fmt(Math.round(receipt.gst/2))],["SGST 9%",fmt(Math.round(receipt.gst/2))],["Advance Paid",`− ${fmt(receipt.advance||0)}`]].map(([k,v])=>(
              <div key={k} style={{display:"flex",justifyContent:"space-between",fontFamily:SANS,fontSize:12.5,padding:"6px 0",color:C.parch}}><span>{k}</span><span>{v}</span></div>
            ))}
            <div style={{display:"flex",justifyContent:"space-between",marginTop:12,paddingTop:12,borderTop:`1px solid ${C.lineLt}`}}>
              <span style={{fontFamily:SANS,fontSize:11,letterSpacing:"0.05em",textTransform:"uppercase",color:receipt.paid?C.emeraldLt:C.wineLt}}>{receipt.paid?"Paid in Full":"Balance Due"}</span>
              <span style={{fontFamily:SERIF,fontSize:18,fontWeight:600,color:receipt.paid?C.emeraldLt:C.wineLt}}>{fmt(receipt.balance||0)}</span>
            </div>
          </div>
          <div style={{display:"flex",justifyContent:"flex-end",marginTop:18}}><Btn outline color={C.fade} onClick={()=>setReceipt(null)}>Close</Btn></div>
        </Modal>
      )}
    </div>
  );
}
/* ============================================================
   ROOMS
   ============================================================ */
function Rooms({rooms,refresh}){
  const [floor,setFloor]=useState("All");
  const [st,setSt]=useState("All");
  const [modal,setModal]=useState(null);
  const [search,setSearch]=useState("");
  const fil=rooms.filter(r=>(floor==="All"||r.floor===+floor)&&(st==="All"||r.status===st)&&(!search||r.number.includes(search)));
  const set=async(id,status)=>{
    setModal(m=>m?{...m,status}:m); // optimistic UI update inside the open modal
    try{
      await api.updateRoom(id,{status});
      await refresh();
    }catch(e){
      alert(e.message||"Could not update room status.");
      await refresh();
    }
  };
  const saveNotes=async(id,notes)=>{
    setModal(m=>m?{...m,notes}:m);
    try{ await api.updateRoom(id,{notes}); }catch{}
  };
  const counts=["Available","Occupied","Blocked","Cleaning","Maintenance"].map(s=>({s,n:rooms.filter(r=>r.status===s).length}));

  return(
    <div style={{display:"flex",flexDirection:"column",gap:18}}>
      <Eyebrow>Room Inventory</Eyebrow>

      <G cols={5} gap={1} style={{background:C.line,border:`1px solid ${C.line}`}}>
        {counts.map(({s,n})=>(
          <div key={s} onClick={()=>setSt(st===s?"All":s)} style={{background:st===s?C.cardAlt:C.card,padding:"16px 18px",cursor:"pointer",borderBottom:st===s?`2px solid ${SC[s]}`:"2px solid transparent"}}>
            <Ledger value={n} size={26} color={SC[s]}/>
            <div style={{fontFamily:SANS,fontSize:10.5,color:C.fade,marginTop:5}}>{s}</div>
          </div>
        ))}
      </G>

      <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}>
        <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Room no…" style={{fontFamily:SANS,width:120,background:C.card,border:`1px solid ${C.line}`,borderRadius:2,padding:"9px 12px",color:C.ivory,fontSize:13}}/>
        {["All",...FLOORS].map(f=><Btn key={f} sm outline={floor!==String(f)} color={C.slateLt} onClick={()=>setFloor(String(f))}>{f==="All"?"All Floors":"Floor "+f}</Btn>)}
        <div style={{marginLeft:"auto",fontFamily:SANS,fontSize:11.5,color:C.fade}}>{fil.length} rooms</div>
      </div>

      <Card style={{padding:0}}>
        {(floor==="All"?FLOORS:[+floor]).map((f,fi)=>(
          <div key={f} style={{borderBottom:fi<FLOORS.length-1&&floor==="All"?`1px solid ${C.line}`:"none",padding:"18px 22px"}}>
            <Eyebrow color={C.fade}>Floor {f}</Eyebrow>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(108px,1fr))",gap:1,background:C.line}}>
              {fil.filter(r=>r.floor===f).map(r=>(
                <div key={r.id} onClick={()=>setModal(r)} style={{background:C.card,borderTop:`2px solid ${SC[r.status]}`,padding:"12px 10px",cursor:"pointer",textAlign:"center"}}>
                  <div style={{fontFamily:SERIF,fontSize:18,fontWeight:600,color:C.ivory}}>{r.number}</div>
                  <div style={{fontFamily:SANS,fontSize:9.5,color:C.fade,marginTop:3}}>{r.type}</div>
                  <div style={{fontFamily:SANS,fontSize:9,fontWeight:600,color:SC[r.status],marginTop:4,letterSpacing:"0.04em",textTransform:"uppercase"}}>{r.status}</div>
                  <div style={{fontFamily:SANS,fontSize:9.5,color:C.fade,marginTop:2}}>{fmt(r.price)}</div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </Card>

      {modal&&(
        <Modal title={`Room ${modal.number}`} sub={`${modal.type} · Floor ${modal.floor}`} onClose={()=>setModal(null)}>
          <G cols={2} gap={16}>
            {[["Rate",fmt(modal.price)+" / night"],["Status",modal.status],["Last Cleaned",fmtD(modal.lastCleaned)]].map(([k,v])=>(
              <div key={k}><div style={{fontFamily:SANS,fontSize:9.5,color:C.fade,letterSpacing:"0.06em",textTransform:"uppercase",marginBottom:4}}>{k}</div>
                <div style={{fontFamily:SERIF,fontWeight:600,color:k==="Status"?(SC[v]||C.ivory):C.ivory}}>{v}</div></div>
            ))}
          </G>
          {modal.amenities?.length>0&&<div style={{marginTop:16}}><div style={{fontFamily:SANS,fontSize:9.5,color:C.fade,letterSpacing:"0.06em",textTransform:"uppercase",marginBottom:8}}>Amenities</div><div style={{display:"flex",gap:6}}>{modal.amenities.map(a=><Chip key={a}>{a}</Chip>)}</div></div>}
          <div style={{marginTop:22}}>
            <Rule label="Change Status"/>
            <div style={{display:"flex",flexWrap:"wrap",gap:8}}>{["Available","Blocked","Maintenance","Cleaning"].map(s=><Btn key={s} sm color={SC[s]} outline={modal.status===s} onClick={()=>set(modal.id,s)}>{s}</Btn>)}</div>
          </div>
          <Inp label="Notes" value={modal.notes||""} onChange={v=>saveNotes(modal.id,v)} placeholder="Add note…" style={{marginTop:18}}/>
        </Modal>
      )}
    </div>
  );
}

/* ============================================================
   GUESTS
   ============================================================ */
function Guests({guests,bookings,refresh}){
  const [modal,setModal]=useState(null);
  const [search,setSearch]=useState("");
  const [tab,setTab]=useState("all");
  const empty={name:"",phone:"",email:"",aadhaar:"",city:"",nationality:"Indian",dob:"",vip:false,blacklisted:false,notes:""};
  const [form,setForm]=useState(empty);
  const [err,setErr]=useState("");
  const [busy,setBusy]=useState(false);
  const shown=guests.filter(g=>{
    const ms=!search||(g.name+g.phone+g.email).toLowerCase().includes(search.toLowerCase());
    const mt=tab==="all"||(tab==="vip"&&g.vip)||(tab==="bl"&&g.blacklisted);
    return ms&&mt;
  });
  const save=async()=>{
    if(!form.name||!form.phone){setErr("Name and phone are required.");return;}
    setBusy(true);setErr("");
    try{
      if(modal==="new") await api.createGuest(form);
      else await api.updateGuest(modal.id,form);
      await refresh();
      setModal(null);setForm(empty);
    }catch(e){
      setErr(e.message||"Could not save guest.");
    }finally{
      setBusy(false);
    }
  };
  const tog=async(id,key)=>{
    const g=guests.find(x=>x.id===id);
    if(!g)return;
    try{
      await api.updateGuest(id,{[key]:!g[key]});
      await refresh();
    }catch(e){
      alert(e.message||"Could not update guest.");
    }
  };

  return(
    <div style={{display:"flex",flexDirection:"column",gap:18}}>
      <Eyebrow>Guest Directory</Eyebrow>
      <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}>
        <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search name, phone, email…" style={{fontFamily:SANS,flex:1,background:C.card,border:`1px solid ${C.line}`,borderRadius:2,padding:"10px 14px",color:C.ivory,fontSize:13}}/>
        {[["all","All"],["vip","Preferred"],["bl","Restricted"]].map(([id,l])=>(
          <Btn key={id} sm outline={tab!==id} color={id==="vip"?C.brass:id==="bl"?C.wineLt:C.fade} onClick={()=>setTab(id)}>{l}</Btn>
        ))}
        <Btn onClick={()=>{setModal("new");setForm(empty);setErr("");}}>Add Guest</Btn>
      </div>

      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(290px,1fr))",gap:1,background:C.line,border:`1px solid ${C.line}`}}>
        {shown.map(g=>{
          const gb=bookings.filter(b=>b.guestName===g.name).length;
          return(
            <div key={g.id} style={{background:C.card,padding:20,borderTop:`2px solid ${g.blacklisted?C.wine:g.vip?C.brass:C.line}`,opacity:g.blacklisted?0.75:1}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:14}}>
                <div style={{display:"flex",gap:12,alignItems:"center"}}>
                  <Avatar name={g.name} color={g.vip?C.brass:C.slateLt}/>
                  <div><div style={{fontFamily:SERIF,fontWeight:600,fontSize:15,color:C.ivory}}>{g.name}</div><div style={{fontFamily:SANS,fontSize:10.5,color:C.fade,marginTop:2}}>{g.city||"—"} · {g.nationality}</div></div>
                </div>
                <div style={{display:"flex",gap:5}}>{g.vip&&<Chip color={C.brass}>Preferred</Chip>}{g.blacklisted&&<Chip color={C.wineLt}>Restricted</Chip>}</div>
              </div>
              <div style={{fontFamily:SANS,fontSize:11,color:C.fade,marginBottom:14}}>{g.phone}{g.email&&<span> · {g.email}</span>}</div>
              <Rule/>
              <G cols={2} gap={10} style={{marginBottom:16}}>
                <div><div style={{fontFamily:SANS,fontSize:9,color:C.fade,letterSpacing:"0.06em",textTransform:"uppercase"}}>Bookings</div><div style={{fontFamily:SERIF,fontSize:18,fontWeight:600,color:C.ivory}}>{gb}</div></div>
                <div><div style={{fontFamily:SANS,fontSize:9,color:C.fade,letterSpacing:"0.06em",textTransform:"uppercase"}}>Total Spend</div><div style={{fontFamily:SERIF,fontSize:18,fontWeight:600,color:C.emeraldLt}}>{fmt(g.totalSpend||0)}</div></div>
              </G>
              <div style={{display:"flex",gap:6}}>
                <Btn sm outline color={C.slateLt} onClick={()=>{setModal(g);setForm(g);}} style={{flex:1}}>Edit</Btn>
                <Btn sm outline color={g.vip?C.fade:C.brass} onClick={()=>tog(g.id,"vip")} style={{flex:1}}>{g.vip?"Remove":"Mark VIP"}</Btn>
                <Btn sm outline color={g.blacklisted?C.emeraldLt:C.wineLt} onClick={()=>tog(g.id,"blacklisted")} style={{flex:1}}>{g.blacklisted?"Unrestrict":"Restrict"}</Btn>
              </div>
            </div>
          );
        })}
      </div>

      {(modal==="new"||(modal&&modal!=="new"))&&(
        <Modal title={modal==="new"?"Add Guest":"Edit Guest"} onClose={()=>setModal(null)} wide>
          {err&&<div style={{fontFamily:SANS,border:`1px solid ${C.wine}`,color:C.wineLt,borderRadius:2,padding:"10px 14px",fontSize:12,marginBottom:16}}>{err}</div>}
          <G cols={2} gap={14}>
            <Inp label="Full Name" req value={form.name} onChange={v=>setForm(f=>({...f,name:v}))}/>
            <Inp label="Phone" req value={form.phone} onChange={v=>setForm(f=>({...f,phone:v}))}/>
            <Inp label="Email" value={form.email} onChange={v=>setForm(f=>({...f,email:v}))}/>
            <Inp label="City" value={form.city} onChange={v=>setForm(f=>({...f,city:v}))}/>
            <Inp label="Nationality" value={form.nationality} onChange={v=>setForm(f=>({...f,nationality:v}))}/>
            <Inp label="Date of Birth" type="date" value={form.dob} onChange={v=>setForm(f=>({...f,dob:v}))}/>
            <Inp label="Aadhaar No." value={form.aadhaar} onChange={v=>setForm(f=>({...f,aadhaar:v}))} placeholder="XXXX-XXXX-XXXX"/>
          </G>
          <Inp label="Notes" value={form.notes} onChange={v=>setForm(f=>({...f,notes:v}))} placeholder="Preferences, special notes…" style={{marginTop:14}}/>
          <div style={{display:"flex",gap:24,marginTop:16}}>
            {[["vip","Mark as Preferred Guest",C.brass],["blacklisted","Restrict Guest",C.wineLt]].map(([k,l,c])=>(
              <label key={k} style={{display:"flex",alignItems:"center",gap:8,cursor:"pointer",fontFamily:SANS,fontSize:12,color:c}}>
                <input type="checkbox" checked={form[k]||false} onChange={e=>setForm(f=>({...f,[k]:e.target.checked}))} style={{accentColor:c}}/>{l}
              </label>
            ))}
          </div>
          <div style={{display:"flex",gap:10,marginTop:24,justifyContent:"flex-end"}}>
            <Btn outline color={C.fade} onClick={()=>setModal(null)}>Cancel</Btn>
            <Btn onClick={save} disabled={busy}>{busy?"Saving…":"Save Guest"}</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}
/* ============================================================
   BILLING
   ============================================================ */
function Billing({bookings,refresh}){
  const [sel,setSel]=useState(null);
  const [payM,setPayM]=useState(null);
  const [pm,setPm]=useState("Cash");
  const [amt,setAmt]=useState("");
  const [tab,setTab]=useState("pending");
  const [busy,setBusy]=useState(false);
  const paid=bookings.filter(b=>b.paid&&b.status!=="Cancelled");
  const pend=bookings.filter(b=>!b.paid&&b.status!=="Cancelled");
  const shown=tab==="pending"?pend:tab==="paid"?paid:bookings.filter(b=>b.status!=="Cancelled");
  const tRev=paid.reduce((s,b)=>s+b.total,0);
  const tPend=pend.reduce((s,b)=>s+b.balance,0);
  const tGST=paid.reduce((s,b)=>s+(b.gst||0),0);
  const selBk=bookings.find(b=>b.id===sel);
  const collect=async()=>{
    const a=Number(amt)||payM.balance;
    setBusy(true);
    try{
      await api.collectPayment(payM.id,a,pm);
      await refresh();
      setPayM(null);setAmt("");
    }catch(e){
      alert(e.message||"Could not collect payment.");
    }finally{
      setBusy(false);
    }
  };
  return(
    <div style={{display:"flex",flexDirection:"column",gap:18}}>
      <Eyebrow>Billing & Collections</Eyebrow>
      <div style={{display:"flex",gap:16}}>
        <div style={{flex:1,display:"flex",flexDirection:"column",gap:18}}>
          <G cols={3} gap={1} style={{background:C.line,border:`1px solid ${C.line}`}}>
            {[[tRev,"Total Revenue",C.emeraldLt],[tPend,"Pending Collection",C.wineLt],[tGST,"GST Collected",C.slateLt]].map(([v,k,c])=>(
              <div key={k} style={{background:C.card,padding:"18px 20px"}}>
                <div style={{fontFamily:SANS,fontSize:10,color:C.fade,letterSpacing:"0.06em",textTransform:"uppercase",marginBottom:6}}>{k}</div>
                <Ledger value={v} money size={24} color={c}/>
              </div>
            ))}
          </G>
          <div style={{display:"flex",gap:8}}>
            {[["pending","Pending"],["paid","Paid"],["all","All"]].map(([id,l])=>(
              <Btn key={id} sm outline={tab!==id} color={id==="pending"?C.wineLt:id==="paid"?C.emeraldLt:C.fade} onClick={()=>setTab(id)}>{l}</Btn>
            ))}
          </div>
          <Card style={{padding:0}}>
            <table style={{width:"100%",borderCollapse:"collapse",fontSize:12.5}}>
              <thead><tr style={{borderBottom:`1px solid ${C.lineLt}`}}>{["Booking","Guest","Room","Total","Advance","Balance","",""].map(h=><th key={h} style={{fontFamily:SANS,textAlign:"left",padding:"13px 16px",color:C.fade,fontWeight:600,fontSize:10.5,letterSpacing:"0.05em",textTransform:"uppercase"}}>{h}</th>)}</tr></thead>
              <tbody>
                {shown.map((b,i)=>(
                  <tr key={b.id} onClick={()=>setSel(b.id)} style={{borderBottom:`1px solid ${C.line}`,cursor:"pointer",background:sel===b.id?C.cardAlt:i%2===0?C.card:C.cardAlt}}>
                    <td style={{padding:"12px 16px",fontFamily:SERIF,color:C.brass,fontWeight:600}}>{b.id}</td>
                    <td style={{padding:"0 16px",fontFamily:SANS,color:C.ivory}}>{b.guestName}</td>
                    <td style={{padding:"0 16px",fontFamily:SANS,color:C.fade}}>{b.roomNumber}</td>
                    <td style={{padding:"0 16px",fontFamily:SERIF,fontWeight:600,color:C.ivory}}>{fmt(b.total)}</td>
                    <td style={{padding:"0 16px",fontFamily:SANS,color:C.emeraldLt}}>{fmt(b.advance||0)}</td>
                    <td style={{padding:"0 16px",fontFamily:SERIF,fontWeight:600,color:b.balance>0?C.wineLt:C.emeraldLt}}>{fmt(b.balance||0)}</td>
                    <td style={{padding:"0 16px"}}>{b.paid?<Chip color={C.emeraldLt}>Paid</Chip>:<Chip color={C.wineLt}>Pending</Chip>}</td>
                    <td style={{padding:"0 16px"}}>{!b.paid&&<Btn sm color={C.emerald} onClick={e=>{e.stopPropagation();setPayM(b);setAmt("");}}>Collect</Btn>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
        {selBk&&(
          <div style={{width:260,flexShrink:0}}>
            <Card style={{position:"sticky",top:0}}>
              <div style={{textAlign:"center",marginBottom:16,paddingBottom:14,borderBottom:`1px solid ${C.line}`}}>
                <div style={{fontFamily:SERIF,fontSize:18,fontWeight:600,color:C.brass,letterSpacing:"0.04em"}}>STAYMITRA</div>
                <div style={{fontFamily:SANS,fontSize:9.5,color:C.fade,marginTop:4}}>{selBk.id}</div>
              </div>
              {[["Guest",selBk.guestName],["Room",`${selBk.roomNumber} (${selBk.roomType})`],["Nights",selBk.nights],["Method",selBk.payMethod]].map(([k,v])=>(
                <div key={k} style={{display:"flex",justifyContent:"space-between",fontFamily:SANS,fontSize:11.5,padding:"6px 0",color:C.parch}}><span style={{color:C.fade}}>{k}</span><span>{v}</span></div>
              ))}
              <Rule/>
              {[["Room",fmt((selBk.price||0)*(selBk.nights||1))],["CGST 9%",fmt(Math.round((selBk.gst||0)/2))],["SGST 9%",fmt(Math.round((selBk.gst||0)/2))],["Advance",`− ${fmt(selBk.advance||0)}`]].map(([k,v])=>(
                <div key={k} style={{display:"flex",justifyContent:"space-between",fontFamily:SANS,fontSize:12,padding:"5px 0",color:C.parch}}><span>{k}</span><span>{v}</span></div>
              ))}
              <div style={{display:"flex",justifyContent:"space-between",marginTop:12,paddingTop:12,borderTop:`1px solid ${C.lineLt}`}}>
                <span style={{fontFamily:SANS,fontSize:10.5,letterSpacing:"0.05em",textTransform:"uppercase",color:selBk.paid?C.emeraldLt:C.wineLt}}>{selBk.paid?"Paid":"Due"}</span>
                <span style={{fontFamily:SERIF,fontSize:18,fontWeight:600,color:selBk.paid?C.emeraldLt:C.wineLt}}>{fmt(selBk.balance||0)}</span>
              </div>
              {!selBk.paid&&<Btn color={C.emerald} full style={{marginTop:16}} onClick={()=>{setPayM(selBk);setAmt("");}}>Collect Payment</Btn>}
            </Card>
          </div>
        )}
      </div>
      {payM&&(
        <Modal title="Collect Payment" sub={`${payM.id} · ${payM.guestName}`} onClose={()=>setPayM(null)}>
          <div style={{marginBottom:18}}><Ledger value={payM.balance} money size={28} color={C.wineLt}/><div style={{fontFamily:SANS,fontSize:10.5,color:C.fade,marginTop:4,letterSpacing:"0.05em",textTransform:"uppercase"}}>Amount Due</div></div>
          <G cols={1} gap={14}>
            <Inp label="Amount (₹)" type="number" value={amt} onChange={setAmt} placeholder={String(payM.balance)}/>
            <Inp label="Payment Method" value={pm} onChange={setPm} options={PAY}/>
          </G>
          <div style={{display:"flex",gap:10,marginTop:22,justifyContent:"flex-end"}}>
            <Btn outline color={C.fade} onClick={()=>setPayM(null)}>Cancel</Btn>
            <Btn color={C.emerald} onClick={collect} disabled={busy}>{busy?"Processing…":`Collect ${fmt(Number(amt)||payM.balance)}`}</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}
/* ============================================================
   HOUSEKEEPING
   ============================================================ */
function Housekeeping({rooms,refresh}){
  const [tasks,setTasks]=useState([]);
  const [lost,setLost]=useState([]);
  const [laundry,setLaundry]=useState([]);
  const [loading,setLoading]=useState(true);
  const [tab,setTab]=useState("tasks");
  const [tf,setTf]=useState({room:"",task:"",assignee:"",priority:"Normal"});
  const [lf,setLf]=useState({item:"",room:"",found:today(),desc:""});
  const [ll,setLl]=useState({room:"",items:"",status:"Received"});
  const cleaning=rooms.filter(r=>r.status==="Cleaning");
  const maint=rooms.filter(r=>r.status==="Maintenance");

  const loadAll=async()=>{
    setLoading(true);
    try{
      const [t,l,w]=await Promise.all([api.getTasks(),api.getLostFound(),api.getLaundry()]);
      setTasks(t);setLost(l);setLaundry(w);
    }catch(e){
      console.error(e);
    }finally{
      setLoading(false);
    }
  };
  useEffect(()=>{ loadAll(); },[]);

  const addTask=async()=>{
    if(!tf.room||!tf.task)return;
    await api.createTask(tf);
    setTf({room:"",task:"",assignee:"",priority:"Normal"});
    loadAll();
  };
  const completeTask=async(id)=>{ await api.updateTask(id,"Done"); loadAll(); };
  const removeTask=async(id)=>{ await api.deleteTask(id); loadAll(); };

  const resolveRoom=async(id)=>{ await api.resolveRoom(id); await refresh(); };

  const reportLost=async()=>{
    if(!lf.item)return;
    await api.createLostFound(lf);
    setLf({item:"",room:"",found:today(),desc:""});
    loadAll();
  };
  const returnLost=async(id)=>{ await api.updateLostFound(id,"Returned"); loadAll(); };

  const addLaundry=async()=>{
    if(!ll.room||!ll.items)return;
    await api.createLaundry(ll);
    setLl({room:"",items:"",status:"Received"});
    loadAll();
  };
  const advanceLaundry=async(id,status)=>{ await api.updateLaundry(id,status); loadAll(); };

  return(
    <div style={{display:"flex",flexDirection:"column",gap:18}}>
      <Eyebrow>Housekeeping</Eyebrow>
      <G cols={4} gap={1} style={{background:C.line,border:`1px solid ${C.line}`}}>
        {[["Cleaning",cleaning.length,C.slateLt],["Maintenance",maint.length,C.amber],["Open Tasks",tasks.filter(t=>t.status==="Open").length,C.wineLt],["Done Today",tasks.filter(t=>t.status==="Done"&&t.date===today()).length,C.emeraldLt]].map(([k,v,c])=>(
          <div key={k} style={{background:C.card,padding:"16px 18px"}}><Ledger value={v} size={26} color={c}/><div style={{fontFamily:SANS,fontSize:10.5,color:C.fade,marginTop:5}}>{k}</div></div>
        ))}
      </G>

      <div style={{display:"flex",gap:8}}>
        {[["tasks","Tasks"],["cleaning","Cleaning Queue"],["lost","Lost & Found"],["laundry","Laundry"]].map(([id,l])=>(
          <Btn key={id} sm outline={tab!==id} color={C.slateLt} onClick={()=>setTab(id)}>{l}</Btn>
        ))}
      </div>

      {loading&&<div style={{fontFamily:SANS,fontSize:12,color:C.fade}}>Loading…</div>}

      {!loading&&tab==="tasks"&&(
        <div style={{display:"grid",gridTemplateColumns:"300px 1fr",gap:18}}>
          <Card>
            <Eyebrow color={C.fade}>Assign Task</Eyebrow>
            <div style={{display:"flex",flexDirection:"column",gap:12}}>
              <Inp label="Room" value={tf.room} onChange={v=>setTf(f=>({...f,room:v}))} placeholder="Room no."/>
              <Inp label="Task" value={tf.task} onChange={v=>setTf(f=>({...f,task:v}))} placeholder="Description"/>
              <Inp label="Assigned To" value={tf.assignee} onChange={v=>setTf(f=>({...f,assignee:v}))} placeholder="Staff name"/>
              <Inp label="Priority" value={tf.priority} onChange={v=>setTf(f=>({...f,priority:v}))} options={["Low","Normal","High","Urgent"]}/>
              <Btn onClick={addTask}>Add Task</Btn>
            </div>
          </Card>
          <Card>
            <Eyebrow color={C.fade}>Active Tasks</Eyebrow>
            {!tasks.length&&<div style={{fontFamily:SANS,color:C.fade,fontSize:12}}>No open tasks.</div>}
            {tasks.map(t=>{
              const pc={Urgent:C.wineLt,High:C.amber,Normal:C.slateLt,Low:C.fade}[t.priority]||C.fade;
              return(
                <div key={t.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 0",borderBottom:`1px solid ${C.line}`}}>
                  <div>
                    <div style={{fontFamily:SANS,fontSize:13,fontWeight:600,color:C.ivory}}>Room {t.room} — {t.task}</div>
                    <div style={{fontFamily:SANS,fontSize:10.5,color:C.fade,marginTop:3}}>{t.assignee||"Unassigned"} · <span style={{color:pc}}>{t.priority}</span></div>
                  </div>
                  <div style={{display:"flex",gap:8}}>
                    {t.status==="Open"?<Btn sm color={C.emerald} onClick={()=>completeTask(t.id)}>Complete</Btn>:<Chip color={C.emeraldLt}>Done</Chip>}
                    <Btn sm outline color={C.wineLt} onClick={()=>removeTask(t.id)}>Remove</Btn>
                  </div>
                </div>
              );
            })}
          </Card>
        </div>
      )}

      {!loading&&tab==="cleaning"&&(
        <G cols={2} gap={18}>
          <Card>
            <Eyebrow color={C.fade}>Cleaning Required</Eyebrow>
            {!cleaning.length&&<div style={{fontFamily:SANS,color:C.fade,fontSize:12}}>All rooms are clean.</div>}
            {cleaning.map(r=>(
              <div key={r.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"11px 0",borderBottom:`1px solid ${C.line}`}}>
                <div><div style={{fontFamily:SERIF,fontWeight:600,color:C.ivory}}>Room {r.number}</div><div style={{fontFamily:SANS,fontSize:10.5,color:C.fade}}>{r.type} · Floor {r.floor}</div></div>
                <Btn sm color={C.emerald} onClick={()=>resolveRoom(r.id)}>Mark Clean</Btn>
              </div>
            ))}
          </Card>
          <Card>
            <Eyebrow color={C.fade}>Maintenance Required</Eyebrow>
            {!maint.length&&<div style={{fontFamily:SANS,color:C.fade,fontSize:12}}>No maintenance needed.</div>}
            {maint.map(r=>(
              <div key={r.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"11px 0",borderBottom:`1px solid ${C.line}`}}>
                <div><div style={{fontFamily:SERIF,fontWeight:600,color:C.ivory}}>Room {r.number}</div><div style={{fontFamily:SANS,fontSize:10.5,color:C.fade}}>{r.type} · Floor {r.floor}</div></div>
                <Btn sm color={C.slateLt} onClick={()=>resolveRoom(r.id)}>Resolved</Btn>
              </div>
            ))}
          </Card>
        </G>
      )}

      {!loading&&tab==="lost"&&(
        <div style={{display:"grid",gridTemplateColumns:"300px 1fr",gap:18}}>
          <Card>
            <Eyebrow color={C.fade}>Report Item</Eyebrow>
            <div style={{display:"flex",flexDirection:"column",gap:12}}>
              <Inp label="Item" value={lf.item} onChange={v=>setLf(f=>({...f,item:v}))} placeholder="e.g. Wallet, Charger"/>
              <Inp label="Found in Room/Area" value={lf.room} onChange={v=>setLf(f=>({...f,room:v}))}/>
              <Inp label="Date Found" type="date" value={lf.found} onChange={v=>setLf(f=>({...f,found:v}))}/>
              <Inp label="Description" value={lf.desc} onChange={v=>setLf(f=>({...f,desc:v}))} placeholder="Color, brand…"/>
              <Btn onClick={reportLost}>Report Item</Btn>
            </div>
          </Card>
          <Card style={{padding:0}}>
            <table style={{width:"100%",borderCollapse:"collapse",fontSize:12.5}}>
              <thead><tr style={{borderBottom:`1px solid ${C.lineLt}`}}>{["Item","Room","Date","Description","Status",""].map(h=><th key={h} style={{fontFamily:SANS,textAlign:"left",padding:"13px 18px",color:C.fade,fontWeight:600,fontSize:10.5,letterSpacing:"0.05em",textTransform:"uppercase"}}>{h}</th>)}</tr></thead>
              <tbody>
                {!lost.length&&<tr><td colSpan={6} style={{textAlign:"center",color:C.fade,padding:36,fontFamily:SANS}}>No items reported.</td></tr>}
                {lost.map(l=>(
                  <tr key={l.id} style={{borderBottom:`1px solid ${C.line}`}}>
                    <td style={{padding:"12px 18px",fontFamily:SANS,fontWeight:600,color:C.ivory}}>{l.item}</td>
                    <td style={{padding:"0 18px",fontFamily:SANS,color:C.fade}}>{l.room}</td>
                    <td style={{padding:"0 18px",fontFamily:SANS,fontSize:11,color:C.fade}}>{fmtD(l.found)}</td>
                    <td style={{padding:"0 18px",fontFamily:SANS,fontSize:11,color:C.parch}}>{l.desc||"—"}</td>
                    <td style={{padding:"0 18px"}}><Badge s={l.status} sm/></td>
                    <td style={{padding:"0 18px"}}>{l.status==="Unclaimed"&&<Btn sm color={C.emerald} onClick={()=>returnLost(l.id)}>Returned</Btn>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {!loading&&tab==="laundry"&&(
        <div style={{display:"grid",gridTemplateColumns:"300px 1fr",gap:18}}>
          <Card>
            <Eyebrow color={C.fade}>New Request</Eyebrow>
            <div style={{display:"flex",flexDirection:"column",gap:12}}>
              <Inp label="Room No." value={ll.room} onChange={v=>setLl(f=>({...f,room:v}))}/>
              <Inp label="Items" value={ll.items} onChange={v=>setLl(f=>({...f,items:v}))} placeholder="2 shirts, 1 trouser…"/>
              <Btn onClick={addLaundry}>Add Request</Btn>
            </div>
          </Card>
          <Card>
            <Eyebrow color={C.fade}>Laundry Tracker</Eyebrow>
            {!laundry.length&&<div style={{fontFamily:SANS,color:C.fade,fontSize:12}}>No laundry requests.</div>}
            {laundry.map(l=>{
              const steps=["Received","Washing","Ironing","Ready","Delivered"],idx=steps.indexOf(l.status);
              return(
                <div key={l.id} style={{padding:"16px 0",borderBottom:`1px solid ${C.line}`}}>
                  <div style={{display:"flex",justifyContent:"space-between",marginBottom:12}}>
                    <div style={{fontFamily:SANS,fontWeight:600,color:C.ivory}}>Room {l.room}<span style={{color:C.fade,fontWeight:400,fontSize:11}}> · {l.items}</span></div>
                    <Badge s={l.status} sm/>
                  </div>
                  <div style={{display:"flex",gap:2}}>
                    {steps.map((s,i)=>(
                      <div key={s} style={{flex:1,textAlign:"center"}}>
                        <div style={{height:2,background:i<=idx?C.brass:C.line}}/>
                        <div style={{fontFamily:SANS,fontSize:9,color:i<=idx?C.brass:C.fade,marginTop:5}}>{s}</div>
                      </div>
                    ))}
                  </div>
                  <div style={{display:"flex",gap:6,marginTop:12}}>
                    {steps.filter((_,i)=>i>idx).map(s=>(
                      <Btn key={s} sm outline color={C.slateLt} onClick={()=>advanceLaundry(l.id,s)}>{s}</Btn>
                    ))}
                  </div>
                </div>
              );
            })}
          </Card>
        </div>
      )}
    </div>
  );
}
/* ============================================================
   RESTAURANT / POS
   ============================================================ */
const MENU=[
  {id:"F1",cat:"Breakfast",name:"Aloo Paratha",price:120},{id:"F2",cat:"Breakfast",name:"Masala Omelette",price:90},
  {id:"F3",cat:"Breakfast",name:"Idli Sambhar",price:80},{id:"F4",cat:"Main",name:"Dal Makhani",price:180},
  {id:"F5",cat:"Main",name:"Paneer Butter Masala",price:220},{id:"F6",cat:"Main",name:"Chicken Biryani",price:280},
  {id:"F7",cat:"Main",name:"Veg Thali",price:199},{id:"F8",cat:"Snacks",name:"French Fries",price:90},
  {id:"F9",cat:"Snacks",name:"Samosa",price:40},{id:"F10",cat:"Beverages",name:"Masala Chai",price:30},
  {id:"F11",cat:"Beverages",name:"Fresh Lime Soda",price:60},{id:"F12",cat:"Beverages",name:"Cold Coffee",price:100},
  {id:"F13",cat:"Desserts",name:"Gulab Jamun",price:80},{id:"F14",cat:"Desserts",name:"Ice Cream",price:100},
];
const CATS=[...new Set(MENU.map(m=>m.cat))];

function POS(){
  const [cat,setCat]=useState("All");
  const [cart,setCart]=useState([]);
  const [table,setTable]=useState("");
  const [room,setRoom]=useState("");
  const [orders,setOrders]=useState([]);
  const [vtab,setVtab]=useState("menu");
  useEffect(()=>{ api.getOrders().then(setOrders).catch(()=>{}); },[]);
  const add=item=>setCart(c=>{const ex=c.find(x=>x.id===item.id);return ex?c.map(x=>x.id===item.id?{...x,qty:x.qty+1}:x):[...c,{...item,qty:1}];});
  const rem=id=>setCart(c=>c.map(x=>x.id===id?{...x,qty:x.qty-1}:x).filter(x=>x.qty>0));
  const shown=MENU.filter(m=>cat==="All"||m.cat===cat);
  const sub=cart.reduce((s,x)=>s+x.price*x.qty,0),tax=Math.round(sub*0.05),total=sub+tax;
  const place=async()=>{
    if(!cart.length)return;
    try{
      const created=await api.createOrder({items:cart,table,room});
      setOrders(os=>[created,...os]);
      setCart([]);setTable("");setRoom("");
    }catch(e){
      alert(e.message||"Could not place order.");
    }
  };
  return(
    <div style={{display:"flex",flexDirection:"column",gap:18}}>
      <Eyebrow>Restaurant & Room Service</Eyebrow>
      <div style={{display:"flex",gap:16}}>
        <div style={{flex:1,display:"flex",flexDirection:"column",gap:14}}>
          <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}>
            {["All",...CATS].map(c=><Btn key={c} sm outline={cat!==c} color={C.brass} onClick={()=>setCat(c)}>{c}</Btn>)}
            <div style={{marginLeft:"auto",display:"flex",gap:6}}>
              {[["menu","Menu"],["orders","Orders"]].map(([id,l])=><Btn key={id} sm outline={vtab!==id} color={C.slateLt} onClick={()=>setVtab(id)}>{l}</Btn>)}
            </div>
          </div>
          {vtab==="menu"&&(
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(150px,1fr))",gap:1,background:C.line,border:`1px solid ${C.line}`}}>
              {shown.map(item=>{
                const inC=cart.find(x=>x.id===item.id);
                return(
                  <div key={item.id} onClick={()=>add(item)} style={{background:inC?C.cardAlt:C.card,padding:"16px 14px",cursor:"pointer",borderTop:inC?`2px solid ${C.brass}`:"2px solid transparent"}}>
                    <div style={{fontFamily:SANS,fontSize:9.5,color:C.fade,letterSpacing:"0.05em",textTransform:"uppercase"}}>{item.cat}</div>
                    <div style={{fontFamily:SERIF,fontSize:14,fontWeight:600,color:C.ivory,marginTop:6}}>{item.name}</div>
                    <div style={{fontFamily:SANS,fontSize:12,color:C.brass,marginTop:6}}>{fmt(item.price)}</div>
                    {inC&&<div style={{marginTop:8}}><Chip color={C.emeraldLt}>× {inC.qty}</Chip></div>}
                  </div>
                );
              })}
            </div>
          )}
          {vtab==="orders"&&(
            <Card>
              <Eyebrow color={C.fade}>Recent Orders</Eyebrow>
              {!orders.length&&<div style={{fontFamily:SANS,color:C.fade,fontSize:12}}>No orders placed yet.</div>}
              {orders.slice(0,10).map(o=>(
                <div key={o.id} style={{display:"flex",justifyContent:"space-between",padding:"11px 0",borderBottom:`1px solid ${C.line}`}}>
                  <div>
                    <div style={{fontFamily:SERIF,fontWeight:600,color:C.brass}}>{o.id}</div>
                    <div style={{fontFamily:SANS,fontSize:10.5,color:C.fade,marginTop:3}}>{o.items.map(x=>x.name).join(", ")}</div>
                    {o.table&&<div style={{fontFamily:SANS,fontSize:10,color:C.fade}}>Table {o.table}</div>}
                    {o.room&&<div style={{fontFamily:SANS,fontSize:10,color:C.fade}}>Room {o.room}</div>}
                  </div>
                  <div style={{textAlign:"right"}}><div style={{fontFamily:SERIF,fontWeight:600,color:C.emeraldLt}}>{fmt(o.total)}</div><Badge s={o.status} sm/></div>
                </div>
              ))}
            </Card>
          )}
        </div>
        <div style={{width:270,flexShrink:0}}>
          <Card style={{position:"sticky",top:0}}>
            <Eyebrow color={C.fade}>Current Order</Eyebrow>
            <Inp label="Table No." value={table} onChange={setTable} placeholder="e.g. T3"/>
            <Inp label="Room Service" value={room} onChange={setRoom} placeholder="Room no." style={{marginTop:12}}/>
            <div style={{marginTop:16,minHeight:60}}>
              {!cart.length&&<div style={{fontFamily:SANS,color:C.fade,fontSize:12,textAlign:"center",paddingTop:20}}>Select items from menu</div>}
              {cart.map(x=>(
                <div key={x.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"8px 0",borderBottom:`1px solid ${C.line}`}}>
                  <div><div style={{fontFamily:SANS,fontWeight:600,fontSize:12,color:C.ivory}}>{x.name}</div><div style={{fontFamily:SANS,fontSize:10,color:C.fade}}>{fmt(x.price)} × {x.qty}</div></div>
                  <div style={{display:"flex",gap:6,alignItems:"center"}}>
                    <span style={{fontFamily:SERIF,fontWeight:600,color:C.emeraldLt}}>{fmt(x.price*x.qty)}</span>
                    <button onClick={()=>rem(x.id)} style={{background:"transparent",border:`1px solid ${C.line}`,color:C.wineLt,borderRadius:2,width:20,height:20,cursor:"pointer",fontSize:11}}>−</button>
                  </div>
                </div>
              ))}
            </div>
            {cart.length>0&&(
              <div style={{marginTop:14}}>
                <Rule/>
                {[["Subtotal",fmt(sub)],["Tax 5%",fmt(tax)]].map(([k,v])=>(
                  <div key={k} style={{display:"flex",justifyContent:"space-between",fontFamily:SANS,fontSize:12,color:C.parch,padding:"4px 0"}}><span>{k}</span><span>{v}</span></div>
                ))}
                <div style={{display:"flex",justifyContent:"space-between",marginTop:8,paddingTop:8,borderTop:`1px solid ${C.lineLt}`}}>
                  <span style={{fontFamily:SANS,fontSize:11,color:C.fade,letterSpacing:"0.04em",textTransform:"uppercase"}}>Total</span>
                  <span style={{fontFamily:SERIF,fontSize:18,fontWeight:600,color:C.emeraldLt}}>{fmt(total)}</span>
                </div>
                <Btn color={C.brass} full style={{marginTop:14}} onClick={place}>Place Order</Btn>
                <Btn outline color={C.fade} full style={{marginTop:8}} onClick={()=>setCart([])}>Clear</Btn>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

const KITCHEN_FLOW={"Placed":"Preparing","Preparing":"Ready","Ready":"Served"};
const KITCHEN_ACTION_LABEL={"Placed":"Start Preparing","Preparing":"Mark Ready","Ready":"Mark Served"};

function Kitchen(){
  const [orders,setOrders]=useState([]);
  const [loading,setLoading]=useState(true);
  const [err,setErr]=useState("");

  const load=()=>{
    api.getOrders().then(os=>{setOrders(os);setErr("");}).catch(e=>setErr(e.message||"Could not load orders.")).finally(()=>setLoading(false));
  };
  useEffect(()=>{
    load();
    const t=setInterval(load,15000); // auto-refresh so new orders show up without a manual reload
    return ()=>clearInterval(t);
  },[]);

  const advance=async(o)=>{
    const next=KITCHEN_FLOW[o.status];
    if(!next)return;
    try{
      const updated=await api.updateOrderStatus(o.id,next);
      setOrders(os=>os.map(x=>x.id===o.id?updated:x));
    }catch(e){
      alert(e.message||"Could not update order.");
    }
  };

  const active=orders.filter(o=>o.status==="Placed"||o.status==="Preparing"||o.status==="Ready");
  const done=orders.filter(o=>o.status==="Served"||o.status==="Cancelled");
  const cols=[["Placed","New"],["Preparing","Preparing"],["Ready","Ready for Service"]];

  return(
    <div style={{display:"flex",flexDirection:"column",gap:18}}>
      <Eyebrow>Kitchen</Eyebrow>
      {err&&<div style={{fontFamily:SANS,border:`1px solid ${C.wine}`,color:C.wineLt,borderRadius:2,padding:"10px 14px",fontSize:12}}>{err}</div>}
      {loading?(
        <div style={{fontFamily:SANS,color:C.fade,fontSize:12}}>Loading orders…</div>
      ):(
        <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:14}}>
          {cols.map(([status,label])=>{
            const items=active.filter(o=>o.status===status);
            return(
              <Card key={status}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                  <Eyebrow color={C.fade}>{label}</Eyebrow>
                  <Chip color={C.brass}>{items.length}</Chip>
                </div>
                {!items.length&&<div style={{fontFamily:SANS,color:C.fade,fontSize:12,paddingTop:8}}>No orders here.</div>}
                {items.map(o=>(
                  <div key={o.id} style={{padding:"11px 0",borderBottom:`1px solid ${C.line}`}}>
                    <div style={{display:"flex",justifyContent:"space-between"}}>
                      <div style={{fontFamily:SERIF,fontWeight:600,color:C.brass}}>{o.id}</div>
                      <div style={{fontFamily:SANS,fontSize:10,color:C.fade}}>{o.time}</div>
                    </div>
                    <div style={{fontFamily:SANS,fontSize:12,color:C.ivory,marginTop:5}}>
                      {o.items.map(x=><div key={x.id||x.name}>{x.qty}× {x.name}</div>)}
                    </div>
                    {o.table&&<div style={{fontFamily:SANS,fontSize:10,color:C.fade,marginTop:3}}>Table {o.table}</div>}
                    {o.room&&<div style={{fontFamily:SANS,fontSize:10,color:C.fade,marginTop:3}}>Room {o.room}</div>}
                    <Btn sm color={C.emerald} full style={{marginTop:8}} onClick={()=>advance(o)}>{KITCHEN_ACTION_LABEL[o.status]}</Btn>
                  </div>
                ))}
              </Card>
            );
          })}
        </div>
      )}
      <Card>
        <Eyebrow color={C.fade}>Recently Completed</Eyebrow>
        {!done.length&&<div style={{fontFamily:SANS,color:C.fade,fontSize:12}}>Nothing served yet today.</div>}
        {done.slice(0,8).map(o=>(
          <div key={o.id} style={{display:"flex",justifyContent:"space-between",padding:"9px 0",borderBottom:`1px solid ${C.line}`}}>
            <div>
              <div style={{fontFamily:SERIF,fontWeight:600,color:C.brass}}>{o.id}</div>
              <div style={{fontFamily:SANS,fontSize:10.5,color:C.fade,marginTop:3}}>{o.items.map(x=>x.name).join(", ")}</div>
            </div>
            <Badge s={o.status} sm/>
          </div>
        ))}
      </Card>
    </div>
  );
}

/* ============================================================
   STAFF
   ============================================================ */
const SROLES=["Receptionist","Housekeeper","Security","Manager","Chef","Accountant","Driver"];
const SHIFTS=["Morning","Evening","Night"];

function Staff(){
  const [staff,setStaff]=useState([]);
  const [loading,setLoading]=useState(true);
  const [modal,setModal]=useState(null);
  const empty={name:"",role:"Receptionist",shift:"Morning",phone:"",active:true};
  const [form,setForm]=useState(empty);

  const load=()=>{ setLoading(true); api.getStaff().then(setStaff).catch(()=>{}).finally(()=>setLoading(false)); };
  useEffect(()=>{ load(); },[]);

  const save=async()=>{
    if(!form.name)return;
    try{
      if(modal==="new") await api.createStaff(form);
      else await api.updateStaff(modal.id,form);
      load();
      setModal(null);setForm(empty);
    }catch(e){
      alert(e.message||"Could not save staff member.");
    }
  };
  const toggleAttendance=async(s)=>{
    try{
      await api.updateStaff(s.id,{attendance:s.attendance==="Present"?"Absent":"Present"});
      load();
    }catch(e){
      alert(e.message||"Could not update attendance.");
    }
  };

  return(
    <div style={{display:"flex",flexDirection:"column",gap:18}}>
      <Eyebrow>Staff Roster</Eyebrow>
      <G cols={4} gap={1} style={{background:C.line,border:`1px solid ${C.line}`}}>
        {[[staff.length,"Total Staff",C.slateLt],[staff.filter(s=>s.active&&s.attendance==="Present").length,"On Duty",C.emeraldLt],[staff.filter(s=>s.attendance==="Absent").length,"Absent",C.wineLt],[staff.filter(s=>!s.active).length,"Inactive",C.fade]].map(([v,k,c])=>(
          <div key={k} style={{background:C.card,padding:"16px 18px"}}><Ledger value={v} size={26} color={c}/><div style={{fontFamily:SANS,fontSize:10.5,color:C.fade,marginTop:5}}>{k}</div></div>
        ))}
      </G>
      <div style={{display:"flex",justifyContent:"flex-end"}}><Btn onClick={()=>{setModal("new");setForm(empty);}}>Add Staff</Btn></div>
      {loading&&<div style={{fontFamily:SANS,fontSize:12,color:C.fade}}>Loading…</div>}
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(250px,1fr))",gap:1,background:C.line,border:`1px solid ${C.line}`}}>
        {staff.map(s=>(
          <div key={s.id} style={{background:C.card,padding:20,opacity:s.active?1:0.6}}>
            <div style={{display:"flex",gap:12,alignItems:"center",marginBottom:14}}>
              <Avatar name={s.name} color={s.active?C.slateLt:C.fade}/>
              <div><div style={{fontFamily:SERIF,fontWeight:600,fontSize:14,color:C.ivory}}>{s.name}</div><div style={{fontFamily:SANS,fontSize:10.5,color:C.fade}}>{s.role}</div></div>
            </div>
            <div style={{fontFamily:SANS,fontSize:10.5,color:C.fade,marginBottom:12}}>{s.phone||"—"} · {s.shift} shift</div>
            <div style={{display:"flex",gap:6,marginBottom:14}}><Badge s={s.attendance}/>{!s.active&&<Chip color={C.wineLt}>Inactive</Chip>}</div>
            <div style={{display:"flex",gap:6}}>
              <Btn sm outline color={s.attendance==="Present"?C.wineLt:C.emeraldLt} onClick={()=>toggleAttendance(s)} style={{flex:1}}>{s.attendance==="Present"?"Mark Absent":"Mark Present"}</Btn>
              <Btn sm outline color={C.slateLt} onClick={()=>{setModal(s);setForm(s);}}>Edit</Btn>
            </div>
          </div>
        ))}
      </div>
      {(modal==="new"||(modal&&modal!=="new"))&&(
        <Modal title={modal==="new"?"Add Staff":"Edit Staff"} onClose={()=>setModal(null)}>
          <div style={{display:"flex",flexDirection:"column",gap:14}}>
            <Inp label="Full Name" req value={form.name} onChange={v=>setForm(f=>({...f,name:v}))}/>
            <Inp label="Role" value={form.role} onChange={v=>setForm(f=>({...f,role:v}))} options={SROLES}/>
            <Inp label="Shift" value={form.shift} onChange={v=>setForm(f=>({...f,shift:v}))} options={SHIFTS}/>
            <Inp label="Phone" value={form.phone} onChange={v=>setForm(f=>({...f,phone:v}))}/>
            <label style={{display:"flex",gap:8,alignItems:"center",cursor:"pointer",fontFamily:SANS,fontSize:12,color:C.fade}}>
              <input type="checkbox" checked={form.active} onChange={e=>setForm(f=>({...f,active:e.target.checked}))} style={{accentColor:C.emerald}}/>Active employee
            </label>
          </div>
          <div style={{display:"flex",gap:10,marginTop:22,justifyContent:"flex-end"}}>
            <Btn outline color={C.fade} onClick={()=>setModal(null)}>Cancel</Btn>
            <Btn onClick={save}>Save</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}
/* ============================================================
   NIGHT AUDIT
   ============================================================ */
function NightAudit({bookings,rooms}){
  const [done,setDone]=useState(false);
  const [steps,setSteps]=useState({revenueCheck:false,occupancyCheck:false,gstCheck:false,balanceCheck:false,roomStatusCheck:false});
  const rev=bookings.filter(b=>b.paid).reduce((s,b)=>s+b.total,0);
  const gst=bookings.filter(b=>b.paid).reduce((s,b)=>s+(b.gst||0),0);
  const occ=rooms.filter(r=>r.status==="Occupied").length;
  const pend=bookings.filter(b=>!b.paid&&b.status!=="Cancelled").reduce((s,b)=>s+b.balance,0);
  const allDone=Object.values(steps).every(Boolean);
  return(
    <div style={{display:"flex",flexDirection:"column",gap:20}}>
      <Card style={{textAlign:"center",padding:"40px 30px"}}>
        <div style={{fontFamily:SERIF,fontSize:24,fontWeight:600,color:C.brass,letterSpacing:"0.03em"}}>Night Audit</div>
        <div style={{fontFamily:SANS,fontSize:11.5,color:C.fade,marginTop:8,letterSpacing:"0.04em",textTransform:"uppercase"}}>{new Date().toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric"})}</div>
        {done&&<div style={{marginTop:16,display:"inline-block",border:`1px solid ${C.emerald}`,color:C.emeraldLt,padding:"8px 22px",fontFamily:SANS,fontSize:11.5,letterSpacing:"0.05em",textTransform:"uppercase"}}>Audit Completed</div>}
      </Card>
      <G cols={2} gap={18}>
        <Card>
          <Eyebrow color={C.fade}>Daily Summary</Eyebrow>
          {[["Total Revenue",fmt(rev),C.emeraldLt],["GST Collected",fmt(gst),C.slateLt],["Rooms Occupied",`${occ} / ${rooms.length}`,C.brass],["Pending Collections",fmt(pend),C.wineLt],["RevPAR",fmt(Math.round(rev/rooms.length)),C.parch],["Occupancy",`${Math.round((occ/rooms.length)*100)}%`,occ/rooms.length>0.7?C.emeraldLt:C.wineLt]].map(([k,v,c])=>(
            <div key={k} style={{display:"flex",justifyContent:"space-between",padding:"10px 0",borderBottom:`1px solid ${C.line}`}}>
              <span style={{fontFamily:SANS,fontSize:12,color:C.fade}}>{k}</span>
              <span style={{fontFamily:SERIF,fontWeight:600,color:c,fontSize:15}}>{v}</span>
            </div>
          ))}
        </Card>
        <Card>
          <Eyebrow color={C.fade}>Audit Checklist</Eyebrow>
          {[["revenueCheck","Revenue Reconciliation"],["occupancyCheck","Occupancy Report"],["gstCheck","GST Settlement"],["balanceCheck","Balance Sheet"],["roomStatusCheck","Room Status Update"]].map(([k,l])=>(
            <label key={k} style={{display:"flex",alignItems:"center",gap:12,cursor:"pointer",padding:"11px 0",borderBottom:`1px solid ${C.line}`}}>
              <input type="checkbox" checked={steps[k]} onChange={e=>setSteps(s=>({...s,[k]:e.target.checked}))} style={{accentColor:C.emerald,width:15,height:15}}/>
              <span style={{fontFamily:SANS,fontSize:13,color:steps[k]?C.emeraldLt:C.parch}}>{l}</span>
            </label>
          ))}
          <Btn color={C.emerald} full style={{marginTop:18}} disabled={!allDone||done} onClick={()=>setDone(true)}>{done?"Audit Closed":"Close Day & Run Audit"}</Btn>
        </Card>
      </G>
    </div>
  );
}

/* ============================================================
   CRM
   ============================================================ */
function CRM({guests,bookings}){
  const [complaints,setComplaints]=useState([]);
  const [fb,setFb]=useState([]);
  const [tab,setTab]=useState("overview");
  const [cf,setCf]=useState({name:"",room:"",issue:"",priority:"Medium"});
  const [ff,setFf]=useState({name:"",room:"",rating:5,comment:""});
  const avgR=fb.length?Math.round(fb.reduce((s,f)=>s+f.rating,0)/fb.length*10)/10:0;

  const loadComplaints=()=>api.getComplaints().then(setComplaints).catch(()=>{});
  const loadFeedback=()=>api.getFeedback().then(setFb).catch(()=>{});
  useEffect(()=>{ loadComplaints(); loadFeedback(); },[]);

  const logComplaint=async()=>{
    if(!cf.name||!cf.issue)return;
    try{ await api.createComplaint(cf); setCf({name:"",room:"",issue:"",priority:"Medium"}); loadComplaints(); }
    catch(e){ alert(e.message||"Could not log complaint."); }
  };
  const resolveComplaint=async(id)=>{
    try{ await api.updateComplaint(id,"Resolved"); loadComplaints(); }
    catch(e){ alert(e.message||"Could not resolve complaint."); }
  };
  const submitFeedback=async()=>{
    if(!ff.name)return;
    try{ await api.createFeedback(ff); setFf({name:"",room:"",rating:5,comment:""}); loadFeedback(); }
    catch(e){ alert(e.message||"Could not submit feedback."); }
  };

  return(
    <div style={{display:"flex",flexDirection:"column",gap:18}}>
      <Eyebrow>Guest Relations</Eyebrow>
      <div style={{display:"flex",gap:8}}>
        {[["overview","Overview"],["complaints","Complaints"],["feedback","Feedback"]].map(([id,l])=>(
          <Btn key={id} sm outline={tab!==id} color={C.brass} onClick={()=>setTab(id)}>{l}</Btn>
        ))}
      </div>
      {tab==="overview"&&(
        <div style={{display:"flex",flexDirection:"column",gap:18}}>
          <G cols={4} gap={1} style={{background:C.line,border:`1px solid ${C.line}`}}>
            {[[guests.length,"Total Guests",C.slateLt],[guests.filter(g=>g.vip).length,"Preferred Guests",C.brass],[complaints.filter(c=>c.status==="Open").length,"Open Complaints",C.wineLt],[avgR,"Average Rating",C.emeraldLt]].map(([v,k,c])=>(
              <div key={k} style={{background:C.card,padding:"18px 20px"}}><Ledger value={v} size={28} color={c}/><div style={{fontFamily:SANS,fontSize:10.5,color:C.fade,marginTop:6}}>{k}</div></div>
            ))}
          </G>
          <Card>
            <Eyebrow color={C.fade}>Top Guests by Spend</Eyebrow>
            {[...guests].sort((a,b)=>(b.totalSpend||0)-(a.totalSpend||0)).slice(0,5).map((g,i)=>(
              <div key={g.id} style={{display:"flex",alignItems:"center",gap:14,padding:"11px 0",borderBottom:`1px solid ${C.line}`}}>
                <span style={{fontFamily:SERIF,fontWeight:600,color:C.fade,fontSize:13,width:22}}>{i+1}</span>
                <Avatar name={g.name} size={30}/>
                <div style={{flex:1}}><div style={{fontFamily:SANS,fontWeight:600,fontSize:13,color:C.ivory}}>{g.name}</div><div style={{fontFamily:SANS,fontSize:10.5,color:C.fade}}>{g.city}</div></div>
                {g.vip&&<Chip color={C.brass}>Preferred</Chip>}
                <span style={{fontFamily:SERIF,fontWeight:600,color:C.emeraldLt,fontSize:15}}>{fmt(g.totalSpend||0)}</span>
              </div>
            ))}
          </Card>
        </div>
      )}
      {tab==="complaints"&&(
        <div style={{display:"grid",gridTemplateColumns:"300px 1fr",gap:18}}>
          <Card>
            <Eyebrow color={C.fade}>New Complaint</Eyebrow>
            <div style={{display:"flex",flexDirection:"column",gap:12}}>
              <Inp label="Guest Name" value={cf.name} onChange={v=>setCf(f=>({...f,name:v}))}/>
              <Inp label="Room No." value={cf.room} onChange={v=>setCf(f=>({...f,room:v}))}/>
              <Inp label="Issue" value={cf.issue} onChange={v=>setCf(f=>({...f,issue:v}))}/>
              <Inp label="Priority" value={cf.priority} onChange={v=>setCf(f=>({...f,priority:v}))} options={["Low","Medium","High","Critical"]}/>
              <Btn color={C.wine} onClick={logComplaint}>Log Complaint</Btn>
            </div>
          </Card>
          <Card>
            <Eyebrow color={C.fade}>Complaints Register</Eyebrow>
            {!complaints.length&&<div style={{fontFamily:SANS,color:C.fade,fontSize:12}}>No open complaints.</div>}
            {complaints.map(c=>{
              const pc={Critical:C.wineLt,High:C.amber,Medium:C.slateLt,Low:C.fade}[c.priority];
              return(
                <div key={c.id} style={{padding:"14px 0",borderBottom:`1px solid ${C.line}`}}>
                  <div style={{display:"flex",justifyContent:"space-between",marginBottom:8}}>
                    <div><span style={{fontFamily:SANS,fontWeight:600,color:C.ivory}}>{c.name}</span>{c.room&&<span style={{color:C.fade,fontSize:11}}> · Room {c.room}</span>}</div>
                    <div style={{display:"flex",gap:8}}><Chip color={pc}>{c.priority}</Chip><Badge s={c.status}/></div>
                  </div>
                  <div style={{fontFamily:SANS,fontSize:12,color:C.parch,marginBottom:10}}>{c.issue}</div>
                  {c.status==="Open"&&<Btn sm color={C.emerald} onClick={()=>resolveComplaint(c.id)}>Mark Resolved</Btn>}
                </div>
              );
            })}
          </Card>
        </div>
      )}
      {tab==="feedback"&&(
        <div style={{display:"grid",gridTemplateColumns:"300px 1fr",gap:18}}>
          <Card>
            <Eyebrow color={C.fade}>Collect Feedback</Eyebrow>
            <div style={{display:"flex",flexDirection:"column",gap:12}}>
              <Inp label="Guest Name" value={ff.name} onChange={v=>setFf(f=>({...f,name:v}))}/>
              <Inp label="Room" value={ff.room} onChange={v=>setFf(f=>({...f,room:v}))}/>
              <div>
                <label style={{fontFamily:SANS,fontSize:10.5,color:C.fade,fontWeight:600,letterSpacing:"0.05em",textTransform:"uppercase",display:"block",marginBottom:8}}>Rating</label>
                <div style={{display:"flex",gap:4}}>{[1,2,3,4,5].map(n=>(
                  <button key={n} onClick={()=>setFf(f=>({...f,rating:n}))} style={{width:30,height:30,border:`1px solid ${n<=ff.rating?C.brass:C.line}`,background:n<=ff.rating?C.brass:"transparent",color:n<=ff.rating?"#0B0E12":C.fade,fontFamily:SERIF,fontWeight:600,cursor:"pointer"}}>{n}</button>
                ))}</div>
              </div>
              <Inp label="Comments" value={ff.comment} onChange={v=>setFf(f=>({...f,comment:v}))}/>
              <Btn color={C.brass} onClick={submitFeedback}>Submit Feedback</Btn>
            </div>
          </Card>
          <Card>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
              <Eyebrow color={C.fade}>Guest Feedback</Eyebrow>
              {fb.length>0&&<Ledger value={avgR} size={20} color={C.brass}/>}
            </div>
            {!fb.length&&<div style={{fontFamily:SANS,color:C.fade,fontSize:12}}>No feedback yet.</div>}
            {fb.map(f=>(
              <div key={f.id} style={{padding:"14px 0",borderBottom:`1px solid ${C.line}`}}>
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:6}}>
                  <div style={{fontFamily:SANS,fontWeight:600,color:C.ivory}}>{f.name}{f.room&&<span style={{color:C.fade,fontWeight:400,fontSize:11}}> · Room {f.room}</span>}</div>
                  <span style={{fontFamily:SERIF,color:C.brass,fontWeight:600}}>{f.rating}/5</span>
                </div>
                {f.comment&&<div style={{fontFamily:SANS,fontSize:12,color:C.parch,fontStyle:"italic"}}>"{f.comment}"</div>}
                <div style={{fontFamily:SANS,fontSize:10,color:C.fade,marginTop:6}}>{fmtD(f.date)}</div>
              </div>
            ))}
          </Card>
        </div>
      )}
    </div>
  );
}

/* ============================================================
   REPORTS
   ============================================================ */
function Reports({bookings,rooms,guests}){
  const paid=bookings.filter(b=>b.paid);
  const rev=paid.reduce((s,b)=>s+b.total,0);
  const gst=paid.reduce((s,b)=>s+(b.gst||0),0);
  const occ=Math.round((rooms.filter(r=>r.status==="Occupied").length/rooms.length)*100);
  const adr=paid.length?Math.round(paid.reduce((s,b)=>s+b.price,0)/paid.length):0;
  const revpar=Math.round(rev/rooms.length);
  const byType=TYPES.map(t=>({t,v:paid.filter(b=>b.roomType===t).reduce((s,b)=>s+b.total,0)}));
  const maxT=Math.max(...byType.map(x=>x.v),1);
  const bySource=SOURCES.map(s=>({s,v:bookings.filter(b=>b.source===s).length}));
  return(
    <div style={{display:"flex",flexDirection:"column",gap:18}}>
      <Eyebrow>Performance Reports</Eyebrow>
      <G cols={5} gap={1} style={{background:C.line,border:`1px solid ${C.line}`}}>
        {[[fmt(rev),"Total Revenue",C.emeraldLt],[fmt(gst),"GST Collected",C.slateLt],[`${occ}%`,"Occupancy",C.brass],[fmt(adr),"ADR",C.parch],[fmt(revpar),"RevPAR",C.amber]].map(([v,k,c])=>(
          <div key={k} style={{background:C.card,padding:"18px 16px"}}><div style={{fontFamily:SERIF,fontSize:19,fontWeight:600,color:c}}>{v}</div><div style={{fontFamily:SANS,fontSize:10,color:C.fade,marginTop:6}}>{k}</div></div>
        ))}
      </G>
      <G cols={2} gap={18}>
        <Card>
          <Eyebrow color={C.fade}>Revenue by Room Type</Eyebrow>
          {byType.map(({t,v})=>(
            <div key={t} style={{marginBottom:14}}>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:6,fontFamily:SANS,fontSize:12}}><span style={{color:C.parch}}>{t}</span><span style={{fontWeight:600,color:C.emeraldLt}}>{fmt(v)}</span></div>
              <div style={{height:3,background:C.line}}><div style={{height:3,width:`${(v/maxT)*100}%`,background:C.brass}}/></div>
            </div>
          ))}
        </Card>
        <Card>
          <Eyebrow color={C.fade}>Bookings by Source</Eyebrow>
          {bySource.filter(x=>x.v>0).map(({s,v})=>(
            <div key={s} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"9px 0",borderBottom:`1px solid ${C.line}`}}>
              <span style={{fontFamily:SANS,fontSize:12,color:C.parch}}>{s}</span>
              <div style={{display:"flex",alignItems:"center",gap:12}}>
                <div style={{width:64,height:3,background:C.line}}><div style={{height:3,width:`${(v/Math.max(...bySource.map(x=>x.v),1))*100}%`,background:C.slateLt}}/></div>
                <span style={{fontFamily:SERIF,fontWeight:600,fontSize:14,width:22,textAlign:"right",color:C.ivory}}>{v}</span>
              </div>
            </div>
          ))}
          {bySource.every(x=>x.v===0)&&<div style={{fontFamily:SANS,color:C.fade,fontSize:12}}>No source data yet.</div>}
        </Card>
        <div style={{gridColumn:"1/-1"}}>
          <Card>
            <Eyebrow color={C.fade}>Booking Status Breakdown</Eyebrow>
            <div style={{display:"flex",gap:1,flexWrap:"wrap",background:C.line}}>
              {["Expected","Checked In","Checked Out","Cancelled","Due Out"].map(s=>{
                const cnt=bookings.filter(b=>b.status===s).length;
                const pct=bookings.length?Math.round((cnt/bookings.length)*100):0;
                return(
                  <div key={s} style={{flex:1,minWidth:110,background:C.card,padding:"16px 18px",borderTop:`2px solid ${SC[s]}`}}>
                    <div style={{fontFamily:SERIF,fontSize:22,fontWeight:600,color:SC[s]}}>{cnt}</div>
                    <div style={{fontFamily:SANS,fontSize:10.5,color:C.fade,marginTop:4}}>{s}</div>
                    <div style={{fontFamily:SANS,fontSize:9.5,color:C.ghost}}>{pct}%</div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </G>
    </div>
  );
}
/* ============================================================
   AI ASSISTANT
   ============================================================ */
function AIAssist(){
  const [msgs,setMsgs]=useState([{r:"ai",t:"Namaste. I am the Staymitra concierge intelligence. Ask me about occupancy, revenue, or any operational question — in Hindi or English."}]);
  const [inp,setInp]=useState("");
  const [loading,setLoading]=useState(false);
  const suggestions=["What is today's occupancy?","Give me the revenue summary","Who are the preferred guests?","Which rooms are available?","Who is due for checkout today?"];
  const endRef=useRef(null);
  useEffect(()=>endRef.current?.scrollIntoView({behavior:"smooth"}),[msgs]);

  const send=async(msg)=>{
    const m=msg||inp.trim();
    if(!m||loading)return;
    setInp("");setMsgs(ms=>[...ms,{r:"user",t:m}]);setLoading(true);
    try{
      // The frontend never talks to Anthropic directly or holds an API key.
      // It only calls our own backend, which attaches the key server-side
      // and builds the live hotel-data context itself.
      const history=[...msgs.filter((mm,i)=>!(mm.r==="ai"&&i===0)).map(mm=>({role:mm.r==="user"?"user":"assistant",content:mm.t})),{role:"user",content:m}];
      const {reply}=await api.askConcierge(history);
      setMsgs(ms=>[...ms,{r:"ai",t:reply}]);
    }catch(e){
      setMsgs(ms=>[...ms,{r:"ai",t:e.message||"Network error. Please check the connection."}]);
    }
    setLoading(false);
  };
  return(
    <div style={{display:"flex",flexDirection:"column",height:"calc(100vh - 150px)"}}>
      <Eyebrow>Concierge Intelligence</Eyebrow>
      <Card style={{flex:1,display:"flex",flexDirection:"column",overflow:"hidden",padding:0}}>
        <div style={{padding:"16px 22px",borderBottom:`1px solid ${C.line}`,display:"flex",alignItems:"center",gap:12}}>
          <Avatar name="S" color={C.brass}/>
          <div><div style={{fontFamily:SERIF,fontWeight:600,fontSize:15,color:C.ivory}}>Staymitra Concierge</div><div style={{fontFamily:SANS,fontSize:10.5,color:C.emeraldLt,letterSpacing:"0.04em"}}>● AVAILABLE</div></div>
        </div>
        <div style={{flex:1,overflowY:"auto",padding:22,display:"flex",flexDirection:"column",gap:16}}>
          {msgs.map((m,i)=>(
            <div key={i} style={{display:"flex",justifyContent:m.r==="user"?"flex-end":"flex-start"}}>
              <div style={{maxWidth:"75%",fontFamily:SANS,fontSize:13,lineHeight:1.65,
                color:m.r==="user"?"#0B0E12":C.parch,
                background:m.r==="user"?C.brass:"transparent",
                border:m.r==="ai"?`1px solid ${C.line}`:"none",
                padding:"12px 16px",borderRadius:2}}>{m.t}</div>
            </div>
          ))}
          {loading&&<div style={{fontFamily:SANS,fontSize:12,color:C.fade}}>The concierge is composing a reply…</div>}
          <div ref={endRef}/>
        </div>
        <div style={{padding:"0 22px 12px",display:"flex",gap:8,flexWrap:"wrap"}}>
          {suggestions.map(s=><button key={s} onClick={()=>send(s)} style={{fontFamily:SANS,background:"transparent",border:`1px solid ${C.line}`,borderRadius:2,padding:"5px 12px",fontSize:11,color:C.fade,cursor:"pointer"}}>{s}</button>)}
        </div>
        <div style={{padding:"12px 22px 22px",display:"flex",gap:10,borderTop:`1px solid ${C.line}`}}>
          <input value={inp} onChange={e=>setInp(e.target.value)} onKeyDown={e=>e.key==="Enter"&&send()} placeholder="Ask the concierge…" style={{fontFamily:SANS,flex:1,background:C.bg,border:`1px solid ${C.line}`,borderRadius:2,padding:"11px 14px",color:C.ivory,fontSize:13,outline:"none"}}/>
          <Btn onClick={()=>send()} disabled={loading||!inp.trim()}>Send</Btn>
        </div>
      </Card>
    </div>
  );
}

/* ============================================================
   CCTV
   ============================================================ */
const CAMS=[
  {id:"CAM-01",label:"Reception",loc:"Ground Floor",online:true,motion:true},
  {id:"CAM-02",label:"Main Lobby",loc:"Ground Floor",online:true,motion:false},
  {id:"CAM-03",label:"Parking",loc:"Basement",online:true,motion:true},
  {id:"CAM-04",label:"Corridor F1",loc:"Floor 1",online:true,motion:false},
  {id:"CAM-05",label:"Corridor F2",loc:"Floor 2",online:false,motion:false},
  {id:"CAM-06",label:"Restaurant",loc:"Ground Floor",online:true,motion:true},
  {id:"CAM-07",label:"Pool Area",loc:"Terrace",online:true,motion:false},
  {id:"CAM-08",label:"Back Exit",loc:"Ground Floor",online:false,motion:false},
  {id:"CAM-09",label:"Lift Lobby",loc:"All Floors",online:true,motion:false},
  {id:"CAM-10",label:"Gym",loc:"Floor 1",online:true,motion:true},
  {id:"CAM-11",label:"Corridor F3",loc:"Floor 3",online:true,motion:false},
  {id:"CAM-12",label:"Server Room",loc:"Basement",online:true,motion:false},
];

function CamFeed({cam,small}){
  const ref=useRef(null),anim=useRef(null),frame=useRef(0);
  useEffect(()=>{
    const canvas=ref.current;if(!canvas)return;
    const ctx=canvas.getContext("2d");const W=canvas.width,H=canvas.height;
    const draw=()=>{
      if(!cam.online){ctx.fillStyle="#06070A";ctx.fillRect(0,0,W,H);ctx.fillStyle="#3A3F47";ctx.font=`${small?9:12}px 'Inter',sans-serif`;ctx.textAlign="center";ctx.fillText("SIGNAL LOST",W/2,H/2);anim.current=requestAnimationFrame(draw);return;}
      frame.current++;
      const img=ctx.createImageData(W,H);const d=img.data;const t=frame.current;
      for(let i=0;i<d.length;i+=4){
        const px=(i/4)%W,py=Math.floor((i/4)/W);
        const base=14+(py/H)*12;const noise=(Math.random()*16)|0;
        let blob=0;
        if(cam.motion){const bx=W*0.35+Math.sin(t*0.03)*W*0.28,by=H*0.55;const dist=Math.sqrt((px-bx)**2+((py-by)*1.6)**2);if(dist<(small?14:22))blob=22-dist;}
        const v=Math.min(255,base+noise*0.45+blob*0.7);
        d[i]=v*0.82;d[i+1]=v*0.86;d[i+2]=v*0.82;d[i+3]=255;
      }
      ctx.putImageData(img,0,0);
      const now=new Date();const ts=now.toLocaleTimeString("en-IN",{hour12:false});
      ctx.fillStyle="rgba(0,0,0,0.6)";ctx.fillRect(0,0,W,small?14:18);ctx.fillRect(0,H-(small?14:18),W,small?14:18);
      ctx.fillStyle="#C9A227";ctx.font=`${small?8:10}px 'Inter',sans-serif`;ctx.textAlign="left";
      ctx.fillText(`${cam.id}  ${cam.label}`,5,small?10:13);ctx.textAlign="right";ctx.fillText(ts,W-5,small?10:13);
      ctx.textAlign="left";ctx.fillStyle="#7C8390";ctx.fillText(cam.loc,5,H-(small?4:5));
      if(cam.motion){ctx.fillStyle="#C2564E";ctx.textAlign="right";ctx.fillText("MOTION",W-5,H-(small?4:5));}
      anim.current=requestAnimationFrame(draw);
    };
    anim.current=requestAnimationFrame(draw);
    return()=>cancelAnimationFrame(anim.current);
  },[cam,small]);
  return<canvas ref={ref} width={small?280:640} height={small?158:360} style={{width:"100%",height:"100%",display:"block",imageRendering:"pixelated"}}/>;
}

function CCTV(){
  const [grid,setGrid]=useState(4);
  const [focused,setFocused]=useState(null);
  const [tab,setTab]=useState("live");
  const [alerts,setAlerts]=useState([
    {id:1,cam:"CAM-01",msg:"Motion detected at Reception",time:"13:24",read:false},
    {id:2,cam:"CAM-03",msg:"Motion detected at Parking",time:"13:21",read:false},
    {id:3,cam:"CAM-06",msg:"Motion detected at Restaurant",time:"13:18",read:true},
    {id:4,cam:"CAM-10",msg:"Motion detected at Gym",time:"13:09",read:true},
  ]);
  const [ptz,setPtz]=useState({zoom:1,x:0,y:0});
  const cols=grid===4?2:grid===9?3:4;
  const fc=CAMS.find(c=>c.id===focused);
  const unread=alerts.filter(a=>!a.read).length;
  return(
    <div style={{display:"flex",flexDirection:"column",gap:18}}>
      <Eyebrow>Surveillance</Eyebrow>
      <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}>
        <div style={{display:"flex",gap:8}}>
          {[["live","Live Feed"],["alerts",`Alerts${unread?` (${unread})`:""}`],["health","Camera Health"]].map(([id,l])=>(
            <Btn key={id} sm outline={tab!==id} color={C.slateLt} onClick={()=>setTab(id)}>{l}</Btn>
          ))}
        </div>
        {tab==="live"&&(
          <div style={{display:"flex",gap:6,marginLeft:"auto",alignItems:"center"}}>
            <span style={{fontFamily:SANS,fontSize:11,color:C.fade}}>Grid</span>
            {[[4,"2×2"],[9,"3×3"],[16,"4×4"]].map(([n,l])=><Btn key={n} sm outline={grid!==n} color={C.brass} onClick={()=>setGrid(n)}>{l}</Btn>)}
          </div>
        )}
      </div>
      {tab==="live"&&(
        <div style={{display:"flex",gap:16}}>
          <div style={{flex:1,display:"grid",gridTemplateColumns:`repeat(${cols},1fr)`,gap:1,background:C.line}}>
            {CAMS.slice(0,grid).map(cam=>(
              <div key={cam.id} onClick={()=>setFocused(cam.id)} style={{position:"relative",background:"#000",cursor:"pointer",aspectRatio:"16/9",borderTop:`2px solid ${cam.motion?C.wine:cam.online?C.line:"#222"}`}}>
                <CamFeed cam={cam} small/>
                <div style={{position:"absolute",top:6,right:6,width:6,height:6,borderRadius:"50%",background:cam.online?C.emeraldLt:C.wineLt}}/>
              </div>
            ))}
          </div>
          <div style={{width:190,display:"flex",flexDirection:"column",gap:1,overflowY:"auto",background:C.line}}>
            {CAMS.map(cam=>(
              <div key={cam.id} onClick={()=>setFocused(cam.id)} style={{background:focused===cam.id?C.cardAlt:C.card,padding:"10px 12px",cursor:"pointer",borderLeft:focused===cam.id?`2px solid ${C.brass}`:"2px solid transparent"}}>
                <div style={{display:"flex",justifyContent:"space-between"}}>
                  <span style={{fontFamily:SANS,fontSize:11.5,fontWeight:600,color:C.ivory}}>{cam.label}</span>
                  <div style={{width:6,height:6,borderRadius:"50%",background:cam.online?C.emeraldLt:C.wineLt,marginTop:3,flexShrink:0}}/>
                </div>
                <div style={{fontFamily:SANS,fontSize:9.5,color:C.fade,marginTop:2}}>{cam.id}</div>
                {cam.motion&&<div style={{fontFamily:SANS,fontSize:9,color:C.wineLt,marginTop:2}}>Motion active</div>}
              </div>
            ))}
          </div>
        </div>
      )}
      {tab==="alerts"&&(
        <div style={{display:"flex",flexDirection:"column",gap:14}}>
          <G cols={3} gap={1} style={{background:C.line,border:`1px solid ${C.line}`}}>
            {[["Total",alerts.length,C.slateLt],["Unread",unread,C.wineLt],["Resolved",alerts.filter(a=>a.read).length,C.emeraldLt]].map(([k,v,c])=>(
              <div key={k} style={{background:C.card,padding:"16px 18px"}}><Ledger value={v} size={26} color={c}/><div style={{fontFamily:SANS,fontSize:10.5,color:C.fade,marginTop:5}}>{k}</div></div>
            ))}
          </G>
          {alerts.map(a=>(
            <div key={a.id} style={{background:C.card,border:`1px solid ${C.line}`,borderLeft:`2px solid ${a.read?C.line:C.wine}`,padding:"14px 18px",display:"flex",justifyContent:"space-between",alignItems:"center",opacity:a.read?0.55:1}}>
              <div><div style={{fontFamily:SANS,fontWeight:600,fontSize:13,color:C.ivory}}>{a.msg}</div><div style={{fontFamily:SANS,fontSize:10.5,color:C.fade,marginTop:3}}>{a.cam} · {a.time}</div></div>
              {!a.read&&<Btn sm color={C.emerald} onClick={()=>setAlerts(as=>as.map(x=>x.id===a.id?{...x,read:true}:x))}>Resolve</Btn>}
            </div>
          ))}
        </div>
      )}
      {tab==="health"&&(
        <Card style={{padding:0}}>
          <table style={{width:"100%",borderCollapse:"collapse",fontSize:12.5}}>
            <thead><tr style={{borderBottom:`1px solid ${C.lineLt}`}}>{["ID","Camera","Location","Protocol","Status","Motion",""].map(h=><th key={h} style={{fontFamily:SANS,textAlign:"left",padding:"13px 18px",color:C.fade,fontWeight:600,fontSize:10.5,letterSpacing:"0.05em",textTransform:"uppercase"}}>{h}</th>)}</tr></thead>
            <tbody>
              {CAMS.map((cam,i)=>(
                <tr key={cam.id} style={{borderBottom:`1px solid ${C.line}`,background:i%2===0?C.card:C.cardAlt}}>
                  <td style={{padding:"11px 18px",fontFamily:SERIF,color:C.brass,fontWeight:600}}>{cam.id}</td>
                  <td style={{padding:"0 18px",fontFamily:SANS,color:C.ivory}}>{cam.label}</td>
                  <td style={{padding:"0 18px",fontFamily:SANS,color:C.fade}}>{cam.loc}</td>
                  <td style={{padding:"0 18px",fontFamily:SANS,fontSize:11,color:C.ghost}}>RTSP / ONVIF</td>
                  <td style={{padding:"0 18px"}}><Badge s={cam.online?"Online":"Offline"}/></td>
                  <td style={{padding:"0 18px",fontFamily:SANS,fontSize:11.5,color:cam.motion?C.wineLt:C.ghost}}>{cam.motion?"Active":"—"}</td>
                  <td style={{padding:"0 18px"}}><Btn sm outline color={C.slateLt} onClick={()=>{setTab("live");setFocused(cam.id);}}>View</Btn></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      {focused&&fc&&(
        <div style={{position:"fixed",inset:0,background:"#000000e6",zIndex:2000,display:"flex",alignItems:"center",justifyContent:"center"}}>
          <div style={{width:"90vw",maxWidth:940,display:"flex",flexDirection:"column",gap:14}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <div style={{fontFamily:SERIF,fontWeight:600,fontSize:18,color:C.ivory}}>{fc.label} <span style={{fontFamily:SANS,color:C.fade,fontSize:12}}>— {fc.id}</span></div>
              <Btn sm outline color={C.fade} onClick={()=>setFocused(null)}>Close</Btn>
            </div>
            <div style={{background:"#000",border:`1px solid ${fc.motion?C.wine:C.line}`,aspectRatio:"16/9"}}><CamFeed cam={fc}/></div>
            <G cols={3} gap={14}>
              <Card>
                <Eyebrow color={C.fade}>PTZ Control</Eyebrow>
                <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:1,width:120,margin:"0 auto",background:C.line}}>
                  {["","▲","","◀","●","▶","","▼",""].map((b,i)=>(
                    <button key={i} disabled={!b} onClick={()=>{
                      if(b==="▲")setPtz(p=>({...p,y:p.y-5}));if(b==="▼")setPtz(p=>({...p,y:p.y+5}));
                      if(b==="◀")setPtz(p=>({...p,x:p.x-5}));if(b==="▶")setPtz(p=>({...p,x:p.x+5}));
                      if(b==="●")setPtz({zoom:1,x:0,y:0});
                    }} style={{background:C.card,border:"none",color:b?C.ivory:"transparent",padding:10,fontSize:13,cursor:b?"pointer":"default"}}>{b}</button>
                  ))}
                </div>
                <div style={{marginTop:14}}>
                  <div style={{fontFamily:SANS,fontSize:10,color:C.fade,marginBottom:6}}>ZOOM {ptz.zoom.toFixed(1)}×</div>
                  <input type="range" min="1" max="5" step="0.1" value={ptz.zoom} onChange={e=>setPtz(p=>({...p,zoom:+e.target.value}))} style={{width:"100%",accentColor:C.brass}}/>
                </div>
              </Card>
              <Card>
                <Eyebrow color={C.fade}>Camera Info</Eyebrow>
                {[["Location",fc.loc],["Protocol","RTSP / ONVIF"],["Resolution","1080p"],["Status",fc.online?"Online":"Offline"]].map(([k,v])=>(
                  <div key={k} style={{display:"flex",justifyContent:"space-between",fontFamily:SANS,fontSize:12,padding:"7px 0",borderBottom:`1px solid ${C.line}`}}><span style={{color:C.fade}}>{k}</span><span style={{color:k==="Status"?(fc.online?C.emeraldLt:C.wineLt):C.ivory,fontWeight:600}}>{v}</span></div>
                ))}
              </Card>
              <Card>
                <Eyebrow color={C.fade}>Switch Camera</Eyebrow>
                <div style={{display:"flex",flexDirection:"column",gap:1,maxHeight:150,overflowY:"auto"}}>
                  {CAMS.map(c=>(
                    <button key={c.id} onClick={()=>setFocused(c.id)} style={{background:c.id===focused?C.cardAlt:"transparent",border:"none",borderLeft:c.id===focused?`2px solid ${C.brass}`:"2px solid transparent",padding:"7px 10px",cursor:"pointer",textAlign:"left",fontFamily:SANS,color:c.id===focused?C.ivory:C.fade,fontSize:11.5}}>{c.label}{!c.online&&"  ·  offline"}</button>
                  ))}
                </div>
              </Card>
            </G>
          </div>
        </div>
      )}
    </div>
  );
}
/* ============================================================
   ADMIN PANEL
   ============================================================ */
function AdminPanel({currentUser}){
  const [users,setUsers]=useState([]);
  const [logs,setLogs]=useState([]);
  const [tab,setTab]=useState("users");
  const [modal,setModal]=useState(null);
  const eu={name:"",username:"",password:"",role:"receptionist",hotel:"Staymitra Delhi",active:true};
  const [form,setForm]=useState(eu);
  const [err,setErr]=useState("");
  const isSA=currentUser.role==="superadmin";
  const branches=["Staymitra Grand Delhi","Staymitra Suites Mumbai","Staymitra Resort Goa","Staymitra Beach Goa"];

  const loadUsers=()=>api.getUsers().then(setUsers).catch(()=>{});
  const loadLogs=()=>api.getLogs().then(setLogs).catch(()=>{});
  useEffect(()=>{ loadUsers(); loadLogs(); },[]);

  const save=async()=>{
    if(!form.name||!form.username)return;
    if(modal==="new"&&!form.password)return setErr("Password is required for a new account.");
    setErr("");
    try{
      if(modal==="new") await api.createUser(form);
      else await api.updateUser(modal.id,form);
      loadUsers();
      setModal(null);setForm(eu);
    }catch(e){
      setErr(e.message||"Could not save user.");
    }
  };
  const toggleActive=async(u)=>{
    try{ await api.updateUser(u.id,{active:!u.active}); loadUsers(); }
    catch(e){ alert(e.message||"Could not update user."); }
  };

  return(
    <div style={{display:"flex",flexDirection:"column",gap:18}}>
      <Eyebrow>Administration</Eyebrow>
      <G cols={4} gap={1} style={{background:C.line,border:`1px solid ${C.line}`}}>
        {[[users.length,"Total Users",C.brass],[users.filter(u=>u.active).length,"Active",C.emeraldLt],[users.filter(u=>!u.active).length,"Inactive",C.wineLt],[branches.length,"Branches",C.slateLt]].map(([v,k,c])=>(
          <div key={k} style={{background:C.card,padding:"16px 18px"}}><Ledger value={v} size={26} color={c}/><div style={{fontFamily:SANS,fontSize:10.5,color:C.fade,marginTop:5}}>{k}</div></div>
        ))}
      </G>
      <div style={{display:"flex",gap:8,alignItems:"center"}}>
        {[["users","Users"],["branches","Branches"],["permissions","Permissions"],["logs","Activity Log"]].map(([id,l])=>(
          <Btn key={id} sm outline={tab!==id} color={C.brass} onClick={()=>setTab(id)}>{l}</Btn>
        ))}
        {isSA&&tab==="users"&&<Btn sm style={{marginLeft:"auto"}} color={C.emerald} onClick={()=>{setModal("new");setForm(eu);setErr("");}}>Add User</Btn>}
      </div>
      {tab==="users"&&(
        <Card style={{padding:0}}>
          <table style={{width:"100%",borderCollapse:"collapse",fontSize:12.5}}>
            <thead><tr style={{borderBottom:`1px solid ${C.lineLt}`}}>{["User","Username","Role","Branch","Last Login","Status","Actions"].map(h=><th key={h} style={{fontFamily:SANS,textAlign:"left",padding:"13px 18px",color:C.fade,fontWeight:600,fontSize:10.5,letterSpacing:"0.05em",textTransform:"uppercase"}}>{h}</th>)}</tr></thead>
            <tbody>
              {users.map((u,i)=>{
                const role=ROLES[u.role];
                return(
                  <tr key={u.id} style={{borderBottom:`1px solid ${C.line}`,background:i%2===0?C.card:C.cardAlt}}>
                    <td style={{padding:"13px 18px"}}>
                      <div style={{display:"flex",alignItems:"center",gap:12}}>
                        <Avatar name={u.name} size={30} color={role?.color}/>
                        <div><div style={{fontFamily:SANS,fontWeight:600,color:C.ivory}}>{u.name}</div><div style={{fontFamily:SANS,fontSize:10,color:C.fade}}>{u.id}</div></div>
                      </div>
                    </td>
                    <td style={{padding:"0 18px",fontFamily:SANS,color:C.fade}}>{u.username}</td>
                    <td style={{padding:"0 18px"}}><Chip color={role?.color}>{role?.label}</Chip></td>
                    <td style={{padding:"0 18px",fontFamily:SANS,fontSize:11,color:C.fade}}>{u.hotel}</td>
                    <td style={{padding:"0 18px",fontFamily:SANS,fontSize:11,color:C.ghost}}>{u.lastLogin||"Never"}</td>
                    <td style={{padding:"0 18px"}}><Badge s={u.active?"Active":"Inactive"}/></td>
                    <td style={{padding:"0 18px"}}>
                      <div style={{display:"flex",gap:6}}>
                        {isSA&&<Btn sm outline color={C.slateLt} onClick={()=>{setModal(u);setForm({...u,password:""});setErr("");}}>Edit</Btn>}
                        {isSA&&u.id!==currentUser.id&&<Btn sm outline color={u.active?C.wineLt:C.emeraldLt} onClick={()=>toggleActive(u)}>{u.active?"Disable":"Enable"}</Btn>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
      {tab==="branches"&&(
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(220px,1fr))",gap:1,background:C.line,border:`1px solid ${C.line}`}}>
          {branches.map((b,i)=>(
            <div key={b} style={{background:C.card,padding:20,borderTop:`2px solid ${[C.brass,C.slateLt,C.emeraldLt,C.amber][i]}`}}>
              <div style={{fontFamily:SERIF,fontWeight:600,fontSize:15,color:C.ivory}}>{b}</div>
              <div style={{fontFamily:SANS,fontSize:11,color:C.fade,marginTop:6}}>{["Delhi NCR","Mumbai","North Goa","South Goa"][i]}</div>
              <div style={{display:"flex",gap:6,marginTop:14}}><Chip color={C.emeraldLt}>Active</Chip><Chip>{[40,30,25,20][i]} Rooms</Chip></div>
            </div>
          ))}
          {isSA&&<div style={{background:"transparent",border:`1px dashed ${C.line}`,display:"flex",alignItems:"center",justifyContent:"center",minHeight:130,cursor:"pointer"}}><span style={{fontFamily:SANS,fontSize:12,color:C.fade}}>+ Add Branch</span></div>}
        </div>
      )}
      {tab==="permissions"&&(
        <Card style={{padding:0,overflowX:"auto"}}>
          <table style={{width:"100%",borderCollapse:"collapse",fontSize:12.5}}>
            <thead><tr style={{borderBottom:`1px solid ${C.lineLt}`}}>
              <th style={{fontFamily:SANS,textAlign:"left",padding:"13px 18px",color:C.fade,fontWeight:600,fontSize:10.5,letterSpacing:"0.05em",textTransform:"uppercase"}}>Permission</th>
              {Object.entries(ROLES).map(([k,r])=><th key={k} style={{fontFamily:SANS,textAlign:"center",padding:"13px 14px",color:r.color,fontSize:10.5,letterSpacing:"0.05em",textTransform:"uppercase"}}>{r.label}</th>)}
            </tr></thead>
            <tbody>
              {[["Dashboard",true,true,true,true],["Bookings",true,true,true,false],["Rooms",true,true,true,true],["Guests",true,true,true,false],["Billing",true,true,true,false],["Restaurant / POS",true,true,true,false],["Housekeeping",true,true,false,true],["Staff",true,true,false,false],["Reports",true,true,false,false],["AI Concierge",true,true,false,false],["CCTV",true,true,false,false],["Night Audit",true,true,false,false],["CRM",true,true,true,false],["Admin Panel",true,false,false,false],["Manage Users",true,false,false,false],["Manage Branches",true,false,false,false]].map(([p,...vs],i)=>(
                <tr key={p} style={{borderBottom:`1px solid ${C.line}`,background:i%2===0?C.card:C.cardAlt}}>
                  <td style={{padding:"10px 18px",fontFamily:SANS,color:C.ivory}}>{p}</td>
                  {vs.map((v,j)=><td key={j} style={{textAlign:"center",fontFamily:SANS,color:v?C.emeraldLt:C.ghost,fontSize:13}}>{v?"●":"–"}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      {tab==="logs"&&(
        <Card style={{padding:0}}>
          {!logs.length&&<div style={{fontFamily:SANS,fontSize:12,color:C.fade,padding:18}}>No activity recorded yet.</div>}
          {logs.map((l)=>{
            const lc={info:C.slateLt,warn:C.amber,error:C.wineLt}[l.level]||C.fade;
            return(
              <div key={l.id} style={{display:"flex",gap:16,padding:"13px 18px",borderBottom:`1px solid ${C.line}`,alignItems:"center"}}>
                <span style={{fontFamily:SANS,fontSize:10.5,color:C.fade,minWidth:140}}>{new Date(l.created_at).toLocaleString("en-IN",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"})}</span>
                <span style={{fontFamily:SANS,fontSize:9.5,color:lc,letterSpacing:"0.06em",textTransform:"uppercase",minWidth:48}}>{l.level}</span>
                <span style={{flex:1,fontFamily:SANS,fontSize:12.5,color:C.parch}}>{l.action}</span>
                <span style={{fontFamily:SANS,fontSize:11,color:C.fade}}>{l.username}</span>
              </div>
            );
          })}
        </Card>
      )}
      {(modal==="new"||(modal&&modal!=="new"))&&(
        <Modal title={modal==="new"?"Add User":"Edit User"} onClose={()=>setModal(null)}>
          {err&&<div style={{fontFamily:SANS,border:`1px solid ${C.wine}`,color:C.wineLt,fontSize:12,padding:"10px 14px",marginBottom:16}}>{err}</div>}
          <div style={{display:"flex",flexDirection:"column",gap:14}}>
            <Inp label="Full Name" req value={form.name} onChange={v=>setForm(f=>({...f,name:v}))}/>
            <Inp label="Username" req value={form.username} onChange={v=>setForm(f=>({...f,username:v}))}/>
            <Inp label={modal==="new"?"Password":"New Password (leave blank to keep current)"} req={modal==="new"} value={form.password||""} onChange={v=>setForm(f=>({...f,password:v}))}/>
            <Inp label="Role" value={form.role} onChange={v=>setForm(f=>({...f,role:v}))} options={Object.entries(ROLES).map(([k,r])=>({v:k,l:r.label}))}/>
            <Inp label="Branch" value={form.hotel} onChange={v=>setForm(f=>({...f,hotel:v}))} options={branches}/>
            <label style={{display:"flex",gap:8,alignItems:"center",cursor:"pointer",fontFamily:SANS,fontSize:12,color:C.fade}}>
              <input type="checkbox" checked={form.active} onChange={e=>setForm(f=>({...f,active:e.target.checked}))} style={{accentColor:C.emerald}}/>Active account
            </label>
          </div>
          <div style={{display:"flex",gap:10,marginTop:22,justifyContent:"flex-end"}}>
            <Btn outline color={C.fade} onClick={()=>setModal(null)}>Cancel</Btn>
            <Btn onClick={save}>Save User</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}
/* ============================================================
   LOGIN
   ============================================================ */
function Login({onLogin}){
  const [user,setUser]=useState("");
  const [pass,setPass]=useState("");
  const [err,setErr]=useState("");
  const [show,setShow]=useState(false);
  const [loading,setLoading]=useState(false);
  const login=async()=>{
    if(!user||!pass){setErr("Please enter both username and password.");return;}
    setLoading(true);setErr("");
    try{
      const data=await api.login(user,pass);
      setAuthToken(data.token);
      onLogin(data.user, data.pages);
    }catch(e){
      setErr(e.message||"Incorrect credentials.");
    }finally{
      setLoading(false);
    }
  };
  return(
    <div style={{minHeight:"100vh",background:C.bg,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:SANS,padding:20}}>
      <div style={{width:"100%",maxWidth:900,display:"grid",gridTemplateColumns:"1fr 1fr",border:`1px solid ${C.lineLt}`}}>
        {/* Left — brand */}
        <div style={{background:C.panel,padding:"56px 48px",display:"flex",flexDirection:"column",justifyContent:"space-between",borderRight:`1px solid ${C.lineLt}`}}>
          <div>
            <div style={{display:"flex",alignItems:"center",gap:14,marginBottom:50}}>
              <div style={{width:42,height:42,border:`1px solid ${C.brass}`,display:"flex",alignItems:"center",justifyContent:"center"}}>
                <span style={{fontFamily:SERIF,fontSize:20,fontWeight:600,color:C.brass}}>S</span>
              </div>
              <div>
                <div style={{fontFamily:SERIF,fontWeight:600,fontSize:21,color:C.ivory,letterSpacing:"0.01em"}}>Staymitra</div>
                <div style={{fontFamily:SANS,fontSize:9.5,color:C.fade,letterSpacing:"0.15em",marginTop:1}}>HOTEL MANAGEMENT</div>
              </div>
            </div>
            <div style={{fontFamily:SERIF,fontSize:30,fontWeight:600,color:C.ivory,lineHeight:1.3,marginBottom:16}}>
              Run the property<br/>with quiet precision.
            </div>
            <div style={{fontFamily:SANS,fontSize:13,color:C.fade,lineHeight:1.8}}>
              Reservations, billing, housekeeping, surveillance,<br/>and staff — under a single roof.
            </div>
          </div>
          <div>
            <Rule label="Demonstration Accounts"/>
            <div style={{display:"flex",flexDirection:"column",gap:1,background:C.lineLt}}>
              {USERS.map(u=>{
                const r=ROLES[u.role];
                return(
                  <button key={u.id} onClick={()=>{setUser(u.username);setPass(u.password);setErr("");}} style={{background:C.panel,border:"none",padding:"11px 14px",cursor:"pointer",textAlign:"left",display:"flex",alignItems:"center",gap:12}}>
                    <span style={{fontFamily:SERIF,fontSize:12,fontWeight:600,color:r.color,width:24}}>{r.mark}</span>
                    <div><div style={{fontFamily:SANS,fontSize:12,fontWeight:600,color:C.ivory}}>{r.label}</div><div style={{fontFamily:SANS,fontSize:10,color:C.fade}}>{u.username} / {u.password}</div></div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right — form */}
        <div style={{background:C.card,padding:"56px 48px",display:"flex",flexDirection:"column",justifyContent:"center"}}>
          <div style={{fontFamily:SERIF,fontSize:24,fontWeight:600,color:C.ivory,marginBottom:6}}>Welcome back</div>
          <div style={{fontFamily:SANS,fontSize:12.5,color:C.fade,marginBottom:36}}>Sign in to your hotel account</div>
          {err&&<div style={{fontFamily:SANS,border:`1px solid ${C.wine}`,color:C.wineLt,fontSize:12,padding:"11px 14px",marginBottom:18}}>{err}</div>}
          <div style={{display:"flex",flexDirection:"column",gap:18}}>
            <div>
              <label style={{fontFamily:SANS,fontSize:10.5,color:C.fade,fontWeight:600,letterSpacing:"0.06em",textTransform:"uppercase",display:"block",marginBottom:7}}>Username</label>
              <input value={user} onChange={e=>{setUser(e.target.value);setErr("");}} onKeyDown={e=>e.key==="Enter"&&login()} style={{width:"100%",background:C.bg,border:`1px solid ${C.line}`,borderRadius:0,padding:"12px 14px",color:C.ivory,fontSize:14,boxSizing:"border-box",outline:"none",fontFamily:SANS}}/>
            </div>
            <div>
              <label style={{fontFamily:SANS,fontSize:10.5,color:C.fade,fontWeight:600,letterSpacing:"0.06em",textTransform:"uppercase",display:"block",marginBottom:7}}>Password</label>
              <div style={{position:"relative"}}>
                <input value={pass} onChange={e=>{setPass(e.target.value);setErr("");}} onKeyDown={e=>e.key==="Enter"&&login()} type={show?"text":"password"} style={{width:"100%",background:C.bg,border:`1px solid ${C.line}`,borderRadius:0,padding:"12px 40px 12px 14px",color:C.ivory,fontSize:14,boxSizing:"border-box",outline:"none",fontFamily:SANS}}/>
                <button onClick={()=>setShow(v=>!v)} style={{position:"absolute",right:12,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",color:C.fade,cursor:"pointer",fontFamily:SANS,fontSize:11}}>{show?"HIDE":"SHOW"}</button>
              </div>
            </div>
            <button onClick={login} disabled={loading} style={{background:loading?C.line:C.brass,border:"none",color:"#0B0E12",padding:"14px",fontSize:13,fontWeight:600,letterSpacing:"0.03em",cursor:loading?"not-allowed":"pointer",marginTop:6,fontFamily:SANS}}>{loading?"Signing in…":"Sign In"}</button>
          </div>
          <div style={{marginTop:40,paddingTop:20,borderTop:`1px solid ${C.line}`,fontFamily:SANS,fontSize:10.5,color:C.ghost,letterSpacing:"0.04em"}}>STAYMITRA PMS · VERSION 3.1 · LIVE API</div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   NAV
   ============================================================ */
const ALL_NAV=[
  {id:"dash",label:"Dashboard"},{id:"book",label:"Booking"},{id:"rooms",label:"Rooms"},
  {id:"guests",label:"Guests"},{id:"billing",label:"Billing"},{id:"pos",label:"Restaurant"},
  {id:"kitchen",label:"Kitchen"},
  {id:"hk",label:"Housekeeping"},{id:"staff",label:"Staff"},{id:"crm",label:"Guest Relations"},
  {id:"nightaudit",label:"Night Audit"},{id:"reports",label:"Reports"},{id:"ai",label:"Concierge"},
  {id:"cctv",label:"Surveillance"},{id:"admin",label:"Administration"},
];

/* ============================================================
   ROOT APP
   ============================================================ */
export default function App(){
  const [cu,setCu]=useState(null);        // current user, from /auth/me
  const [pages,setPages]=useState([]);     // allowed page ids, from server
  const [booting,setBooting]=useState(true); // restoring session on first load
  const [rooms,setRooms]=useState([]);
  const [guests,setGuests]=useState([]);
  const [bookings,setBookings]=useState([]);
  const [dataLoading,setDataLoading]=useState(false);
  const [dataErr,setDataErr]=useState("");
  const [page,setPage]=useState("dash");
  const [side,setSide]=useState(true);

  /* On first mount: if a token is already stored, try to restore the session
     instead of forcing a fresh login every page refresh. */
  useEffect(()=>{
    const token=loadStoredToken();
    if(!token){ setBooting(false); return; }
    api.me()
      .then(({user,pages})=>{ setCu(user); setPages(pages); })
      .catch(()=>{ setAuthToken(null); })
      .finally(()=>setBooting(false));
  },[]);

  /* Once logged in, load the three core datasets every other module reads from. */
  const refreshCore=async()=>{
    setDataLoading(true);setDataErr("");
    try{
      const [r,g,b]=await Promise.all([api.getRooms(),api.getGuests(),api.getBookings()]);
      setRooms(r);setGuests(g);setBookings(b);
    }catch(e){
      setDataErr(e.message||"Failed to load hotel data.");
    }finally{
      setDataLoading(false);
    }
  };

  useEffect(()=>{ if(cu) refreshCore(); },[cu]);

  const handleLogin=(user,pages)=>{ setCu(user); setPages(pages); };
  const handleLogout=async()=>{
    try{ await api.logout(); }catch{}
    setAuthToken(null);
    setCu(null);setPages([]);setRooms([]);setGuests([]);setBookings([]);setPage("dash");
  };

  if(booting){
    return (
      <div style={{minHeight:"100vh",background:C.bg,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:SANS,color:C.fade,fontSize:13}}>
        Loading…
      </div>
    );
  }

  if(!cu) return <Login onLogin={handleLogin}/>;

  const role=ROLES[cu.role];
  const nav=ALL_NAV.filter(n=>pages.includes(n.id));
  const safe=pages.includes(page)?page:"dash";

  const pageContent={
    dash:<Dashboard rooms={rooms} bookings={bookings} guests={guests}/>,
    book:<Bookings bookings={bookings} rooms={rooms} refresh={refreshCore}/>,
    rooms:<Rooms rooms={rooms} refresh={refreshCore}/>,
    guests:<Guests guests={guests} bookings={bookings} refresh={refreshCore}/>,
    billing:<Billing bookings={bookings} refresh={refreshCore}/>,
    pos:<POS/>,
    kitchen:<Kitchen/>,
    hk:<Housekeeping rooms={rooms} refresh={refreshCore}/>,
    staff:<Staff/>,
    crm:<CRM guests={guests} bookings={bookings}/>,
    nightaudit:<NightAudit bookings={bookings} rooms={rooms}/>,
    reports:<Reports bookings={bookings} rooms={rooms} guests={guests}/>,
    ai:<AIAssist/>,
    cctv:<CCTV/>,
    admin:<AdminPanel currentUser={cu}/>,
  };

  return(
    <div style={{display:"flex",height:"100%",background:C.bg,fontFamily:SANS,color:C.ivory,overflow:"hidden"}}>
      <style>{`
        select{cursor:pointer}
        button:focus-visible,input:focus-visible,select:focus-visible{outline:1px solid ${C.brass}}
      `}</style>

      {/* Sidebar */}
      <div style={{width:side?224:56,minWidth:side?224:56,background:C.panel,borderRight:`1px solid ${C.lineLt}`,display:"flex",flexDirection:"column",transition:"width 0.2s ease",overflow:"hidden",flexShrink:0}}>
        <div style={{padding:"22px 20px",borderBottom:`1px solid ${C.line}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
          <div style={{width:30,height:30,border:`1px solid ${C.brass}`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
            <span style={{fontFamily:SERIF,fontSize:15,fontWeight:600,color:C.brass}}>S</span>
          </div>
          {side&&<div><div style={{fontFamily:SERIF,fontWeight:600,fontSize:15,color:C.ivory}}>Staymitra</div><div style={{fontFamily:SANS,fontSize:8.5,color:C.fade,letterSpacing:"0.12em"}}>HOTEL PMS</div></div>}
        </div>

        {side&&(
          <div style={{margin:"16px 20px 8px",paddingBottom:14,borderBottom:`1px solid ${C.line}`,flexShrink:0}}>
            <div style={{display:"flex",alignItems:"center",gap:10}}>
              <Avatar name={cu.name} size={28} color={role.color}/>
              <div><div style={{fontFamily:SANS,fontSize:12,fontWeight:600,color:C.ivory}}>{cu.name}</div><div style={{fontFamily:SANS,fontSize:9.5,color:role.color,letterSpacing:"0.04em"}}>{role.label}</div></div>
            </div>
          </div>
        )}

        <nav style={{flex:1,padding:"8px 0",overflowY:"auto"}}>
          {nav.map(n=>(
            <button key={n.id} onClick={()=>setPage(n.id)} style={{width:"100%",display:"flex",alignItems:"center",padding:side?"10px 20px":"10px 0",justifyContent:side?"flex-start":"center",background:"transparent",border:"none",cursor:"pointer",borderLeft:`2px solid ${safe===n.id?C.brass:"transparent"}`,textAlign:"left"}}>
              {side
                ?<span style={{fontFamily:SANS,fontSize:12.5,fontWeight:safe===n.id?600:400,color:safe===n.id?C.ivory:C.fade,letterSpacing:"0.01em"}}>{n.label}</span>
                :<span style={{fontFamily:SERIF,fontSize:13,color:safe===n.id?C.brass:C.fade}}>{n.label.charAt(0)}</span>}
            </button>
          ))}
        </nav>

        <div style={{padding:"14px 20px",borderTop:`1px solid ${C.line}`,flexShrink:0}}>
          <button onClick={handleLogout} style={{width:"100%",background:"transparent",border:`1px solid ${C.line}`,padding:"9px",cursor:"pointer",color:C.fade,fontFamily:SANS,fontSize:11,letterSpacing:"0.04em"}}>
            {side?"SIGN OUT":"—"}
          </button>
        </div>
      </div>

      {/* Main */}
      <div style={{flex:1,display:"flex",flexDirection:"column",overflow:"hidden",minWidth:0}}>
        <div style={{background:C.panel,borderBottom:`1px solid ${C.lineLt}`,padding:"16px 28px",display:"flex",alignItems:"center",justifyContent:"space-between",flexShrink:0}}>
          <div style={{display:"flex",alignItems:"center",gap:16}}>
            <button onClick={()=>setSide(v=>!v)} style={{background:"transparent",border:`1px solid ${C.line}`,color:C.fade,fontSize:13,cursor:"pointer",width:30,height:30,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:SANS}}>≡</button>
            <div style={{fontFamily:SERIF,fontWeight:600,fontSize:17,color:C.ivory}}>{ALL_NAV.find(n=>n.id===safe)?.label}</div>
          </div>
          <div style={{display:"flex",alignItems:"center",gap:16}}>
            {dataLoading&&<span style={{fontFamily:SANS,fontSize:11,color:C.fade}}>Syncing…</span>}
            {dataErr&&<span style={{fontFamily:SANS,fontSize:11,color:C.wineLt}}>{dataErr}</span>}
            <div style={{fontFamily:SANS,fontSize:11,color:C.fade,letterSpacing:"0.03em"}}>{new Date().toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric"})}</div>
          </div>
        </div>
        <div style={{flex:1,overflowY:"auto",padding:28}}>
          {pageContent[safe]}
        </div>
      </div>
    </div>
  );
}
