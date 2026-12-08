import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { Home, CalendarDays, ClipboardList, Wallet, Package, ChevronLeft, ChevronRight, Trash2, AlertTriangle } from 'lucide-react'

// Conexión: localStorage (pantalla "Conectar Supabase") o, si existen, variables de entorno
const LS_KEY = 'taller_supabase_cfg'
const ENV_CFG = (import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY)
  ? { url: import.meta.env.VITE_SUPABASE_URL, key: import.meta.env.VITE_SUPABASE_ANON_KEY }
  : {
      url: 'https://ghglahhwqrelernapfcr.supabase.co',
      key: 'sb_publishable_DTdpAvjg_mWO5AEONOB-4g_XQiLQyyV'
    };
const readCfg = () => {
  try {
    const c = JSON.parse(localStorage.getItem(LS_KEY) || 'null')
    return c && c.url && c.key ? c : null
  } catch { return null }
}
const makeClient = (c) => createClient(c.url, c.key)
const START_CFG = readCfg() || ENV_CFG
let sb = START_CFG ? makeClient(START_CFG) : null

const LOCALE = { EUR: 'es-ES', ARS: 'es-AR', USD: 'en-US' }
const ESTADOS = [['pendiente', 'Pendiente'], ['tufting', 'Tufteando'], ['acabado', 'Acabado'], ['listo', 'Listo'], ['entregado', 'Entregado']]
const TABS = [['inicio', 'Inicio', Home], ['agenda', 'Agenda', CalendarDays], ['pedidos', 'Pedidos', ClipboardList], ['caja', 'Caja', Wallet], ['stock', 'Stock', Package]]
const hoy = () => new Date().toISOString().slice(0, 10)

const inp = 'mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-violet-500'
const btn = 'rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white active:scale-95 hover:bg-violet-700'
const card = 'rounded-2xl bg-white p-4 shadow-sm'

const Ctx = createContext({ fmt: (n) => n, taller: {} })
const useCtx = () => useContext(Ctx)

/* ---------- Hooks y utilidades ---------- */
function useTable(name, order = 'creado', asc = false) {
  const [rows, setRows] = useState([])
  const load = useCallback(async () => {
    const { data } = await sb.from(name).select('*').order(order, { ascending: asc })
    setRows(data || [])
  }, [name, order, asc])
  useEffect(() => { load() }, [load])
  const add = async (v) => {
    const { error } = await sb.from(name).insert(v)
    if (error) alert(error.message)
    load()
  }
  const upd = async (id, v) => {
    const { error } = await sb.from(name).update(v).eq('id', id)
    if (error) alert(error.message)
    load()
  }
  const del = async (id) => {
    if (!confirm('¿Eliminar este registro?')) return
    await sb.from(name).delete().eq('id', id)
    load()
  }
  return { rows, add, upd, del, load }
}

function Form({ fields, onSubmit, label = 'Guardar', keep = false }) {
  const init = Object.fromEntries(fields.map((f) => [f.n, f.def ?? '']))
  const [v, setV] = useState(init)
  const go = async () => {
    if (fields.some((f) => f.req && !String(v[f.n]).trim())) return
    const out = {}
    fields.forEach((f) => {
      out[f.n] = f.type === 'number' ? Number(v[f.n] || 0) : v[f.n] === '' ? null : v[f.n]
    })
    await onSubmit(out)
    if (!keep) setV(init)
  }
  return (
    <div className={`${card} grid grid-cols-2 gap-2`}>
      {fields.map((f) => (
        <label key={f.n} className={`text-xs font-medium text-slate-500 ${f.full ? 'col-span-2' : ''}`}>
          {f.l}
          {f.options ? (
            <select className={inp} value={v[f.n]} onChange={(e) => setV({ ...v, [f.n]: e.target.value })}>
              <option value="">—</option>
              {f.options.map((o) => <option key={o[0]} value={o[0]}>{o[1]}</option>)}
            </select>
          ) : (
            <input className={inp} type={f.type || 'text'} step="any" value={v[f.n]} onChange={(e) => setV({ ...v, [f.n]: e.target.value })} />
          )}
        </label>
      ))}
      <button onClick={go} className={`${btn} col-span-2`}>{label}</button>
    </div>
  )
}

