import type { z } from "zod";
import type {
  esquemaConfig,
  esquemaDatos,
  esquemaEstadosTrayecto,
  esquemaEstadoPorDefecto,
  esquemaEstadoTrayecto,
  esquemaIdConductor,
  esquemaIdPasajero,
  esquemaNombreTrayecto,
  esquemaPersona,
  esquemaRegistroDia,
  esquemaTipoDia,
  esquemaTrayectos,
} from "@/lib/esquema";

/** Tipos del dominio, derivados de los esquemas zod para no duplicarlos. */

export type IdConductor = z.infer<typeof esquemaIdConductor>;
export type IdPasajero = z.infer<typeof esquemaIdPasajero>;
export type EstadoTrayecto = z.infer<typeof esquemaEstadoTrayecto>;
export type EstadoPorDefecto = z.infer<typeof esquemaEstadoPorDefecto>;
export type TipoDia = z.infer<typeof esquemaTipoDia>;
export type NombreTrayecto = z.infer<typeof esquemaNombreTrayecto>;
export type Persona = z.infer<typeof esquemaPersona>;
export type EstadosTrayecto = z.infer<typeof esquemaEstadosTrayecto>;
export type Trayectos = z.infer<typeof esquemaTrayectos>;
export type RegistroDia = z.infer<typeof esquemaRegistroDia>;
export type Config = z.infer<typeof esquemaConfig>;
export type Datos = z.infer<typeof esquemaDatos>;
