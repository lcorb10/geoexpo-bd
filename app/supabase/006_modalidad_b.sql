-- ═══════════════════════════════════════════════════════════════
-- Migración 006 · Modalidad B: nota de 1 a 5 por criterio, todos con el mismo peso
-- Cada nivel tiene un descriptor para que todos los profesores califiquen igual.
-- Conversión: % del criterio = (nivel − 1) ÷ 4 × 100  →  1=0 % · 2=25 % · 3=50 % · 4=75 % · 5=100 %
-- Resultado de la evaluación = promedio de los % de los criterios.
-- Respuestas que manda el celular: {"C1": 4, "C2": 5, "C3": 3, "C4": 4}
-- Cómo usarlo: SQL Editor → New query → pegar → Run. Se puede volver a correr.
-- ═══════════════════════════════════════════════════════════════

-- Reemplaza el cálculo de subítems sí/no. enviar_evaluacion() ya la llama: no hay que tocarla.
create or replace function _calcular_porcentaje(p_respuestas jsonb)
returns numeric
language plpgsql stable security definer set search_path = public as $$
declare
  cfg   jsonb;
  c     jsonb;
  nota  numeric;
  suma  numeric := 0;
  n     int := 0;
begin
  select config into cfg from rubrica where id = 1;

  for c in select * from jsonb_array_elements(cfg->'criterios') loop
    nota := (p_respuestas->>(c->>'id'))::numeric;

    -- Sin nota o fuera de 1–5: no se guarda una evaluación incompleta
    if nota is null or nota not in (1, 2, 3, 4, 5) then
      raise exception 'nota_invalida:%', c->>'id' using errcode = '22023';
    end if;

    suma := suma + (nota - 1) / 4;
    n := n + 1;
  end loop;

  if n = 0 then return 0; end if;
  return round(suma / n * 100, 2);
end $$;

-- Rúbrica vigente. «niveles»: posición 0 = nota 1 … posición 4 = nota 5.
-- C2: descriptor propuesto en la discusión inicial. C1, C3 y C4: borradores
-- PENDIENTES DE APROBACIÓN por el profesor (se cambian desde el panel del comité).
update rubrica set editada = now(), config = '{
  "formato": "escala",
  "minimo_evaluaciones": 2,
  "criterios": [
    {"id":"C1","nombre":"Estética","niveles":[
      "Stand desordenado, sin material visual.",
      "Material visual mínimo o ilegible.",
      "Stand ordenado con póster básico (título y objetivo).",
      "Póster claro con diagramas; montaje bien terminado.",
      "Stand impecable: póster claro con diagramas, montaje bien terminado y presentación que se entiende a distancia."]},
    {"id":"C2","nombre":"Explicación física","niveles":[
      "No identifica ningún principio físico.",
      "Menciona una ley, pero no la relaciona con el proyecto.",
      "Relaciona la ley con el proyecto de forma general.",
      "Explica cada parte del montaje con la física correcta.",
      "Explica cada parte con la física correcta y responde preguntas con soltura, usando magnitudes y unidades."]},
    {"id":"C3","nombre":"Funcionamiento","niveles":[
      "El prototipo no funciona ni se muestra.",
      "Funciona parcialmente o solo se describe.",
      "Funciona en la mesa, con fallas o varios intentos.",
      "Funciona de forma estable y demuestra el fenómeno en vivo.",
      "Funciona de forma estable, demuestra el fenómeno en vivo y muestra mediciones o resultados."]},
    {"id":"C4","nombre":"Impacto social","niveles":[
      "No identifica problemática ni ley a comprobar.",
      "Problemática o ley vaga, sin aplicación clara.",
      "Problemática o ley clara, aplicación general.",
      "Aplicación o beneficiario concreto y justificado.",
      "Aplicación concreta y justificada que compara la teoría con los resultados o demuestra su viabilidad."]}
  ]
}'::jsonb
where id = 1;
