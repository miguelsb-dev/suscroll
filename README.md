<p align="center">
  <img src="public/logo.png" alt="Suscroll" width="180" />
</p>

<h1 align="center">Suscroll</h1>

<p align="center"><strong>Pergamino de suscripciones personales.</strong></p>

<p align="center">
  Una app web para anotar cada cuota de casa, ver cuánto vas a pagar antes del cargo<br />
  y proyectar lo que te queda mes a mes — incluidos ingresos y, si quieres, el dinero ahorrado.
</p>

<p align="center">Diseño editorial · datos en local · sin bancos ni SaaS de terceros</p>

<p align="center">
  <img src="docs/screenshots/resumen.png" alt="Suscroll — resumen con proyección y presupuesto" width="920" />
</p>

<p align="center">
  <img src="docs/screenshots/suscripciones.png" alt="Suscroll — listado de suscripciones" width="920" />
</p>

---

## Para qué sirve

Suscroll responde a una pregunta concreta: *«¿Cuánto me van a salir las suscripciones y qué me queda después?»*

| Qué hace | Por qué importa |
| --- | --- |
| Inventario de cuotas (mensual, anual, sueltas…) | Deja de depender de la memoria o del extracto |
| Avisos por ventana de días | Ves el próximo cargo con margen |
| Presupuesto mensual / anual | Contrasta ritmo de gasto con un tope |
| Proyección a 12 meses | Anticipa picos y estacionalidad |
| Ingresos + «lo que queda» | Cruza cobros con suscripciones |
| Ahorro opcional | Parte del saldo actual y proyecta el neto |
| Temas (Ónix, Tinta, Granate, Marfil) | Misma app, distinta atmósfera |
| Backup JSON / CSV | Tus datos salen contigo |

No es un gestor empresarial, no se conecta a bancos ni a proveedores. Es una herramienta personal, pensada para usarse en serio.

---

## Cómo está hecha

Stack deliberadamente corto y moderno:

| Capa | Tecnología |
| --- | --- |
| Framework | **Next.js 16** (App Router) + **React 19** + **TypeScript** |
| Estilo | **Tailwind CSS 4** + **shadcn/ui** + **Radix** |
| Tipografía | Libre Baskerville + Instrument Sans |
| Temas | `next-themes` con tokens CSS propios |
| Persistencia | JSON en disco (`data/`), sin MySQL |
| API | Route Handlers (`/api/ledger`, facturas) |
| Dinero / calendario | Cálculos propios en `src/lib` (ciclos, FX, forecast) |

### Arquitectura en una frase

La UI lee un *ledger* tipado; las mutaciones pasan por una acción (`subscription.create`, `savings.update`, …) que valida, escribe el JSON y regenera métricas (cargos, avisos, proyección, cashflow).

```
src/
  app/            # páginas + API
  components/     # shell, sheets, cashflow, UI
  lib/            # tipos, store, calc, money, dates
data/             # suscroll.json, accounts, ledgers
docs/screenshots/ # capturas del producto
```

### Decisiones de producto

- **Sin base de datos**: el estado vive en archivos; backup = copiar `data/` o exportar desde Ajustes.
- **Euros como unidad de informe**, con tipos de cambio editables para USD/GBP.
- **Ciclos ricos**: semanal, quincenal, mensual, trimestral, semestral, anual, custom y cuotas «sueltas» repartidas en el mes.
- **Ahorro opcional**: si no lo activas, el acumulado solo arrastra ingresos − suscripciones; si lo activas, parte del saldo que indiques.

---

## Arrancar en local

Requisitos: Node.js 20+.

```bash
npm install
npm run dev
```

Abre [http://127.0.0.1:43124](http://127.0.0.1:43124).

También puedes usar los atajos `abrir-en-el-navegador.bat` / `.command`, o:

```bash
npm run abrir
```

### Scripts

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Desarrollo en el puerto **43124** |
| `npm run build` | Build de producción |
| `npm start` | Sirve el build |
| `npm run lint` | ESLint |

En producción el `basePath` puede ser `/suscroll` (despliegue bajo subruta). En local la app se abre en la raíz.

---

## Datos

| Archivo | Contenido |
| --- | --- |
| `data/suscroll.json` | Suscripciones, categorías, ajustes, eventos |
| `data/accounts.json` | Cuentas de acceso |
| `data/ledgers/` | Ledgers por cuenta |
| `data/invoices/` | Adjuntos de factura (si los hay) |

La carpeta `data/` del repo incluye un estado de ejemplo para que la app arranque con contenido. Los secretos locales (`auth-secret`, `.env*`) no se versionan.

---

## Autor

**Miguel** · [@miguelsb-dev](https://github.com/miguelsb-dev)

Proyecto personal de producto + ingeniería: interfaz cuidada, dominio financiero claro y stack contemporáneo sin sobreingeniería.

---

## Licencia

Uso personal / portfolio. Si quieres reutilizar partes en un producto comercial, habla antes.
