-- Columnas de todas las tablas con su tipo, nulidad, PK y FK (entrada de generar_diccionario.py)
with pk as (
  select kcu.table_name, kcu.column_name
    from information_schema.table_constraints tc
    join information_schema.key_column_usage kcu using (constraint_name, table_schema)
   where tc.constraint_type = 'PRIMARY KEY' and tc.table_schema = 'public'),
fk as (
  select kcu.table_name, kcu.column_name, string_agg(distinct ccu.table_name || '.' || ccu.column_name, ', ') as ref
    from information_schema.table_constraints tc
    join information_schema.key_column_usage kcu using (constraint_name, table_schema)
    join information_schema.constraint_column_usage ccu using (constraint_name, table_schema)
   where tc.constraint_type = 'FOREIGN KEY' and tc.table_schema = 'public'
   group by 1, 2)
select c.table_name, c.column_name,
       case when c.data_type = 'character varying' then 'varchar(' || c.character_maximum_length || ')'
            when c.data_type = 'character' then 'char(' || c.character_maximum_length || ')'
            when c.data_type = 'timestamp with time zone' then 'timestamptz'
            else c.data_type end,
       c.is_nullable, (pk.column_name is not null), coalesce(fk.ref, ''), coalesce(c.column_default, '')
  from information_schema.columns c
  join information_schema.tables t on t.table_name = c.table_name and t.table_schema = c.table_schema and t.table_type = 'BASE TABLE'
  left join pk on pk.table_name = c.table_name and pk.column_name = c.column_name
  left join fk on fk.table_name = c.table_name and fk.column_name = c.column_name
 where c.table_schema = 'public'
 order by c.table_name, c.ordinal_position;
