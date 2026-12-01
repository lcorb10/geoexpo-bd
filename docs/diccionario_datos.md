# Diccionario de datos · GeoExpo BD

PostgreSQL 17 · 22 tablas en tercera forma normal. Generado desde el catálogo de la base (`information_schema`).

## 1. zonas

Zonas físicas de la feria: filas del coliseo, laterales, laboratorios y pasillo.

| Columna | Tipo | Nulo | Llave | Descripción |
|---|---|---|---|---|
| id | varchar(3) | no | PK | Código de la zona (A–F, LT, LM, LC, LE, P, U) |
| nombre | text | no |  | Nombre visible |
| orden | integer | no |  | Orden de recorrido |

## 2. laboratorios

Catálogo de laboratorios donde también se exponen proyectos.

| Columna | Tipo | Nulo | Llave | Descripción |
|---|---|---|---|---|
| codigo | char(2) | no | PK | Código (LM, LC, LE) |
| nombre | text | no |  | Nombre del laboratorio |

## 3. asignaturas

Asignaturas a las que pertenecen los grupos.

| Columna | Tipo | Nulo | Llave | Descripción |
|---|---|---|---|---|
| id | integer | no | PK | Identificador |
| nombre | text | no |  | Nombre único |
| activa | boolean | no |  | Se ofrece en los formularios |
| evaluable | boolean | no |  | Falso para invitados: no reciben evaluador |

## 4. evaluadores

Docentes que evalúan (profesores y asistentes de laboratorio).

| Columna | Tipo | Nulo | Llave | Descripción |
|---|---|---|---|---|
| id | integer | no | PK | Identificador |
| nombre | text | no |  | Nombre completo (único) |
| correo | text | sí |  | Correo en minúsculas |
| pin_hash | text | sí |  | PIN cifrado con bcrypt; nulo = sin PIN |
| activo | boolean | no |  | Puede ingresar y recibir proyectos |
| cupo | integer | sí |  | Máximo de proyectos en el reparto |
| minimo | integer | sí |  | Proyectos que recibe primero en el reparto |
| laboratorio | char(2) | sí | FK → laboratorios.codigo | Si es asistente, su laboratorio |
| creado | timestamptz | no |  | Fecha de registro |

## 5. evaluador_asignaturas

Asignaturas que dicta cada docente (N:M).

| Columna | Tipo | Nulo | Llave | Descripción |
|---|---|---|---|---|
| evaluador_id | integer | no | PK FK → evaluadores.id | Docente |
| asignatura_id | integer | no | PK FK → asignaturas.id | Asignatura que dicta |

## 6. cursos

Cursos (NRC): cada uno es de una asignatura y lo dicta un docente.

| Columna | Tipo | Nulo | Llave | Descripción |
|---|---|---|---|---|
| nrc | varchar(10) | no | PK | Número de registro del curso |
| asignatura_id | integer | no | FK → asignaturas.id | Asignatura del curso |
| evaluador_id | integer | sí | FK → evaluadores.id | Docente que lo dicta |

## 7. apoyos_laboratorio

Profesores del coliseo que además evalúan proyectos de un laboratorio.

| Columna | Tipo | Nulo | Llave | Descripción |
|---|---|---|---|---|
| evaluador_id | integer | no | PK FK → evaluadores.id | Profesor que apoya |
| laboratorio | char(2) | no | PK FK → laboratorios.codigo | Laboratorio que apoya |
| cantidad | integer | no |  | Máximo de proyectos de ese laboratorio |

## 8. usuarios_comite

Usuarios del panel de administración.

| Columna | Tipo | Nulo | Llave | Descripción |
|---|---|---|---|---|
| id | integer | no | PK | Identificador |
| email | text | no |  | Correo de ingreso (único) |
| nombre | text | no |  | Nombre visible |
| clave_hash | text | no |  | Contraseña cifrada con bcrypt |
| activo | boolean | no |  | Puede ingresar |
| creado | timestamptz | no |  | Fecha de creación |
| ultimo_ingreso | timestamptz | sí |  | Último inicio de sesión |

