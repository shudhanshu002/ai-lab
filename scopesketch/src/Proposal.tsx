import { ArrowLeft, Download, Layers, RefreshCw } from 'lucide-react'
import './proposal.css'

type Page = {name:string; later:boolean}
type Phase = {name:string; work:string; hours:string; days:string}

function draft(pages:Page[]) {
  const launch = ['Home', ...pages.filter(p=>!p.later).map(p=>p.name)]
  const complex = launch.filter(n=>/book|shop|account|store|workshop|reserv|checkout|payment/i.test(n)).length
  const n = launch.length
  const build = 6 + 4*n + 6*complex
  const journeys = launch.slice(1).map(name=>{
    if (/\bshop|store|catalog|product/i.test(name)) return 'browse products and review item details'
    if (/workshop|class/i.test(name)) return 'find a session and see how to enrol'
    if (/booking|reservation|appointment/i.test(name)) return 'request a time and see the next steps'
    if (/portfolio|case stud|gallery/i.test(name)) return 'explore selected work'
    if (/contact|location/i.test(name)) return 'find contact details'
    if (/menu/i.test(name)) return 'check the menu before visiting'
    if (/service/i.test(name)) return 'compare available services'
    if (/pricing|rates/i.test(name)) return 'review prices'
    return ''
  }).filter(Boolean)
  const actions = new Intl.ListFormat('en').format([...new Set(journeys)].slice(0,3))
  const phase = (name:string, work:string, hours:number):Phase =>
    ({name,work,hours:String(hours),days:String(Math.ceil(hours/6))})
  return {
    goal: actions
      ? 'Make it easy for visitors to '+actions+'. Use the home page to guide visitors to these tasks on mobile and desktop.'
      : 'Give visitors a clear introduction to the business and a direct next step from the home page. Adapt the content and navigation for mobile and desktop.',
    scope:launch.join(', '),
    later:pages.filter(p=>p.later).map(p=>p.name).join(', '),
    phases:[
      phase('Discovery', 'Confirm visitor goals, page structure and content requirements in a kickoff session. Deliver an approved sitemap.', 5),
      phase('Interface design', 'Design mobile and desktop layouts for the launch pages. Share a clickable prototype for one round of feedback.', 4+3*n),
      phase('Development', 'Build '+n+(n===1?' responsive page':' responsive pages')+' from the approved layouts. Connect navigation and provide a staging link for review.', build),
      phase('Testing & launch', 'Check key journeys on desktop and mobile, resolve launch issues and hand over source files with a walkthrough.', 4+n)
    ]
  }
}

const dateLabel = (date:Date) => date.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})
const advance = (date:Date) => date.setDate(date.getDate()+1)
function schedule(start:string, phases:Phase[]) {
  const cursor = new Date(start+'T12:00:00')
  if (!Number.isFinite(cursor.getTime())) return []
  const weekday = () => {while ([0,6].includes(cursor.getDay())) advance(cursor)}
  return phases.map(p=>{
    weekday()
    const from = dateLabel(cursor)
    const days = Math.min(365,Math.max(1,Math.floor(Number(p.days))))
    for(let i=1;i<days;i++){advance(cursor);weekday()}
    const to = dateLabel(cursor)
    advance(cursor)
    return from===to ? from : from+' – '+to
  })
}

function today(){
  const d = new Date()
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}

export function createProposal(pages:Page[]) {
  const info = {
    title:'Website design & development', client:'', author:'Shudhanshu Singh', start:today(),
    terms:'Please provide copy, brand assets and access before kickoff. Dates assume timely approvals. Hosting, paid services, custom integrations and applicable taxes are excluded. Scope changes require a separate estimate.',
    payment:'50% at kickoff and 50% on approval before launch. To proceed, confirm the scope and proposed start date in writing.',
    currency:'INR',rate:'1000'
  }
  return {snapshot:JSON.stringify(pages),plan:draft(pages),info}
}

