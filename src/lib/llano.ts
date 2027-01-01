/** En minúsculas y sin tildes, para entender lo que se escribe o se dicta. */
export const llano = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
