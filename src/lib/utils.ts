import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) { return twMerge(clsx(inputs)); }

export const formatMoney = (cents: number) => new Intl.NumberFormat("es-EC", {
  style: "currency", currency: "USD", minimumFractionDigits: 2,
}).format(cents / 100);

export const formatDate = (value: string | Date) => new Intl.DateTimeFormat("es-EC", {
  dateStyle: "medium", timeZone: "America/Guayaquil",
}).format(new Date(value));

export const formatDateOnly = (value: string | null) => value
  ? new Intl.DateTimeFormat("es-EC", { day:"2-digit", month:"short", year:"numeric", timeZone:"America/Guayaquil" }).format(new Date(`${value.slice(0,10)}T12:00:00-05:00`))
  : "Sin fecha";

export const todayEcuador = () => new Intl.DateTimeFormat("en-CA", { timeZone:"America/Guayaquil" }).format(new Date());

export const currentDateEcuador = () => new Intl.DateTimeFormat("es-EC", { weekday:"long", day:"numeric", month:"long", year:"numeric", timeZone:"America/Guayaquil" }).format(new Date());
