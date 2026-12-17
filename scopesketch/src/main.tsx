import { useRef, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { createRoot } from 'react-dom/client'
import { ArrowDownToLine, ArrowRight, CalendarDays, Check, ChevronDown, CircleHelp, FileText, GitFork, Home, Layers, List, Mail, Map, Minus, Plus, ShoppingBag, X } from 'lucide-react'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/bricolage-grotesque'
import './style.css'
import { Proposal, createProposal } from './Proposal'
import { fresh, restore, useLibrary, type Project } from './library'

const examples = {
  'Ceramics studio': 'I run a small ceramics studio. I want a site where people can shop handmade pieces, book pottery workshops and read about the studio. A journal can come later.',
  'Design portfolio': 'Show my portfolio and services. I need a contact form and a page about me. Add pricing in a later phase.',
  'Coffee shop': 'Show our café menu, location and opening hours. We also want to sell coffee beans online and eventually run a blog.'
}
const pages = [
  ['Shop', /\bshop\b|sell|e-?commerce|products|store\b/, 'Who handles inventory, payments and shipping?'],
  ['Workshops', /workshops?|classes/, 'How many spots are available per session?'],
  ['About', /about|our story|team\b/, 'Who will supply the story and photos?'],
  ['Journal', /blog|journal|articles|news\b/, 'Who will publish and edit posts?'],
  ['Portfolio', /portfolio|galler(y|ies)|case studies|our work/, 'Which projects are ready to show?'],
  ['Services', /services?|offerings/, 'Which services are available at launch?'],
  ['Contact', /contact|location|hours|inquir|enquir|reach us/, 'Where should new inquiries go?'],
  ['Pricing', /pricing|price list|plans\b/, 'Are prices fixed or quoted individually?'],
  ['Menu', /menu|dishes/, 'How often will the menu change?'],
  ['Booking', /\bbook(ing|s)?\b|reservations?|appointments?/, 'Which calendar should handle availability?'],
  ['FAQ', /faq|frequent(ly)? asked/, 'Which questions come up most often?'],
  ['Account', /accounts?|sign[ -]?in|log[ -]?in|dashboard/, 'What can a signed-in user manage?']
] as const

type Page = { name: string; later: boolean; question?: string }
const sample = Object.values(examples)[0]

function interpret(text: string): Page[] {
  const sections = text.toLowerCase().split(/[.!?;\n]|\bbut\b|\band (?=eventually|later|after launch)/)
  const result: Page[] = []
  for (const [name, pattern] of pages) {
    for (const section of sections) {
      const match = pattern.exec(section)
      if (!match) continue
      const before = section.slice(0, match.index)
      if (/\b(no|without|skip|don't need|do not need)\s+(an? |the )?$/.test(before)) continue
      if (name === 'Booking' && /workshops?|classes/.test(section) && !/appointments?/.test(section)) continue
      const later = /\b(later|phase (2|two)|eventually|future|after launch|next phase)\b/.test(section)
      result.push({ name, later })
      break
    }
  }
  return result
}

function question(name: string) {
  return pages.find(([title]) => name === title)?.[2] ?? 'What should visitors be able to do on this page?'
}

function Wireframe({ name }: {name: string}) {
  const grid = ['Shop', 'Portfolio', 'Journal', 'Menu'].includes(name)
  const form = ['Booking', 'Contact', 'Account', 'Workshops'].includes(name)
  return <div aria-hidden="true" className={'wire ' + (grid ? 'grid' : form ? 'form' : 'feature')}>
    <div className="mini-nav"><b/><i/><i/><i/></div>
    <div className="mini-content">
      {grid ? [1,2,3].map(n => <div key={n}><b/><i/><i/></div>) : <>
        <div className="lines"><i/><i/><i/><b/></div>
        <div className="art">{form && Array.from({length: 20}, (_,i) => <i key={i}/>)}</div>
      </>}
    </div>
  </div>
}

function App() {
  const [current,open] = useState(()=>restore(()=>fresh('Ceramics studio',sample,interpret(sample))))
  return <Workspace key={current.id} initial={current} open={open}/>
}

function Workspace({initial,open}:{initial:Project;open:(p:Project)=>void}) {
  const [proposing,setProposing] = useState(initial.proposing)
  const [proposal,setProposal] = useState(initial.proposal)
  const review = useRef<HTMLDialogElement>(null)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [source,setSource] = useState(initial.source)
  const [draft,setDraft] = useState(initial.draft)
  const [brief,setBrief] = useState(initial.brief)
  const [items,setItems] = useState(initial.items)
  const [view,setView] = useState(initial.view)
  const library=useLibrary({...initial,source,draft,brief,items,view,proposal,proposing},open,busy)
  const [selected,setSelected] = useState('')
  const [adding,setAdding] = useState(false)
  const [name,setName] = useState('')
  const launch = items.filter(item => !item.later)
  const later = items.filter(item => item.later)
  const active = items.find(item => item.name === selected)
  const duplicate = ['Home', ...items.map(item => item.name)].some(title => title.toLowerCase() === name.trim().toLowerCase())

  function applyPlan(plan: Page[], origin: string) {
    setError('')
    setSource(origin)
    setItems(plan)
    setBrief(draft)
    setSelected('')
    setAdding(false)
  }

  async function sendBrief() {
    if (!review.current?.open || busy) return
    review.current.close()
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/plan', {
        method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({brief:draft, send_to_gemini:true}),
        signal: AbortSignal.timeout(40000), redirect: 'error'
      })
      const data = await response.json()
      if (!response.ok || !Array.isArray(data.pages)) {
        setError(typeof data.detail === 'string' ? data.detail :
          response.status === 429 ? 'Too many requests. Try again later.' : 'Gemini is unavailable.')
        return
      }
      applyPlan(data.pages, 'Gemini')
    } catch {
      setError('Could not reach the Gemini service. Check the server or generate locally.')
    } finally {
      setBusy(false)
    }
  }

  function download() {
    const content = ['Website scope', brief, 'Launch', ['Home',...launch.map(i => i.name)].join(', '),
      'Later', later.map(i => i.name).join(', ') || 'None',
      'Questions for the client', ['Home: What is the main action visitors should take?', ...items.map(i => i.name + ': ' + (i.question ?? question(i.name)))].join('\n')].join('\n\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([content], {type:'text/plain;charset=utf-8'}))
    link.download = 'website-scope.txt'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }

  function card(item: Page) {
    const Icon = item.name === 'Shop' ? ShoppingBag : ['Booking','Workshops'].includes(item.name) ? CalendarDays : item.name === 'Contact' ? Mail : FileText
    return <button key={item.name} className="page" aria-pressed={selected === item.name}
      onClick={() => {setSelected(item.name);setAdding(false)}}>
      <span><Icon/>{item.name}</span><Wireframe name={item.name}/>
    </button>
  }

  return <>
    {library.modal}
    {proposal && <Proposal visible={proposing} back={()=>{setProposing(false);window.scrollTo(0,0)}} pages={items}
      value={proposal} change={setProposal} library={library.button}/>}
    <div hidden={proposing}>
    <header className="planner-head"><div className="logo"><span><Layers/></span>ScopeSketch</div>
      <div className="actions">
      <button className="export" disabled={busy} onClick={download}><ArrowDownToLine/>Export scope</button>
      <button className="primary" disabled={busy} onClick={()=>{if(!proposal)setProposal(createProposal(items));setProposing(true);window.scrollTo(0,0)}}><FileText/>{proposal?'Open':'Create'} proposal</button>
      </div>
    </header>
    <main>
      <aside>
        {library.button}
        <h1>Plan a website<span>.</span></h1>
        <p>Turn a client brief into a page map and decide what to launch first.</p>
        <div className="row"><label htmlFor="brief">Client brief</label>
          <label className="examples">Examples <ChevronDown/><select disabled={busy} aria-label="Load example" value="" onChange={e=>{setError('');setDraft(e.target.value)}}>
            <option disabled value="">Choose a brief</option>
            {Object.entries(examples).map(([k,v])=><option key={k} value={v}>{k}</option>)}
          </select></label>
        </div>
        <textarea id="brief" disabled={busy} value={draft} onChange={e=>{setError('');setDraft(e.target.value)}} maxLength={1800}/>
        <button className="primary" disabled={busy || draft.trim().length < 5} onClick={()=>applyPlan(interpret(draft),'Local')}><GitFork/>Generate locally<ArrowRight/></button>
        <button className="gemini" disabled={busy || draft.trim().length < 5} onClick={()=>review.current?.showModal()}><Sparkles/>Review for Gemini</button>
        <small role="status">{busy ? 'Gemini is planning pages and questions…' : 'Your brief stays in this browser until you choose Send to Gemini.'}</small>
        {error && <small role="alert">{error} Your map is unchanged.</small>}
        {draft !== brief && <small>Export uses the previous brief until you generate a new map.</small>}
        <dialog ref={review} aria-labelledby="review-title">
          <h2 id="review-title">Send this brief to Google Gemini?</h2>
          <p>Only the text below goes to Gemini for page planning. Remove confidential details before sending.</p>
          <div className="preview" tabIndex={0}>{draft}</div>
          <p>A successful response replaces the current map and edits.</p>
          <footer>
            <button autoFocus onClick={()=>review.current?.close()}>Cancel</button>
            <button className="primary" onClick={sendBrief}>Send to Gemini</button>
          </footer>
        </dialog>
        <div className="summary"><div className="row"><h2>Release plan</h2><span>{source}</span></div>
          <div className="bar"><b style={{width:(launch.length+1)/(items.length+1)*100+'%'}}/></div>
          <div className="row"><span>At launch</span><strong>{launch.length+1}</strong></div>
          <div className="row"><span>Later</span><strong>{later.length}</strong></div>
        </div>
      </aside>
      <section inert={busy}>
        <div className="toolbar">
          <div className="switch"><button aria-pressed={view==='map'} onClick={()=>setView('map')}><Map/>Map</button><button aria-pressed={view==='list'} onClick={()=>setView('list')}><List/>List</button></div>
          <button onClick={()=>{setAdding(true);setSelected('');setName('')}}><Plus/>Add page</button>
        </div>
        <div className={'canvas '+view}>
          <div className="page root"><span><Home/>Home</span><Wireframe name="Home"/></div>
          {launch.length>0 && <div className="branches">{launch.map(card)}</div>}
          {!items.length && <p>No other pages detected. Add a page or describe the features you need.</p>}
          {!!later.length && <div className="later"><h3>Later</h3>{later.map(card)}</div>}
          <small className="hint" role="status">{items.length+1} pages · Select a page to review its scope.</small>
        </div>
        {(adding || active) && <div className="panel" onKeyDown={e=>{if(e.key==="Escape"){setAdding(false);setSelected("")}}}>
          <button autoFocus={!adding} className="close" aria-label="Close" onClick={()=>{setAdding(false);setSelected('')}}><X/></button>
          {adding ? <form onSubmit={e=>{e.preventDefault();if(!duplicate && name.trim()){
            setItems([...items,{name:name.trim(),later:false}]);setAdding(false);setSelected(name.trim())
          }}}>
            <label htmlFor="name">Page name</label>
            <input id="name" autoFocus value={name} onChange={e=>setName(e.target.value)} maxLength={36}/>
            {duplicate && <small>This page is already in the plan.</small>}
            <button className="primary" disabled={duplicate || !name.trim()}><Check/>Add to launch</button>
          </form> : active && <>
            <h2>{active.name}</h2><p><CircleHelp/>{active.question ?? question(active.name)}</p>
            <button onClick={()=>setItems(items.map(i=>i===active?{...i,later:!i.later}:i))}>{active.later?'Move to launch':'Move to later'}</button>
            <button onClick={()=>{setItems(items.filter(i=>i!==active));setSelected('')}}><Minus/>Remove</button>
          </>}
        </div>}
      </section>
    </main>
    </div>
  </>
}

createRoot(document.getElementById('root')!).render(<App />)
