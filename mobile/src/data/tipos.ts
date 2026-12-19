/** Lo que la app lee de tu base (los mismos datos que usa la web). */
export type TipoCuenta = 'efectivo' | 'virtual' | 'tarjeta';
export type Cuenta = {
  id: string; nombre: string; tipo: TipoCuenta; color: string; orden: number; borrada: boolean; dia_corte: number | null;
  saldo: number; saldo_inicial: number; corte_anterior: number; corte_actual: number; total_pagar: number; cuotas_futuras: number;
  corte_desde: string | null; corte_hasta: string | null;
  guarda_monedas: boolean; interes_tasa: number | null; dia_pago: number | null;
  interes_periodo?: string | null; interes_liquida?: string | null; interes_desde?: string | null;
};
export type Categoria = { id: string; nombre: string; tipo: 'gasto' | 'ingreso'; icono: string; orden: number | null; borrada_en: string | null };
export type Bolsillo = { id: string; cuenta: string; nombre: string; icono: string; orden: number; borrada: boolean; saldo: number; usos?: number };
export type Prestamo = {
  id: string; persona: string; monto: number; fecha: string; cuotas: number | null; cuota_valor: number | null;
  tasa_mensual: number | null; perdonado: number; movimiento_id?: string | null;
  persona_id?: string | null; nota?: string | null; cuenta?: string | null; created_at?: string;
};
export type PrestamoPago = {
  prestamo_id: string; monto: number; cuotas: number | null; movimiento_id?: string | null;
  id?: string; fecha?: string; cuenta?: string | null; created_at?: string;
};
export type PrestamoPersona = { id: string; nombre: string; orden: number | null; borrada_en: string | null };
export type Apariencia = { tema: string; app_nombre: string; usuario_nombre: string; logo: string | null; logo_v: string | null; edicion: 'personal' | 'business' };
export type Recordatorio = { id: string; titulo: string; ultimo: string };
export type MovMes = { total: number; ultimo: { nota: string | null; tipo: string; monto: number; categoria: string | null; cuenta: string; cuenta_origen: string | null } | null };

export type Datos = {
  cuentas: Cuenta[];
  categorias: Categoria[];
  bolsillos: Bolsillo[];
  billeteras: Record<string, Record<number, number>>;
  monederos: Record<string, Record<number, number>>;
  contarMonedas: boolean;
  prestamos: Prestamo[] | null;          // null = la base no tiene préstamos (COLBily 4)
  prestamoPagos: PrestamoPago[];
  prestamoPersonas: PrestamoPersona[];
  apariencia: Apariencia;
  recordatorios: Recordatorio[];
  mes: MovMes | null;
  version: number | null;
  /** colbily_info: cuántos movimientos hay y desde cuándo (para desbloquear el Excel) */
  info: { movimientos: number; primer: string | null };
  /** cuenta → cuándo se contaron sus billetes (ms); lo de antes ya no cuenta en la billetera */
  anclas: Record<string, number>;
  cargadoEn: number;
};