const Title = ({ children, right }) => (
  <div className="mb-3 flex items-center justify-between"><h2 className="text-xl font-bold">{children}</h2>{right}</div>
)
const Kpi = ({ l, v, tone = 'text-slate-900' }) => (
  <div className={card}><div className="text-xs text-slate-500">{l}</div><div className={`mt-1 text-xl font-bold ${tone}`}>{v}</div></div>
)
const Empty = ({ children }) => <p className="py-6 text-center text-sm text-slate-400">{children}</p>

/* ---------- Conectar Supabase ---------- */
function Connect({ cfg, onSave, onCancel }) {
  const [url, setUrl] = useState(cfg ? cfg.url : '')
  const [key, setKey] = useState(cfg ? cfg.key : '')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const go = async () => {
    const u = url.trim().replace(/\/+$/, '')
    const k = key.trim()
    if (!/^https:\/\/[^\s/]+\.[^\s/]+/.test(u) || k.length < 20) {
      setMsg('Revisa la URL (https://xxxx.supabase.co) y la clave anon pública.')
      return
    }
    setBusy(true)
    setMsg('')
    try {
      const r = await fetch(`${u}/auth/v1/settings`, { headers: { apikey: k } })
      if (!r.ok) throw new Error('bad')
      onSave({ url: u, key: k })
    } catch {
      setMsg('No se pudo conectar. Comprueba la URL y la clave.')
      setBusy(false)
    }
  }
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className={`${card} w-full max-w-sm space-y-3 p-6`}>
        <h1 className="text-2xl font-bold text-violet-700">Conectar Supabase</h1>
        <p className="text-sm text-slate-500">Pega los datos de tu proyecto (Supabase → Project Settings → API).</p>
        <label className="block text-xs font-medium text-slate-500">Project URL
          <input className={inp} placeholder="https://xxxx.supabase.co" value={url} onChange={(e) => setUrl(e.target.value)} />
        </label>
        <label className="block text-xs font-medium text-slate-500">Anon Public Key
          <input className={inp} placeholder="eyJ..." value={key} onChange={(e) => setKey(e.target.value)} />
        </label>
        {msg && <p className="text-sm text-rose-600">{msg}</p>}
        <button onClick={go} disabled={busy} className={`${btn} w-full disabled:opacity-50`}>{busy ? 'Comprobando…' : 'Guardar y entrar'}</button>
        {onCancel && <button onClick={onCancel} className="w-full text-sm text-slate-500">Cancelar</button>}
      </div>
    </div>
  )
}

/* ---------- Autenticación ---------- */
function Auth({ onChange }) {
  const [mode, setMode] = useState('in')
  const [f, setF] = useState({ email: '', pass: '', taller: '' })
  const [msg, setMsg] = useState('')
  const go = async () => {
    setMsg('')
    const r = mode === 'in'
      ? await sb.auth.signInWithPassword({ email: f.email, password: f.pass })
      : await sb.auth.signUp({ email: f.email, password: f.pass, options: { data: { taller: f.taller } } })
    if (r.error) setMsg(r.error.message)
    else if (mode === 'up' && !r.data.session) setMsg('Cuenta creada. Revisa tu correo para confirmarla.')
  }
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className={`${card} w-full max-w-sm space-y-3 p-6`}>
        <h1 className="text-2xl font-bold text-violet-700">Gestión de taller</h1>
        <p className="text-sm text-slate-500">{mode === 'in' ? 'Inicia sesión en tu taller' : 'Crea tu cuenta y tu taller'}</p>
        {mode === 'up' && <input className={inp} placeholder="Nombre del taller" value={f.taller} onChange={set('taller')} />}
        <input className={inp} type="email" placeholder="Correo" value={f.email} onChange={set('email')} />
        <input className={inp} type="password" placeholder="Contraseña (mín. 6)" value={f.pass} onChange={set('pass')} />
        {msg && <p className="text-sm text-rose-600">{msg}</p>}
        <button onClick={go} className={`${btn} w-full`}>{mode === 'in' ? 'Entrar' : 'Registrarme'}</button>
        <button onClick={() => setMode(mode === 'in' ? 'up' : 'in')} className="w-full text-sm text-violet-600">
          {mode === 'in' ? '¿Sin cuenta? Regístrate' : '¿Ya tienes cuenta? Entra'}
        </button>
        <button onClick={onChange} className="w-full text-xs text-slate-400">Cambiar conexión a Supabase</button>
      </div>
    </div>
  )
}

