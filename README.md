# Contrato de coworking · Espacio Arroelo

Aplicación local para que un coworker nuevo firme el contrato de prestación de servicios de Espacio Arroelo (Cobián Roffignac 6, Pontevedra). No está publicada y no envía correos.

África Rodríguez puede revisarla en su ordenador antes de decidir si se publica.

## Cómo arrancarla

Hace falta Node.js 20 o superior.

```bash
npm install
npm run dev
```

Abre [http://127.0.0.1:4317](http://127.0.0.1:4317). Ese es el enlace para el coworker: rellena sus datos, elige tarifa, lee el contrato y el manual de uso, marca la casilla de aceptación y firma.

El archivo de contratos firmados está en [http://127.0.0.1:4317/archivo](http://127.0.0.1:4317/archivo).

## Dónde quedan los PDF

Cada contrato firmado se guarda en este ordenador, dentro de `data/contratos/`:

- `data/contratos/index.json` — listado (nombre, tarifa, precio, fecha, aceptación)
- `data/contratos/<id>.pdf` — el PDF firmado

Esa carpeta no se sube a git. La aplicación no manda nada por email.

## Qué incluye el contrato

El texto es el modelo «CONTRATO PRESTACIÓN SERVICIOS ESPACIO ARROELO comparte», con el Anexo 1 Manual de uso. Si la tarifa es jornada completa, la cláusula de servicios pasa a ser la del modelo de jornada completa (puesto con mesa, silla y estantes, 10 horas de sala y 30 hojas de impresión).

Los precios antiguos de esos Word (151,25 € y 217,80 €) no se usan. Los importes son los de [espacioarroelo.es/tarifas](https://www.espacioarroelo.es/tarifas) en diciembre de 2026, todos + IVA (21 %):

| Tarifa | + IVA | IVA incluido |
| --- | --- | --- |
| Jornada completa | 200 € / mes | 242 € / mes |
| Sala exclusiva | 400 € / mes | 484 € / mes |
| Media jornada de mañana (8:00–15:00) | 110 € / mes | 133,10 € / mes |
| Media jornada de tarde (15:00–22:00) | 100 € / mes | 121 € / mes |

No están los bonos de días sueltos. El precio se rellena al elegir la tarifa y el coworker puede cambiarlo. En el PDF se distinguen el importe + IVA y el importe IVA incluido.

Empresa, ciudad y móvil siguen escritos en el documento, vacíos. No hay que rellenarlos.

La firma registra la casilla «He leído y acepto las condiciones», la firma dibujada y/o el nombre escrito, y la fecha y hora de Madrid. En el bloque de firma del espacio figura África Rodríguez García.

## Comprobar

```bash
npm test
```
