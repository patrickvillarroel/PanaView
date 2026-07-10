import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import lugaresService from '../../services/lugaresService';
import negociosService from '../../services/negociosService';
import favoritosService from '../../services/favoritosService';
import authService from '../../services/authService';
import { useAuth } from '../../context/AuthContext';
import { useIdioma } from '../../context/LanguageContext';
import { interpolar } from '../../constants/i18n';
import { Lugar, Negocio } from '../../types';
import { COLORES, BASE_URL } from '../../constants/config';

const RADIO = 2000;

// ─── Helpers ────────────────────────────────────────────────────────────────

function distanciaTexto(metros?: number) {
  if (metros == null) return null;
  return metros >= 1000
    ? `${(metros / 1000).toFixed(1)} km`
    : `${Math.round(metros)} m`;
}

function imagenPortada(lugar: Lugar): string | null {
  if (!lugar.imagenes?.length) return null;
  const portada = lugar.imagenes.find((i) => i.es_portada) ?? lugar.imagenes[0];
  if (!portada?.url) return null;
  return portada.url.startsWith('http') ? portada.url : `${BASE_URL}${portada.url}`;
}

const GRADIENTES: [string, string][] = [
  ['#E8A838', '#C97B1A'],
  ['#2196F3', '#1565C0'],
  ['#4CAF50', '#2E7D32'],
  ['#9C27B0', '#6A1B9A'],
  ['#FF5722', '#BF360C'],
];

// ─── Animaciones reutilizables ────────────────────────────────────────────────