/* ---------- Inicio + configuración ---------- */
function Inicio({ hil, reloadTaller, conn }) {
  const { fmt, taller } = useCtx()
  const ped = useTable('pedidos', 'fecha_entrega', true)
  const mov = useTable('movimientos', 'fecha')
  const mes = hoy().slice(0, 7)
  const delMes = mov.rows.filter((m) => m.fecha.startsWith(mes))
  const ing = delMes.filter((m) => m.tipo === 'ingreso').reduce((s, m) => s + m.monto, 0)
  const gas = delMes.filter((m) => m.tipo === 'gasto').reduce((s, m) => s + m.monto, 0)
  const activos = ped.rows.filter((p) => p.estado !== 'entregado')
  const bajos = hil.rows.filter((h) => h.stock_g <= h.minimo_g)
  const num = (n, l) => ({ n, l, type: 'number' })
  return (
    <div className="space-y-4">
      <Title>Resumen</Title>
      <div className="grid grid-cols-2 gap-3">
        <Kpi l="Ingresos del mes" v={fmt(ing)} tone="text-emerald-600" />
        <Kpi l="Gastos del mes" v={fmt(gas)} tone="text-rose-600" />
        <Kpi l="Pedidos activos" v={activos.length} />
        <Kpi l="Hilados con stock bajo" v={bajos.length} tone={bajos.length ? 'text-amber-600' : undefined} />
      </div>
      {bajos.length > 0 && (
        <div className="flex gap-2 rounded-2xl bg-amber-50 p-3 text-sm text-amber-800">
          <AlertTriangle size={18} className="shrink-0" />
          <span>Reponer: {bajos.map((h) => h.nombre).join(', ')}</span>
        </div>
      )}
      <div className={card}>
        <h3 className="mb-2 font-semibold">Próximas entregas</h3>
        {activos.filter((p) => p.fecha_entrega).slice(0, 4).map((p) => (
          <div key={p.id} className="flex justify-between border-b border-slate-100 py-2 text-sm last:border-0">
            <span>{p.descripcion}</span><span className="text-slate-500">{p.fecha_entrega}</span>
          </div>
        ))}
        {!activos.some((p) => p.fecha_entrega) && <Empty>Sin entregas programadas</Empty>}
      </div>
      <Title>Ajustes del taller</Title>
      <Form
        keep
        label="Guardar ajustes"
        fields={[
          { n: 'nombre', l: 'Nombre del taller', full: true, def: taller.nombre },
          { n: 'moneda', l: 'Moneda', full: true, def: taller.moneda, options: [['EUR', 'Euro (€)'], ['ARS', 'Peso argentino ($)'], ['USD', 'Dólar (US$)']] },
          { ...num('precio_hilado_kg', 'Hilado / kg'), def: taller.precio_hilado_kg },
          { ...num('precio_tela_m2', 'Tela base / m²'), def: taller.precio_tela_m2 },
          { ...num('precio_latex_m2', 'Látex / m²'), def: taller.precio_latex_m2 },
          { ...num('precio_hora', 'Precio hora'), def: taller.precio_hora },
          { ...num('horas_m2', 'Horas por m²'), def: taller.horas_m2 },
          { ...num('consumo_hilado_g_m2', 'Hilado g / m²'), def: taller.consumo_hilado_g_m2 },
          { ...num('margen', 'Margen %'), def: taller.margen },
        ]}
        onSubmit={async (v) => {
          const { error } = await sb.from('talleres').update({ ...v, moneda: v.moneda || 'EUR' }).eq('id', taller.id)
          if (error) alert(error.message)
          reloadTaller()
        }}
      />
      <div className={`${card} space-y-2 text-sm`}>
        <h3 className="font-semibold">Conexión a Supabase</h3>
        <p className="break-all text-xs text-slate-500">{conn.url}</p>
        {!conn.canDisconnect && <p className="text-xs text-slate-400">Conectado mediante variables de entorno del despliegue.</p>}
        <div className="flex gap-2">
          <button onClick={conn.change} className="flex-1 rounded-xl border border-slate-200 py-2 text-slate-600">Cambiar</button>
          {conn.canDisconnect && <button onClick={() => confirm('¿Desconectar este dispositivo de Supabase?') && conn.disconnect()} className="flex-1 rounded-xl border border-rose-200 py-2 text-rose-600">Desconectar</button>}
        </div>
      </div>
      <button onClick={() => sb.auth.signOut()} className="w-full rounded-xl border border-slate-200 bg-white py-2.5 text-sm text-slate-600">Cerrar sesión</button>
    </div>
  )
}

