import { useRouter } from "expo-router";
import { useState } from "react";
import {
  FlatList,
  SafeAreaView,
  ScrollView,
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
import { ESTADOS, EstadoTicket, Importancia } from "../types/ticket";

const PESO_IMPORTANCIA: Record<Importancia, number> = {
  Crítica: 4,
  Alta: 3,
  Media: 2,
  Baja: 1,
};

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
  const [busqueda, setBusqueda] = useState("");
  const [ordenarPorUrgencia, setOrdenarPorUrgencia] = useState(false);

  const [modalCrearVisible, setModalCrearVisible] = useState(false);
  const [ticketSeleccionadoId, setTicketSeleccionadoId] = useState<
    string | null
  >(null);

  const ticketSeleccionado =
    tickets.find((tk) => tk.id === ticketSeleccionadoId) || null;

  const ticketsProcesados = tickets
    .filter((tk) => {
      if (filtroEstado === "Todos") return tk.estado !== "Eliminada";
      return tk.estado === filtroEstado;
    })
    .filter((tk) => {
      if (!busqueda.trim()) return true;
      const q = busqueda.toLowerCase();
      return (
        tk.titulo.toLowerCase().includes(q) ||
        tk.descripcion.toLowerCase().includes(q) ||
        tk.tecnico.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (!ordenarPorUrgencia) return 0;
      return PESO_IMPORTANCIA[b.importancia] - PESO_IMPORTANCIA[a.importancia];
    });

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
        <View
          style={[
            styles.statBox,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.statNumber, { color: theme.text }]}>
            {tickets.filter((tk) => tk.estado === "Nueva").length}
          </Text>
          <Text style={[styles.statLabel, { color: theme.textMuted }]}>
            {t.nuevas}
          </Text>
        </View>
        <View
          style={[
            styles.statBox,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.statNumber, { color: theme.text }]}>
            {tickets.filter((tk) => tk.estado === "En proceso").length}
          </Text>
          <Text style={[styles.statLabel, { color: theme.textMuted }]}>
            {t.enProceso}
          </Text>
        </View>
        <View
          style={[
            styles.statBox,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.statNumber, { color: theme.text }]}>
            {tickets.filter((tk) => tk.estado === "Terminada").length}
          </Text>
          <Text style={[styles.statLabel, { color: theme.textMuted }]}>
            {t.terminadas}
          </Text>
        </View>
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

      {/* Filtros horizontales */}
      <View style={styles.filterWrapper}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {(["Todos", ...ESTADOS] as const).map((est) => {
            const activo = filtroEstado === est;
            return (
              <TouchableOpacity
                key={est}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: activo ? theme.primary : theme.card,
                    borderColor: activo ? theme.primary : theme.border,
                  },
                ]}
                onPress={() => setFiltroEstado(est)}
              >
                <Text
                  style={[
                    styles.filterText,
                    { color: activo ? theme.primaryText : theme.textSecondary },
                  ]}
                >
                  {est === "Todos" ? t.todos : est}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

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
  filterWrapper: { paddingVertical: 12, paddingLeft: 20 },
  filterChip: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
  },
  filterText: { fontSize: 13, fontWeight: "600" },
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
