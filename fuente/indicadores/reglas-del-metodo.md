# Método del trader: reglas que usa el indicador

Sacadas de la transcripción de la clase (`referencias/transcripcion-trader.txt`). Donde el trader no da un número exacto, el indicador usa un valor por defecto que puedes cambiar en sus ajustes; esos casos están marcados como **supuesto**.

## 1. Contexto antes de operar
- **¿Quién manda y dónde estamos?** Se mira la racha de días: "tres días cayendo" = zona de descuento, buscar compras.
- **Día 1 y día 2** de un movimiento: se deja correr el trade. **Día 3 en adelante**: 2 a 1 y fuera.
- El indicador cuenta los cierres diarios seguidos al alza o a la baja y te dice qué día sería una compra o una venta hoy. **Supuesto:** el día de trading empieza a las 18:00 de Nueva York (como en futuros y CFD).

## 2. Filtro principal: el precio contra las EMAs
- Lo que importa es **dónde está el precio**, no el cruce de las EMAs.
- Precio por encima de las EMAs 9 y 20 = solo compras. Por debajo = solo ventas.
- EMAs planas = el mercado no está claro, déjalo tranquilo. **Supuesto:** "plana" es cuando la EMA 20 se mueve menos de 0,02 ATR por vela.
- Gráfico de ejecución: **2 minutos** (Atalaya ahora tiene 2m).

## 3. Entradas ("ventajas estadísticas")
**Contratendencia** (dictada paso a paso en la clase):
1. Tener claro el movimiento que vas a contradecir. **Supuesto:** caída o subida de al menos 4 ATR en las últimas 30 velas, con la mitad de ellas del otro lado de las EMAs.
2. Esperar a que el precio atraviese las EMAs.
3. Esperar el pullback a las EMAs y el giro. Se entra en el giro con el stop debajo del giro. **Supuesto:** giro = vela a favor que cierra por encima del máximo de la vela anterior (o debajo del mínimo, en ventas). Si el precio vuelve a cerrar del otro lado de las EMAs, se cancela.

**Segundo golpe** (retesteo de una zona de acumulación o distribución, stop debajo de la zona):
- **Supuesto:** zona = al menos 20 velas metidas en un rango de 3 ATR o menos. Cuando el precio cierra fuera, se aleja al menos 1,5 ATR y vuelve a tocar el borde de la zona y cierra afuera, es el segundo golpe.
- En la clase el trader marca estas zonas a ojo, a menudo en 120 minutos. El indicador las detecta en la temporalidad del gráfico.

**Cinco parámetros:** el trader la usa mucho (también para sumar posiciones), pero en esta clase no dice cuáles son los cinco parámetros. No está en el indicador.

## 4. Gestión
- Break even al llegar a **2 a 1**.
- Salidas que enseña: por contexto (ej. cierre del día anterior), por ratio 2 a 1, cuando el precio cruza la **EMA 20**, **vela a vela**, por pivots, y EMA 20 en 15 minutos.
- El indicador usa por defecto **"Según el día"**: EMA 20 si es día 1 o 2, objetivo 2 a 1 si es día 3 o más. También puedes elegir EMA 20, vela a vela u objetivo 2 a 1.
- Dibuja entrada, stop y 2R, y marca el resultado en R al salir.

## 5. Horario y disciplina
- Buenas horas (Nueva York): **7:00 a 9:00** y **9:45 a 12:00**. Los primeros minutos de la apertura de las 9:30 son de paciencia (sombreado naranja).
- Él opera "a la hora que sea" si la ventaja está clara, así que el filtro de horario viene apagado. Puedes activarlo.
- **Dos ganadoras y te vas, dos perdedoras y te vas**, y si la primera da 4 a 1 o más, también te vas. El indicador marca con una x gris las señales que llegan después de ese límite.
- Noticias rojas (tasa de la Fed, CPI): operar la reacción o estar dentro con break even. El indicador no lee el calendario de noticias.
- Riesgo de 1 a 2 % por trade y máximo 5 % al día (no lo calcula el indicador).

## Lo que dibuja
- EMAs 9 y 20 con relleno verde (precio encima), rojo (debajo) o gris (no claro).
- Cierre y apertura del día anterior.
- Zonas de acumulación o distribución en celeste.
- Etiquetas de entrada (▲ compra, ▼ venta) con el tipo de entrada, el día y la salida que toca.
- Cuadro arriba a la derecha con el contexto: precio vs EMAs, días seguidos, qué día sería una compra o una venta hoy, trades del día y si estás en buen horario.
- Alertas "Compra del método" y "Venta del método" (en TradingView).

Es una ayuda para ver el método con reglas fijas. El trader mismo dice que el indicador va detrás del precio; la lectura de la acumulación y la distribución sigue siendo tuya.
