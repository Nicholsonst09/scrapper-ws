# WhatsApp Web Scraper

Scraper de WhatsApp Web que extrae el historial completo de conversaciones para migración a la plataforma Woof (sistema de chatbots).

## Stack

- **Runtime**: Node.js
- **Browser Automation**: Puppeteer
- **Output**: JSON (un archivo por chat)

## Requisitos

- Node.js 18+
- Cuenta de WhatsApp (escaneo QR la primera vez)

## Instalación

```bash
npm install
```

## Uso

### Usando config.json

```bash
npm start
```

### Sobrescribir meses por CLI (recomendado)

```bash
npm start -- --months=3
```

### Modo desarrollo (1 mes)

```bash
npm run dev
```

## Configuración (config.json)

| Parámetro         | Descripción                                              |
|-------------------|----------------------------------------------------------|
| monthsBack        | Meses hacia atrás para extraer mensajes                  |
| scrollDelay       | Milisegundos entre scrolls                               |
| maxScrollAttempts | Límite de scrolls por chat                               |
| userDataDir       | Ruta de sesión de Chrome (persistencia)                  |
| browserPath       | Path a Chrome (null = default)                           |
| headless          | false = ver navegador, true = segundo plano              |

## Estructura de salida

```
output/
└── export_YYYY-MM-DD_HHhMMmSSs/
    ├── metadata.json
    ├── chat_549111234567.json
    └── ...
```

## Notas

- La primera ejecución requiere escanear el código QR de WhatsApp Web.
- La sesión se guarda en `chrome-session/` para no volver a escanear.
- Los adjuntos no se descargan; se marcan como `[IMAGEN]`, `[AUDIO]`, etc.
