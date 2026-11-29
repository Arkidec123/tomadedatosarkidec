# Arkidec · Toma de datos de obra — guía de puesta en marcha

App web instalable (PWA). Es una carpeta de archivos estáticos: no necesita servidor propio ni base de datos.

- **Funciona sin conexión.** Cada visita se guarda en el propio dispositivo mientras se rellena.
- **Pestaña Guardados.** Lista las visitas por nombre de la obra: borradores, pendientes de subir y subidas.
- **Finalizar.** Marca la visita como terminada (queda guardada en la tablet) y la sube a Google Drive en una carpeta con el nombre de la obra.
- **Plano en Revit.** Desde Finalizar, el plano dibujado se envía a una bandeja de Drive y, en la oficina, se levanta en Revit con un botón (ver `revit/LEEME-REVIT.md` en el paquete de Revit).
- **Móvil, tablet y ordenador.** La cabecera y la barra de pestañas son compactas para dejar más pantalla al formulario y a los dibujos. En pantallas grandes (tablet, ordenador) la toma de datos y el cierre se muestran a dos columnas y los dibujos se ajustan a la altura de la pantalla.

## Contenido de la carpeta

| Archivo | Para qué sirve |
|---|---|
| `index.html` | Página principal de la app |
| `app.js` | Toda la lógica (formulario, dibujo, guardado, Drive) |
| `ink.js` | Reconocimiento de cifras escritas a mano para las cotas |
| `styles.css` | Diseño (línea visual de arkidec.com) |
| `config.js` | **Lo único que hay que editar**: datos de Google Drive |
| `manifest.webmanifest`, `sw.js`, `icons/` | Hacen que sea instalable y funcione sin conexión |
| `img/` | Logotipo de Arkidec |

## 1. Configurar Google Drive (una sola vez, unos 15 minutos)

Lo hace quien administre la cuenta de Google Workspace de Arkidec.

1. Entra en <https://console.cloud.google.com> y crea un proyecto, por ejemplo "Arkidec Toma de datos".
2. **Activa la API:** *APIs y servicios → Biblioteca → Google Drive API → Habilitar*.
3. **Pantalla de consentimiento OAuth:**
   - Tipo de usuario **Interno**, si usáis Google Workspace: así solo entran cuentas de la empresa y no hace falta verificación de Google.
   - Nombre de la app: "Arkidec Toma de datos".
   - Correo de asistencia: el vuestro.
4. **Credenciales → Crear credenciales → ID de cliente de OAuth:**
   - Tipo: **Aplicación web**.
   - En **Orígenes de JavaScript autorizados**, pon la dirección donde vaya a vivir la app, por ejemplo `https://app.arkidec.com`. Va sin barra final y sin carpetas.
   - Copia el **ID de cliente**, que termina en `.apps.googleusercontent.com`.
5. **Carpeta de destino:** abre en Drive la carpeta donde guardáis los presupuestos y copia su ID. Es la parte final de la URL: `drive.google.com/drive/folders/ESTE_ES_EL_ID`. Puede estar en una unidad compartida.
6. Edita `config.js`:
   ```js
   GOOGLE_CLIENT_ID: '1234-abc.apps.googleusercontent.com',
   DRIVE_PARENT_FOLDER_ID: '1AbCdEfGh...',
   DRIVE_PARENT_NAME: 'Presupuestos',
   REVIT_INBOX_FOLDER_ID: '1XyZ...',   // carpeta «Arkidec – Bandeja Revit»
   ```

La primera vez que alguien pulse **Finalizar y subir**, Google le pedirá iniciar sesión y dar permiso. La cuenta que use debe tener permiso de edición en esa carpeta.

### Qué se crea en Drive al finalizar

Dentro de la carpeta de destino se crea (o se reutiliza) una carpeta con el **nombre de la obra**. Dentro de ella:

- `Toma de datos – <NOMBRE DE LA OBRA>`: informe como **Documento de Google**, con todas las respuestas, tablas de ventanas y armarios y notas. Desde Drive se puede descargar en PDF o Word.
- `Ventana V1 – Salón.png`, `Armario A1 – … – exterior.png` / `– interior.png`, `Croquis 1 – … .png`: los dibujos en alta resolución.
- `«OBRA» – Revit.json`: el plano listo para Revit (muros, puertas, ventanas, mochetas y armarios en metros), si se ha dibujado algún croquis.
- `datos.json`: copia completa de la visita, para poder reabrirla o procesarla más adelante.

