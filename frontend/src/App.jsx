import { useEffect, useState } from 'react'
function Nav({tab, setTab}) {
  return (
    <nav style={{display:'flex', gap:12, marginBottom:20}}>
      <button onClick={()=>setTab('predict')} style={tab==='predict'?active:btn}>Predict</button>
      <button onClick={()=>setTab('history')} style={tab==='history'?active:btn}>History</button>
      <button onClick={()=>setTab('stats')} style={tab==='stats'?active:btn}>Stats</button>
    </nav>
  )
}

const btn = { padding: '8px 12px', borderRadius:6, border:'1px solid #ccc', background:'#fff' }
const active = { ...btn, background:'#de0b0bff', color:'#fff', border:'1px solid #0b74de' }
export default function App(){
  const [tab, setTab] = useState('predict')
  return (
    <div style={{fontFamily:'Inter, system-ui, sans-serif', padding:24, maxWidth:900, margin:'0 auto'}}>
      <h1 style={{marginBottom:6}}>CropDoctor</h1>
      <p style={{color:'#e0d9d9ff'}}>Upload an image of a plant leaf to get disease prediction and management advice.</p>
      <Nav tab={tab} setTab={setTab} />
      {tab==='predict' && <Predict />}
      {tab==='history' && <History />}
      {tab==='stats' && <Stats />}
    </div>
  )
}
function Predict(){
  const backend = 'http://localhost:8000'
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  useEffect(()=> {
    if(!file){ setPreview(null); return }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return ()=> URL.revokeObjectURL(url)
  }, [file])
  async function handleSubmit(){
    if(!file) return alert('Choose an image first')
    setLoading(true)
    const fd = new FormData()
    fd.append('file', file)
    try{
      const res = await fetch(backend + '/disease-predict', { method:'POST', body:fd })
      const data = await res.json()
      if(!res.ok) throw new Error(data.error || 'Prediction failed')
      setResult(data)
    }catch(e){
      alert('Error: ' + e.message)
      console.error(e)
    }finally{ setLoading(false) }
  }
  return (
    <div>
      <div style={{display:'flex', gap:20, alignItems:'center'}}>
        <div>
          <input type="file" accept="image/*" onChange={e=>setFile(e.target.files[0])} />
          <div style={{marginTop:10}}>
            <button onClick={handleSubmit} disabled={loading} style={{...btn, marginRight:8}}>
              {loading? 'Predicting...' : 'Upload & Predict'}
            </button>
            <button onClick={()=>{ setFile(null); setResult(null); }} style={btn}>Reset</button>
          </div>
        </div>
        {preview && <img src={preview} alt="preview" style={{maxWidth:240, borderRadius:8, boxShadow:'0 2px 8px rgba(0,0,0,0.12)'}} />}
      </div>
      {result && (
        <div style={{marginTop:20, padding:16, borderRadius:8, border:'1px solid #eee', background:'#fbfbff'}}>
          <h3>Prediction</h3>
          <p><strong>Label:</strong> {result.prediction}</p>
          <p><strong>Confidence:</strong> {typeof result.confidence === 'number' ? (result.confidence*100).toFixed(1)+'%' : result.confidence}</p>
          <div>
            <strong>Recommendation:</strong>
            <div style={{whiteSpace:'pre-wrap', marginTop:8}}>{result.recommendation}</div>
          </div>
          <div style={{marginTop:8, color:'#e9f1f5ff'}}><small>Filename: {result.filename}</small></div>
        </div>
      )}
    </div>
  )
}
function History(){
  const backend = 'http://localhost:8000'
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(false)
  async function load(){
    setLoading(true)
    try{
      const res = await fetch(backend + '/history?limit=50')
      const data = await res.json()
      setRows(data.results || [])
    }catch(e){
      console.error(e)
      alert('Could not load history')
    }finally{ setLoading(false) }
  }
  useEffect(()=>{ load() }, [])
  return (
    <div>
      <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12}}>
        <h3>Recent Predictions</h3>
        <div>
          <button onClick={load} style={btn} disabled={loading}>{loading? 'Loading...':'Refresh'}</button>
        </div>
      </div>
      <table style={{width:'100%', borderCollapse:'collapse'}}>
        <thead>
          <tr style={{textAlign:'left', borderBottom:'1px solid #eee'}}>
            <th style={{padding:'8px 6px'}}>When</th>
            <th>Filename</th>
            <th>Label</th>
            <th>Confidence</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r=>(
            <tr key={r.id} style={{borderBottom:'1px solid #fafafa'}}>
              <td style={{padding:'8px 6px'}}>{new Date(r.created_at).toLocaleString()}</td>
              <td><a href={`http://localhost:8000/uploads/${r.filename}`} target="_blank" rel="noreferrer">{r.filename}</a></td>
              <td>{r.prediction}</td>
              <td>{Number(r.confidence).toFixed(2)}</td>
            </tr>
          ))}
          {rows.length===0 && <tr><td colSpan={4} style={{padding:12}}>No records yet.</td></tr>}
        </tbody>
      </table>
    </div>
  )
}
function Stats(){
  const backend = 'http://localhost:8000'
  const [stats, setStats] = useState(null)
  useEffect(()=>{ fetch(backend + '/stats').then(r=>r.json()).then(setStats).catch(e=>console.error(e)) }, [])
  if(!stats) return <div>Loading stats…</div>
  return (
    <div>
      <h3>Prediction Stats</h3>
      <div style={{display:'flex', gap:20, marginTop:12}}>
        <div style={{padding:16, borderRadius:8, border:'1px solid #eee'}}>
          <div style={{fontSize:22, fontWeight:700}}>{stats.total}</div>
          <div>Total predictions</div>
        </div>
        <div style={{padding:16, borderRadius:8, border:'1px solid #cdc8c8ff'}}>
          <div style={{fontWeight:700}}>By label</div>
          <ul>
            {Object.entries(stats.by_label || {}).map(([k,v])=>(<li key={k}>{k}: {v}</li>))}
          </ul>
        </div>
      </div>
    </div>
  )
}
