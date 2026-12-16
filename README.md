# 🎄 Árbol de Navidad

Un pequeño regalo navideño: un árbol interactivo donde cualquiera puede
**decorar el árbol** y colgar **mensajes lindos** para el 25 de diciembre.

## Qué puede hacer cada visitante

- 🎨 **Decorar el árbol**: elige bolas, estrellas, campanas, regalos o luces
  y tócalas sobre el árbol para colgarlas (se guardan en tu navegador).
- ✏️ **Ponerle tu nombre al árbol**: toca el lápiz junto al título
  (o abre la página con `?arbol=TuNombre`) y comparte tu propio árbol.
- 💌 **Colgar un deseo**: escribe un mensaje lindo; queda guardado en la nube
  y aparece como adorno en el árbol. Toca cualquier adorno para leerlo.
- 📜 **Muro de deseos**: todos los mensajes, del más reciente al primero.

## Cómo funciona

Sitio 100 % estático (HTML + CSS + JS vanilla), ideal para **GitHub Pages**.
Los deseos se guardan en una tabla pública de [Supabase](https://supabase.com):

```sql
create table public.arbol_deseos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null default 'Anónimo',
  mensaje text not null,
  ornamento text not null default 'bola',
  created_at timestamptz not null default now()
);
```

Con RLS habilitado y políticas públicas de `select` e `insert`.

## Publicar en GitHub Pages

1. Haz push de este repositorio a GitHub.
2. En *Settings → Pages*, elige la rama `main` y la carpeta `/ (root)`.
3. ¡Listo! La web queda publicada en `https://<usuario>.github.io/<repo>/`.

---
Hecho con ❤️ y nieve para la Navidad. ✨
