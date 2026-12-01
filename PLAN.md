# Plan — Página web Geo-ExpoFísica 2026

Universidad del Norte · Departamento de Física y Geociencias (GEIFA)
XIII edición · cuarta híbrida · Centenario del Nobel de Jean Perrin (1926) y el número de Avogadro
Versión 1 · 27 de octubre de 2026

---

## 1. Qué vamos a construir

Un solo sitio con dos caras:

| Cara | Para quién | Dónde se usa | Qué resuelve |
|---|---|---|---|
| **Sitio del evento** (público) | Visitantes, colegios, estudiantes, prensa | Celular y computador | Qué es GeoExpo 2026, programa, proyectos, mapa, ganadores |
| **Plataforma de evaluación** (privada) | Profesores evaluadores, comité, coordinación | Celular frente al stand y computador del comité | Asignar, ubicar, calificar y calcular ganadores con reglas claras |

La plataforma toma como base la propuesta del compañero (artefacto "Propuestas plataforma de evaluación — Feria de Física"): Mi recorrido, mapa, asignación balanceada, seguimiento en vivo, rúbrica y cálculo de resultados. El sitio público aporta lo que esa propuesta no cubre: la identidad de GeoExpo 2026 y la información oficial del evento.

**Problemas de la feria pasada que debe resolver** (datos del Excel, 130 evaluaciones):
1. 90 de 110 proyectos recibieron una sola evaluación → asignación automática de 2–3 evaluadores.
2. Decisión directa Ganador/Reconocimiento sin puntaje; solo 5 de 20 pares coinciden → rúbrica con puntaje y ganadores calculados.
3. Más de 50 formas de escribir la asignatura → listas cerradas.
4. Profesores sin saber dónde están sus mesas → Mi recorrido + mapa.

---

## 2. Usuarios y recorridos

**Profesor evaluador (celular, de pie, con prisa)**
Ingresa → ve "Mi recorrido" (sus mesas por zona y su progreso) → toca una mesa o busca su número → ficha del proyecto → califica 4 criterios → confirma → el sistema le sugiere la mesa más cercana pendiente.

**Comité organizador (computador)**
Carga proyectos y profesores (CSV/Excel) → genera la asignación balanceada → publica el mapa → sigue el avance en vivo → reasigna mesas rezagadas.

**Coordinación académica (computador, al cierre)**
Ve los resultados consolidados → aplica la regla de ganadores → valida → publica en el sitio y exporta el acta.

**Visitante (público)**
Portada con el logo animado → programa → explora proyectos por área → mapa → ganadores al final.

---

## 3. Mapa del sitio

### Público
- **Inicio:** logo animado, edición XIII, centenario de Perrin, fecha y lugar, accesos a programa y proyectos.
- **El evento:** qué es, objetivos, áreas (Mecánica, Electromagnetismo, Calor y Ondas, Física Moderna, Biofísica, Geofísica), modalidades de proyecto A/B, categorías.
- **Centenario Perrin:** retrato, movimiento browniano, número de Avogadro (6,022 140 76 × 10²³ mol⁻¹) y una animación de trayectorias brownianas al estilo de *Les Atomes* (1913).
- **Programa:** conferencia del Dr. Erick Tuirán ("100 años del Número de Avogadro: del Movimiento Browniano a la Realidad Atómica"), premio Maestro de Maestros Sommerfeld al Prof. Dr. Carlos Barrera Rodríguez (4:30–5:00 p.m.) y premiación (5:00–6:00 p.m.). Lugar: Salón Magistral 21K, Bloque K, piso 2.
- **Proyectos:** catálogo filtrable por área, categoría y zona, con su ficha.
- **Mapa:** zonas A–D y mesas (plano real pendiente).
- **Ganadores:** se publica al cierre.
- **Historia y contacto:** ediciones anteriores, GEIFA, geifa@uninorte.edu.co y alvarogonzalez@uninorte.edu.co.

