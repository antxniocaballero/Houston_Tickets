# Houston Tickets

Aplicación móvil multiplataforma de gestión de incidencias y soporte técnico desarrollada con **React Native**, **Expo** y **TypeScript**.

## Funcionalidades principales

- **Gestión integral de incidencias (CRUD):** Creación, filtrado por estado (_Nueva, En proceso, Terminada, Eliminada_), ordenación por prioridad (_Crítica → Baja_) y búsqueda en tiempo real.
- **Copiloto Técnico con IA (Google Gemini):**
  - Clasificación automática de prioridad y asignación de técnico recomendada al crear un ticket.
  - Generación de diagnóstico técnico y pasos de resolución dentro del detalle de cada incidencia.
- **Evidencia visual y bitácora:** Adjunto de fotografías desde cámara o galería (`expo-image-picker`) e hilo cronológico de comentarios técnicos por ticket.
- **Personalización e Internacionalización:** Soporte nativo para **Modo Claro / Modo Oscuro** y cambio dinámico de idioma (**Español**, **Inglés** y **Francés**).
- **Persistencia local:** Almacenamiento automático de cuentas, sesión, tickets y preferencias mediante `AsyncStorage`.

## Estructura del proyecto

```text
src/
├── app/                # Pantallas y enrutado (Expo Router)
│   ├── _layout.tsx     # Configuración de navegación y AppProvider
│   ├── index.tsx       # Inicio de sesión y registro
│   ├── dashboard.tsx   # Panel principal de incidencias
│   └── settings.tsx    # Perfil de cuenta, tema e idiomas
├── components/         # Modales y tarjetas reutilizables
├── constants/          # Paletas de tema (light/dark) y diccionarios i18n
├── context/            # Estado global y lógica de persistencia
├── services/           # Integración con la API de Google Gemini
└── types/              # Interfaces y modelos de datos TypeScript
```