type ProposalData = ReturnType<typeof createProposal>
export function Proposal({visible,back,pages,value,change,library}:{
  visible:boolean;back:()=>void;pages:Page[];value:ProposalData
  change:(value:ProposalData)=>void;library:React.ReactNode
}) {
  const {snapshot,plan,info} = value
  const setPlan = (plan:ProposalData['plan'])=>change({...value,plan})
  const setInfo = (info:ProposalData['info'])=>change({...value,info})
  const dates = schedule(info.start,plan.phases)
  const hours = plan.phases.reduce((sum,p)=>sum+Number(p.hours),0)
  const days = plan.phases.reduce((sum,p)=>sum+Number(p.days),0)
  const money = (h:number)=>new Intl.NumberFormat(info.currency==='INR'?'en-IN':'en-US',{
    style:'currency', currency:info.currency, currencyDisplay:'code',maximumFractionDigits:2,minimumFractionDigits:0
  }).format(h*Number(info.rate))
  const changed = snapshot!==JSON.stringify(pages)
  function reset(){
    if(!window.confirm('Replace the objective, launch pages, exclusions, phase descriptions, hours and days with a fresh estimate from the current map?')) return
    change({...value,plan:draft(pages),snapshot:JSON.stringify(pages)})
  }
  function update(index:number,key:keyof Phase,value:string){
    setPlan({...plan, phases:plan.phases.map((p,i)=>i===index?{...p,[key]:value}:p)})
  }
  function move(index:number,offset:number){
    const phases=[...plan.phases]
    const [phase]=phases.splice(index,1)
    phases.splice(index+offset,0,phase)
    setPlan({...plan,phases})
  }
  function field(key:keyof typeof info,label:string,type='text'){
    const bind = {value:info[key],required:true,onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>setInfo({...info,[key]:e.target.value})}
    return <label>{label}{type==='long'?<textarea {...bind} maxLength={1000}/>:
      <input {...bind} type={type} maxLength={90} min={type==='date'?'1900-01-01':1} max={type==='date'?'9998-12-31':1000000} step={type==='number'?0.01:undefined}/>}</label>
  }
  const line = (label:string,text:string) => <div className="scope-line"><b>{label}</b><p>{text}</p></div>
  const mast = (label:string) => <div className="mast"><strong><Layers/>{info.author}</strong><span>{label}</span></div>
  return <div hidden={!visible} className="proposal">
    <header>
      <button onClick={back}><ArrowLeft/>Map</button>
      <strong>Proposal studio</strong>
      <button form="editor" className="export" type="submit"><Download/>Export PDF</button>
    </header>
    <main>
      <form id="editor" onSubmit={async e=>{
        e.preventDefault()
        await document.fonts.ready
        const old = document.title
        document.title = info.client+' - '+info.title
        try {window.print()} finally {document.title=old}
      }} onInvalid={e=>{
        const input=e.target as HTMLInputElement
        input.closest('details')?.setAttribute('open','')
      }} onInput={e=>{
        const el=e.target as HTMLInputElement
        if(el.required) el.setCustomValidity(el.value && !el.value.trim()?'Enter a value.':'')
      }}>
        {library}
        <h2>Project details</h2>
        <p>Draft estimates based on launch pages. Review the hours, rate and terms before sharing.</p>
        {changed && <small role="alert">The map changed. This draft still uses the earlier scope.</small>}
        <button type="button" onClick={reset}><RefreshCw/>Refresh from map</button>
        {field('client','Prepared for')}
        {field('author','Prepared by')}
        {field('title','Project title')}
        {field('start','Earliest start','date')}
        <div className="pair">
          <label>Currency<select value={info.currency} onChange={e=>setInfo({...info,currency:e.target.value})}>
            {['INR','USD','EUR','GBP','CAD','AUD'].map(c=><option key={c}>{c}</option>)}
          </select></label>
          {field('rate','Hourly rate','number')}
        </div>
        <small>Changing currency keeps the numeric rate. Set your own price.</small>
        <details open><summary>Scope & objectives</summary>
          <label>Objective<textarea required maxLength={1000} value={plan.goal} onChange={e=>setPlan({...plan,goal:e.target.value})}/></label>
          <small>Editing page text does not recalculate hours. Adjust each phase below or refresh from the map.</small>
          <label>Launch pages<textarea required value={plan.scope} onChange={e=>setPlan({...plan,scope:e.target.value})}/></label>
          <label>Excluded from estimate<textarea value={plan.later} onChange={e=>setPlan({...plan,later:e.target.value})}/></label>
        </details>
        {plan.phases.map((p,i)=><details key={i}>
          <summary>{i+1}. {p.name} · {money(Number(p.hours))}</summary>
          <label>Phase<input required value={p.name} maxLength={48} onChange={e=>update(i,'name',e.target.value)}/></label>
          <label>Deliverables<textarea required value={p.work} maxLength={800} onChange={e=>update(i,'work',e.target.value)}/></label>
          <div className="pair">{(['hours','days'] as const).map(k=><label key={k}>{k==='hours'?'Billable hours':'Workdays'}
            <input required type="number" min={1} max={k==='hours'?5000:365} value={p[k]} onChange={e=>update(i,k,e.target.value)}/>
          </label>)}</div>
          <div className="phase-tools">
            <button type="button" disabled={!i} onClick={()=>move(i,-1)}>Earlier</button>
            <button type="button" disabled={i===plan.phases.length-1} onClick={()=>move(i,1)}>Later</button>
            <button type="button" disabled={plan.phases.length===1} onClick={()=>{
              if(confirm('Remove this phase and its cost?'))setPlan({...plan,phases:plan.phases.filter((_,j)=>j!==i)})
            }}>Remove</button>
          </div>
        </details>)}
        <div className="phase-tools"><button type="button" disabled={plan.phases.length>=12} onClick={()=>{
          setPlan({...plan,phases:[...plan.phases,{name:'New phase',work:'',hours:'6',days:'1'}]})
          requestAnimationFrame(()=>{
            const field=document.querySelectorAll<HTMLDetailsElement>('#editor details')[plan.phases.length+1]
            if(field){field.open=true;field.querySelector('input')?.select()}
          })
        }}>+ Add phase</button></div>
        <details><summary>Terms & next steps</summary>{field('terms','Assumptions','long')}{field('payment','Payment and approval','long')}</details>
        <small>Export opens the print dialog. Choose Save as PDF, A4 and disable browser headers and footers.</small>
      </form>
      <div className="proof">
        <article>
          {mast('Project proposal')}
          <div className="cover">
            <svg viewBox="0 0 300 300" aria-hidden="true">{Array.from({length:22},(_,i)=><rect key={i} x={16+i*4} y={16+i*4} width={268-i*8} height={268-i*8} rx="40" transform={'rotate('+i*4+' 150 150)'}/>)}</svg>
            <div>Prepared for {info.client || 'your client'}</div>
            <h1>{info.title}</h1>
          </div>
          <h2>Project scope</h2>
          <p>{plan.goal}</p>
          {line('At launch',plan.scope)}
          {plan.later.trim() && line('Out of scope',plan.later)}
          <h2>Deliverables</h2>
          {plan.phases.map((p,i)=><div key={i}>{line(String(i+1).padStart(2,'0')+' / '+p.name,p.work)}</div>)}
        </article>
        <article>
          {mast('Schedule & fees')}
          <h2>Project timeline</h2>
          <p>{days} working days, Monday to Friday. Public holidays may shift delivery.</p>
          {plan.phases.map((p,i)=><div key={i} className="period">
            <strong>{p.name}</strong><span>{dates[i]}</span>
            <div><i style={{marginLeft:100*plan.phases.slice(0,i).reduce((s,q)=>s+Number(q.days),0)/(days||1)+'%',width:100*Number(p.days)/(days||1)+'%'}}/></div>
          </div>)}
          <h2>Cost estimate</h2>
          <p>{money(1)} per hour · {hours} billable hours</p>
          {plan.phases.map((p,i)=><div key={i} className="cost"><span>{p.name}</span><span>{p.hours} h</span><b>{money(Number(p.hours))}</b></div>)}
          <div className="total"><span>Estimated total</span><strong>{money(hours)}</strong></div>
          {line('Assumptions',info.terms)}
          {line('Next steps',info.payment)}
        </article>
      </div>
    </main>
  </div>
}
