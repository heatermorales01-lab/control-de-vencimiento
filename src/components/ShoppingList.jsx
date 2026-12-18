import { useMemo, useState } from 'react'
import { UNITS, formatQty } from '../lib/utils'

export default function ShoppingList({ list, categories, items, onAdd, onToggle, onDelete, onClearChecked, onMoveChecked }) {
  const [name, setName] = useState('')
  const [qty, setQty] = useState(1)
  const [unit, setUnit] = useState('unidad')
  const [cat, setCat] = useState('')
  const [more, setMore] = useState(false)

  // Nombres que ya usaste, para sugerir y autocompletar categoría y unidad
  const known = useMemo(() => {
    const map = {}
    ;[...items].sort((a, b) => a.created_at.localeCompare(b.created_at)).forEach((i) => {
      map[i.name.trim().toLowerCase()] = { name: i.name, category_id: i.category_id, unit: i.unit }
    })
    return map
  }, [items])

  function changeName(v) {
    setName(v)
    const k = known[v.trim().toLowerCase()]
    if (k) { setCat(k.category_id || ''); setUnit(k.unit) }
  }

  async function submit(e) {
    e.preventDefault()
    if (!name.trim()) return
    await onAdd({ name: name.trim(), quantity: Number(qty) || 1, unit, category_id: cat || null })
    setName(''); setQty(1); setUnit('unidad'); setCat(''); setMore(false)
  }

  const catOf = (id) => categories.find((c) => c.id === id)
  const pending = list.filter((i) => !i.checked)
  const done = list.filter((i) => i.checked)

  const groups = useMemo(() => {
    const m = new Map()
    pending.forEach((i) => {
      const key = i.category_id || 'none'
      if (!m.has(key)) m.set(key, [])
      m.get(key).push(i)
    })
    return [...m.entries()]
      .map(([key, rows]) => ({ key, cat: catOf(key), rows }))
      .sort((a, b) => (a.key === 'none') - (b.key === 'none') || (a.cat?.name || '').localeCompare(b.cat?.name || ''))
  }, [pending, categories])

  return (
    <div className="shop">
      <form className="card pad shop-add" onSubmit={submit}>
        <div className="shop-add-main">
          <input
            list="food-names" value={name} onChange={(e) => changeName(e.target.value)}
            placeholder="Agregar producto" maxLength={80} aria-label="Producto" enterKeyHint="done"
          />
          <button className="btn primary" disabled={!name.trim()}>Agregar</button>
        </div>
        <datalist id="food-names">
          {Object.values(known).map((k) => <option key={k.name} value={k.name} />)}
        </datalist>
        <button type="button" className="link small-link" onClick={() => setMore(!more)} aria-expanded={more}>
          {more ? 'Menos opciones' : 'Cantidad, unidad y categoría'}
        </button>
        {more && (
          <div className="shop-add-more">
            <label className="field"><span>Cantidad</span>
              <input type="number" min="0.01" step="any" value={qty} onChange={(e) => setQty(e.target.value)} inputMode="decimal" />
            </label>
            <label className="field"><span>Unidad</span>
              <select value={unit} onChange={(e) => setUnit(e.target.value)}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select>
            </label>
            <label className="field wide"><span>Categoría</span>
              <select value={cat} onChange={(e) => setCat(e.target.value)}>
                <option value="">Sin categoría</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}
              </select>
            </label>
          </div>
        )}
      </form>

      {list.length === 0 && (
        <div className="empty">
          <p className="empty-title">Tu lista está vacía</p>
          <p className="muted">Agrega lo que te falta, o toca “Agregar a compras” cuando termines un alimento.</p>
        </div>
      )}

      {groups.map((g) => (
        <section key={g.key} className="shop-group">
          <h3>{g.cat ? `${g.cat.emoji} ${g.cat.name}` : 'Sin categoría'}</h3>
          <ul className="card shop-list">
            {g.rows.map((i) => <Row key={i.id} item={i} onToggle={onToggle} onDelete={onDelete} />)}
          </ul>
        </section>
      ))}

      {done.length > 0 && (
        <section className="shop-group">
          <h3>En el carrito ({done.length})</h3>
          <ul className="card shop-list">
            {done.map((i) => <Row key={i.id} item={i} onToggle={onToggle} onDelete={onDelete} />)}
          </ul>
        </section>
      )}

      {done.length > 0 && (
        <div className="cart-bar" role="region" aria-label="Acciones del carrito">
          <button className="btn primary grow" onClick={onMoveChecked}>Guardar {done.length} en el inventario</button>
          <button className="btn" onClick={onClearChecked}>Quitar</button>
        </div>
      )}
    </div>
  )
}

function Row({ item, onToggle, onDelete }) {
  return (
    <li className={`shop-row ${item.checked ? 'done' : ''}`}>
      <label className="check">
        <input type="checkbox" checked={item.checked} onChange={() => onToggle(item)} />
        <span className="shop-name">{item.name}</span>
      </label>
      <span className="shop-qty">{formatQty(item.quantity)} {item.unit}</span>
      <button className="icon-btn" onClick={() => onDelete(item)} aria-label={`Quitar ${item.name} de la lista`}>✕</button>
    </li>
  )
}
