import { useLayoutEffect, useRef, useState } from 'react'
import { FolderOpen, Plus, Trash2 } from 'lucide-react'
import { createProposal } from './Proposal'
import './library.css'

type Page = {name:string; later:boolean; question?:string}
export type Project = {
  id:string; title:string; updated:number
  draft:string; brief:string; items:Page[]; source:string; view:'map'|'list'
  proposal?:ReturnType<typeof createProposal>; proposing:boolean
}
const prefix = 'scopesketch:v1:project:'
const last = 'scopesketch:v1:active'

export function fresh(title:string,brief='',items:Page[]=[]):Project {
  return {id:crypto.randomUUID(),title,updated:0,brief,draft:brief,items,
    source:'Local',view:'map',proposing:false}
}

function read(id:string) {
  const raw = localStorage.getItem(prefix+id)
  if(!raw) return
  return validate(JSON.parse(raw),id)
}

function validate(p:Project,id:string){
  if(typeof p.id!=='string' || typeof p.proposing!=='boolean' || !['map','list'].includes(p.view) ||
    !['Local','Gemini'].includes(p.source) || p.draft.length>1800 || typeof p.updated!=='number') throw Error()
  if(p.id!==id || typeof p.title!=='string' || typeof p.draft!=='string' ||
    typeof p.brief!=='string' || !Array.isArray(p.items) ||
    p.items.some(i=>typeof i.name!=='string' || !i.name.trim() || typeof i.later!=='boolean' ||
      (i.question!==undefined && typeof i.question!=='string')) ||
    (p.proposing && !p.proposal)) throw Error()
  if(p.proposal){
    const {plan,info} = p.proposal
    const defaults=createProposal([])
    if(!Array.isArray(plan.phases) || !plan.phases.length || plan.phases.length>12 ||
      [plan.goal,plan.scope,plan.later,p.proposal.snapshot].some(v=>typeof v!=='string') ||
      Object.keys(defaults.info).some(k=>typeof info[k as keyof typeof info]!=='string') ||
      plan.phases.some(row=>!row || [row.name,row.work,row.hours,row.days].some(v=>typeof v!=='string')) ||
      !['USD','GBP','EUR','INR','CAD','AUD'].includes(info.currency)) throw Error()
  }
  return p
}

function list(){
  const projects:Project[]=[]
  let damaged=false
  for(const key of Object.keys(localStorage)){
    if(!key.startsWith(prefix)) continue
    try {
      const project=read(key.slice(prefix.length))
      if(project) projects.push(project)
    } catch {damaged=true}
  }
  return {projects:projects.sort((a,b)=>b.updated-a.updated),damaged}
}

export function restore(fallback:()=>Project){
  try {
    const id=localStorage.getItem(last)
    if(id){
      try {const active=read(id);if(active)return active} catch { /* Try another saved project. */ }
    }
    return list().projects[0] ?? fallback()
  } catch {return fallback()}
}

