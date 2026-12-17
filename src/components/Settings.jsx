import { useState } from 'react'

export default function Settings({ settings, categories, email, onSaveSettings, onAddCategory, onDeleteCategory, onSignOut, notifPermission, onEnableNotifs }) {
  const [name, setName] = useState(settings.display_name || '')
  const [days, setDays] = useState(settings.alert_days)
  const [catName, setCatName] = useState('')
  const [catEmoji, setCatEmoji] = useState('🍽️')
  const [saved, setSaved] = useState(false)

  async function save(e) {
    e.preventDefault()
    await onSaveSettings({ display_name: name.trim(), alert_days: Number(days) })
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  async function addCat(e) {
    e.preventDefault()
    if (!catName.trim()) return
    await onAddCategory(catName.trim(), catEmoji.trim() || '🍽️')
    setCatName('')
  }

  return (
    <div className="stack">
      <form className="card pad" onSubmit={save}>
        <h2>Mi cuenta</h2>
        <p className="muted">{email}</p>
        <label className="field">
          <span>Nombre</span>
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="field">
          <span>Avisarme cuando falten (días): <strong>{days}</strong></span>
          <input type="range" min="1" max="30" value={days} onChange={(e) => setDays(e.target.value)} />
          <small className="muted">Los alimentos con {days} días o menos se marcan como “por vencer”.</small>
        </label>
        <div className="row">
          <button className="btn primary">Guardar ajustes</button>
          {saved && <span className="notice ok inline" role="status">Guardado</span>}
        </div>
      </form>

      <section className="card pad">
        <h2>Notificaciones</h2>
        {!('Notification' in window) ? (
          <p className="muted">Este navegador no admite notificaciones.</p>
        ) : notifPermission === 'granted' ? (
          <p className="muted">Activadas. Al abrir la app te avisaremos de lo que está por vencer.</p>
        ) : notifPermission === 'denied' ? (
          <p className="muted">Las bloqueaste en el navegador. Puedes permitirlas desde la configuración del sitio.</p>
        ) : (
          <>
            <p className="muted">Recibe un aviso del navegador al abrir la app si hay alimentos por vencer.</p>
            <button className="btn" onClick={onEnableNotifs}>Activar notificaciones</button>
          </>
        )}
      </section>

      <section className="card pad">
        <h2>Categorías</h2>
        <ul className="cat-list">
          {categories.map((c) => (
            <li key={c.id}>
              <span>{c.emoji} {c.name}</span>
              <button className="icon-btn" onClick={() => onDeleteCategory(c)} aria-label={`Eliminar categoría ${c.name}`}>✕</button>
            </li>
          ))}
        </ul>
        <form className="row cat-form" onSubmit={addCat}>
          <input className="emoji-input" value={catEmoji} onChange={(e) => setCatEmoji(e.target.value)} maxLength={4} aria-label="Emoji" />
          <input value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="Nueva categoría" maxLength={40} aria-label="Nombre de la categoría" />
          <button className="btn">Agregar</button>
        </form>
      </section>

      <button className="btn ghost block" onClick={onSignOut}>Cerrar sesión</button>
    </div>
  )
}
