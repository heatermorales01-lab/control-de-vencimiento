import { freshness, daysText, formatDate, formatQty } from '../lib/utils'

export default function ItemCard({ item, category, alertDays, onEdit, onClose, onQty }) {
  const { days, state, ratio } = freshness(item, alertDays)
  return (
    <article className={`card item ${state}`}>
      <header className="item-head">
        <span className="emoji" aria-hidden="true">{category?.emoji || '🍽️'}</span>
        <div className="item-title">
          <h3>{item.name}</h3>
          <p className="muted">{category?.name || 'Sin categoría'} · {item.location}</p>
        </div>
        <button className="icon-btn" onClick={() => onEdit(item)} aria-label={`Editar ${item.name}`}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
        </button>
      </header>

      <div className="meter" role="img" aria-label={daysText(days)}>
        <div className="meter-fill" style={{ width: `${Math.max(state === 'expired' ? 100 : 4, ratio * 100)}%` }} />
      </div>
      <div className="item-status">
        <strong>{daysText(days)}</strong>
        <span className="muted">{formatDate(item.expiry_date)}</span>
      </div>

      <footer className="item-foot">
        <div className="qty" aria-label="Cantidad">
          <button onClick={() => onQty(item, -1)} aria-label="Restar uno" disabled={Number(item.quantity) <= 1}>−</button>
          <span>{formatQty(item.quantity)} <small>{item.unit}</small></span>
          <button onClick={() => onQty(item, 1)} aria-label="Sumar uno">+</button>
        </div>
        <div className="item-actions">
          <button className="btn small" onClick={() => onClose(item, 'consumed')}>Lo consumí</button>
          <button className="btn small ghost" onClick={() => onClose(item, 'discarded')}>Descartar</button>
        </div>
      </footer>
      {item.notes && <p className="item-notes">{item.notes}</p>}
    </article>
  )
}