export function useLibrary(project:Project,open:(p:Project)=>void,busy:boolean){
  const dialog=useRef<HTMLDialogElement>(null)
  const saved=useRef(project.updated)
  const [warning,setWarning]=useState('')
  const [title,setTitle]=useState(project.title)
  const [listing,setListing]=useState<{projects:Project[];damaged:boolean}>({projects:[],damaged:false})
  const [problem,setProblem]=useState('')
  const [query,setQuery]=useState('')
  const upload=useRef<HTMLInputElement>(null)
  const current={...project,title,updated:saved.current}
  const matches=listing.projects.filter(p=>
    [(project.id===p.id?title:p.title),p.proposal?.info.client,p.proposal?.info.title]
      .some(text=>text?.toLowerCase().includes(query.trim().toLowerCase())))
  function backup(){
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify({format:'scopesketch-1',project:current})],{type:'application/json'}))
    a.download=(title.trim() || 'Project')+'.scopesketch.json'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
  async function importCopy(file:File){
    try {
      if(file.size>5000000) throw Error()
      const data=JSON.parse(await file.text())
      if(data.format!=='scopesketch-1') throw Error()
      const copy=validate(data.project,data.project.id)
      if(dialog.current?.open) select({...copy,id:crypto.randomUUID(),updated:0})
    } catch {setProblem('Choose a valid ScopeSketch backup under 5 MB.')}
  }
  const [retry,setRetry]=useState(0)
  const {id,draft,brief,items,source,view,proposal,proposing}=project

  useLayoutEffect(()=>{
    try {
      const previous=read(id)
      if((previous?.updated ?? 0)!==saved.current){
        setWarning('Another tab changed this project. Export your work before reloading.')
        return
      }
      const data={id,title,draft,brief,items,source,view,proposal,proposing}
      if(!previous || JSON.stringify(previous)!==JSON.stringify({...data,updated:saved.current})){
        const updated=Math.max(Date.now(),saved.current+1)
        localStorage.setItem(prefix+id,JSON.stringify({...data,updated}))
        saved.current=updated
      }
      localStorage.setItem(last,id)
      setWarning('')
    } catch {
      setWarning('Could not save. Check browser storage or free up space before leaving.')
    }
  },[id,title,draft,brief,items,source,view,proposal,proposing,retry])

  useLayoutEffect(()=>{
    function changed(e:StorageEvent){
      if(e.key===prefix+id || e.key===null){
        setWarning('Project changed in another tab. Export your edits before reloading.')
      }
    }
    window.addEventListener('storage',changed)
    return ()=>window.removeEventListener('storage',changed)
  },[id])

  function refresh(){
    try {setListing(list());setProblem('')}
    catch {setProblem('Browser storage is unavailable.')}
  }
  function select(next:Project){
    if(warning && !confirm('Leave this project and lose unsaved edits?')) return
    dialog.current?.close()
    open(next)
    window.scrollTo(0,0)
  }
  function remove(p:Project){
    if(!confirm('Delete “'+p.title+'” and its proposal from this browser? This cannot be undone.')) return
    try {
      localStorage.removeItem(prefix+p.id)
      if(id===p.id){
        dialog.current?.close()
        open(list().projects[0] ?? fresh('Untitled project'))
        window.scrollTo(0,0)
      } else refresh()
    } catch {setProblem('Could not delete this project.')}
  }
  const button=<div className="project-control">
    <button type="button" disabled={busy} onClick={()=>{setQuery('');refresh();dialog.current?.showModal()}}>
      <FolderOpen/>Projects<span>{title || 'Untitled project'}</span>
    </button>
    {warning ? <small role="alert">{warning} <button type="button" onClick={()=>setRetry(retry+1)}>Retry</button></small>
      : <small role="status">Saved in this browser</small>}
  </div>
  const modal=<dialog className="library" aria-labelledby="library-heading" ref={dialog}>
    <div className="row"><h2 id="library-heading">My projects</h2>
      <button onClick={()=>dialog.current?.close()}>Done</button></div>
    <p>Briefs, maps and proposals stay in this browser profile. Clearing site data removes saved projects.</p>
    <label>Current project name<input maxLength={80} value={title} onChange={e=>setTitle(e.target.value)}
      onBlur={()=>setTitle(title.trim() || 'Untitled project')}/></label>
    <div className="library-tools">
      <button onClick={()=>select({...current,id:crypto.randomUUID(),updated:0,title:title.slice(0,73)+' (copy)'})}>Duplicate</button>
      <button onClick={backup}>Back up</button>
      <button onClick={()=>upload.current?.click()}>Import</button>
      <input hidden style={{display:'none'}} type="file" accept=".json" ref={upload} onChange={e=>{
        const file=e.target.files?.[0]
        e.target.value=''
        if(file) void importCopy(file)
      }}/>
    </div>
    <button className="primary" onClick={()=>{
      let number=1
      while(listing.projects.some(p=>p.title==='Project '+number)) number++
      select(fresh('Project '+number))
    }}><Plus/>New project</button>
    {(problem || warning || listing.damaged) && <small role="alert">{problem || warning || 'Some saved projects could not be read.'}</small>}
    <input type="search" aria-label="Find projects" placeholder="Search projects or clients" value={query} onChange={e=>setQuery(e.target.value)}/>
    {!matches.length && <small>No matching projects.</small>}
    {matches.map(p=><div className="entry" key={p.id}>
      <button aria-current={id===p.id} onClick={()=>{
        if(id===p.id) dialog.current?.close()
        else try {const next=read(p.id);if(next)select(next);else refresh()} catch {setProblem('Could not open this project.')}
      }}>
        <b>{(id===p.id?title:p.title) || 'Untitled project'}</b>
        <small>{p.proposal?.info.client || (p.proposal?'Map + proposal':'Map')} · {new Date(p.updated).toLocaleString()}</small>
      </button>
      <button aria-label={'Delete '+p.title} onClick={()=>remove(p)}><Trash2/></button>
    </div>)}
  </dialog>
  return {button,modal}
}
