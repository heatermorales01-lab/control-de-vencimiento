# Control de vencimiento

Aplicación web para llevar el control de los alimentos del hogar: registra qué compras, cuándo ingresó, cuándo vence, y recibe alertas de lo que está por vencer. Cada persona de la familia crea su propia cuenta y administra sus propios alimentos.

**Stack:** React + Vite · Supabase (base de datos + autenticación) · Vercel (hosting)

## Funciones

- Inicio de sesión y registro con correo y contraseña (cuentas individuales; cada quien solo ve lo suyo gracias a Row Level Security).
- Alimentos con nombre, categoría, cantidad, unidad, ubicación (refrigerador, congelador, despensa…), fecha de ingreso, fecha de vencimiento y notas.
- Barra de frescura en cada alimento y estado: en buen estado, por vencer o vencido.
- Alertas: resumen con contadores, banner con lo más urgente, insignia en el menú y notificación del navegador al abrir la app.
- Días de aviso configurables (1 a 30).
- Filtros por texto, categoría, ubicación y estado; orden por vencimiento, reciente o nombre.
- Botones “Lo consumí” y “Descartar”, con historial y opción de restaurar.
- Categorías personalizables.
- Diseño responsivo (menú inferior y botón flotante en celular).

## Puesta en marcha

### 1. Supabase

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. Ve a **SQL Editor → New query**, pega el contenido de `supabase/schema.sql` y presiona **Run**.
3. Ve a **Project Settings → API** y copia el **Project URL** y la clave **anon public**.
4. (Opcional) En **Authentication → Providers → Email** puedes desactivar “Confirm email” si no quieres que cada familiar confirme su correo.
5. Después de desplegar en Vercel, en **Authentication → URL Configuration** pon tu dominio de Vercel como **Site URL** (así funcionan bien los enlaces de confirmación y de recuperar contraseña).

### 2. Probar en tu computadora

```bash
cp .env.example .env     # y completa las dos variables
npm install
npm run dev
```

### 3. Subir a GitHub y desplegar en Vercel

1. Crea un repositorio en GitHub y sube todos los archivos de esta carpeta (el archivo `.env` NO se sube; ya está en `.gitignore`).
2. En [vercel.com](https://vercel.com) elige **Add New → Project** e importa el repositorio. Vercel detecta Vite automáticamente.
3. En **Environment Variables** agrega:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Presiona **Deploy**. Cada cambio que subas a GitHub se despliega solo.

> La clave `anon` es pública por diseño; la protección de los datos la dan las políticas de seguridad (RLS) del esquema SQL. Nunca pongas la clave `service_role` en este proyecto.

## Estructura

```
src/
  App.jsx               Pantalla principal, datos y acciones
  components/           Auth, ItemCard, ItemForm, History, Settings, Logo
  lib/                  supabase.js (cliente) y utils.js (fechas y estados)
  styles.css            Estilos
supabase/schema.sql     Tablas, seguridad y datos iniciales
vercel.json             Rutas para la app de una sola página
```

## Ideas para más adelante

- Hogar compartido: que varios familiares vean el mismo inventario.
- Alertas por correo o WhatsApp (con una Edge Function de Supabase y un cron).
- Lista de compras a partir de lo consumido o descartado.
- Escáner de código de barras.
- Instalar como app en el celular (PWA).