// Entrada escalonada para las tarjetas: cada una aparece un poco después que
// la anterior, como si se acomodaran en fila (tope de 8 para no alargar la
// espera en listas largas).
function TarjetaAnimada({ indice, children }: { indice: number; children: React.ReactNode }) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: 1,
      duration: 380,
      delay: Math.min(indice, 8) * 55,
      useNativeDriver: true,
    }).start();
  }, [anim, indice]);

  return (
    <Animated.View
      style={{
        opacity: anim,
        transform: [
          { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

// Chip de filtro con un pequeño "squeeze" táctil al presionar.
function ChipFiltro({ label, activo, onPress }: { label: string; activo: boolean; onPress: () => void }) {
  const escala = useRef(new Animated.Value(1)).current;

  const alPresionar = () => {
    Animated.spring(escala, { toValue: 0.9, useNativeDriver: true, speed: 50, bounciness: 4 }).start();
  };
  const alSoltar = () => {
    Animated.spring(escala, { toValue: 1, useNativeDriver: true, speed: 30, bounciness: 9 }).start();
  };

  return (
    <Animated.View style={{ transform: [{ scale: escala }] }}>
      <TouchableOpacity
        style={[styles.chip, activo && styles.chipActivo]}
        onPress={onPress}
        onPressIn={alPresionar}
        onPressOut={alSoltar}
        activeOpacity={0.85}
      >
        <Text style={[styles.chipTexto, activo && styles.chipTextoActivo]}>{label}</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

// ─── Componente de tarjeta ───────────────────────────────────────────────────

interface TarjetaLugarProps {
  lugar: Lugar;
  indice: number;
  esFavorito: boolean;
  onDetalles: (id: string) => void;
  onRuta: (lat: number, lng: number) => void;
  onToggleFavorito: (id: string) => void;
}

function TarjetaLugar({ lugar, indice, esFavorito, onDetalles, onRuta, onToggleFavorito }: TarjetaLugarProps) {
  const { t } = useIdioma();
  const img = imagenPortada(lugar);
  const dist = distanciaTexto(lugar.distancia_metros);
  const gradiente = GRADIENTES[indice % GRADIENTES.length];
  const escalaCorazon = useRef(new Animated.Value(1)).current;

  const alPresionarGuardar = () => {
    Animated.sequence([
      Animated.spring(escalaCorazon, { toValue: 1.4, useNativeDriver: true, speed: 60, bounciness: 14 }),
      Animated.spring(escalaCorazon, { toValue: 1, useNativeDriver: true, speed: 20, bounciness: 8 }),
    ]).start();
    onToggleFavorito(lugar.id);
  };

  return (
    <View style={styles.tarjeta}>
      {/* Imagen */}
      <View style={styles.tarjetaImagenWrap}>
        {img ? (
          <Image source={{ uri: img }} style={styles.tarjetaImagen} resizeMode="cover" />
        ) : (
          <LinearGradient colors={gradiente} style={styles.tarjetaImagen} />
        )}

        {/* Distancia */}
        {dist && (
          <View style={styles.badgeDistancia}>
            <Ionicons name="navigate-outline" size={10} color="#fff" />
            <Text style={styles.badgeDistanciaTexto}>{dist}</Text>
          </View>
        )}

        {/* Guardar */}
        <TouchableOpacity style={styles.btnGuardar} onPress={alPresionarGuardar}>
          <Animated.View style={{ transform: [{ scale: escalaCorazon }] }}>
            <Ionicons
              name={esFavorito ? 'heart' : 'heart-outline'}
              size={16}
              color={esFavorito ? '#EF4444' : '#fff'}
            />
          </Animated.View>
        </TouchableOpacity>
      </View>

      {/* Info */}
      <View style={styles.tarjetaInfo}>
        <Text style={styles.tarjetaNombre} numberOfLines={1}>
          {lugar.nombre}
        </Text>
        <Text style={styles.tarjetaCategoria} numberOfLines={1}>
          {lugar.categoria?.nombre ?? t.explorar.turismo}
        </Text>
        <Text style={styles.tarjetaDesc} numberOfLines={2}>
          {lugar.descripcion}
        </Text>

        {/* Acciones */}
        <View style={styles.tarjetaAcciones}>
          <TouchableOpacity
            style={styles.btnDetalles}
            onPress={() => onDetalles(lugar.id)}
            activeOpacity={0.75}
          >
            <Text style={styles.btnDetallesTexto}>{t.explorar.detalles}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.btnRuta}
            onPress={() => onRuta(Number(lugar.latitud), Number(lugar.longitud))}
            activeOpacity={0.75}
          >
            <Ionicons name="navigate" size={14} color="#fff" />
            <Text style={styles.btnRutaTexto}>{t.explorar.ruta}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

function imagenNegocio(negocio: Negocio): string | null {
  if (!negocio.imagenes?.length) return null;
  const portada = negocio.imagenes.find((i) => i.es_portada) ?? negocio.imagenes[0];
  if (!portada?.url) return null;
  return portada.url.startsWith('http') ? portada.url : `${BASE_URL}${portada.url}`;
}

interface TarjetaNegocioProps {
  negocio: Negocio;
  indice: number;
  onVer: (id: string) => void;
  onRuta: (lat: number, lng: number) => void;
}

function TarjetaNegocio({ negocio, indice, onVer, onRuta }: TarjetaNegocioProps) {
  const { t } = useIdioma();
  const img = imagenNegocio(negocio);
  const dist = distanciaTexto(negocio.distancia_metros);
  const gradiente = GRADIENTES[indice % GRADIENTES.length];

  return (
    <View style={styles.tarjeta}>
      <View style={styles.tarjetaImagenWrap}>
        {img ? (
          <Image source={{ uri: img }} style={styles.tarjetaImagen} resizeMode="cover" />
        ) : (
          <LinearGradient colors={gradiente} style={styles.tarjetaImagen} />
        )}
        {dist && (
          <View style={styles.badgeDistancia}>
            <Ionicons name="navigate-outline" size={10} color="#fff" />
            <Text style={styles.badgeDistanciaTexto}>{dist}</Text>
          </View>
        )}
        <View style={styles.badgeNegocio}>
          <Ionicons name="storefront-outline" size={11} color="#fff" />
          <Text style={styles.badgeNegocioTexto}>{t.explorar.negocioBadge}</Text>
        </View>
      </View>
      <View style={styles.tarjetaInfo}>
        <Text style={styles.tarjetaNombre} numberOfLines={1}>{negocio.nombre}</Text>
        <Text style={styles.tarjetaCategoria} numberOfLines={1}>{negocio.categoria?.nombre ?? t.explorar.negocioLocal}</Text>
        {(negocio.calificacion_promedio ?? 0) > 0 && (
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={12} color="#F59E0B" />
            <Text style={styles.ratingTexto}>{negocio.calificacion_promedio!.toFixed(1)}</Text>
            <Text style={styles.ratingTotal}>({negocio.total_resenas ?? 0})</Text>
          </View>
        )}
        <View style={styles.tarjetaAcciones}>
          <TouchableOpacity style={styles.btnDetalles} onPress={() => onVer(negocio.id)} activeOpacity={0.75}>
            <Text style={styles.btnDetallesTexto}>{t.explorar.verNegocio}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.btnRuta}
            onPress={() => onRuta(Number(negocio.latitud), Number(negocio.longitud))}
            activeOpacity={0.75}
          >
            <Ionicons name="navigate" size={14} color="#fff" />
            <Text style={styles.btnRutaTexto}>{t.explorar.ruta}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

// ─── Pantalla principal ──────────────────────────────────────────────────────

export default function ExplorarScreen() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const { t } = useIdioma();
  const [lugares, setLugares] = useState<Lugar[]>([]);
  // Set completo (sin filtrar por categoría) del último fetch por cercanía —
  // se usa solo para derivar los chips de categoría disponibles.
  const [lugaresBase, setLugaresBase] = useState<Lugar[]>([]);
  const [negocios, setNegocios] = useState<Negocio[]>([]);
  const [cargando, setCargando] = useState(true);
  const [cargandoCategoria, setCargandoCategoria] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sinPermiso, setSinPermiso] = useState(false);
  const [filtro, setFiltro] = useState<'todos' | 'lugares' | 'negocios'>('todos');
  const [categoriaActiva, setCategoriaActiva] = useState('Todos');
  const [favoritosIds, setFavoritosIds] = useState<Set<string>>(new Set());
  const coordsRef = useRef<{ lat: number; lng: number } | null>(null);

  const cargarLugares = useCallback(async (lat: number, lng: number) => {
    setCargando(true);
    setError(null);
    setFiltro('todos');
    setCategoriaActiva('Todos');
    try {
      const [lugaresData, negociosData] = await Promise.all([
        lugaresService.getLugaresCercanos(lat, lng, RADIO),
        negociosService.getNegociosCercanos(lat, lng, RADIO),
      ]);
      setLugaresBase(lugaresData);
      setLugares(lugaresData);
      setNegocios(negociosData);
    } catch {
      setError(t.explorar.errorCargar);
    } finally {
      setCargando(false);
    }
  }, [t]);

  // Filtrado server-side: al elegir una categoría real (Naturaleza, Historia y
  // Cultura, etc.) se vuelve a consultar el backend con categoria_id en vez de
  // filtrar en memoria el set ya cargado.
  const seleccionarCategoria = useCallback(async (cat: string) => {
    setCategoriaActiva(cat);

    if (cat === 'Todos') {
      setLugares(lugaresBase);
      return;
    }

    const coords = coordsRef.current;
    if (!coords) return;

    const categoriaId = lugaresBase.find((l) => l.categoria?.nombre === cat)?.categoria?.id;
    setCargandoCategoria(true);
    try {
      const filtrados = await lugaresService.getLugaresCercanos(coords.lat, coords.lng, RADIO, categoriaId);
      setLugares(filtrados);
    } catch {
      setError(t.explorar.errorCargar);
    } finally {
      setCargandoCategoria(false);
    }
  }, [lugaresBase, t]);

  const iniciarUbicacion = useCallback(async () => {
    setSinPermiso(false);
    setCargando(true);
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== Location.PermissionStatus.GRANTED) {
      setSinPermiso(true);
      setCargando(false);
      return;
    }
    const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    const { latitude: lat, longitude: lng } = loc.coords;
    coordsRef.current = { lat, lng };
    await cargarLugares(lat, lng);
  }, [cargarLugares]);

  useEffect(() => {
    iniciarUbicacion();
  }, [iniciarUbicacion]);

  useEffect(() => {
    if (!isAuthenticated) {
      setFavoritosIds(new Set());
      return;
    }
    void authService.getMe()
      .then((perfil) => setFavoritosIds(new Set(perfil.favoritos?.map((f) => f.id) ?? [])))
      .catch(() => {});
  }, [isAuthenticated]);

  const handleToggleFavorito = useCallback(async (lugarId: string) => {
    if (!isAuthenticated) {
      Alert.alert(t.comun.inicioSesionRequerido, t.explorar.inicioSesionGuardar);
      return;
    }
    try {
      const esFav = await favoritosService.toggleFavorito(lugarId);
      setFavoritosIds((prev) => {
        const next = new Set(prev);
        if (esFav) next.add(lugarId);
        else next.delete(lugarId);
        return next;
      });
    } catch {
      Alert.alert(t.comun.error, t.explorar.errorFavorito);
    }
  }, [isAuthenticated, t]);

  // Filtro general por tipo: Todos / Lugares / Negocios.
  const filtros: { clave: 'todos' | 'lugares' | 'negocios'; label: string }[] = [
    { clave: 'todos', label: t.explorar.todos },
    { clave: 'lugares', label: t.explorar.filtroLugares },
    { clave: 'negocios', label: t.explorar.filtroNegocios },
  ];

  // Categorías reales (Naturaleza, Historia y Cultura, etc.) derivadas del set
  // completo — el filtrado en sí ya viene resuelto por el backend en `lugares`.
  const categorias = ['Todos', ...Array.from(
    new Set(lugaresBase.map((l) => l.categoria?.nombre).filter(Boolean))
  )] as string[];

  const lugaresFiltrados = filtro === 'negocios' ? [] : lugares;
  const negociosFiltrados = filtro === 'lugares' ? [] : negocios;
  const mostrarChipsCategoria = filtro !== 'negocios' && categorias.length > 1;

  const abrirRuta = (lat: number, lng: number) => {
    const url = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=walking`;
    Linking.openURL(url);
  };

  const abrirDetalles = (id: string) => {
    router.push(`/lugar/${id}`);
  };

  const abrirNegocio = (id: string) => {
    router.push(`/negocio/detalleNegocio?id=${id}`);
  };

  const hayResultados = lugaresFiltrados.length > 0 || negociosFiltrados.length > 0;

  return (
    <View style={styles.contenedor}>
      {/* ── Header ──────────────────────────────────────────────── */}
      <View style={styles.header}>
        <Text style={styles.headerTitulo}>{t.explorar.titulo}</Text>
        <Text style={styles.headerSubtitulo}>
          {t.explorar.subtitulo}
        </Text>
      </View>

      {/* ── Chips de filtro por tipo (Todos / Lugares / Negocios) ── */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsScroll}
        style={styles.chipsRow}
        alwaysBounceVertical={false}
      >
        {filtros.map((f) => (
          <ChipFiltro
            key={f.clave}
            label={f.label}
            activo={f.clave === filtro}
            onPress={() => setFiltro(f.clave)}
          />
        ))}
      </ScrollView>

      {/* ── Chips de categoría real (Naturaleza, Historia y Cultura, etc.) ── */}
      {mostrarChipsCategoria && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
          style={styles.chipsRowCategoria}
          alwaysBounceVertical={false}
        >
          {categorias.map((cat) => (
            <ChipFiltro
              key={cat}
              label={cat === 'Todos' ? t.explorar.todos : cat}
              activo={cat === categoriaActiva}
              onPress={() => seleccionarCategoria(cat)}
            />
          ))}
        </ScrollView>
      )}

      {/* ── Lista ───────────────────────────────────────────────── */}
      {cargando || cargandoCategoria ? (
        <View style={styles.centrado}>
          <ActivityIndicator size="large" color={COLORES.primario} />
          <Text style={styles.cargandoTexto}>{t.explorar.buscando}</Text>
        </View>
      ) : sinPermiso ? (
        <View style={styles.centrado}>
          <Ionicons name="location-outline" size={56} color={COLORES.textoBorrado} />
          <Text style={styles.vacioTitulo}>{t.explorar.ubicacionNecesaria}</Text>
          <Text style={styles.vacioSubtitulo}>
            {t.explorar.ubicacionNecesariaDesc}
          </Text>
          <TouchableOpacity style={styles.btnReintentar} onPress={iniciarUbicacion}>
            <Text style={styles.btnReintentarTexto}>{t.explorar.permitirUbicacion}</Text>
          </TouchableOpacity>
        </View>
      ) : error ? (
        <View style={styles.centrado}>
          <Ionicons name="alert-circle-outline" size={48} color={COLORES.textoBorrado} />
          <Text style={styles.errorTexto}>{error}</Text>
          <TouchableOpacity
            style={styles.btnReintentar}
            onPress={() => coordsRef.current
              ? cargarLugares(coordsRef.current.lat, coordsRef.current.lng)
              : iniciarUbicacion()
            }
          >
            <Text style={styles.btnReintentarTexto}>{t.comun.reintentar}</Text>
          </TouchableOpacity>
        </View>
      ) : !hayResultados ? (
        <View style={styles.centrado}>
          <Ionicons name="location-outline" size={56} color={COLORES.acento} />
          <Text style={styles.vacioTitulo}>{t.explorar.sinResultados}</Text>
          <Text style={styles.vacioSubtitulo}>{interpolar(t.explorar.sinResultadosRadio, { radio: RADIO / 1000 })}</Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.lista}
        >
          {lugaresFiltrados.length > 0 && (
            <>
              <Text style={styles.seccionLabel}>{t.explorar.lugaresTuristicos}</Text>
              {lugaresFiltrados.map((item, index) => (
                <TarjetaAnimada key={item.id} indice={index}>
                  <TarjetaLugar
                    lugar={item}
                    indice={index}
                    esFavorito={favoritosIds.has(item.id)}
                    onDetalles={abrirDetalles}
                    onRuta={abrirRuta}
                    onToggleFavorito={handleToggleFavorito}
                  />
                </TarjetaAnimada>
              ))}
            </>
          )}

          {negociosFiltrados.length > 0 && (
            <>
              <Text style={styles.seccionLabel}>{t.explorar.negociosCercanos}</Text>
              {negociosFiltrados.map((item, index) => (
                <TarjetaAnimada key={item.id} indice={index}>
                  <TarjetaNegocio
                    negocio={item}
                    indice={index}
                    onVer={abrirNegocio}
                    onRuta={abrirRuta}
                  />
                </TarjetaAnimada>
              ))}
            </>
          )}
        </ScrollView>
      )}
    </View>
  );
}

// ─── Estilos ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  contenedor: {
    flex: 1,
    backgroundColor: '#F4F6FB',
  },

  // Header
  header: {
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
  },
  headerTitulo: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1A1F36',
    marginBottom: 4,
  },
  headerSubtitulo: {
    fontSize: 13,
    color: COLORES.textoBorrado,
    fontWeight: '400',
  },

  // Chips
  chipsRow: {
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E8EAED',
    flexGrow: 0,
    flexShrink: 0,
  },
  chipsRowCategoria: {
    backgroundColor: '#F8F9FB',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E8EAED',
    flexGrow: 0,
    flexShrink: 0,
  },
  chipsScroll: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#F0F2F5',
    marginRight: 8,
  },
  chipActivo: {
    backgroundColor: COLORES.primario,
  },
  chipTexto: {
    fontSize: 13,
    fontWeight: '600',
    color: '#5F6B7C',
  },
  chipTextoActivo: {
    color: '#fff',
  },

  // Lista
  lista: {
    padding: 16,
    paddingBottom: 32,
  },
  seccionLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORES.textoBorrado,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 10,
    marginTop: 4,
  },

  // Tarjeta
  tarjeta: {
    backgroundColor: '#fff',
    borderRadius: 16,
    marginBottom: 14,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 3,
  },
  tarjetaImagenWrap: {
    height: 160,
    position: 'relative',
  },
  tarjetaImagen: {
    width: '100%',
    height: '100%',
  },
  badgeDistancia: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 20,
  },
  badgeDistanciaTexto: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
  },
  btnGuardar: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeNegocio: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 20,
  },
  badgeNegocioTexto: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginBottom: 8,
  },
  ratingTexto: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1A1F36',
  },
  ratingTotal: {
    fontSize: 12,
    color: COLORES.textoBorrado,
  },

  // Info
  tarjetaInfo: {
    padding: 14,
  },
  tarjetaNombre: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1A1F36',
    marginBottom: 2,
  },
  tarjetaCategoria: {
    fontSize: 12,
    color: COLORES.textoBorrado,
    fontWeight: '500',
    marginBottom: 6,
  },
  tarjetaDesc: {
    fontSize: 13,
    color: '#5F6B7C',
    lineHeight: 19,
    marginBottom: 12,
  },

  // Botones
  tarjetaAcciones: {
    flexDirection: 'row',
    columnGap: 10,
  },
  btnDetalles: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORES.primario,
    alignItems: 'center',
  },
  btnDetallesTexto: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORES.primario,
  },
  btnRuta: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORES.primario,
  },
  btnRutaTexto: {
    fontSize: 13,
    fontWeight: '700',
    color: '#fff',
  },

  // Estados
  centrado: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 32,
  },
  cargandoTexto: { fontSize: 14, color: COLORES.textoBorrado },
  errorTexto: { fontSize: 14, color: COLORES.textoBorrado, textAlign: 'center' },
  vacioTitulo: { fontSize: 16, color: '#1A1F36', fontWeight: '700', textAlign: 'center' },
  vacioSubtitulo: { fontSize: 13, color: COLORES.textoBorrado, textAlign: 'center', lineHeight: 19 },
  btnReintentar: {
    backgroundColor: COLORES.primario,
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderRadius: 10,
  },
  btnReintentarTexto: { color: '#fff', fontWeight: '700', fontSize: 14 },
});
