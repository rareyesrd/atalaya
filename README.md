# Atalaya

Plataforma de charts personal: dibujos, multichart, indicadores, Pine Script y un diario de análisis que se guarda en el navegador.

Abre `index.html`, o la versión publicada en GitHub Pages.

## Datos de mercado
Gratis y sin clave: Hyperliquid (NAS100 y SPX500 a través de los mercados XYZ100 y SP500, cripto), Binance (oro, plata y cripto), Bybit, Bitget y Coinbase (cripto). Siguen al índice; no son el feed de un bróker.

## Indicadores incluidos
- **Método del trader** (EMAs 9/20, segundo golpe, contratendencia): viene cargado en Mis indicadores. El código está en `fuente/indicadores/metodo-trader.pine` y también funciona en TradingView. Las reglas están en `fuente/indicadores/reglas-del-metodo.md`.

## Software libre incluido
- KLineChart 9.8.12 y herramientas de @klinecharts/pro 0.1.1, Apache-2.0: https://github.com/klinecharts
- PineTS 0.13.1 de LuxAlgo, AGPL-3.0, sin modificar: https://github.com/LuxAlgo/PineTS

El código propio de Atalaya está en `fuente/` y se arma con `fuente/build.py`.
Pine Script es una marca de TradingView. Atalaya no tiene relación con TradingView.
