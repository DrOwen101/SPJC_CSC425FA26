import { useState } from 'react'
import axios from 'axios'
const base = import.meta.env.VITE_API_BASE_URL || `${window.location.protocol}//${window.location.hostname}:3000`
type Account = { id: number; name: string; role: string; active: boolean }
type Course = { code: string; title: string; capacity: number }
type Student = { id: number; name: string }
type Transcript = Record<string, unknown>
function Dashboardadmin() {
  const [token,setToken] = useState('')
  const [connected,setConnected] = useState(false)
  const [notice,setNotice] = useState('Enter administrator access key.')
  const [accounts,setAccounts] = useState<Account[]>([])
  const [courses,setCourses] = useState<Course[]>([])
  const [students,setStudents] = useState<Student[]>([])
  const [transcript,setTranscript] = useState<Transcript | null>(null)
  const [courseFilter,setCourseFilter] = useState('CSC 425')
  const [transcriptId,setTranscriptId] = useState('1001')
  const [name,setName] = useState('')
  const [role,setRole] = useState('student')
  const [code,setCode] = useState('')
  const [title,setTitle] = useState('')
  const [capacity,setCapacity] = useState(30)
  const [search,setSearch] = useState('')
  const config = () => ({headers:{'x-admin-token':token}})
  const url = (path:string) => `${base}/api/admin/${path}`
  async function load() {
    try {
      const [a,c] = await Promise.all(['accounts','courses'].map(p=>axios.get(url(p),config())))
      setAccounts(a.data); setCourses(c.data)
      setConnected(true); setNotice('Admin records loaded.')
    } catch { setConnected(false); setAccounts([]); setCourses([]); setStudents([]); setTranscript(null); setNotice('Access denied or database unavailable.') }
  }
  async function save(path:string,data:object,method='post') {
    try { await axios({url:url(path),method,data,...config()}); await load() }
    catch { setNotice('Request failed. Check access and input.') }
  }
  async function find() {
    try { const r=await axios.get(url('roster'),{...config(),params:{course:courseFilter}}); setStudents(r.data); setNotice('Course roster loaded.') }
    catch { setNotice('Search failed.') }
  }
  async function review() {
    try { const r = await axios.get(url(`transcripts/${encodeURIComponent(transcriptId)}`),config()); setTranscript(r.data); setNotice('Transcript loaded.') }
    catch { setTranscript(null); setNotice('Transcript unavailable.') }
  }
  function findGpa(value: unknown): number | null {
    if (!value || typeof value !== 'object') return null
    const entries = Object.entries(value)
    for (const [key,v] of entries) {
      if (['cumulativegpa','overallgpa','totalgpa','cumgpa'].includes(key.toLowerCase().replace(/[^a-z]/g,'')) && (typeof v === 'number' || typeof v === 'string') && String(v).trim() && Number.isFinite(Number(v))) return Number(v)
    }
    for (const [,v] of entries) { const g = findGpa(v); if (g !== null) return g }
    return null
  }
  const gpa = findGpa(transcript)
  const matching = students.filter(s => `${s.id} ${s.name}`.toLowerCase().includes(search.toLowerCase()))
  return <main className="dashboard" id="admin-dashboard">
    <header className="dashboard-header"><h1>Admin Dashboard</h1><p>Manage campus records and academic progress.</p>
    <label>Admin access key <input type="password" value={token} onChange={e=>{setToken(e.target.value);setConnected(false)}} /></label> <button onClick={()=>void load()}>Connect</button><p role="status">{notice}</p></header>
    {connected && <div className="dashboard-grid">
      <section className="dashboard-card"><h2>User Management</h2><p>Manage administrative account records.</p>
        <form onSubmit={e=>{e.preventDefault();void save('accounts',{name,role})}}><label>Name <input required value={name} onChange={e=>setName(e.target.value)}/></label><label>Role <select value={role} onChange={e=>setRole(e.target.value)}>{['student','faculty','admin'].map(r=><option key={r}>{r}</option>)}</select></label><button>Add Account</button></form>
        {accounts.map(a=><p key={a.id}>{a.name} — <select aria-label={`Role for ${a.name}`} value={a.role} onChange={e=>void save(`accounts/${a.id}`,{role:e.target.value,active:a.active},'put')}>{['student','faculty','admin'].map(r=><option key={r}>{r}</option>)}</select> <button onClick={()=>void save(`accounts/${a.id}`,{role:a.role,active:!a.active},'put')}>{a.active?'Deactivate':'Activate'}</button> {a.active?'Active':'Inactive'}</p>)}
      </section>
      <section className="dashboard-card"><h2>Course Management</h2><form onSubmit={e=>{e.preventDefault();void save('courses',{code,title,capacity})}}><label>Course code <input required value={code} onChange={e=>setCode(e.target.value)}/></label><label>Title <input required value={title} onChange={e=>setTitle(e.target.value)}/></label><label>Capacity <input type="number" min="1" required value={capacity} onChange={e=>setCapacity(Number(e.target.value))}/></label><button>Save Course</button></form>{courses.map(c=><p key={c.code}>{c.code} — {c.title} — Capacity: {c.capacity} <button onClick={()=>{setCode(c.code);setTitle(c.title);setCapacity(c.capacity)}}>Edit</button></p>)}</section>
      <section className="dashboard-card"><h2>Class Rosters</h2>
        <label>Course <select value={courseFilter} onChange={e=>{setCourseFilter(e.target.value);setStudents([])}}>{courses.map(c=><option key={c.code}>{c.code}</option>)}</select></label>
        <button onClick={()=>void find()}>Load Roster</button>
        <label>Search name or ID <input value={search} onChange={e=>setSearch(e.target.value)}/></label>
        <p>Total enrollment: {students.length} | Matching: {matching.length}</p>
        {matching.map(s=><p key={s.id}>{s.id} — {s.name}</p>)}
      </section>
      <section className="dashboard-card"><h2>Academic Transcript Review</h2>
        <form onSubmit={e=>{e.preventDefault();void review()}}><label>Student ID <input required pattern="[0-9]{4}" value={transcriptId} onChange={e=>{setTranscriptId(e.target.value);setTranscript(null)}}/></label><button>Review Transcript</button></form>
        {transcript && <div><p>Cumulative GPA: {gpa === null ? 'See transcript below' : gpa.toFixed(2)}</p><p>Academic standing (demo rule): {gpa === null ? 'Not available' : gpa >= 2 ? 'Good standing' : 'Academic review needed'}</p><p>Scholarship review: {gpa === null ? 'Manual review needed' : 'Review GPA against scholarship-specific requirements'}</p><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify(transcript,null,2)}</pre></div>}
      </section>
    </div>}
  </main>
}
export default Dashboardadmin