/* ---------- Agenda ---------- */
function Agenda() {
  const ev = useTable('eventos', 'fecha', true)
  const ped = useTable('pedidos', 'fecha_entrega', true)
  const items = [
    ...ev.rows.map((e) => ({ id: e.id, fecha: e.fecha, t: e.titulo, sub: e.nota, tipo: 'evento' })),
    ...ped.rows.filter((p) => p.fecha_entrega && p.estado !== 'entregado').map((p) => ({ id: p.id, fecha: p.fecha_entrega, t: `Entrega: ${p.descripcion}`, tipo: 'entrega' })),
  ].sort((a, b) => a.fecha.localeCompare(b.fecha))
  return (
    <div className="space-y-4">
      <Title>Agenda</Title>
      <Form label="Añadir evento" fields={[{ n: 'titulo', l: 'Título', req: true, full: true }, { n: 'fecha', l: 'Fecha', type: 'date', req: true, def: hoy() }, { n: 'nota', l: 'Nota' }]} onSubmit={ev.add} />
      <div className="space-y-2">
        {items.map((i) => (
          <div key={i.tipo + i.id} className={`${card} flex items-center gap-3 py-3 ${i.fecha < hoy() ? 'opacity-50' : ''}`}>
            <div className={`rounded-lg px-2 py-1 text-xs font-semibold ${i.tipo === 'entrega' ? 'bg-violet-100 text-violet-700' : 'bg-sky-100 text-sky-700'}`}>{i.fecha.slice(5)}</div>
            <div className="flex-1 text-sm"><div className="font-medium">{i.t}</div>{i.sub && <div className="text-slate-500">{i.sub}</div>}</div>
            {i.tipo === 'evento' && <button onClick={() => ev.del(i.id)} className="text-slate-400"><Trash2 size={16} /></button>}
          </div>
        ))}
        {!items.length && <Empty>Agenda vacía</Empty>}
      </div>
    </div>
  )
}

