import { formatDate, formatQty } from '../lib/utils'

export default function History({ items, categories, onRestore, onBuyAgain }) {
  const catOf = (id) => categories.find((c) => c.id === id)
  const closed = items
    .filter((i) => i.status !== 'active')
    .sort((a, b) => (b.closed_at || '').localeCompare(a.closed_at || ''))

  const consumed = closed.filter((i) => i.status === 'consumed').length
  const discarded = closed.length - consumed

  if (!closed.length) {
    return (
      <div className="empty">
        <p className="empty-title">Aún no hay movimientos</p>
        <p className="muted">Cuando marques un alimento como consumido o descartado, aparecerá aquí.</p>
      </div>
    )
  }

  return (
    <div className="stack">
      <div className="summary-row">
        <div className="card pad stat"><strong>{consumed}</strong><span>Consumidos a tiempo</span></div>
        <div className="card pad stat"><strong>{discarded}</strong><span>Descartados</span></div>
      </div>
      <ul className="history">
        {closed.map((i) => (
          <li key={i.id} className="card">
            <span className="emoji" aria-hidden="true">{catOf(i.category_id)?.emoji || '🍽️'}</span>
            <div className="grow">
              <strong>{i.name}</strong>
              <p className="muted">
                {formatQty(i.quantity)} {i.unit} · ingresó {formatDate(i.entry_date)} · vencía {formatDate(i.expiry_date)}
              </p>
            </div>
            <span className={`tag ${i.status}`}>{i.status === 'consumed' ? 'Consumido' : 'Descartado'}</span>
            <div className="history-actions">
              <button className="btn small" onClick={() => onBuyAgain(i)}>Comprar de nuevo</button>
              <button className="btn small ghost" onClick={() => onRestore(i)}>Restaurar</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
