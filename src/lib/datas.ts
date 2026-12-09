// Datas e horas sempre na hora de Lisboa (CLAUDE.md).
export const FUSO = "Europe/Lisbon"

/** Data de hoje em Lisboa, "aaaa-mm-dd". */
export function hojeISO(agora = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSO }).format(agora)
}

/** "aaaa-mm-dd" -> "dd/mm/aaaa" */
export function formatarData(dataISO: string) {
  const [a, m, d] = dataISO.split("-")
  return `${d}/${m}/${a}`
}

/** "quinta, 10 de dezembro" */
export function dataPorExtenso(dataISO: string) {
  return new Intl.DateTimeFormat("pt-PT", {
    weekday: "long", day: "numeric", month: "long", timeZone: "UTC",
  }).format(new Date(dataISO + "T12:00:00Z"))
}

/** 1 = segunda … 7 = domingo (como isodow no Postgres). */
export function diaSemana(dataISO: string) {
  return new Date(dataISO + "T12:00:00Z").getUTCDay() || 7
}

export function somarDias(dataISO: string, dias: number) {
  const d = new Date(dataISO + "T12:00:00Z")
  d.setUTCDate(d.getUTCDate() + dias)
  return d.toISOString().slice(0, 10)
}

export function somarMeses(dataISO: string, meses: number) {
  const d = new Date(dataISO + "T12:00:00Z")
  d.setUTCMonth(d.getUTCMonth() + meses)
  return d.toISOString().slice(0, 10)
}

/** "13:05" ou "13:05:00" -> minutos desde a meia-noite. */
export function paraMinutos(hora: string) {
  const [h, m] = hora.split(":").map(Number)
  return h * 60 + m
}

/** minutos -> "13:05" */
export function paraHora(minutos: number) {
  const h = Math.floor(minutos / 60) % 24
  const m = Math.round(minutos % 60)
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`
}

/** Hora de Lisboa ("13:05") de um instante. */
export function horaLisboa(instante: string | Date) {
  return new Intl.DateTimeFormat("pt-PT", {
    timeZone: FUSO, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(new Date(instante))
}

/** Minutos desde a meia-noite, agora, em Lisboa. */
export function minutosAgora() {
  return paraMinutos(horaLisboa(new Date()))
}

/** Data + hora de Lisboa -> instante (Date), respeitando a hora de verão. */
export function instanteLisboa(dataISO: string, hora: string) {
  const [a, mes, d] = dataISO.split("-").map(Number)
  const [h, mi] = hora.split(":").map(Number)
  const comoUTC = Date.UTC(a, mes - 1, d, h, mi)
  // Diferença entre a hora de Lisboa e UTC nesse momento
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: FUSO, hourCycle: "h23",
    year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric",
  }).formatToParts(new Date(comoUTC))
  const v = (t: string) => Number(partes.find((p) => p.type === t)!.value)
  const lisboa = Date.UTC(v("year"), v("month") - 1, v("day"), v("hour"), v("minute"))
  return new Date(comoUTC - (lisboa - comoUTC))
}

/** Intervalo do Postgres ("00:45:00", "01:02:03.5", "1 day 02:00:00") -> minutos. */
export function intervaloEmMinutos(intervalo: string | null | undefined) {
  if (!intervalo) return 0
  let total = 0
  const dias = intervalo.match(/(-?\d+) days?/)
  if (dias) total += Number(dias[1]) * 1440
  const hms = intervalo.match(/(-?\d+):(\d+):(\d+(?:\.\d+)?)/)
  if (hms) total += Number(hms[1]) * 60 + Number(hms[2]) + Number(hms[3]) / 60
  return Math.round(total)
}
