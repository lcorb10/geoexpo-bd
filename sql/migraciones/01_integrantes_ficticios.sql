-- Migración 01 · Integrantes con nombres claramente ficticios
-- La primera versión del seed generaba nombres con apariencia real («Mariana Quiroz») combinando dos listas.
-- Aunque eran inventados, podían confundirse con estudiantes reales. Esta migración los cambia por
-- «Estudiante <mesa>-<n>», igual que el seed actual.
-- Solo toca nombres armados con esas dos listas: lo que el comité escriba después no se modifica.
-- Es idempotente: la API la ejecuta en cada arranque y, una vez aplicada, ya no encuentra nada que cambiar.
update integrantes i
   set nombre = 'Estudiante ' || p.mesa || '-' || i.orden
  from proyectos p
 where p.id = i.proyecto_id
   and split_part(i.nombre, ' ', 1) = any (array[
         'Alejandro','Valentina','Santiago','Mariana','Sebastián','Daniela','Mateo','Gabriela','Samuel','Laura',
         'Nicolás','Sofía','Tomás','Paula','Emilio','Juliana','Andrés','Melissa','Felipe','Carolina',
         'Jerónimo','Lucía','Martín','Antonella','David','Isabella','Simón','Manuela','Esteban','Ximena'])
   and substr(i.nombre, length(split_part(i.nombre, ' ', 1)) + 2) = any (array[
         'Acosta','Barrios','Castro','De la Hoz','Escobar','Fontalvo','Guerrero','Herrera','Iriarte','Jiménez',
         'Lozano','Manjarrés','Navarro','Ochoa','Polo','Quiroz','Rada','Silvera','Torres','Urueta',
         'Vásquez','Wilches','Yepes','Zapata','Bolaño','Charris','Donado','Estrada','Fuentes','Gutiérrez']);