Si se vuelve a subir la misma visita, se **sustituyen** esos archivos; no se duplican.

## 2. Publicar la app

Sirve cualquier hosting de archivos estáticos con **HTTPS**, que es obligatorio para instalarla y usar Drive:

- **Vuestro hosting de arkidec.com:** sube la carpeta a un subdominio, por ejemplo `app.arkidec.com`, o a una ruta como `arkidec.com/toma-datos/`.
- **Alternativas gratuitas:** Netlify (arrastrar la carpeta a app.netlify.com/drop), Cloudflare Pages o GitHub Pages.

Después, añade esa URL exacta en "Orígenes de JavaScript autorizados" (paso 1.4).

Cada vez que publiques cambios en los archivos, sube también el número de versión en `sw.js` (`VERSION = 'arkidec-tdo-v1.0.1'`). Así las tablets descargan la versión nueva.

## 3. Instalar en las tablets

- **Android (Chrome):** abre la URL → menú ⋮ → **Instalar aplicación** (o "Añadir a pantalla de inicio").
- **iPad / iPhone (Safari):** abre la URL → botón Compartir → **Añadir a pantalla de inicio**.

Se abre a pantalla completa con el icono de Arkidec, como una app normal.

## 4. Cómo se guarda la información

- Todo lo que se escribe o dibuja se guarda al instante en el dispositivo. Se puede cerrar la app y continuar después.
- **Guardados** muestra cada visita con el nombre de la obra y su estado: *Borrador*, *Pendiente de subir*, *Subida a Drive* o *Error al subir*.
- Sin cobertura, **Finalizar** deja la visita como pendiente. Cuando vuelva la conexión aparece un aviso, y se sube desde Guardados con **Subir a Drive**.
- **Importante:** los datos viven en el navegador de esa tablet. Si se borran los datos del navegador o se desinstala la app, se pierden las visitas que **no** se hayan subido a Drive.

## 5. Siguiente paso: app nativa (Google Play / App Store)

Esta misma carpeta se puede empaquetar como app nativa con **Capacitor** (de Ionic), sin reescribirla:

```bash
npm init -y && npm i @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios
npx cap init "Arkidec Toma de datos" com.arkidec.tomadatos --web-dir .
npx cap add android && npx cap add ios
npx cap open android   # o: npx cap open ios (requiere un Mac con Xcode)
```

Para la versión nativa conviene:

- cambiar el inicio de sesión de Google por el plugin nativo de Google Sign-In;
- guardar las fotos y los datos en el almacenamiento del dispositivo (plugin Filesystem).

## Datos de la obra

- **Técnico que ejecuta la oferta:** desplegable con Antonio José Zambrana, Juan Gomez, Renato Gallegos y Virginia de Frutos, cada uno con su correo. La app recuerda el último técnico elegido en ese dispositivo y lo propone en las visitas nuevas. Aparece en el informe de Drive.
- **Orden de Datos de la obra:** cliente (nombre, correo, teléfono) y a continuación *Baños de la vivienda*, que sirve para falsos techos, fontanería y griferías.
- **Notas:** *Se retira todo el plastón* y *Instalación eléctrica nueva* llevan siempre su campo de nota. El resto de capítulos tiene un botón **Añadir nota** para apuntar cualquier detalle; todas las notas salen en el informe.
- **Fontanería · Otros grifos:** campo de texto libre para grifos que no son de lavabo ni ducha (fregadero, bidé, lavadero, exterior…).
- **Nombre de la obra** (obligatorio): solo el nombre, sin «Calle» ni «C/», y se escribe siempre en MAYÚSCULAS. Es el nombre de la visita en Guardados y de la carpeta en Drive.

## Reglas de dibujo incluidas

- **Medidas en metros**, con coma o punto decimal.
- **Hojas abatibles (ventanas y armarios):** el vértice del triángulo y el tirador marcan el lado por el que abre la hoja. Con 2 hojas, abren desde el centro.
- **Ventanas:** plantillas 1 hoja abatible, 2 hojas abatibles, Fijo + hoja, Corredera y Ventana especial (solo marco). El marco se dibuja en la proporción real. Si el ancho supera 4 m y la ventana queda muy alargada, la proporción se ajusta para poder dibujar. El botón **Cajón de persiana** añade (o quita) una franja rayada en la parte superior del dibujo y lo anota en el informe.
- **Armarios, exterior:**
  - Sin maletero.
  - Puertas abatibles de **0,52 m como máximo**; el número de puertas se calcula solo.
  - Las puertas van por parejas que abren desde el centro de cada pareja.
  - Si el número de puertas es impar, en la última se elige hacia qué lado abre (izquierda o derecha).
  - Puertas correderas de **1,00 m como máximo**; el número de puertas se calcula solo según el ancho total.
