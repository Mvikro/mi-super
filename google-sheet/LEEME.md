# Conectar Mandado con tu Google Sheet

Con esto, todo lo que se agregue a tu Google Sheet **Lista de compras · Mandado**
(por ejemplo, los ingredientes del menú de la semana) aparece solo en tu app.
Cuando palomeas algo en la app, en la Sheet se marca como comprado; si lo
borras en la app, se borra de la Sheet.

Además, lo que compras para la casa queda en tu **inventario** (pestaña
**Inventario**) con su precio, y cada compra se anota en **Historial**. Cuando
algo se acaba y tocas **Se acabó** en la app, sale del inventario, se anota
cuántos días duró y regresa a tu lista.

## Cómo está armada la Sheet

Fila 1 = encabezados en las tres pestañas. El script crea **Inventario** e
**Historial** solo si no existen. Las columnas **ID** las llena el script: no las toques.

### Lista (lo que falta comprar)

| Columna | Qué lleva |
| --- | --- |
| A · Artículo | El producto (lo único obligatorio) |
| B · Cantidad | Texto libre: `1 kg`, `6`, `2 latas`... |
| C · Categoría | Dónde se compra: Súper, Mercado, Carnicería, Tiendita, Farmacia, Ferretería, Hogar, Papelería, Ropa, Mascotas, En línea, Otros. También acepta un pasillo del súper (Frutas y verduras, Lácteos y huevo, Despensa...). Vacía = la app la adivina |
| D · Comprado | Vacío = pendiente. "Sí" = comprado |
| E · ID | Lo llena el script |

### Inventario (lo que hay en casa ahorita)

| Columna | Qué lleva |
| --- | --- |
| A · Artículo | El producto |
| B · Cantidad | Texto libre |
| C · Categoría | Igual que en Lista |
| D · Comprado el | Fecha de compra. Vacía si lo agregaste a mano ("ya lo tenía") |
| E · Precio | Lo que pagaste por todo ese renglón. Vacío si no lo pusiste |
| F · ID | Lo llena el script |

Puedes agregar filas a mano (Artículo y lo demás que quieras): la app las muestra en **En casa**.

### Historial (cada compra hecha desde la app)

| Columna | Qué lleva |
| --- | --- |
| A · Comprado el | Fecha de compra |
| B · Artículo | El producto |
| C · Cantidad | Texto libre |
| D · Categoría | Igual que en Lista |
| E · Precio | Lo que pagaste (vacío si no lo pusiste) |
| F · Se acabó el | Fecha en que tocaste **Se acabó**. Vacía = todavía hay |
| G · Días que duró | F menos A |
| H · ID | El mismo ID que tuvo en Inventario |

Con esto se puede sacar el gasto por semana o mes (sumar E por fecha) y cada
cuánto se acaba cada cosa (columna G).

La pestaña **Gastos** de la app sale de aquí: si borras una fila de Historial, esa
compra se quita de la app la próxima vez que se actualice. En la app también puedes
borrar una compra deslizándola a la izquierda en **Gastos**; eso borra su fila aquí.

## Si ya tenías el script conectado (actualizar)

El enlace `/exec` se queda igual, así que no tienes que volver a pegarlo en la app.
Si tu cuenta de Google se confunde con varias sesiones abiertas, hazlo en una
ventana de incógnito entrando solo con tu cuenta personal.

1. Entra a **script.google.com** y abre tu proyecto de Mandado.
2. Borra todo el código y pega el nuevo `google-sheet/Codigo.gs`. Guarda.
3. **Implementar > Gestionar implementaciones**, toca el lápiz (**Editar**), en **Versión** elige **Nueva versión** y dale **Implementar**.
4. Si te vuelve a pedir permiso, autoriza con tu cuenta (es tu propio script).
5. En tu celular abre Mandado dos veces para que baje la versión nueva.

## Pasos desde cero (si nunca lo conectaste)

1. Entra a **script.google.com** y toca **Nuevo proyecto** (desde el celular, activa "Sitio para computadora" en Chrome).
2. Borra lo que trae el editor y pega todo el contenido de `google-sheet/Codigo.gs`. Guarda.
3. **Implementar > Nueva implementación**. En el engrane elige **Aplicación web**:
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario**
4. Dale **Implementar** y autoriza con tu cuenta de Google (te va a decir que la app no está verificada: es tu propio script, dale "Configuración avanzada > Ir a ...").
5. Copia el enlace de la **Aplicación web** (termina en `/exec`).
6. En la app, abajo de tu lista, toca **Conectar** en la tarjeta de Google Sheet y pega el enlace.

Listo. La app revisa la Sheet al abrirse, al volver a ella y cuando toques **Actualizar**.

## Bueno saber

- El enlace `/exec` funciona como llave: quien lo tenga puede ver y cambiar tu lista. No lo compartas.
- Si algún día cambias el código del script, usa **Implementar > Gestionar implementaciones > Editar > Nueva versión** para que el enlace siga siendo el mismo.
- Si la app se actualiza antes que el script, lo del inventario se guarda en tu celular y se manda solo cuando actualices el script. La tarjeta de Google Sheet te avisa.
- Si la app se actualiza antes que el script, una compra que borres en Gastos se quita del celular, y su fila en Historial se borra cuando actualices el script.
- Lo de trabajo no entra al inventario ni a los gastos.
- Lo que agregas a mano en tu lista se queda solo en tu celular, como siempre.
