"use client";

import { useMemo, useOptimistic, useState, useTransition } from "react";

import { borrarRegistroDia, guardarDia, marcarRangoSinClase, precargarFestivos } from "@/app/_acciones/dias";
import { ListaAvisos, useAvisos } from "@/components/Avisos";
import { CalendarioMes } from "@/components/CalendarioMes";
import { HerramientasMes } from "@/components/HerramientasMes";
import { type EdicionDia, PanelDia, registroDesdeEdicion } from "@/components/PanelDia";
import { ResumenMes } from "@/components/ResumenMes";
import { aplicarCambioLocal, type CambioLocal } from "@/lib/calendario";
import { laborablesEntre, partesMes } from "@/lib/fechas";
import type { Festivo } from "@/lib/festivos";
import { fechaCorta } from "@/lib/formato";
import type { ResultadoAccion } from "@/lib/resultadoAccion";
import type { Datos, IdConductor } from "@/lib/tipos";

interface Props {
  mes: string;
  hoy: string;
  usuario: IdConductor;
  /** Registros del mes + días de otros meses que afectan al saldo (ver datosParaCliente). */
  datos: Datos;
  /** Festivos oficiales del mes en días laborables (calculados en el servidor). */
  festivos: Festivo[];
}

const ERROR_CONEXION = "No se ha podido conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo.";

/** Pantalla principal del mes: calendario, panel del día, herramientas y resumen. */
export function VistaMes({ mes, hoy, usuario, datos, festivos }: Props) {
  // Mientras una acción está en curso se muestra el cambio al momento; al terminar, React vuelve a los
  // datos del servidor (refrescados por la acción) o, si ha fallado, a los anteriores: se deshace solo.
  const [diasOptimistas, aplicarOptimista] = useOptimistic(datos.dias, aplicarCambioLocal);
  const datosVista = useMemo(() => ({ ...datos, dias: diasOptimistas }), [datos, diasOptimistas]);

  const [ocupado, iniciarTransicion] = useTransition();
  const { avisos, avisar, quitar } = useAvisos();
  const [fechaAbierta, setFechaAbierta] = useState<string | null>(null);
  const [errorPanel, setErrorPanel] = useState<string | null>(null);
  const [resaltarSinRevisar, setResaltarSinRevisar] = useState(false);
  const cerrado = datos.mesesCerrados.includes(mes);

  /** Ejecuta una Server Action con cambio optimista. Devuelve el resultado al terminar. */
  function ejecutar<T extends object>(cambio: CambioLocal, accion: () => Promise<ResultadoAccion<T>>) {
    return new Promise<ResultadoAccion<T>>((resolver) => {
      iniciarTransicion(async () => {
        aplicarOptimista(cambio);
        try {
          resolver(await accion());
        } catch {
          resolver({ ok: false, error: ERROR_CONEXION });
        }
      });
    });
  }

  async function guardar(fecha: string, edicion: EdicionDia) {
    setErrorPanel(null);
    const registro = registroDesdeEdicion(edicion, usuario, new Date().toISOString());
    const r = await ejecutar({ tipo: "guardar", fecha, registro }, () =>
      guardarDia(fecha, {
        tipo: edicion.tipo,
        motivo: registro.motivo,
        conductorReal: edicion.conductorReal,
        trayectos: edicion.trayectos,
      }),
    );
    if (r.ok) {
      setFechaAbierta(null);
      avisar("exito", `Guardado el ${fechaCorta(fecha)}.`);
    } else {
      setErrorPanel(r.error);
      avisar("error", r.error);
    }
  }

  async function restablecer(fecha: string) {
    setErrorPanel(null);
    const r = await ejecutar({ tipo: "borrar", fecha }, () => borrarRegistroDia(fecha));
    if (r.ok) {
      setFechaAbierta(null);
      avisar("exito", `Restablecido el ${fechaCorta(fecha)}.`);
    } else {
      setErrorPanel(r.error);
      avisar("error", r.error);
    }
  }

  async function precargar(pendientes: Festivo[]) {
    const { año, mes: numeroMes } = partesMes(mes);
    const r = await ejecutar(
      {
        tipo: "sinClase",
        dias: pendientes.map((f) => ({ fecha: f.fecha, motivo: f.nombre })),
        soloSinRegistro: true,
        registradoPor: usuario,
        actualizado: new Date().toISOString(),
      },
      () => precargarFestivos(año, numeroMes),
    );
    if (!r.ok) {
      avisar("error", r.error);
      return false;
    }
    const lista = (fs: Festivo[]) => fs.map((f) => `${fechaCorta(f.fecha)} (${f.nombre})`).join(", ");
    const partes = [
      r.marcados.length ? `Marcados: ${lista(r.marcados)}.` : "No había festivos que marcar.",
      r.saltados.length ? `Saltados por tener registro: ${lista(r.saltados)}.` : "",
    ];
    avisar("exito", partes.filter(Boolean).join(" "));
    return true;
  }

  async function marcarPeriodo(desde: string, hasta: string, motivo: string) {
    const r = await ejecutar(
      {
        tipo: "sinClase",
        dias: laborablesEntre(desde, hasta).map((fecha) => ({ fecha, motivo })),
        soloSinRegistro: false,
        registradoPor: usuario,
        actualizado: new Date().toISOString(),
      },
      () => marcarRangoSinClase(desde, hasta, motivo),
    );
    if (!r.ok) {
      avisar("error", r.error);
      return false;
    }
    avisar("exito", `${r.dias.length} ${r.dias.length === 1 ? "día marcado" : "días marcados"} como «${motivo}».`);
    return true;
  }

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-6">
      <section aria-label="Calendario" className="min-w-0">
        {cerrado && (
          <p role="status" className="mb-3 rounded-lg bg-zinc-200 px-4 py-2 text-sm font-medium dark:bg-zinc-800">
            🔒 Mes cerrado — solo lectura
          </p>
        )}
        <div className="mb-2 flex justify-end">
          <HerramientasMes
            mes={mes}
            datos={datosVista}
            festivos={festivos}
            deshabilitado={cerrado}
            ocupado={ocupado}
            onPrecargarFestivos={precargar}
            onMarcarPeriodo={marcarPeriodo}
          />
        </div>
        <CalendarioMes
          mes={mes}
          hoy={hoy}
          datos={datosVista}
          resaltarSinRevisar={resaltarSinRevisar}
          onAbrirDia={(fecha) => {
            setErrorPanel(null);
            setFechaAbierta(fecha);
          }}
        />
      </section>

      <aside className="mt-8 lg:sticky lg:top-4 lg:mt-0">
        <ResumenMes
          mes={mes}
          hoy={hoy}
          datos={datosVista}
          resaltandoSinRevisar={resaltarSinRevisar}
          onAlternarSinRevisar={() => setResaltarSinRevisar((v) => !v)}
        />
      </aside>

      {fechaAbierta && (
        <PanelDia
          key={fechaAbierta}
          fecha={fechaAbierta}
          datos={datosVista}
          usuario={usuario}
          cerrado={cerrado}
          guardando={ocupado}
          error={errorPanel}
          onGuardar={(edicion) => guardar(fechaAbierta, edicion)}
          onRestablecer={() => restablecer(fechaAbierta)}
          onCerrar={() => setFechaAbierta(null)}
        />
      )}

      <ListaAvisos avisos={avisos} onQuitar={quitar} />
    </div>
  );
}