## 9. proyectos

Proyectos expuestos en la feria.

| Columna | Tipo | Nulo | Llave | Descripción |
|---|---|---|---|---|
| id | integer | no | PK | Identificador |
| mesa | integer | no |  | Número de mesa único; ≥ 1000 = por ubicar |
| titulo | text | no |  | Título del proyecto |
| institucion | text | sí |  | Universidad o colegio |
| asignatura_id | integer | sí | FK → asignaturas.id | Asignatura (la fija el trigger si hay NRC) |
| nrc | varchar(10) | sí | FK → cursos.nrc | Curso del grupo |
| zona_id | varchar(3) | sí | FK → zonas.id | Zona donde está la mesa |
| area | text | sí |  | Área de la física |
| modalidad | char(1) | sí |  | A o B |
| categoria | text | sí |  | Primaria, Bachillerato o Universitario |
| estado | text | no |  | confirmado, por confirmar o no confirmado |
| publicado | boolean | no |  | Visible en el sitio público |
| video_url | text | sí |  | Enlace al video |
| requisitos | text | sí |  | Lo que necesita en la mesa |
| imagen_ruta | text | sí |  | Archivo de la foto en el volumen o enlace externo |
| creado | timestamptz | no |  | Fecha de creación |
| actualizado | timestamptz | no |  | Último cambio (trigger) |

## 10. integrantes

Estudiantes de cada proyecto.

| Columna | Tipo | Nulo | Llave | Descripción |
|---|---|---|---|---|
| id | integer | no | PK | Identificador |
| proyecto_id | integer | no | FK → proyectos.id | Proyecto |
| nombre | text | no |  | Nombre del estudiante |
| orden | smallint | no |  | Orden de presentación |

## 11. proyecto_profesores

Profesores que guían cada proyecto (N:M con evaluadores).

| Columna | Tipo | Nulo | Llave | Descripción |
|---|---|---|---|---|
| proyecto_id | integer | no | PK FK → proyectos.id | Proyecto |
| evaluador_id | integer | no | PK FK → evaluadores.id | Profesor que lo guía |

## 12. puestos_mapa

Posición en el plano de los puestos que el comité mueve o crea.

| Columna | Tipo | Nulo | Llave | Descripción |
|---|---|---|---|---|
| mesa | integer | no | PK | Número del puesto |
| x | real | no |  | Coordenada horizontal en el plano |
| y | real | no |  | Coordenada vertical |
| nuevo | boolean | no |  | Creado por el comité (no es del croquis) |
| etiqueta | text | sí |  | Nombre visible, p. ej. «Lateral 5» |
| actualizado | timestamptz | no |  | Último cambio (trigger) |

## 13. rubrica

Parámetros de la rúbrica vigente (una sola fila).

| Columna | Tipo | Nulo | Llave | Descripción |
|---|---|---|---|---|
| id | smallint | no | PK | Siempre 1 |
| minimo_evaluaciones | integer | no |  | Evaluaciones para ser elegible a premio |
| editada | timestamptz | no |  | Último cambio |

## 14. criterios

Criterios de evaluación de la rúbrica.

| Columna | Tipo | Nulo | Llave | Descripción |
|---|---|---|---|---|
| id | integer | no | PK | Identificador |
| rubrica_id | smallint | no | FK → rubrica.id | Rúbrica |
| codigo | varchar(5) | no |  | Código C1, C2… |
| nombre | text | no |  | Nombre del criterio |
| orden | smallint | no |  | Orden en el formulario |
| peso | numeric | no |  | Peso en el porcentaje |

## 15. niveles

Descriptor de cada nota 1–5 de cada criterio.

