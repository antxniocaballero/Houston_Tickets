import { Importancia, TECNICOS_DISPONIBLES } from "../types/ticket";

const API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY;
const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${API_KEY}`;

export interface SugerenciaCreacion {
  importancia: Importancia;
  tecnico: string;
}

export async function sugerirClasificacionIA(
  titulo: string,
  descripcion: string,
): Promise<SugerenciaCreacion> {
  if (!API_KEY || API_KEY === "TU_CLAVE_AQUI") {
    // Respaldo inteligente local si no hay API Key configurada
    const texto = `${titulo} ${descripcion}`.toLowerCase();
    const importancia: Importancia =
      texto.includes("servidor") ||
      texto.includes("caída") ||
      texto.includes("urgente")
        ? "Crítica"
        : texto.includes("error") || texto.includes("red")
          ? "Alta"
          : "Media";
    return { importancia, tecnico: TECNICOS_DISPONIBLES[1] };
  }

  const prompt = `Analiza esta incidencia técnica y clasifícala.
Título: ${titulo}
Descripción: ${descripcion}
Técnicos disponibles: ${TECNICOS_DISPONIBLES.filter((t) => t !== "Sin asignar").join(", ")}

Responde ÚNICAMENTE con un objeto JSON válido con esta estructura exacta:
{"importancia": "Baja" | "Media" | "Alta" | "Crítica", "tecnico": "nombre exacto de uno de los técnicos disponibles"}`;

  const response = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json" },
    }),
  });

  const data = await response.json();
  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  return JSON.parse(rawText) as SugerenciaCreacion;
}

export async function analizarIncidenciaIA(
  titulo: string,
  descripcion: string,
  importancia: string,
): Promise<string> {
  if (!API_KEY || API_KEY === "TU_CLAVE_AQUI") {
    return `• Causa probable: Fallo de configuración o servicio detenido relacionado con "${titulo}".\n• Paso 1: Verificar logs del sistema y conectividad de red.\n• Paso 2: Reiniciar el servicio afectado en entorno controlado.\n• Paso 3: Confirmar operatividad con el usuario.`;
  }

  const prompt = `Eres un ingeniero senior de soporte técnico. Analiza esta incidencia y da un diagnóstico breve (máximo 4 puntos concretos y accionables) para el técnico asignado.
Incidencia: ${titulo}
Prioridad: ${importancia}
Descripción: ${descripcion}`;

  const response = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
    }),
  });

  const data = await response.json();
  return (
    data.candidates?.[0]?.content?.parts?.[0]?.text ||
    "No se pudo generar el diagnóstico en este momento."
  );
}
