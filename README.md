# Contrato de coworking · Espacio Arroelo

Aplicación local para que la persona firmante firme el contrato de prestación de servicios de Espacio Arroelo (Cobián Roffignac 6, Pontevedra).

Al firmar:

1. Se genera el PDF firmado.
2. Se encola la subida a Google Drive → carpeta **Contratos firmados online** / año (p. ej. `2026`).
3. Se prepara el envío del PDF por correo a la persona firmante (`info@espacioarroelo.es`).
4. Se prepara un borrador de correo con el número de cuenta para el ingreso mensual.

## Cómo arrancarla

Hace falta Node.js 20 o superior.

```bash
npm install
npm run dev
```

Abre [http://127.0.0.1:4317](http://127.0.0.1:4317).

## Google Drive

Al firmar, el PDF se sube a la cuenta coworking:

- **Contratos firmados online** → carpeta del año (p. ej. `2026`)

### Cómo conectarlo (una vez)

1. En [Google Cloud Console](https://console.cloud.google.com/) (con `coworkingpontevedra@gmail.com` o un proyecto que esa cuenta pueda usar):
   - Activa **Google Drive API**
   - **APIs y servicios → Credenciales → Crear credenciales → ID de cliente de OAuth**
   - Tipo: **Aplicación de escritorio**
2. En la máquina donde corre la app:

```bash
GOOGLE_CLIENT_ID=tu-client-id \
GOOGLE_CLIENT_SECRET=tu-client-secret \
npm run drive:oauth
```

3. Abre la URL, inicia sesión con la cuenta **coworking**, acepta el acceso a Drive.
4. Copia a `.env.local` lo que imprime el script:

```bash
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REFRESH_TOKEN=...
```

5. Reinicia `npm run dev` / el servicio.

Sin esas variables, el PDF se guarda en `data/drive-pending/` y no sube solo.

## Correo (SMTP Gmail)

Al firmar se envía **un correo** a la persona firmante desde `info@espacioarroelo.es` (o el alias configurado) con:

- el PDF del contrato
- el IBAN Abanca `ES65 2080 5401 5530 4019 6006` para el ingreso

Copia `.env.example` a `.env.local` y rellena:

```bash
EMAIL_USER=coworkingpontevedra@gmail.com
EMAIL_PASS=contraseña-de-aplicacion
```

Hace falta una **contraseña de aplicación** de Google (cuenta con 2FA), no la contraseña normal. Sin esas variables, el mail queda en `data/outbox/` pendiente.

## Contrato

La persona firmante se identifica como «la coworker». La cláusula de pago muestra solo la cuenta bancaria (sin importe). El manual de uso se remite a [wiki.espacioarroelo.es](https://wiki.espacioarroelo.es/).

Tarifas de [espacioarroelo.es/tarifas](https://www.espacioarroelo.es/tarifas) (dic. 2026, + IVA 21 %):

| Tarifa | + IVA | IVA incluido |
| --- | --- | --- |
| Jornada completa | 200 € / mes | 242 € / mes |
| Sala exclusiva | 400 € / mes | 484 € / mes |
| Media jornada de mañana (8:00–15:00) | 110 € / mes | 133,10 € / mes |
| Media jornada de tarde (15:00–22:00) | 100 € / mes | 121 € / mes |
| Tarifa exclusiva Leroy (tres días a la semana; no publicada en la web) | 82,64 € / mes | 100 € / mes |

## Despliegue (Cloudflare / servidor)

Repo: [github.com/ARROELO/contratos-arroelo](https://github.com/ARROELO/contratos-arroelo)

1. Clona el repo e instala dependencias (`npm install`).
2. Configura las variables de entorno en el hosting (nunca en git). Mínimo:
   - `EMAIL_USER`, `EMAIL_PASS` — SMTP Gmail / Workspace
   - `EMAIL_FROM` — opcional (`info@espacioarroelo.es`)
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN` — Drive
3. Build y arranque: `npm run build` y `npm start` (puerto por defecto de Next, o el que fije el hosting).
4. El PDF y la cola viven en disco (`data/`). En Cloudflare Workers/Pages el filesystem no persiste: hace falta un entorno con disco (p. ej. Cloudflare Containers, VPS o similar) o adaptar el almacén.

Los secretos reales (`.env.local`, carpeta `secrets/`) no van en el repositorio; pásalos fuera de banda a quien despliegue.

## Rutas de la API

- `GET /api/contratos` ya no existe (405); `POST /api/contratos` sigue siendo la firma.
- `GET`/`POST /api/outbox` solo responden a llamadas desde el propio servidor (`127.0.0.1`/`localhost` sin cabeceras de proxy o Cloudflare); desde fuera, 404.
- `GET /api/contratos/[id]` sirve el PDF solo durante las 24 horas siguientes a la firma; después, 404 (la firmante lo tiene en el correo).

## Comprobar

```bash
npm test
```