| Columna | Tipo | Nulo | Llave | Descripción |
|---|---|---|---|---|
| criterio_id | integer | no | PK FK → criterios.id | Criterio |
| nota | smallint | no | PK | Nota 1–5 |
| descriptor | text | no |  | Qué debe cumplir el proyecto para esa nota |

## 16. asignaciones

Qué evaluador califica qué proyecto.

| Columna | Tipo | Nulo | Llave | Descripción |
|---|---|---|---|---|
| proyecto_id | integer | no | PK FK → proyectos.id | Proyecto |
| evaluador_id | integer | no | PK FK → evaluadores.id | Evaluador |
| origen | text | no |  | reparto o manual |
| creada | timestamptz | no |  | Fecha |

## 17. evaluaciones

Una evaluación por pareja proyecto–evaluador.

| Columna | Tipo | Nulo | Llave | Descripción |
|---|---|---|---|---|
| id | bigint | no | PK | Identificador |
| proyecto_id | integer | no | FK → asignaciones.evaluador_id, asignaciones.proyecto_id, proyectos.id | Proyecto (FK compuesta a asignaciones) |
| evaluador_id | integer | no | FK → asignaciones.evaluador_id, asignaciones.proyecto_id, evaluadores.id | Evaluador (FK compuesta a asignaciones) |
| porcentaje | numeric | no |  | Derivado de las notas; lo mantiene el trigger |
| destacar | boolean | no |  | El evaluador lo recomienda |
| creada | timestamptz | no |  | Fecha de envío |
| actualizada | timestamptz | no |  | Última corrección (trigger) |

## 18. notas

Nota 1–5 de cada criterio dentro de una evaluación.

| Columna | Tipo | Nulo | Llave | Descripción |
|---|---|---|---|---|
| evaluacion_id | bigint | no | PK FK → evaluaciones.id | Evaluación |
| criterio_id | integer | no | PK FK → criterios.id | Criterio |
| nota | smallint | no |  | Nota 1–5 |

## 19. sesiones

Sesiones abiertas del jurado (token).

| Columna | Tipo | Nulo | Llave | Descripción |
|---|---|---|---|---|
| token | uuid | no | PK | Token UUID que usa el celular |
| evaluador_id | integer | no | FK → evaluadores.id | Evaluador |
| creada | timestamptz | no |  | Inicio |
| expira | timestamptz | no |  | Vence a las 14 h |

## 20. intentos_pin

Intentos fallidos de PIN y bloqueo temporal.

| Columna | Tipo | Nulo | Llave | Descripción |
|---|---|---|---|---|
| evaluador_id | integer | no | PK FK → evaluadores.id | Evaluador |
| fallos | integer | no |  | Fallos seguidos |
| bloqueado_hasta | timestamptz | sí |  | Fin del bloqueo |

## 21. premios

Ganadores y reconocimientos.

| Columna | Tipo | Nulo | Llave | Descripción |
|---|---|---|---|---|
| proyecto_id | integer | no | PK FK → proyectos.id | Proyecto premiado |
| resultado | text | no |  | Ganador o Reconocimiento |
| puesto | integer | sí |  | Puesto 1, 2, 3… |
| origen | text | no |  | manual o automatico (procedimiento) |
| elegido | timestamptz | no |  | Fecha |

## 22. auditoria

Bitácora de cambios que llena el trigger de auditoría.

| Columna | Tipo | Nulo | Llave | Descripción |
|---|---|---|---|---|
| id | bigint | no | PK | Identificador |
| tabla | text | no |  | Tabla modificada |
| operacion | text | no |  | INSERT, UPDATE o DELETE |
| registro | text | no |  | Llave del registro |
| antes | jsonb | sí |  | Fila antes del cambio (JSON) |
| despues | jsonb | sí |  | Fila después (JSON) |
| usuario | text | no |  | Quién hizo el cambio |
| fecha | timestamptz | no |  | Cuándo |
