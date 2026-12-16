import { useRouter } from "expo-router";
import { useState } from "react";
import {
  FlatList,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { CreateTicketModal } from "../components/CreateTicketModal";
import { TicketCard } from "../components/TicketCard";
import { TicketDetailModal } from "../components/TicketDetailModal";
import { useApp } from "../context/AppContext";
import { filtrarTicketsPorRol } from "../services/ticketFlow";
import {
  CATEGORIAS_TICKET,
  CategoriaTicket,
  ESTADOS,
  EstadoTicket,
  IMPORTANCIAS,
  Importancia,
} from "../types/ticket";

const PESO_IMPORTANCIA: Record<Importancia, number> = {
  Crítica: 4,
  Alta: 3,
  Media: 2,
  Baja: 1,
};

const normalizarTexto = (texto: string) =>
  texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

type TipoFiltroDesplegable = "estado" | "prioridad" | "categoria";

export default function DashboardScreen() {
  const router = useRouter();
  const {
    usuarioActual,
    tickets,
    crearTicket,
    actualizarTicket,
    agregarComentario,
    theme,
    t,
  } = useApp();

  const [filtroEstado, setFiltroEstado] = useState<EstadoTicket | "Todos">(
    "Todos",
  );
  const [filtroCategoria, setFiltroCategoria] = useState<
    CategoriaTicket | "Todas"
  >("Todas");
  const [filtroImportancia, setFiltroImportancia] = useState<
    Importancia | "Todas"
  >("Todas");
  const [filtroAbierto, setFiltroAbierto] =
    useState<TipoFiltroDesplegable | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [ordenarPorUrgencia, setOrdenarPorUrgencia] = useState(false);

  const [modalCrearVisible, setModalCrearVisible] = useState(false);
  const [ticketSeleccionadoId, setTicketSeleccionadoId] = useState<
    string | null
  >(null);

  const ticketsVisibles = filtrarTicketsPorRol(tickets, usuarioActual);
  const ticketsSinPapelera = ticketsVisibles.filter(
    (ticket) => !ticket.eliminado,
  );
  const ticketSeleccionado =
    ticketsSinPapelera.find((tk) => tk.id === ticketSeleccionadoId) || null;
  const etiquetaPanel =
    usuarioActual?.rol === "Admin"
      ? t.panelAdministrador
      : usuarioActual?.rol === "Tecnico"
        ? t.panelTecnico
        : t.panelCliente;
  const contar = (coincide: (estado: EstadoTicket) => boolean) =>
    ticketsSinPapelera.filter((ticket) => coincide(ticket.estado)).length;
  const metricas =
    usuarioActual?.rol === "Admin"
      ? [
          { etiqueta: t.metricTotalGlobal, valor: ticketsSinPapelera.length },
          {
            etiqueta: t.metricSinAsignar,
            valor: ticketsSinPapelera.filter(
              (ticket) => ticket.tecnico === "Sin asignar",
            ).length,
          },
          { etiqueta: t.metricEnCurso, valor: contar((e) => e === "En curso") },
          { etiqueta: t.metricCerrados, valor: contar((e) => e === "Cerrado") },
        ]
      : usuarioActual?.rol === "Tecnico"
        ? [
            {
              etiqueta: t.metricTicketsAsignados,
              valor: ticketsSinPapelera.length,
            },
            {
              etiqueta: t.metricPendientesInicio,
              valor: contar((e) => e === "Abierto"),
            },
            { etiqueta: t.metricEnCurso, valor: contar((e) => e === "En curso") },
            { etiqueta: t.metricResueltos, valor: contar((e) => e === "Resuelto") },
          ]
        : [
            { etiqueta: t.metricMisTickets, valor: ticketsSinPapelera.length },
            { etiqueta: t.metricAbiertos, valor: contar((e) => e === "Abierto") },
            { etiqueta: t.metricEnCurso, valor: contar((e) => e === "En curso") },
            {
              etiqueta: t.metricResueltosCerrados,
              valor: contar((e) => e === "Resuelto" || e === "Cerrado"),
            },
          ];

  const etiquetasEstado: Record<EstadoTicket, string> = {
    Abierto: t.estadoAbierto,
    "En curso": t.estadoEnCurso,
    Resuelto: t.estadoResuelto,
    Cerrado: t.estadoCerrado,
  };
  const etiquetasCategoria: Record<CategoriaTicket, string> = {
    Hardware: t.categoriaHardware,
    Software: t.categoriaSoftware,
    Red: t.categoriaRed,
    Correo: t.categoriaCorreo,
    Otros: t.categoriaOtros,
  };
  const etiquetasImportancia: Record<Importancia, string> = {
    Baja: t.prioridadBaja,
    Media: t.prioridadMedia,
    Alta: t.prioridadAlta,
    Crítica: t.prioridadCritica,
  };
  const filtrosDesplegables: {
    id: TipoFiltroDesplegable;
    etiqueta: string;
    valor: string;
    activo: boolean;
  }[] = [
    {
      id: "estado",
      etiqueta: t.filtroEstado,
      valor:
        filtroEstado === "Todos" ? t.todos : etiquetasEstado[filtroEstado],
      activo: filtroEstado !== "Todos",
    },
    {
      id: "prioridad",
      etiqueta: t.filtroPrioridad,
      valor:
        filtroImportancia === "Todas"
          ? t.todasImportancias
          : etiquetasImportancia[filtroImportancia],
      activo: filtroImportancia !== "Todas",
    },
    {
      id: "categoria",
      etiqueta: t.filtroCategoria,
      valor:
        filtroCategoria === "Todas"
          ? t.todasCategorias
          : etiquetasCategoria[filtroCategoria],
      activo: filtroCategoria !== "Todas",
    },
  ];
  const busquedaNormalizada = normalizarTexto(busqueda.trim());

  const ticketsProcesados = ticketsSinPapelera
    .filter((tk) => filtroEstado === "Todos" || tk.estado === filtroEstado)
    .filter(
      (tk) =>
        filtroImportancia === "Todas" ||
        tk.importancia === filtroImportancia,
    )
    .filter(
      (tk) =>
        filtroCategoria === "Todas" ||
        (tk.categoria ?? "Otros") === filtroCategoria,
    )
    .filter((tk) => {
      if (!busquedaNormalizada) return true;
      return [tk.id, tk.titulo, tk.descripcion, tk.tecnico].some((campo) =>
        normalizarTexto(campo).includes(busquedaNormalizada),
      );
    })
    .sort((a, b) => {
      if (!ordenarPorUrgencia) return 0;
      return PESO_IMPORTANCIA[b.importancia] - PESO_IMPORTANCIA[a.importancia];
    });
  const hayFiltrosActivos =
    filtroEstado !== "Todos" ||
    filtroImportancia !== "Todas" ||
    filtroCategoria !== "Todas" ||
    busqueda.trim().length > 0 ||
    ordenarPorUrgencia;

  const limpiarFiltros = () => {
    setFiltroEstado("Todos");
    setFiltroImportancia("Todas");
    setFiltroCategoria("Todas");
    setFiltroAbierto(null);
    setBusqueda("");
    setOrdenarPorUrgencia(false);
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      {/* Cabecera */}
      <View
        style={[
          styles.header,
          { backgroundColor: theme.card, borderBottomColor: theme.border },
        ]}
      >
        <View>
          <Text style={[styles.headerTitle, { color: theme.text }]}>
            Houston Tickets
          </Text>
          <Text style={[styles.headerSubtitle, { color: theme.textMuted }]}>
            {t.hola}, {usuarioActual?.nombre}
          </Text>
          <Text
            style={[
              styles.roleBadge,
              { color: theme.accentText, backgroundColor: theme.accentSoft },
            ]}
          >
            {etiquetaPanel}
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.settingsBtn, { backgroundColor: theme.cardSecondary }]}
          onPress={() => router.push("/settings")}
        >
          <Text style={[styles.settingsText, { color: theme.textSecondary }]}>
            {t.ajustes}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Resumen de contadores */}
      <View style={styles.statsRow}>
        {metricas.map((metrica) => (
          <View
            key={metrica.etiqueta}
            style={[
              styles.statBox,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.statNumber, { color: theme.text }]}>
              {metrica.valor}
            </Text>
            <Text
              style={[styles.statLabel, { color: theme.textMuted }]}
              numberOfLines={2}
            >
              {metrica.etiqueta}
            </Text>
          </View>
        ))}
      </View>

      {/* Barra de búsqueda y ordenación */}
      <View style={styles.searchRow}>
        <TextInput
          style={[
            styles.searchInput,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
              color: theme.text,
            },
          ]}
          placeholder={t.buscarPlaceholder}
          placeholderTextColor={theme.textMuted}
          value={busqueda}
          onChangeText={setBusqueda}
        />
        <TouchableOpacity
          style={[
            styles.sortBtn,
            {
              backgroundColor: ordenarPorUrgencia
                ? theme.accentSoft
                : theme.card,
              borderColor: ordenarPorUrgencia ? theme.accent : theme.border,
            },
          ]}
          onPress={() => setOrdenarPorUrgencia(!ordenarPorUrgencia)}
        >
          <Text
            style={[
              styles.sortText,
              {
                color: ordenarPorUrgencia
                  ? theme.accentText
                  : theme.textSecondary,
              },
            ]}
          >
            {ordenarPorUrgencia ? t.urgencia : t.recientes}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.dropdownFilterRow}>
        {filtrosDesplegables.map((filtro) => {
          const expandido = filtroAbierto === filtro.id;
          const activo = filtro.activo || expandido;
          return (
            <TouchableOpacity
              key={filtro.id}
              accessibilityRole="button"
              accessibilityState={{ expanded: expandido }}
              style={[
                styles.dropdownFilterButton,
                {
                  backgroundColor: activo ? theme.accentSoft : theme.card,
                  borderColor: activo ? theme.accent : theme.border,
                },
              ]}
              onPress={() =>
                setFiltroAbierto(expandido ? null : filtro.id)
              }
            >
              <Text
                style={[
                  styles.dropdownFilterText,
                  { color: activo ? theme.accentText : theme.textSecondary },
                ]}
                numberOfLines={1}
              >
                {filtro.etiqueta}: {filtro.valor} ▾
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {filtroAbierto && (
        <View
          style={[
            styles.dropdownMenu,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <View style={styles.dropdownOptions}>
            {filtroAbierto === "estado" &&
              (["Todos", ...ESTADOS] as const).map((estado) => {
                const seleccionado = filtroEstado === estado;
                return (
                  <TouchableOpacity
                    key={estado}
                    accessibilityRole="button"
                    style={[
                      styles.dropdownOption,
                      {
                        backgroundColor: seleccionado
                          ? theme.primary
                          : theme.inputBg,
                        borderColor: seleccionado
                          ? theme.primary
                          : theme.border,
                      },
                    ]}
                    onPress={() => {
                      setFiltroEstado(estado);
                      setFiltroAbierto(null);
                    }}
                  >
                    <Text
                      style={[
                        styles.dropdownOptionText,
                        {
                          color: seleccionado
                            ? theme.primaryText
                            : theme.textSecondary,
                        },
                      ]}
                    >
                      {estado === "Todos" ? t.todos : etiquetasEstado[estado]}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            {filtroAbierto === "prioridad" &&
              (["Todas", ...IMPORTANCIAS] as const).map((importancia) => {
                const seleccionado = filtroImportancia === importancia;
                return (
                  <TouchableOpacity
                    key={importancia}
                    accessibilityRole="button"
                    style={[
                      styles.dropdownOption,
                      {
                        backgroundColor: seleccionado
                          ? theme.primary
                          : theme.inputBg,
                        borderColor: seleccionado
                          ? theme.primary
                          : theme.border,
                      },
                    ]}
                    onPress={() => {
                      setFiltroImportancia(importancia);
                      setFiltroAbierto(null);
                    }}
                  >
                    <Text
                      style={[
                        styles.dropdownOptionText,
                        {
                          color: seleccionado
                            ? theme.primaryText
                            : theme.textSecondary,
                        },
                      ]}
                    >
                      {importancia === "Todas"
                        ? t.todasImportancias
                        : etiquetasImportancia[importancia]}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            {filtroAbierto === "categoria" &&
              (["Todas", ...CATEGORIAS_TICKET] as const).map((categoria) => {
                const seleccionado = filtroCategoria === categoria;
                return (
                  <TouchableOpacity
                    key={categoria}
                    accessibilityRole="button"
                    style={[
                      styles.dropdownOption,
                      {
                        backgroundColor: seleccionado
                          ? theme.primary
                          : theme.inputBg,
                        borderColor: seleccionado
                          ? theme.primary
                          : theme.border,
                      },
                    ]}
                    onPress={() => {
                      setFiltroCategoria(categoria);
                      setFiltroAbierto(null);
                    }}
                  >
                    <Text
                      style={[
                        styles.dropdownOptionText,
                        {
                          color: seleccionado
                            ? theme.primaryText
                            : theme.textSecondary,
                        },
                      ]}
                    >
                      {categoria === "Todas"
                        ? t.todasCategorias
                        : etiquetasCategoria[categoria]}
                    </Text>
                  </TouchableOpacity>
                );
              })}
          </View>
        </View>
      )}

      {hayFiltrosActivos && (
        <View style={styles.clearFiltersRow}>
          <TouchableOpacity
            style={[
              styles.clearFiltersButton,
              { backgroundColor: theme.cardSecondary },
            ]}
            onPress={limpiarFiltros}
          >
            <Text
              style={[styles.clearFiltersText, { color: theme.accentText }]}
            >
              {t.limpiarFiltros}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Lista vertical */}
      <FlatList
        data={ticketsProcesados}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <Text style={[styles.emptyText, { color: theme.textMuted }]}>
            {t.sinIncidencias}
          </Text>
        }
        renderItem={({ item }) => (
          <TicketCard
            ticket={item}
            onPress={() => setTicketSeleccionadoId(item.id)}
          />
        )}
      />

      {/* Botón flotante */}
      <TouchableOpacity
        style={[styles.fab, { backgroundColor: theme.accent }]}
        onPress={() => setModalCrearVisible(true)}
      >
        <Text style={styles.fabText}>{t.nuevaIncidenciaBtn}</Text>
      </TouchableOpacity>

      {/* Modales */}
      <CreateTicketModal
        visible={modalCrearVisible}
        onClose={() => setModalCrearVisible(false)}
        onCreate={crearTicket}
      />

      <TicketDetailModal
        ticket={ticketSeleccionado}
        onClose={() => setTicketSeleccionadoId(null)}
        onUpdate={actualizarTicket}
        onAddComment={agregarComentario}
        onOpenTicket={setTicketSeleccionadoId}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 22, fontWeight: "800" },
  headerSubtitle: { fontSize: 13, marginTop: 2 },
  roleBadge: {
    alignSelf: "flex-start",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginTop: 6,
    fontSize: 11,
    fontWeight: "700",
  },
  settingsBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  settingsText: { fontSize: 13, fontWeight: "700" },
  statsRow: {
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingTop: 14,
    gap: 10,
  },
  statBox: {
    flex: 1,
    borderRadius: 14,
    padding: 12,
    alignItems: "center",
    borderWidth: 1,
  },
  statNumber: { fontSize: 20, fontWeight: "800" },
  statLabel: { fontSize: 12, marginTop: 2 },
  searchRow: {
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
  },
  sortBtn: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    justifyContent: "center",
  },
  sortText: { fontSize: 13, fontWeight: "700" },
  dropdownFilterRow: {
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 6,
  },
  dropdownFilterButton: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 10,
  },
  dropdownFilterText: { fontSize: 11, fontWeight: "700" },
  dropdownMenu: {
    marginHorizontal: 20,
    marginTop: 6,
    marginBottom: 2,
    padding: 8,
    borderWidth: 1,
    borderRadius: 12,
  },
  dropdownOptions: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  dropdownOption: {
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  dropdownOptionText: { fontSize: 12, fontWeight: "600" },
  clearFiltersRow: {
    alignItems: "flex-end",
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  clearFiltersButton: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  clearFiltersText: { fontSize: 12, fontWeight: "700" },
  listContent: { paddingHorizontal: 20, paddingBottom: 90 },
  emptyText: { textAlign: "center", marginTop: 40, fontSize: 15 },
  fab: {
    position: "absolute",
    bottom: 24,
    right: 20,
    left: 20,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
    shadowColor: "#2563EB",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  fabText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
});
