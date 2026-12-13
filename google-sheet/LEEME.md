# Conectar Mandado con tu Google Sheet

Con esto, todo lo que se agregue a tu Google Sheet **Lista de compras · Mandado**
(por ejemplo, los ingredientes del menú de la semana) aparece solo en tu app.
Cuando palomeas algo en la app, en la Sheet se marca como comprado; si lo
borras en la app, se borra de la Sheet.

## Cómo está armada la Sheet

Pestaña **Lista**, fila 1 = encabezados:

| Columna | Qué lleva |
| --- | --- |
| A · Artículo | El producto (lo único obligatorio) |
| B · Cantidad | Texto libre: `1 kg`, `6`, `2 latas`... |
| C · Categoría | Dónde se compra: Súper, Mercado, Carnicería, Tiendita, Farmacia, Ferretería, Hogar, Papelería, Ropa, Mascotas, En línea, Otros. También acepta un pasillo del súper (Frutas y verduras, Lácteos y huevo, Despensa...). Vacía = la app la adivina |
| D · Comprado | Vacío = pendiente. "Sí" = comprado |
| E · ID | Lo llena el script solo. No lo toques |

## Pasos (una sola vez, mejor desde la compu)

1. Abre la Sheet **Lista de compras · Mandado** en tu Google Drive.
2. Menú **Extensiones > Apps Script**.
3. Borra lo que trae el editor y pega todo el contenido de `google-sheet/Codigo.gs`. Guarda.
4. Botón **Implementar > Nueva implementación**. En el engrane elige **Aplicación web**:
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario**
5. Dale **Implementar** y autoriza con tu cuenta de Google (te va a decir que la app no está verificada: es tu propio script, dale "Avanzado > Ir a ...").
6. Copia el enlace de la **Aplicación web** (termina en `/exec`).
7. En la app, abajo de tu lista, toca **Conectar** en la tarjeta de Google Sheet y pega el enlace.

Listo. La app revisa la Sheet al abrirse, al volver a ella y cuando toques **Actualizar**.

## Bueno saber

- El enlace `/exec` funciona como llave: quien lo tenga puede ver y cambiar tu lista. No lo compartas.
- Si algún día cambias el código del script, usa **Implementar > Gestionar implementaciones > Editar > Nueva versión** para que el enlace siga siendo el mismo.
- Lo que agregas a mano en la app se queda solo en tu celular, como siempre.
