/** 0 = llano o bajada; 1–5 = de suave a muy duro. */
export const nivel = (p: number) => (p < 2 ? 0 : p < 4 ? 1 : p < 6 ? 2 : p < 8 ? 3 : p < 10 ? 4 : 5);
export const LEYENDA = ['', '2–4 %', '4–6 %', '6–8 %', '8–10 %', '+10 %'];
