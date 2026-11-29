/*
 * Configuración de la app Arkidec · Toma de datos
 * ------------------------------------------------
 * Rellena estos valores antes de publicar la app (ver LEEME.md).
 * Mientras estén vacíos, la app funciona igual y guarda todo en el
 * dispositivo, pero no podrá subir a Google Drive.
 */
window.ARKIDEC_CONFIG = {
  // ID de cliente OAuth de Google (tipo "Aplicación web"),
  // termina en ".apps.googleusercontent.com"
  GOOGLE_CLIENT_ID: '',

  // ID de la carpeta de Drive donde se crearán las carpetas de cada obra.
  // Es la parte final de la URL de la carpeta:
  // https://drive.google.com/drive/folders/ESTE_ES_EL_ID
  DRIVE_PARENT_FOLDER_ID: '',

  // Nombre que se muestra en la app para esa carpeta (solo informativo)
  DRIVE_PARENT_NAME: 'Presupuestos',

  // Bandeja de Revit: ID de la carpeta de Drive donde la app deja los planos
  // para levantarlos en Revit. Esa carpeta se sincroniza en el ordenador de la
  // oficina con Google Drive para escritorio (ver revit/LEEME-REVIT.md).
  REVIT_INBOX_FOLDER_ID: '',

  // Permiso de Drive. "drive" permite escribir en carpetas ya existentes
  // (también en unidades compartidas). No cambiar salvo que sepas por qué.
  DRIVE_SCOPE: 'https://www.googleapis.com/auth/drive'
};