- **Armarios, interior:**
  - Maletero siempre arriba (su altura se indica en el campo de medidas, no dentro del dibujo).
  - Módulos de **1,04 m como máximo**. El ancho de cada módulo se acota por debajo del dibujo, y se indica el alto útil.
- **Armarios, opciones:** acabado, interior y tirador, con una nota libre para el tirador.
- Los trazos a mano quedan anclados al marco: si se corrigen las medidas, el dibujo se reajusta con él.
- **Pantalla completa:** cada dibujo (plano, ventana, armario) tiene un botón de ampliar que lo abre a pantalla completa, con sus herramientas, *Deshacer* y *Listo*. Se adapta a móvil, tablet y ordenador.
- **Táctil, lápiz y ratón:** se dibuja con un solo dedo o puntero a la vez (un segundo dedo apoyado por accidente no pinta), el clic derecho no dibuja, y mantener pulsado no abre menús del navegador ni selecciona texto.
- **Líneas rectas en todos los dibujos** (ventanas, armarios y planos): al terminar el trazo se mantiene el dedo o el ratón quieto un momento sin levantarlo, y el trazo se convierte en recta; hasta soltar, se puede mover el extremo.
- **Croquis: herramientas y zoom.** Las herramientas están en una columna a la izquierda del plano (en el móvil, solo iconos), junto con *Deshacer* y *Encajar*. Con **un dedo** se dibuja; con **dos dedos** se desplaza el plano y se hace zoom pellizcando, sin dibujar nada (si el primer dedo había empezado un trazo, se cancela). En el ordenador, el zoom va con la rueda del ratón y, con el plano ampliado, *Mover* sobre una zona vacía desplaza la vista. *Encajar* vuelve a mostrar la hoja entera.
- **Croquis y planos:** se dibuja a mano alzada con el dedo, eligiendo antes el tipo de línea. **Para hacer una línea recta**, al terminar el trazo se mantiene el dedo quieto un momento sin levantarlo: el trazo se convierte en recta y, hasta levantar el dedo, se puede mover el extremo para ajustarla.
  - **Tabique 10 cm**: línea negra fina.
  - **Muro 30 cm**: línea negra gruesa (el triple que el tabique).
  - **Mocheta**: rectángulo con aspa. Se coloca tocando el plano. Con *Mover / escalar* se arrastra, y desde la esquina roja se cambian **ancho y alto por separado**. También hay botones − / + de ancho y de alto.
  - **Armario**: línea azul.
  - **Puerta**: línea celeste.
  - **Ventana**: línea verde.
  - **Cota**: línea roja fina con trazos oblicuos en los extremos; casi horizontal o vertical se endereza sola. Al soltar se abre un recuadro para **escribir la medida a mano** (por ejemplo 3,45): la app reconoce las cifras y la coma y la escribe en limpio, en letra pequeña, sobre la cota. Si se equivoca, se toca el número o *Teclado* y se corrige; con cada corrección aprende la letra de quien usa esa tablet. Tocando una cota con la herramienta Cota se corrige o se elimina. Funciona sin conexión. Las cotas van también en el archivo de Revit (`cotas`, con la medida escrita y la dibujada) como referencia.
  - **Borrar trazo**: pasando el dedo por encima se elimina cualquier trazo o mocheta que no se necesite.

  *Deshacer* quita el último trazo. El PNG que se sube a Drive incluye la leyenda.
- **Escala y altura del plano:** en cada croquis se elige la escala (1 cuadro = 0,10 / 0,25 / 0,50 / 1,00 m) y la altura de los muros. La hoja muestra una barra de escala. Con ellas se calculan las medidas reales para Revit.
- **Vista previa Revit:** en Finalizar se ve el plano ya «limpio»: los trazos a mano se convierten en tramos rectos, se enderezan a horizontal/vertical y se unen en las esquinas.
