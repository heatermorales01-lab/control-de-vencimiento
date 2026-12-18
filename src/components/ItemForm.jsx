import { useState } from 'react'
import { LOCATIONS, UNITS, addDays, toISO, startOfToday } from '../lib/utils'

export default function ItemForm({ item, categories, queueInfo, onSave, onDelete, onSkip, onCancel }) {
  const editing = Boolean(item?.id)
  const [f, setF] = useState({
    name: item?.name || '',
    category_id: item?.category_id || categories[0]?.id || '',
    quantity: item?.quantity ?? 1,
    unit: item?.unit || 'unidad',
    location: item?.location || 'Refrigerador',
    entry_date: item?.entry_date || toISO(startOfToday()),
    expiry_date: item?.expiry_date || '',
    notes: item?.notes || '',
  })
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    if (!f.expiry_date) return
    setBusy(true)
    await onSave({
      ...f,
      name: f.name.trim(),
      quantity: Number(f.quantity) || 1,
      category_id: f.category_id || null,
      notes: f.notes.trim() || null,
    })
    setBusy(false)
  }

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <form className="modal" onSubmit={submit} role="dialog" aria-modal="true" aria-label={editing ? 'Editar alimento' : 'Agregar alimento'}>
        <header className="modal-head">
          <div>
            <h2>{editing ? 'Editar alimento' : 'Agregar alimento'}</h2>
            {queueInfo && <p className="muted">Compra {queueInfo.pos} de {queueInfo.total}: pon la fecha de vencimiento</p>}
          </div>
          <button type="button" className="icon-btn" onClick={onCancel} aria-label="Cerrar">✕</button>
        </header>

        <label className="field">
          <span>Nombre</span>
          <input required autoFocus value={f.name} onChange={set('name')} placeholder="Ej. Leche entera" maxLength={80} />
        </label>

        <div className="grid-2">
          <label className="field">
            <span>Categoría</span>
            <select value={f.category_id} onChange={set('category_id')}>
              <option value="">Sin categoría</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Dónde lo guardas</span>
            <select value={f.location} onChange={set('location')}>
              {LOCATIONS.map((l) => <option key={l}>{l}</option>)}
            </select>
          </label>
        </div>

        <div className="grid-2">
          <label className="field">
            <span>Cantidad</span>
            <input type="number" min="0.01" step="any" required value={f.quantity} onChange={set('quantity')} inputMode="decimal" />
          </label>
          <label className="field">
            <span>Unidad</span>
            <select value={f.unit} onChange={set('unit')}>
              {UNITS.map((u) => <option key={u}>{u}</option>)}
            </select>
          </label>
        </div>

        <div className="grid-2">
          <label className="field">
            <span>Fecha de ingreso</span>
            <input type="date" required value={f.entry_date} onChange={set('entry_date')} />
          </label>
          <label className="field">
            <span>Fecha de vencimiento</span>
            <input type="date" required min={f.entry_date} value={f.expiry_date} onChange={set('expiry_date')} />
          </label>
        </div>

        <div className="chips" aria-label="Atajos de vencimiento">
          {[['+3 días', 3], ['+1 semana', 7], ['+2 semanas', 14], ['+1 mes', 30], ['+3 meses', 90]].map(([label, d]) => (
            <button type="button" key={label} className="chip" onClick={() => setF({ ...f, expiry_date: addDays(f.entry_date, d) })}>{label}</button>
          ))}
        </div>

        <label className="field">
          <span>Notas (opcional)</span>
          <textarea rows={2} value={f.notes} onChange={set('notes')} placeholder="Marca, lote, si ya está abierto…" maxLength={300} />
        </label>

        <footer className="modal-foot">
          {editing && (
            <button type="button" className="btn danger" onClick={() => onDelete(item)}>Eliminar</button>
          )}
          <span className="spacer" />
          {queueInfo && <button type="button" className="btn ghost" onClick={onSkip}>Omitir</button>}
          <button type="button" className="btn ghost" onClick={onCancel}>Cancelar</button>
          <button className="btn primary" disabled={busy || !f.expiry_date}>{editing ? 'Guardar cambios' : 'Agregar alimento'}</button>
        </footer>
      </form>
    </div>
  )
}