/* ---------- Pedidos: Tablero, Cotizador, Clientes ---------- */
function Tablero({ clientes }) {
  const { fmt } = useCtx()
  const ped = useTable('pedidos')
  const nombre = (id) => clientes.find((c) => c.id === id)?.nombre
  return (
    <div className="space-y-4">
      <Form
        label="Nuevo pedido"
        fields={[
          { n: 'descripcion', l: 'Descripción', req: true, full: true },
          { n: 'cliente_id', l: 'Cliente', options: clientes.map((c) => [c.id, c.nombre]) },
          { n: 'fecha_entrega', l: 'Entrega', type: 'date' },
          { n: 'ancho_cm', l: 'Ancho cm', type: 'number' },
          { n: 'alto_cm', l: 'Alto cm', type: 'number' },
          { n: 'precio', l: 'Precio', type: 'number', full: true },
        ]}
        onSubmit={ped.add}
      />
      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
        {ESTADOS.map(([k, label], idx) => {
          const col = ped.rows.filter((p) => p.estado === k)
          return (
            <div key={k} className="w-64 shrink-0 snap-start rounded-2xl bg-violet-50 p-2">
              <div className="mb-2 flex justify-between px-1 text-sm font-semibold text-violet-800"><span>{label}</span><span>{col.length}</span></div>
              <div className="space-y-2">
                {col.map((p) => (
                  <div key={p.id} className="rounded-xl bg-white p-3 text-sm shadow-sm">
                    <div className="font-medium">{p.descripcion}</div>
                    <div className="text-xs text-slate-500">{nombre(p.cliente_id) || 'Sin cliente'}{p.ancho_cm ? ` · ${p.ancho_cm}×${p.alto_cm} cm` : ''}</div>
                    <div className="mt-1 flex items-center justify-between">
                      <span className="font-semibold">{fmt(p.precio)}</span>
                      <span className="text-xs text-slate-400">{p.fecha_entrega || ''}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-slate-500">
                      <button disabled={idx === 0} onClick={() => ped.upd(p.id, { estado: ESTADOS[idx - 1][0] })} className="disabled:opacity-20"><ChevronLeft size={20} /></button>
                      <button onClick={() => ped.del(p.id)}><Trash2 size={15} /></button>
                      <button disabled={idx === 4} onClick={() => ped.upd(p.id, { estado: ESTADOS[idx + 1][0] })} className="disabled:opacity-20"><ChevronRight size={20} /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Cotizador({ clientes, onCreated }) {
  const { fmt, taller } = useCtx()
  const [q, setQ] = useState({ ancho: 100, alto: 100, dens: 1, comp: 1, margen: taller.margen })
  const [cli, setCli] = useState('')
  const [desc, setDesc] = useState('')
  const n = (k) => Number(q[k]) || 0
  const set = (k) => (e) => setQ({ ...q, [k]: e.target.value })
  const area = (n('ancho') * n('alto')) / 10000
  const hilG = area * taller.consumo_hilado_g_m2 * n('dens')
  const horas = area * taller.horas_m2 * n('comp')
  const lines = [
    [`Hilado (${Math.round(hilG)} g)`, (hilG / 1000) * taller.precio_hilado_kg],
    ['Tela base (+15% merma)', area * 1.15 * taller.precio_tela_m2],
    ['Látex', area * taller.precio_latex_m2],
    [`Mano de obra (${horas.toFixed(1)} h)`, horas * taller.precio_hora],
  ]
  const costo = lines.reduce((s, l) => s + l[1], 0)
  const precio = Math.round(costo * (1 + n('margen') / 100) * 100) / 100
  const crear = async () => {
    const { error } = await sb.from('pedidos').insert({
      descripcion: desc || `Alfombra ${n('ancho')}×${n('alto')} cm`,
      ancho_cm: n('ancho'), alto_cm: n('alto'), precio, cliente_id: cli || null,
    })
    if (error) return alert(error.message)
    onCreated()
  }
  return (
    <div className="space-y-4">
      <div className={`${card} grid grid-cols-2 gap-2`}>
        <label className="text-xs font-medium text-slate-500">Ancho (cm)<input className={inp} type="number" value={q.ancho} onChange={set('ancho')} /></label>
        <label className="text-xs font-medium text-slate-500">Alto (cm)<input className={inp} type="number" value={q.alto} onChange={set('alto')} /></label>
        <label className="text-xs font-medium text-slate-500">Densidad
          <select className={inp} value={q.dens} onChange={set('dens')}><option value="0.8">Baja</option><option value="1">Media</option><option value="1.3">Alta</option></select>
        </label>
        <label className="text-xs font-medium text-slate-500">Complejidad
          <select className={inp} value={q.comp} onChange={set('comp')}><option value="1">Simple</option><option value="1.25">Media</option><option value="1.5">Alta</option></select>
        </label>
        <label className="col-span-2 text-xs font-medium text-slate-500">Margen de ganancia (%)<input className={inp} type="number" value={q.margen} onChange={set('margen')} /></label>
      </div>
      <div className={card}>
        <div className="mb-2 text-xs text-slate-500">Superficie: {area.toFixed(2)} m²</div>
        {lines.map(([l, v]) => (
          <div key={l} className="flex justify-between py-1 text-sm"><span className="text-slate-600">{l}</span><span>{fmt(v)}</span></div>
        ))}
        <div className="flex justify-between border-t border-slate-100 py-1 text-sm"><span>Costo total</span><span>{fmt(costo)}</span></div>
        <div className="flex justify-between py-1 text-sm text-emerald-600"><span>Ganancia</span><span>{fmt(precio - costo)}</span></div>
        <div className="mt-2 flex justify-between rounded-xl bg-violet-600 p-3 text-white"><span className="font-semibold">Precio sugerido</span><span className="text-lg font-bold">{fmt(precio)}</span></div>
      </div>
      <div className={`${card} space-y-2`}>
        <input className={inp} placeholder="Descripción del pedido (opcional)" value={desc} onChange={(e) => setDesc(e.target.value)} />
        <select className={inp} value={cli} onChange={(e) => setCli(e.target.value)}>
          <option value="">Sin cliente</option>
          {clientes.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
        <button onClick={crear} className={`${btn} w-full`}>Crear pedido con este precio</button>
      </div>
    </div>
  )
}

function Clientes({ cli }) {
  return (
    <div className="space-y-4">
      <Form label="Añadir cliente" fields={[{ n: 'nombre', l: 'Nombre', req: true, full: true }, { n: 'telefono', l: 'Teléfono' }, { n: 'email', l: 'Correo', type: 'email' }, { n: 'notas', l: 'Notas', full: true }]} onSubmit={cli.add} />
      <div className="space-y-2">
        {cli.rows.map((c) => (
          <div key={c.id} className={`${card} flex items-center gap-3 py-3 text-sm`}>
            <div className="flex-1">
              <div className="font-medium">{c.nombre}</div>
              <div className="text-slate-500">{[c.telefono, c.email].filter(Boolean).join(' · ')}</div>
              {c.notas && <div className="text-xs text-slate-400">{c.notas}</div>}
            </div>
            {c.telefono && <a className="text-xs font-semibold text-violet-600" href={`tel:${c.telefono}`}>Llamar</a>}
            <button onClick={() => cli.del(c.id)} className="text-slate-400"><Trash2 size={16} /></button>
          </div>
        ))}
        {!cli.rows.length && <Empty>Aún no hay clientes</Empty>}
      </div>
    </div>
  )
}

function Pedidos() {
  const [v, setV] = useState('tablero')
  const cli = useTable('clientes', 'nombre', true)
  return (
    <div className="space-y-4">
      <Title>Pedidos</Title>
      <div className="flex rounded-xl bg-slate-200/60 p-1 text-sm">
        {[['tablero', 'Producción'], ['cotizador', 'Cotizador'], ['clientes', 'Clientes']].map(([k, l]) => (
          <button key={k} onClick={() => setV(k)} className={`flex-1 rounded-lg py-2 font-medium ${v === k ? 'bg-white text-violet-700 shadow-sm' : 'text-slate-500'}`}>{l}</button>
        ))}
      </div>
      {v === 'tablero' && <Tablero clientes={cli.rows} />}
      {v === 'cotizador' && <Cotizador clientes={cli.rows} onCreated={() => setV('tablero')} />}
      {v === 'clientes' && <Clientes cli={cli} />}
    </div>
  )
}

/* ---------- Caja ---------- */
function Caja() {
  const { fmt } = useCtx()
  const mov = useTable('movimientos', 'fecha')
  const ing = mov.rows.filter((m) => m.tipo === 'ingreso').reduce((s, m) => s + m.monto, 0)
  const gas = mov.rows.filter((m) => m.tipo === 'gasto').reduce((s, m) => s + m.monto, 0)
  return (
    <div className="space-y-4">
      <Title>Caja</Title>
      <div className="grid grid-cols-3 gap-2">
        <Kpi l="Ingresos" v={fmt(ing)} tone="text-emerald-600" />
        <Kpi l="Gastos" v={fmt(gas)} tone="text-rose-600" />
        <Kpi l="Saldo" v={fmt(ing - gas)} />
      </div>
      <Form
        label="Registrar movimiento"
        fields={[
          { n: 'tipo', l: 'Tipo', def: 'ingreso', req: true, options: [['ingreso', 'Ingreso'], ['gasto', 'Gasto']] },
          { n: 'fecha', l: 'Fecha', type: 'date', def: hoy(), req: true },
          { n: 'concepto', l: 'Concepto', req: true },
          { n: 'monto', l: 'Monto', type: 'number', req: true },
        ]}
        onSubmit={mov.add}
      />
      <div className="space-y-2">
        {mov.rows.map((m) => (
          <div key={m.id} className={`${card} flex items-center gap-3 py-3 text-sm`}>
            <div className="flex-1"><div className="font-medium">{m.concepto}</div><div className="text-xs text-slate-400">{m.fecha}</div></div>
            <span className={`font-semibold ${m.tipo === 'ingreso' ? 'text-emerald-600' : 'text-rose-600'}`}>{m.tipo === 'ingreso' ? '+' : '−'}{fmt(m.monto)}</span>
            <button onClick={() => mov.del(m.id)} className="text-slate-400"><Trash2 size={16} /></button>
          </div>
        ))}
        {!mov.rows.length && <Empty>Sin movimientos</Empty>}
      </div>
    </div>
  )
}

/* ---------- Stock de hilados ---------- */
function Stock({ hil }) {
  const { fmt } = useCtx()
  return (
    <div className="space-y-4">
      <Title>Hilados</Title>
      <Form
        label="Añadir hilado"
        fields={[
          { n: 'nombre', l: 'Nombre', req: true }, { n: 'color', l: 'Color' },
          { n: 'stock_g', l: 'Stock (g)', type: 'number' }, { n: 'minimo_g', l: 'Mínimo (g)', type: 'number', def: 500 },
          { n: 'precio_kg', l: 'Precio / kg', type: 'number', full: true },
        ]}
        onSubmit={hil.add}
      />
      <div className="space-y-2">
        {hil.rows.map((h) => {
          const bajo = h.stock_g <= h.minimo_g
          return (
            <div key={h.id} className={`${card} text-sm ${bajo ? 'ring-2 ring-amber-300' : ''}`}>
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium">{h.nombre} <span className="font-normal text-slate-400">{h.color}</span></div>
                  <div className="text-xs text-slate-500">{fmt(h.precio_kg)}/kg · mínimo {h.minimo_g} g</div>
                </div>
                <div className="text-right">
                  <div className={`text-lg font-bold ${bajo ? 'text-amber-600' : ''}`}>{h.stock_g} g</div>
                  {bajo && <div className="text-xs font-semibold text-amber-600">Stock bajo</div>}
                </div>
              </div>
              <div className="mt-2 flex gap-2">
                {[-100, 100, 1000].map((d) => (
                  <button key={d} onClick={() => hil.upd(h.id, { stock_g: Math.max(0, h.stock_g + d) })} className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">{d > 0 ? '+' : ''}{d} g</button>
                ))}
                <button onClick={() => hil.del(h.id)} className="ml-auto text-slate-400"><Trash2 size={16} /></button>
              </div>
            </div>
          )
        })}
        {!hil.rows.length && <Empty>Sin hilados registrados</Empty>}
      </div>
    </div>
  )
}

/* ---------- Shell con navegación ---------- */
function Shell({ conn }) {
  const [tab, setTab] = useState('inicio')
  const [taller, setTaller] = useState(null)
  const [err, setErr] = useState('')
  const hil = useTable('hilados', 'nombre', true)
  const loadTaller = useCallback(async () => {
    const { data, error } = await sb.from('talleres').select('*').limit(1).single()
    if (error) setErr(error.message)
    else setTaller(data)
  }, [])
  useEffect(() => { loadTaller() }, [loadTaller])
  if (err) {
    return (
      <div className="mx-auto max-w-sm p-6">
        <div className={`${card} space-y-3 text-sm`}>
          <p className="font-semibold text-rose-600">No se pudo cargar tu taller</p>
          <p className="text-slate-500">{err}</p>
          <p className="text-slate-500">Si es la primera vez, ejecuta schema.sql en el SQL Editor de Supabase y vuelve a entrar.</p>
          <button className={`${btn} w-full`} onClick={() => sb.auth.signOut()}>Cerrar sesión</button>
          <button className="w-full text-violet-600" onClick={conn.change}>Cambiar conexión</button>
        </div>
      </div>
    )
  }
  if (!taller) return <Empty>Cargando taller…</Empty>

  const fmt = (n) => new Intl.NumberFormat(LOCALE[taller.moneda] || 'es-ES', { style: 'currency', currency: taller.moneda || 'EUR' }).format(n || 0)
  const bajos = hil.rows.filter((h) => h.stock_g <= h.minimo_g).length

  return (
    <Ctx.Provider value={{ fmt, taller }}>
      <header className="sticky top-0 z-10 bg-violet-600 px-4 py-3 pt-[calc(0.75rem+env(safe-area-inset-top))] font-semibold text-white md:pl-60">{taller.nombre}</header>
      <main className="mx-auto max-w-3xl px-4 pb-28 pt-4 md:ml-56 md:pb-8">
        {tab === 'inicio' && <Inicio hil={hil} reloadTaller={loadTaller} conn={conn} />}
        {tab === 'agenda' && <Agenda />}
        {tab === 'pedidos' && <Pedidos />}
        {tab === 'caja' && <Caja />}
        {tab === 'stock' && <Stock hil={hil} />}
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-20 flex border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:right-auto md:top-0 md:w-56 md:flex-col md:gap-1 md:border-r md:border-t-0 md:p-3 md:pt-16">
        {TABS.map(([k, label, Icon]) => (
          <button key={k} onClick={() => setTab(k)} className={`relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] md:flex-none md:flex-row md:gap-3 md:rounded-xl md:px-4 md:py-3 md:text-sm ${tab === k ? 'font-semibold text-violet-600 md:bg-violet-50' : 'text-slate-400'}`}>
            <Icon size={22} />{label}
            {k === 'stock' && bajos > 0 && <span className="absolute right-[28%] top-1 h-2.5 w-2.5 rounded-full bg-amber-500 md:static md:ml-auto" />}
          </button>
        ))}
      </nav>
    </Ctx.Provider>
  )
}

export default function App() {
  const [cfg, setCfg] = useState(START_CFG)
  const [editing, setEditing] = useState(false)
  const [session, setSession] = useState(undefined)

  useEffect(() => {
    if (!cfg || editing) return undefined
    sb.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [cfg, editing])

  const save = (c) => {
    localStorage.setItem(LS_KEY, JSON.stringify(c))
    sb = makeClient(c)
    setSession(undefined)
    setCfg(c)
    setEditing(false)
  }
  const disconnect = async () => {
    try { await sb.auth.signOut() } catch { /* sin conexión */ }
    localStorage.removeItem(LS_KEY)
    sb = ENV_CFG ? makeClient(ENV_CFG) : null
    setSession(undefined)
    setCfg(ENV_CFG)
    setEditing(false)
  }

  if (!cfg || editing) return <Connect cfg={cfg} onSave={save} onCancel={cfg ? () => setEditing(false) : null} />
  if (session === undefined) return <Empty>Cargando…</Empty>
  const conn = { url: cfg.url, change: () => setEditing(true), disconnect, canDisconnect: !!readCfg() }
  return session ? <Shell key={session.user.id} conn={conn} /> : <Auth onChange={conn.change} />
}