### Privado (/evaluar)
- Ingreso
- Mi recorrido · Mapa · Ficha + Evaluación · Confirmación
- Comité: Proyectos · Profesores · Asignación · Seguimiento en vivo · Asignaturas
- Coordinación: Resultados · Clasificación · Exportar

---

## 4. Sistema de diseño

### Paleta (entregada por el equipo)
| Token | HEX | Uso | Regla de contraste |
|---|---|---|---|
| `--crema` | #FCE5D3 | Fondo claro | — |
| `--vino` | #5C1222 | Texto principal, títulos, fondo oscuro | 12:1 sobre crema ✅ |
| `--vino-medio` | #7A1A2C | Botones, enlaces | 9:1 ✅ |
| `--rojo` | #C8102E | Acentos, títulos grandes | 4,8:1, solo texto grande o negrita |
| `--naranja` | #F0592A | Decoración, íconos | No usar en texto |
| `--dorado` | #D9A441 | Detalles; texto solo sobre vino | 7:1 sobre vino ✅ |
| `--tarjeta` | #FFFFFF | Tarjetas sobre crema | — |

Modo oscuro: fondo vino profundo (~#2A0A12), superficies vino, texto crema, detalles dorados. No es una inversión de colores.
Colores de estado de la evaluación (pendiente, calificado, provisional) separados del acento de marca y siempre acompañados de forma o texto, no solo de color.

### Tipografía (Google Fonts)
- **Fraunces** para títulos: serifas suaves del mismo estilo que el logo.
- **Montserrat** extrabold en mayúsculas para etiquetas, con el aire de "13 AÑOS".
- **Source Sans 3** para el texto y los formularios.
- Cifras tabulares en tablas y puntajes.

### Recursos gráficos (geoexpo-assets.zip)
- **Logo GeoExpo 2026** en la portada, sobre crema. Es muy cargado, así que en barras y pies se usa una versión reducida o solo texto.
- **Logo "claro"** = marca de agua de fondo. No sirve para fondos oscuros.
- **Logo GEIFA** (normal y claro) en el pie y en la sección de organizadores.
- **Retrato de Perrin** en la sección del centenario.
- **SVG** de curvas de esquina, átomo (patrón de fondo con baja opacidad) y molécula (separadores).
- **Falta:** un logo de GeoExpo apto para fondo vino. Hay que pedirlo a diseño.

### Principios de movimiento
- **Sitio público:** una entrada orquestada (el logo), revelados suaves al hacer scroll y la animación browniana. Nada de movimiento constante que distraiga.
- **Plataforma de evaluación:** movimiento mínimo y funcional (confirmación, barra de progreso, cambio de pantalla). Debe ser rápida en celulares modestos.
- En todo el sitio se respeta `prefers-reduced-motion` y la intro se puede saltar.

---

## 5. Rúbrica y cálculo (pendiente de aprobación)

Cuatro criterios comunes: **C1 Estética · C2 Explicación física · C3 Funcionamiento · C4 Impacto social.**

Hay tres formatos propuestos por el compañero. Para no confundirlos con las "Modalidad A/B" oficiales del evento (tipos de proyecto), los renombramos **Formato 1/2/3**:

| | Formato 1 · Cumple/Parcial/No | Formato 2 · Escala 1–5 | Formato 3 · 16 subítems sí/no |
|---|---|---|---|
| Rapidez | Alta | Media | Media-alta |
| Diferenciación | Baja (53/130 empatarían en 8/8) | Alta | Media-alta |
| Consistencia entre evaluadores | Baja | Media-alta | Alta |
| Pesos | Iguales | 15/30/30/25 | 15/30/30/25 |

**Recomendación:** Formato 3, porque es fácil de usar en el celular, objetivo y defendible ante los estudiantes. La plataforma se construye para que el formato y los pesos sean configuración, no código.

**Cálculo**
- Cada evaluación se convierte a 0–100 %.
- El proyecto recibe el promedio de sus evaluaciones.
- Para entrar al ranking hacen falta al menos 2 evaluaciones.
- Ganador y Reconocimiento salen por umbral (≥85 / 65–85) o por ranking por asignatura, según lo que decida el comité.
- "Destacar" solo sirve para desempatar.

---

## 6. Arquitectura técnica

### Recomendada
| Parte | Elección | Por qué |
|---|---|---|
| Frontend | **React + Vite**, PWA | Pantallas con estado (recorrido, rúbrica, panel en vivo). La PWA permite instalarla en el celular y guardar sin señal |
| Animación | **GSAP + ScrollTrigger**; logo en SVG/HTML con pixel2motion | Estándar, liviano y con soporte de movimiento reducido |
| Datos y tiempo real | **Supabase** (Postgres, tiempo real, seguridad por filas), plan gratuito | El panel del comité se actualiza en vivo y es fácil de exportar |
| Hosting | **Vercel** o Netlify (gratis), o un servidor de Uninorte si TI lo exige | Despliegue en minutos y HTTPS |
| Ingreso del evaluador | El profesor elige su nombre de una lista y escribe un **PIN de 4–6 dígitos** que entrega el comité | Rápido y sin crear cuentas. El QR ya fue descartado |

**Funcionamiento sin señal:** cada evaluación se guarda primero en el celular y se sincroniza cuando vuelve la conexión. El internet en patios y auditorios suele fallar.

### Alternativa mínima, si el evento es esta misma semana
Un artefacto de Claude o una página estática con un Google Sheet o Form como respaldo. Es más rápido de montar, pero los evaluadores necesitarían cuenta y acceso, y no hay seguimiento en vivo real. Solo como plan B.

### Modelo de datos
- `zonas` (A–D, nombre, rango de mesas)
- `mesas` (número, zona)
- `proyectos` (mesa, título, integrantes, asignatura, categoría, modalidad A/B, área)
- `asignaturas` (lista cerrada)
- `profesores` (nombre, PIN cifrado, asignaturas que dicta)
- `asignaciones` (proyecto × profesor)
- `evaluaciones` (proyecto, profesor, respuestas por criterio, % calculado, destacar, hora)
- `configuracion` (formato de rúbrica, pesos, regla de ganadores, umbrales, cierre)

**Reglas de acceso**
- El profesor solo ve y escribe sus propias evaluaciones.
- El comité ve todo y asigna.
- El público solo ve proyectos y ganadores publicados.

---

## 7. Fases y entregables

| Fase | Qué se hace | Skills | Entregable |
|---|---|---|---|
| **0 · Decisiones** | Reunión con el profesor: las 12 decisiones del compañero más fecha, alcance y hosting (ver §8) | — | Acta de decisiones |
| **1 · Dirección visual** | Tres direcciones de portada y de pantalla de evaluación con la marca; el equipo elige una | huashu-design, taste-skill, frontend-design | 3 propuestas → 1 elegida |
| **2 · Sistema de diseño + logo** | Tokens, tipografía, componentes, modo oscuro; animación del logo | ui-ux-pro-max, pixel2motion, animate | Guía de estilo + intro del logo |
| **3 · App del evaluador (MVP)** | Ingreso, Mi recorrido, mapa, ficha, rúbrica, guardado sin señal | ui-ux-pro-max, emil-design-eng, gsap-react | Evaluación funcionando en el celular |
| **4 · Panel del comité** | Carga CSV, asignación balanceada, seguimiento en vivo, reasignación | dataviz, ui-ux-pro-max | Panel en vivo |
| **5 · Resultados** | Cálculo, regla de ganadores, validación, exportación a Excel/PDF y publicación | dataviz | Acta y ganadores |
| **6 · Sitio público** | Portada, evento, Perrin, programa, proyectos, mapa, ganadores | taste-skill, gsap-scrolltrigger, find-animation-opportunities | Sitio del evento |
| **7 · Pruebas** | Accesibilidad, contraste, celulares reales, prueba con 3 profesores, simulacro de 110 proyectos | web-design-guidelines, review-animations, animation-performance | Informe de QA y correcciones |
| **8 · Lanzamiento** | Despliegue, carga de datos reales, PINs, guía de un minuto para profesores | — | URL en producción |
| **9 · Día del evento y cierre** | Soporte en vivo, seguimiento, cierre y publicación de ganadores | — | Resultados publicados |

**Orden si hay poco tiempo:** 0 → 3 → 4 → 5 primero (lo que evaluarán), luego 6. La identidad visual (1–2) se aplica de forma ligera desde el inicio para no rehacer.

---

## 8. Decisiones pendientes

**Del evento**
1. **Fecha exacta de la feria 2026.** En 2025 fue del 27 al 31 de octubre; si es esta semana, cambia todo el plan.
2. Alcance: ¿solo la feria interna de Uninorte o también colegios y proyectos virtuales?
3. ¿Dónde se aloja? ¿Vercel o servidor de Uninorte? ¿Puede usar el dominio de Uninorte?
4. Plano real del recinto: zonas, mesas y entrada.
5. Lista real de proyectos y profesores (CSV/Excel).

**De la evaluación** (las 12 del compañero)
6. 2 o 3 evaluadores por proyecto.
7. Formato de rúbrica: 1, 2 o 3.
8. Pesos: 15/30/30/25 o iguales.
9. Umbral, ranking o regla híbrida.
10. Cuántos Ganadores y Reconocimientos, por asignatura o en general.
11. Desempate: C2, "Destacar" o el comité.
12. ¿Se aplica "no evaluar a sus propios estudiantes"?
13. ¿Se permite el ajuste manual de asignaciones?
14. ¿"Destacar" se conserva solo como desempate?
15. Identificación del evaluador: lista + PIN (recomendado), código personal o enlace.
16. Revisión de los descriptores y subítems por el profesor.
17. Datos obligatorios en la ficha: nombre, mesa, zona, asignatura, integrantes.

**De marca**
18. Logo de GeoExpo para fondo oscuro.
19. Permiso para usar fotos de ediciones anteriores y la figura de Perrin (dominio público).

---

## 9. Riesgos

| Riesgo | Impacto | Cómo lo mitigamos |
|---|---|---|
| El evento es esta semana | Alto | MVP de evaluación primero; plan B con Sheet o artefacto |
| Sin señal en el recinto | Alto | PWA con guardado local y sincronización |
| La rúbrica no se aprueba a tiempo | Medio | El formato es configuración; se puede cambiar sin programar |
| Profesores sin práctica | Medio | Flujo de 4 toques, guía de un minuto, prueba con 3 profesores |
| Datos de la feria mal cargados | Medio | Plantilla CSV con listas cerradas y validación al importar |
| Logo pesado (1,5 MB PNG) | Bajo | Optimizarlo a WebP/AVIF y versiones reducidas |
| Python no instalado (para pixel2motion) | Bajo | Instalar Python y un entorno virtual antes de la fase 2 |

---

## 10. Criterios de éxito

- 100 % de los proyectos con al menos 2 evaluaciones al cierre (en 2025 solo el 18 %).
- Una evaluación completa en menos de 60 segundos desde el celular.
- Cero texto libre en asignaturas y nombres.
- Ganadores calculados y explicables desde los puntajes, publicados el mismo día.
- Contraste AA en todo el sitio y uso correcto en celulares de gama media.

---

## Fuentes
- Uninorte · Geoexpofísica 2026: https://www.uninorte.edu.co/web/ciencias-basicas/geoexpofisica-2026
- Uninorte · Geoexpofísica 2024: https://www.uninorte.edu.co/web/departamento-de-fisica/geoexpofisica-2024
- Noticia XII edición: https://www.uninorte.edu.co/en/web/grupo-prensa/w/ingenio-y-fisica-aplicada-brillan-en-la-doceava-edicion-de-geoexpofisica
- Propuesta del compañero: https://claude.ai/artifact/AreF6hDAhfJAzdcckWADe1
- Paleta y recursos: geoexpo-assets.zip y colores.jpg del equipo
