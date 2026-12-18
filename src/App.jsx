import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase, isConfigured } from './lib/supabase'
import { freshness } from './lib/utils'
import Auth from './components/Auth'
import Logo from './components/Logo'
import ItemCard from './components/ItemCard'
import ItemForm from './components/ItemForm'
import History from './components/History'
import ShoppingList from './components/ShoppingList'
import Settings from './components/Settings'

const DEFAULT_SETTINGS = { display_name: '', alert_days: 7 }

export default function App() {
  return isConfigured ? <Root /> : <SetupNotice />
}

function Root() {
  const [session, setSession] = useState(undefined)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  if (session === undefined) return <div className="splash"><Logo /></div>
  if (!session) return <Auth />
  return <Main user={session.user} />
}

function Main({ user }) {
  const [tab, setTab] = useState('inventario')
  const [items, setItems] = useState([])
  const [categories, setCategories] = useState([])
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState(null) // null | {} | item
  const [shopping, setShopping] = useState([])
  const [buyQueue, setBuyQueue] = useState([])
  const [buyTotal, setBuyTotal] = useState(0)
  const [showFilters, setShowFilters] = useState(false)
  const [toast, setToast] = useState(null)
  const toastTimer = useRef(null)
  const [filters, setFilters] = useState({ q: '', cat: 'all', state: 'all', loc: 'all', sort: 'expiry' })
  const [notifPermission, setNotifPermission] = useState('Notification' in window ? Notification.permission : 'denied')

  const notify = useCallback((msg, action) => {
    clearTimeout(toastTimer.current)
    setToast({ msg, action })
    toastTimer.current = setTimeout(() => setToast(null), action ? 6000 : 3500)
  }, [])

  const load = useCallback(async () => {
    const [s, c, i, sh] = await Promise.all([
      supabase.from('user_settings').select('*').eq('user_id', user.id).maybeSingle(),
      supabase.from('categories').select('*').order('name'),
      supabase.from('food_items').select('*').order('expiry_date'),
      supabase.from('shopping_items').select('*').order('created_at'),
    ])
    const err = s.error || c.error || i.error || sh.error
    if (err) { console.error(err); notify(`No se pudieron cargar tus datos: ${err.message}`) }
    if (s.data) setSettings(s.data)
    else {
      // Cuentas creadas antes del trigger: crear ajustes al vuelo
      const { data } = await supabase.from('user_settings').insert({ user_id: user.id, display_name: user.email.split('@')[0] }).select().single()
      if (data) setSettings(data)
    }
    setCategories(c.data || [])
    setItems(i.data || [])
    setShopping(sh.data || [])
    setLoading(false)
  }, [user, notify])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    document.body.style.overflow = form ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [form])

  const alertDays = settings.alert_days
  const catOf = useCallback((id) => categories.find((c) => c.id === id), [categories])

  const active = useMemo(() => items.filter((i) => i.status === 'active'), [items])
  const counts = useMemo(() => {
    const c = { expired: 0, soon: 0, fresh: 0 }
    active.forEach((i) => { c[freshness(i, alertDays).state]++ })
    return c
  }, [active, alertDays])

  // Aviso del navegador al abrir la app
  useEffect(() => {
    if (loading || notifPermission !== 'granted') return
    const key = `notif-${new Date().toDateString()}`
    if (sessionStorage.getItem(key)) return
    const n = counts.expired + counts.soon
    if (n > 0) {
      sessionStorage.setItem(key, '1')
      new Notification('Control de vencimiento', {
        body: `${counts.soon} por vencer y ${counts.expired} vencidos. Revisa tu inventario.`,
        icon: '/favicon.svg',
      })
    }
  }, [loading, counts, notifPermission])

  const visible = useMemo(() => {
    const q = filters.q.trim().toLowerCase()
    const list = active.filter((i) => {
      if (q && !i.name.toLowerCase().includes(q)) return false
      if (filters.cat !== 'all' && i.category_id !== filters.cat) return false
      if (filters.loc !== 'all' && i.location !== filters.loc) return false
      if (filters.state !== 'all' && freshness(i, alertDays).state !== filters.state) return false
      return true
    })
    list.sort((a, b) =>
      filters.sort === 'name' ? a.name.localeCompare(b.name)
      : filters.sort === 'recent' ? b.created_at.localeCompare(a.created_at)
      : a.expiry_date.localeCompare(b.expiry_date))
    return list
  }, [active, filters, alertDays])

  const urgent = useMemo(
    () => active.filter((i) => freshness(i, alertDays).state !== 'fresh').sort((a, b) => a.expiry_date.localeCompare(b.expiry_date)),
    [active, alertDays]
  )

  /* ---------- acciones ---------- */
  async function saveItem(values) {
    if (form?.id) {
      const { data, error } = await supabase.from('food_items').update(values).eq('id', form.id).select().single()
      if (error) return notify('No se pudo guardar el cambio.')
      setItems((l) => l.map((i) => (i.id === data.id ? data : i)))
      notify('Cambios guardados')
      setForm(null)
    } else {
      const { data, error } = await supabase.from('food_items').insert({ ...values, user_id: user.id }).select().single()
      if (error) return notify('No se pudo agregar el alimento.')
      setItems((l) => [...l, data])
      notify('Alimento agregado')
      if (form?.shoppingId) {
        // Viene de la lista de compras: se saca de la lista y se sigue con el siguiente
        await supabase.from('shopping_items').delete().eq('id', form.shoppingId)
        setShopping((l) => l.filter((x) => x.id !== form.shoppingId))
        nextInQueue(form.shoppingId)
      } else {
        setForm(null)
      }
    }
  }

  /* ---------- lista de compras ---------- */
  const prefill = (s) => ({ shoppingId: s.id, name: s.name, category_id: s.category_id, quantity: s.quantity, unit: s.unit })

  function nextInQueue(doneId) {
    const rest = buyQueue.filter((x) => x.id !== doneId)
    setBuyQueue(rest)
    setForm(rest.length ? prefill(rest[0]) : null)
  }

  function cancelForm() {
    setBuyQueue([])
    setForm(null)
  }

  function startBuy() {
    const checked = shopping.filter((x) => x.checked)
    if (!checked.length) return
    setBuyQueue(checked)
    setBuyTotal(checked.length)
    setForm(prefill(checked[0]))
  }

  async function addShopping(v) {
    if (shopping.some((x) => !x.checked && x.name.toLowerCase() === v.name.toLowerCase())) {
      return notify('Ya está en tu lista de compras')
    }
    const { data, error } = await supabase.from('shopping_items').insert({ ...v, user_id: user.id }).select().single()
    if (error) return notify('No se pudo agregar a la lista de compras.')
    setShopping((l) => [...l, data])
    notify('Agregado a la lista de compras')
  }

  async function toggleShopping(item) {
    const checked = !item.checked
    setShopping((l) => l.map((x) => (x.id === item.id ? { ...x, checked } : x)))
    const { error } = await supabase.from('shopping_items').update({ checked }).eq('id', item.id)
    if (error) { notify('No se pudo actualizar la lista.'); load() }
  }

  async function removeShopping(item) {
    setShopping((l) => l.filter((x) => x.id !== item.id))
    const { error } = await supabase.from('shopping_items').delete().eq('id', item.id)
    if (error) { notify('No se pudo quitar de la lista.'); load() }
  }

  async function clearChecked() {
    const ids = shopping.filter((x) => x.checked).map((x) => x.id)
    setShopping((l) => l.filter((x) => !x.checked))
    const { error } = await supabase.from('shopping_items').delete().in('id', ids)
    if (error) { notify('No se pudo limpiar la lista.'); load() }
  }

  async function deleteItem(item) {
    if (!window.confirm(`¿Eliminar “${item.name}” por completo?`)) return
    const { error } = await supabase.from('food_items').delete().eq('id', item.id)
    if (error) return notify('No se pudo eliminar.')
    setItems((l) => l.filter((i) => i.id !== item.id))
    setForm(null)
    notify('Alimento eliminado')
  }

  async function closeItem(item, status) {
    const patch = { status, closed_at: new Date().toISOString() }
    const { data, error } = await supabase.from('food_items').update(patch).eq('id', item.id).select().single()
    if (error) return notify('No se pudo actualizar.')
    setItems((l) => l.map((i) => (i.id === data.id ? data : i)))
    notify(
      status === 'consumed' ? 'Marcado como consumido' : 'Marcado como descartado',
      { label: 'Agregar a compras', run: () => addShopping({ name: item.name, category_id: item.category_id, quantity: 1, unit: item.unit }) }
    )
  }

  async function restoreItem(item) {
    const { data, error } = await supabase.from('food_items').update({ status: 'active', closed_at: null }).eq('id', item.id).select().single()
    if (error) return notify('No se pudo restaurar.')
    setItems((l) => l.map((i) => (i.id === data.id ? data : i)))
    notify('Alimento restaurado')
  }

  async function changeQty(item, delta) {
    const quantity = Math.max(1, Number(item.quantity) + delta)
    setItems((l) => l.map((i) => (i.id === item.id ? { ...i, quantity } : i)))
    const { error } = await supabase.from('food_items').update({ quantity }).eq('id', item.id)
    if (error) { notify('No se pudo cambiar la cantidad.'); load() }
  }

  async function saveSettings(patch) {
    const { data, error } = await supabase.from('user_settings').update(patch).eq('user_id', user.id).select().single()
    if (error) return notify('No se pudieron guardar los ajustes.')
    setSettings(data)
  }

  async function addCategory(name, emoji) {
    const { data, error } = await supabase.from('categories').insert({ user_id: user.id, name, emoji }).select().single()
    if (error) return notify(error.code === '23505' ? 'Esa categoría ya existe.' : 'No se pudo crear la categoría.')
    setCategories((l) => [...l, data].sort((a, b) => a.name.localeCompare(b.name)))
  }

  async function deleteCategory(cat) {
    if (!window.confirm(`¿Eliminar la categoría “${cat.name}”? Los alimentos quedarán sin categoría.`)) return
    const { error } = await supabase.from('categories').delete().eq('id', cat.id)
    if (error) return notify('No se pudo eliminar la categoría.')
    setCategories((l) => l.filter((c) => c.id !== cat.id))
    setItems((l) => l.map((i) => (i.category_id === cat.id ? { ...i, category_id: null } : i)))
  }

  async function enableNotifs() {
    const p = await Notification.requestPermission()
    setNotifPermission(p)
  }

  const pendingShop = shopping.filter((x) => !x.checked).length
  const titles = { inventario: 'Tu inventario', compras: 'Lista de compras', historial: 'Historial', ajustes: 'Ajustes' }
  const greeting = settings.display_name ? `Hola, ${settings.display_name}` : 'Hola'
  const nav = [
    ['inventario', 'Inventario', 'M3 9l9-6 9 6v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z M9 21V12h6v9'],
    ['compras', 'Compras', 'M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.8a1 1 0 0 0 1-.8L20 8H6 M9 20.5h.01 M17 20.5h.01'],
    ['historial', 'Historial', 'M3 12a9 9 0 1 0 3-6.7L3 8 M3 3v5h5 M12 7v5l3 2'],
    ['ajustes', 'Ajustes', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z'],
  ]

  return (
    <div className="shell">
      <aside className="sidebar">
        <Logo />
        <nav aria-label="Principal">
          {nav.map(([id, label, path]) => (
            <button key={id} className={`nav-btn ${tab === id ? 'on' : ''}`} onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>
              <span>{label}</span>
              {id === 'inventario' && urgent.length > 0 && <b className="badge">{urgent.length}</b>}
              {id === 'compras' && pendingShop > 0 && <b className="badge neutral">{pendingShop}</b>}
            </button>
          ))}
        </nav>
      </aside>

      <main className="content">
        <header className="topbar">
          <div>
            <p className="muted">{greeting}</p>
            <h1>{titles[tab]}</h1>
          </div>
          {tab === 'inventario' && <button className="btn primary" onClick={() => setForm({})}>+ Agregar alimento</button>}
        </header>

        {loading ? <p className="muted">Cargando…</p> : tab === 'inventario' ? (
          <>
            <section className="stats" aria-label="Resumen">
              <Stat label="Vencidos" value={counts.expired} tone="expired" active={filters.state === 'expired'} onClick={() => setFilters({ ...filters, state: filters.state === 'expired' ? 'all' : 'expired' })} />
              <Stat label="Por vencer" value={counts.soon} tone="soon" active={filters.state === 'soon'} onClick={() => setFilters({ ...filters, state: filters.state === 'soon' ? 'all' : 'soon' })} />
              <Stat label="En buen estado" value={counts.fresh} tone="fresh" active={filters.state === 'fresh'} onClick={() => setFilters({ ...filters, state: filters.state === 'fresh' ? 'all' : 'fresh' })} />
            </section>

            {urgent.length > 0 && (
              <section className="alert-banner" role="status">
                <strong>
                  {counts.expired > 0 && `${counts.expired} vencido${counts.expired > 1 ? 's' : ''}`}
                  {counts.expired > 0 && counts.soon > 0 && ' y '}
                  {counts.soon > 0 && `${counts.soon} por vencer`}
                </strong>
                <span>Primero: {urgent.slice(0, 3).map((i) => i.name).join(', ')}{urgent.length > 3 ? '…' : ''}</span>
              </section>
            )}

            <section className={`filters ${showFilters ? 'open' : ''}`} aria-label="Filtros">
              <input type="search" placeholder="Buscar alimento" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} aria-label="Buscar alimento" />
              <button className="btn filters-toggle" onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters}>
                Filtros{(filters.cat !== 'all' || filters.loc !== 'all' || filters.sort !== 'expiry') ? ' •' : ''}
              </button>
              <select value={filters.cat} onChange={(e) => setFilters({ ...filters, cat: e.target.value })} aria-label="Categoría">
                <option value="all">Categorías</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}
              </select>
              <select value={filters.loc} onChange={(e) => setFilters({ ...filters, loc: e.target.value })} aria-label="Ubicación">
                <option value="all">Ubicaciones</option>
                {['Refrigerador', 'Congelador', 'Despensa', 'Alacena', 'Otro'].map((l) => <option key={l}>{l}</option>)}
              </select>
              <select value={filters.sort} onChange={(e) => setFilters({ ...filters, sort: e.target.value })} aria-label="Ordenar por">
                <option value="expiry">Vencen primero</option>
                <option value="recent">Agregados recientemente</option>
                <option value="name">Nombre (A–Z)</option>
              </select>
            </section>

            {visible.length === 0 ? (
              <div className="empty">
                <p className="empty-title">{active.length === 0 ? 'Tu inventario está vacío' : 'Nada coincide con esos filtros'}</p>
                <p className="muted">{active.length === 0 ? 'Agrega tu primer alimento con su fecha de vencimiento.' : 'Prueba quitando algún filtro.'}</p>
                {active.length === 0 && <button className="btn primary" onClick={() => setForm({})}>+ Agregar alimento</button>}
              </div>
            ) : (
              <div className="grid-items">
                {visible.map((i) => (
                  <ItemCard key={i.id} item={i} category={catOf(i.category_id)} alertDays={alertDays} onEdit={setForm} onClose={closeItem} onQty={changeQty} />
                ))}
              </div>
            )}
          </>
        ) : tab === 'compras' ? (
          <ShoppingList
            list={shopping} categories={categories} items={items}
            onAdd={addShopping} onToggle={toggleShopping} onDelete={removeShopping}
            onClearChecked={clearChecked} onMoveChecked={startBuy}
          />
        ) : tab === 'historial' ? (
          <History
            items={items} categories={categories} onRestore={restoreItem}
            onBuyAgain={(i) => addShopping({ name: i.name, category_id: i.category_id, quantity: 1, unit: i.unit })}
          />
        ) : (
          <Settings
            settings={settings} categories={categories} email={user.email}
            onSaveSettings={saveSettings} onAddCategory={addCategory} onDeleteCategory={deleteCategory}
            onSignOut={() => supabase.auth.signOut()}
            notifPermission={notifPermission} onEnableNotifs={enableNotifs}
          />
        )}
      </main>

      <nav className="tabbar" aria-label="Principal móvil">
        {nav.map(([id, label, path]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>
            <span>{label}</span>
            {id === 'inventario' && urgent.length > 0 && <b className="badge">{urgent.length}</b>}
            {id === 'compras' && pendingShop > 0 && <b className="badge neutral">{pendingShop}</b>}
          </button>
        ))}
      </nav>

      {tab === 'inventario' && <button className="fab" onClick={() => setForm({})} aria-label="Agregar alimento">+</button>}

      {form && (
        <ItemForm
          key={form.id || form.shoppingId || 'nuevo'}
          item={form} categories={categories}
          queueInfo={form.shoppingId && buyQueue.length ? { pos: buyTotal - buyQueue.length + 1, total: buyTotal } : null}
          onSave={saveItem} onDelete={deleteItem}
          onSkip={() => nextInQueue(form.shoppingId)} onCancel={cancelForm}
        />
      )}
      {toast && (
        <div className="toast" role="status">
          <span>{toast.msg}</span>
          {toast.action && (
            <button onClick={() => { toast.action.run(); setToast(null) }}>{toast.action.label}</button>
          )}
        </div>
      )}
    </div>
  )
}

function Stat({ label, value, tone, active, onClick }) {
  return (
    <button className={`card stat-card ${tone} ${active ? 'on' : ''}`} onClick={onClick} aria-pressed={active}>
      <strong>{value}</strong>
      <span>{label}</span>
    </button>
  )
}

function SetupNotice() {
  return (
    <main className="auth">
      <section className="auth-panel" style={{ margin: 'auto' }}>
        <div className="auth-form">
          <h2>Falta conectar Supabase</h2>
          <p className="muted">Crea un archivo <code>.env</code> (o agrega las variables en Vercel) con:</p>
          <pre className="code">SUPABASE_URL=...{'\n'}SUPABASE_ANON_KEY=...</pre>
          <p className="muted">Los pasos completos están en el README del proyecto.</p>
        </div>
      </section>
    </main>
  )
}
