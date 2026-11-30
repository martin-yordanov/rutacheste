/** Errores compartidos entre módulos de servidor (almacén, autenticación, proxy). */

/** Faltan variables de entorno necesarias o están mal formadas. */
export class ErrorConfiguracion extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "ErrorConfiguracion";
  }
}
