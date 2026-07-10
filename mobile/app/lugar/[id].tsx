import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Image,
  Text,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  Dimensions,
  FlatList,
  Linking,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import * as Speech from 'expo-speech';
import { Lugar, Resena } from '../../types';
import lugaresService from '../../services/lugaresService';
import favoritosService from '../../services/favoritosService';
import authService from '../../services/authService';
import resenasService from '../../services/resenasService';
import { useAuth } from '../../context/AuthContext';
import { useIdioma } from '../../context/LanguageContext';
import { COLORES, ESPACIADO, TAMAÑOS, BORDES, BASE_URL } from '../../constants/config';
import LoadingOverlay from '../../components/LoadingOverlay';
import StarRating from '../../components/StarRating';

const { width: ANCHO } = Dimensions.get('window');
const ALTO_HERO = 300;

const COLORES_AVATAR = ['#1F4E79', '#2E75B6', '#1E6B3C', '#B45309', '#7C3AED', '#DB2777', '#0F766E'];

function Avatar({ nombre, size = 38 }: { nombre: string; size?: number }) {
  const iniciales = nombre
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0] ?? '')
    .join('')
    .toUpperCase();
  const color = COLORES_AVATAR[nombre.charCodeAt(0) % COLORES_AVATAR.length];
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: '#fff', fontSize: size * 0.38, fontWeight: '700' }}>
        {iniciales}
      </Text>
    </View>
  );
}

function SeccionTexto({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <View style={styles.seccion}>
      <Text style={styles.seccionTitulo}>{titulo}</Text>
      <Text style={styles.seccionTexto}>{texto}</Text>
    </View>
  );
}

const BAR_ALTO = 72;

export default function LugarDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isAuthenticated } = useAuth();
  const { t, idioma } = useIdioma();

  const [lugar, setLugar] = useState<Lugar | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalResena, setModalResena] = useState(false);
  const [calificacion, setCalificacion] = useState(5);
  const [comentario, setComentario] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [esFavorito, setEsFavorito] = useState(false);
  const [cargandoFavorito, setCargandoFavorito] = useState(false);
  const [hablando, setHablando] = useState(false);
  const [idiomaAudio, setIdiomaAudio] = useState<'es' | 'en'>(idioma);

  const audioUrlResuelta = lugar?.audio_url
    ? (lugar.audio_url.startsWith('http') ? lugar.audio_url : `${BASE_URL}${lugar.audio_url}`)
    : null;
  const audioPlayer = useAudioPlayer(audioUrlResuelta);
  const estadoAudioPlayer = useAudioPlayerStatus(audioPlayer);

  useEffect(() => {
    obtenerLugar();
  }, [id]);

  useEffect(() => {
    return () => {
      Speech.stop();
    };
  }, []);

  useEffect(() => {
    if (!id || !isAuthenticated) {
      setEsFavorito(false);
      return;
    }

    void cargarEstadoFavorito();
  }, [id, isAuthenticated]);

  const obtenerLugar = async () => {
    if (!id) return;
    try {
      setCargando(true);
      setError(null);
      const data = await lugaresService.getLugarById(id);
      setLugar(data);
    } catch (err: any) {
      setError(err.message || t.lugar.errorCargar);
    } finally {
      setCargando(false);
    }
  };

  const cargarEstadoFavorito = async () => {
    try {
      setCargandoFavorito(true);
      const perfil = await authService.getMe();
      const favoritoExiste = perfil.favoritos?.some((favorito) => favorito.id === id) ?? false;
      setEsFavorito(favoritoExiste);
    } catch {
      setEsFavorito(false);
    } finally {
      setCargandoFavorito(false);
    }
  };

  const handleToggleFavorito = async () => {
    if (!isAuthenticated || !lugar) {
      Alert.alert(t.comun.inicioSesionRequerido, t.lugar.inicioSesionGuardar);
      return;
    }

    try {
      setGuardando(true);
      const siguienteEstado = await favoritosService.toggleFavorito(lugar.id);
      setEsFavorito(siguienteEstado);
    } catch (err: any) {
      Alert.alert(t.comun.error, err.message || t.lugar.errorFavorito);
    } finally {
      setGuardando(false);
    }
  };

  const handleToggleAudioGuia = () => {
    if (idiomaAudio === 'es' && audioUrlResuelta) {
      if (estadoAudioPlayer.playing) {
        audioPlayer.pause();
      } else {
        Speech.stop();
        audioPlayer.play();
      }
      return;
    }

    if (hablando) {
      Speech.stop();
      setHablando(false);
      return;
    }

    const texto =
      idiomaAudio === 'en'
        ? (lugar?.historia_en || '').trim()
        : (lugar?.historia || lugar?.descripcion || '').trim();
    if (!texto) return;

    Speech.speak(texto, {
      language: idiomaAudio === 'en' ? 'en-US' : 'es-ES',
      onDone: () => setHablando(false),
      onStopped: () => setHablando(false),
      onError: () => setHablando(false),
    });
    setHablando(true);
  };

  const handleCambiarIdiomaAudio = (idioma: 'es' | 'en') => {
    if (idioma === idiomaAudio) return;
    Speech.stop();
    if (estadoAudioPlayer.playing) audioPlayer.pause();
    setHablando(false);
    setIdiomaAudio(idioma);
  };

  const handleAgregarResena = async () => {
    if (!lugar || !comentario.trim()) {
      Alert.alert(t.comun.error, t.lugar.escribeComentario);
      return;
    }
    try {
      setGuardando(true);
      await resenasService.createResena({
        lugar_id: lugar.id,
        calificacion,
        comentario,
      });
      setComentario('');
      setCalificacion(5);
      setModalResena(false);
      await obtenerLugar();
      Alert.alert(t.lugar.resenaPublicada, t.lugar.resenaPublicadaDesc);
    } catch (err: any) {
      Alert.alert(t.comun.error, err.message);
    } finally {
      setGuardando(false);
    }
  };

  if (cargando) return <LoadingOverlay visible mensaje={t.lugar.cargandoLugar} />;

  if (error || !lugar) {
    return (
      <View style={styles.estadoError}>
        <Ionicons name="alert-circle-outline" size={56} color={COLORES.error} />
        <Text style={styles.textoError}>{error ?? t.lugar.lugarNoEncontrado}</Text>
        <TouchableOpacity style={styles.botonVolver} onPress={() => router.back()}>
          <Text style={styles.botonVolverTexto}>{t.comun.volver}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const imagenes = lugar.imagenes ?? [];
  const toUrl = (url?: string) => url ? (url.startsWith('http') ? url : `${BASE_URL}${url}`) : undefined;
  const portada = toUrl(imagenes.find((i) => i.es_portada)?.url ?? imagenes[0]?.url);
  const galeria = imagenes.filter((i) => !i.es_portada && i.url);

  const distanciaTexto =
    lugar.distancia_metros != null
      ? lugar.distancia_metros < 1000
        ? `${Math.round(lugar.distancia_metros)} m`
        : `${(lugar.distancia_metros / 1000).toFixed(1)} km`
      : null;

  const descripcionMostrada =
    idioma === 'en' && lugar.descripcion_en?.trim() ? lugar.descripcion_en : lugar.descripcion;
  const historiaMostrada =
    idioma === 'en' && lugar.historia_en?.trim() ? lugar.historia_en : lugar.historia;

  const textoAudioGuia = (lugar.historia || lugar.descripcion || '').trim();
  const tieneAudioGuia = Boolean(audioUrlResuelta) || Boolean(textoAudioGuia);
  const tieneAudioGuiaEn = Boolean(lugar.historia_en?.trim());
  const reproduciendoAudioGuia =
    idiomaAudio === 'es' && audioUrlResuelta ? estadoAudioPlayer.playing : hablando;

  const abrirRuta = () => {
    if (!lugar.latitud || !lugar.longitud) return;
    const url = `https://www.google.com/maps/dir/?api=1&destination=${lugar.latitud},${lugar.longitud}&travelmode=walking`;
    void Linking.openURL(url);
  };

  return (
    <>
      <ScrollView
        style={styles.contenedor}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: BAR_ALTO + insets.bottom + 16 }}
      >
        {/* ── HERO ─────────────────────────────────────────────── */}
        <View style={styles.hero}>
          {portada ? (
            <Image source={{ uri: portada }} style={styles.heroImagen} resizeMode="cover" />
          ) : (
            <LinearGradient
              colors={[COLORES.primario, COLORES.secundario]}
              style={styles.heroImagen}
            />
          )}

          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.78)']}
            style={styles.heroGradiente}
          />

          <TouchableOpacity style={[styles.botonAtras, { top: insets.top + 8 }]} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={21} color="#fff" />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.botonFavorito, { top: insets.top + 8 }]}
            onPress={handleToggleFavorito}
            disabled={guardando || cargandoFavorito}
          >
            <Ionicons
              name={esFavorito ? 'heart' : 'heart-outline'}
              size={21}
              color={esFavorito ? '#EF4444' : '#fff'}
            />
          </TouchableOpacity>

          <View style={styles.heroTextos}>
            <View style={styles.categoriaPill}>
              <Text style={styles.categoriaPillTexto}>{lugar.categoria.nombre}</Text>
            </View>
            <Text style={styles.heroNombre}>{lugar.nombre}</Text>
          </View>
        </View>

        {/* ── CARD FLOTANTE ────────────────────────────────────── */}
        <View style={styles.card}>
          {/* Stats */}
          <View style={styles.statsRow}>
            {lugar.calificacion_promedio !== undefined ? (
              <View style={styles.statItem}>
                <Ionicons name="star" size={17} color="#F59E0B" />
                <Text style={styles.statValor}>
                  {lugar.calificacion_promedio.toFixed(1)}
                </Text>
                <Text style={styles.statEtiqueta}>
                  ({lugar.total_resenas ?? 0})
                </Text>
              </View>
            ) : (
              <View style={styles.statItem}>
                <Ionicons name="star-outline" size={17} color={COLORES.textoBorrado} />
                <Text style={styles.statEtiqueta}>{t.lugar.sinCalificacion}</Text>
              </View>
            )}

            {distanciaTexto && (
              <>
                <View style={styles.statSep} />
                <View style={styles.statItem}>
                  <Ionicons name="navigate-outline" size={15} color={COLORES.secundario} />
                  <Text style={styles.statValor}>{distanciaTexto}</Text>
                  <Text style={styles.statEtiqueta}>{t.lugar.deTi}</Text>
                </View>
              </>
            )}

            {lugar.provincia && (
              <>
                <View style={styles.statSep} />
                <View style={[styles.statItem, { flex: 1 }]}>
                  <Ionicons name="location-outline" size={15} color={COLORES.textoBorrado} />
                  <Text style={[styles.statEtiqueta, { flex: 1 }]} numberOfLines={1}>
                    {lugar.provincia}
                  </Text>
                </View>
              </>
            )}
          </View>

          {(lugar.direccion || lugar.horario || lugar.telefono) && (
            <View style={styles.direccionRow}>
              {lugar.direccion && (
                <View style={styles.infoOperativaFila}>
                  <Ionicons name="map-outline" size={13} color={COLORES.textoBorrado} />
                  <Text style={styles.direccionTexto}>{lugar.direccion}</Text>
                </View>
              )}
              {lugar.horario && (
                <View style={styles.infoOperativaFila}>
                  <Ionicons name="time-outline" size={13} color={COLORES.textoBorrado} />
                  <Text style={styles.direccionTexto}>{lugar.horario}</Text>
                </View>
              )}
              {lugar.telefono && (
                <View style={styles.infoOperativaFila}>
                  <Ionicons name="call-outline" size={13} color={COLORES.textoBorrado} />
                  <Text style={styles.direccionTexto}>{lugar.telefono}</Text>
                </View>
              )}
            </View>
          )}

          {/* Descripción */}
          <SeccionTexto titulo={t.lugar.descripcion} texto={descripcionMostrada} />

          {/* Historia */}
          {historiaMostrada ? (
            <SeccionTexto titulo={t.lugar.historia} texto={historiaMostrada} />
          ) : null}

          {/* Audio */}
          {tieneAudioGuia ? (
            <View style={{ marginBottom: ESPACIADO.xl }}>
              {tieneAudioGuiaEn && (
                <View style={styles.idiomaSelector}>
                  <TouchableOpacity
                    style={[styles.idiomaPill, idiomaAudio === 'es' && styles.idiomaPillActivo]}
                    onPress={() => handleCambiarIdiomaAudio('es')}
                  >
                    <Text
                      style={[
                        styles.idiomaPillTexto,
                        idiomaAudio === 'es' && styles.idiomaPillTextoActivo,
                      ]}
                    >
                      ES
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.idiomaPill, idiomaAudio === 'en' && styles.idiomaPillActivo]}
                    onPress={() => handleCambiarIdiomaAudio('en')}
                  >
                    <Text
                      style={[
                        styles.idiomaPillTexto,
                        idiomaAudio === 'en' && styles.idiomaPillTextoActivo,
                      ]}
                    >
                      EN
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              <TouchableOpacity
                style={[styles.botonAudio, { marginBottom: 0 }]}
                activeOpacity={0.85}
                onPress={handleToggleAudioGuia}
              >
                <LinearGradient
                  colors={[COLORES.primario, COLORES.secundario]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.botonAudioInner}
                >
                  <Ionicons
                    name={reproduciendoAudioGuia ? 'pause-circle-outline' : 'play-circle-outline'}
                    size={22}
                    color="#fff"
                  />
                  <Text style={styles.botonAudioTexto}>
                    {reproduciendoAudioGuia ? t.lugar.detenerAudioguia : t.lugar.escucharAudioguia}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          ) : null}

          {/* Galería */}
          {galeria.length > 0 && (
            <View style={styles.seccion}>
              <Text style={styles.seccionTitulo}>{t.lugar.galeria}</Text>
              <FlatList
                data={galeria}
                horizontal
                showsHorizontalScrollIndicator={false}
                keyExtractor={(_, i) => String(i)}
                contentContainerStyle={{ gap: 10 }}
                renderItem={({ item }) => (
                  <Image source={{ uri: toUrl(item.url) }} style={styles.galeriaImg} />
                )}
              />
            </View>
          )}

          {/* Reseñas */}
          <View style={styles.seccion}>
            <View style={styles.seccionHeader}>
              <Text style={styles.seccionTitulo}>{t.lugar.resenas}</Text>
              {isAuthenticated && (
                <TouchableOpacity
                  style={styles.botonNuevaResena}
                  onPress={() => setModalResena(true)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="add" size={16} color="#fff" />
                  <Text style={styles.botonNuevaResenaTexto}>{t.lugar.anadir}</Text>
                </TouchableOpacity>
              )}
            </View>

            {lugar.resenas && lugar.resenas.length > 0 ? (
              lugar.resenas.map((r: Resena) => (
                <View key={r.id} style={styles.tarjetaResena}>
                  <View style={styles.resenaHeader}>
                    <Avatar nombre={r.usuario.nombre} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.resenaNombre}>{r.usuario.nombre}</Text>
                      <Text style={styles.resenaFecha}>
                        {new Date(r.creado_en).toLocaleDateString(idioma === 'en' ? 'en-US' : 'es-PA', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </Text>
                    </View>
                    <StarRating value={r.calificacion} readonly size={14} />
                  </View>
                  {r.comentario ? (
                    <Text style={styles.resenaComentario}>{r.comentario}</Text>
                  ) : null}
                </View>
              ))
            ) : (
              <View style={styles.sinResenas}>
                <Ionicons name="chatbubble-ellipses-outline" size={36} color={COLORES.acento} />
                <Text style={styles.sinResenasTexto}>
                  {t.lugar.seElPrimero}
                </Text>
              </View>
            )}
          </View>

        </View>
      </ScrollView>

      {/* ── BARRA DE ACCIONES STICKY ─────────────────────────── */}
      <View style={[styles.barraAcciones, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        <TouchableOpacity
          style={styles.botonCompartir}
          onPress={() => {
            if (!isAuthenticated) {
              Alert.alert(t.comun.inicioSesionRequerido, t.lugar.inicioSesionResena);
              return;
            }
            setModalResena(true);
          }}
          activeOpacity={0.8}
        >
          <Ionicons name="chatbubble-outline" size={20} color={COLORES.primario} />
        </TouchableOpacity>

        <TouchableOpacity style={styles.botonRuta} onPress={abrirRuta} activeOpacity={0.85}>
          <LinearGradient
            colors={[COLORES.primario, COLORES.secundario]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.botonRutaInner}
          >
            <Ionicons name="navigate" size={18} color="#fff" />
            <Text style={styles.botonRutaTexto}>{t.lugar.comoLlegar}</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>

      {/* ── MODAL NUEVA RESEÑA ────────────────────────────────── */}
      <Modal visible={modalResena} transparent statusBarTranslucent animationType="slide">
        <View style={styles.modalFondo}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />

            <View style={styles.modalHeader}>
              <Text style={styles.modalTitulo}>{t.lugar.nuevaResena}</Text>
              <TouchableOpacity onPress={() => setModalResena(false)}>
                <Ionicons name="close" size={24} color={COLORES.texto} />
              </TouchableOpacity>
            </View>

            <View style={[styles.modalBody, { paddingBottom: Math.max(insets.bottom, ESPACIADO.xl) }]}>
              <Text style={styles.modalLabel}>{t.lugar.calificacion}</Text>
              <StarRating value={calificacion} onChange={setCalificacion} size={36} />

              <Text style={[styles.modalLabel, { marginTop: ESPACIADO.lg }]}>
                {t.lugar.comentario}
              </Text>
              <TextInput
                style={styles.inputComentario}
                placeholder={t.lugar.comentarioPlaceholder}
                placeholderTextColor={COLORES.textoBorrado}
                value={comentario}
                onChangeText={setComentario}
                multiline
                numberOfLines={4}
                maxLength={500}
              />

              <TouchableOpacity
                style={[styles.botonPublicar, guardando && { opacity: 0.6 }]}
                onPress={handleAgregarResena}
                disabled={guardando}
                activeOpacity={0.85}
              >
                <LinearGradient
                  colors={[COLORES.primario, COLORES.secundario]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.botonPublicarInner}
                >
                  <Text style={styles.botonPublicarTexto}>{t.lugar.publicarResena}</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <LoadingOverlay visible={guardando} mensaje={t.lugar.publicandoResena} />
    </>
  );
}

const styles = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: COLORES.fondo },

  // ── Error ──────────────────────────────────────────────────
  estadoError: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: ESPACIADO.lg,
    padding: ESPACIADO.lg,
    backgroundColor: COLORES.fondo,
  },
  textoError: { fontSize: TAMAÑOS.fontoMedio, color: COLORES.error, textAlign: 'center' },
  botonVolver: {
    backgroundColor: COLORES.primario,
    paddingVertical: ESPACIADO.md,
    paddingHorizontal: ESPACIADO.xl,
    borderRadius: BORDES.redondeado,
  },
  botonVolverTexto: { color: '#fff', fontWeight: '700' },

  // ── Hero ───────────────────────────────────────────────────
  hero: { width: ANCHO, height: ALTO_HERO },
  heroImagen: { width: '100%', height: '100%' },
  heroGradiente: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 200,
  },
  botonAtras: {
    position: 'absolute',
    left: 16,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0,0,0,0.42)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonFavorito: {
    position: 'absolute',
    right: 16,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0,0,0,0.42)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTextos: {
    position: 'absolute',
    bottom: 36,
    left: 16,
    right: 16,
  },
  categoriaPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.32)',
  },
  categoriaPillTexto: {
    color: '#fff',
    fontSize: TAMAÑOS.fontoPequeno,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  heroNombre: {
    color: '#fff',
    fontSize: 26,
    fontWeight: '800',
    lineHeight: 32,
    textShadowColor: 'rgba(0,0,0,0.25)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },

  // ── Card flotante ──────────────────────────────────────────
  card: {
    backgroundColor: COLORES.fondo,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: -24,
    paddingTop: ESPACIADO.xl,
    paddingHorizontal: ESPACIADO.lg,
    // sombra suave hacia arriba
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 8,
  },

  // ── Stats ──────────────────────────────────────────────────
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ESPACIADO.md,
    marginBottom: ESPACIADO.md,
  },
  statItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statValor: {
    fontSize: TAMAÑOS.fontoNormal,
    fontWeight: '700',
    color: COLORES.texto,
  },
  statEtiqueta: { fontSize: TAMAÑOS.fontoPequeno, color: COLORES.textoBorrado },
  statSep: { width: 1, height: 18, backgroundColor: COLORES.acento },

  // ── Info operativa (dirección, horario, teléfono) ───────────
  direccionRow: {
    flexDirection: 'column',
    gap: ESPACIADO.xs,
    backgroundColor: COLORES.fondoGris,
    borderRadius: BORDES.redondeado,
    paddingVertical: ESPACIADO.sm,
    paddingHorizontal: ESPACIADO.md,
    marginBottom: ESPACIADO.xl,
  },
  infoOperativaFila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  direccionTexto: {
    fontSize: TAMAÑOS.fontoPequeno,
    color: COLORES.textoBorrado,
    flex: 1,
  },

  // ── Secciones ──────────────────────────────────────────────
  seccion: { marginBottom: ESPACIADO.xl },
  seccionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: ESPACIADO.md,
  },
  seccionTitulo: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORES.textoBorrado,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  seccionTexto: {
    fontSize: TAMAÑOS.fontoNormal,
    color: COLORES.texto,
    lineHeight: 22,
  },

  // ── Audio ──────────────────────────────────────────────────
  botonAudio: {
    borderRadius: BORDES.redondeadoGrande,
    overflow: 'hidden',
    marginBottom: ESPACIADO.xl,
  },
  botonAudioInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: ESPACIADO.md,
    gap: ESPACIADO.sm,
  },
  botonAudioTexto: {
    color: '#fff',
    fontSize: TAMAÑOS.fontoMedio,
    fontWeight: '700',
  },
  idiomaSelector: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    backgroundColor: COLORES.fondoGris,
    borderRadius: BORDES.circulo,
    padding: 3,
    marginBottom: ESPACIADO.sm,
  },
  idiomaPill: {
    paddingHorizontal: 16,
    paddingVertical: 5,
    borderRadius: BORDES.circulo,
  },
  idiomaPillActivo: {
    backgroundColor: COLORES.primario,
  },
  idiomaPillTexto: {
    fontSize: TAMAÑOS.fontoPequeno,
    fontWeight: '700',
    color: COLORES.textoBorrado,
  },
  idiomaPillTextoActivo: {
    color: '#fff',
  },

  // ── Galería ────────────────────────────────────────────────
  galeriaImg: {
    width: 140,
    height: 100,
    borderRadius: BORDES.redondeadoGrande,
  },

  // ── Reseñas ────────────────────────────────────────────────
  botonNuevaResena: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORES.primario,
    borderRadius: 20,
    paddingHorizontal: ESPACIADO.md,
    paddingVertical: 6,
  },
  botonNuevaResenaTexto: {
    color: '#fff',
    fontSize: TAMAÑOS.fontoPequeno,
    fontWeight: '700',
  },
  tarjetaResena: {
    backgroundColor: COLORES.fondoGris,
    borderRadius: BORDES.redondeadoGrande,
    padding: ESPACIADO.md,
    marginBottom: ESPACIADO.md,
  },
  resenaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ESPACIADO.md,
    marginBottom: ESPACIADO.sm,
  },
  resenaNombre: {
    fontSize: TAMAÑOS.fontoNormal,
    fontWeight: '700',
    color: COLORES.texto,
  },
  resenaFecha: {
    fontSize: TAMAÑOS.fontoPequeno,
    color: COLORES.textoBorrado,
    marginTop: 2,
  },
  resenaComentario: {
    fontSize: TAMAÑOS.fontoNormal,
    color: COLORES.texto,
    lineHeight: 20,
  },
  sinResenas: {
    alignItems: 'center',
    gap: ESPACIADO.md,
    paddingVertical: ESPACIADO.xl,
  },
  sinResenasTexto: {
    fontSize: TAMAÑOS.fontoNormal,
    color: COLORES.textoBorrado,
    textAlign: 'center',
  },

  // ── Modal ──────────────────────────────────────────────────
  modalFondo: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: COLORES.fondo,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 8,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORES.acento,
    alignSelf: 'center',
    marginTop: ESPACIADO.md,
    marginBottom: ESPACIADO.sm,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: ESPACIADO.lg,
    paddingVertical: ESPACIADO.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORES.acento,
  },
  modalTitulo: {
    fontSize: TAMAÑOS.fontoMedio,
    fontWeight: '800',
    color: COLORES.texto,
  },
  modalBody: { padding: ESPACIADO.lg },
  modalLabel: {
    fontSize: TAMAÑOS.fontoNormal,
    fontWeight: '600',
    color: COLORES.texto,
    marginBottom: ESPACIADO.md,
  },
  inputComentario: {
    borderWidth: 1,
    borderColor: COLORES.acento,
    borderRadius: BORDES.redondeadoGrande,
    padding: ESPACIADO.md,
    fontSize: TAMAÑOS.fontoNormal,
    color: COLORES.texto,
    textAlignVertical: 'top',
    minHeight: 100,
    backgroundColor: COLORES.fondoGris,
    marginBottom: ESPACIADO.md,
  },
  botonPublicar: {
    borderRadius: BORDES.redondeadoGrande,
    overflow: 'hidden',
    marginTop: ESPACIADO.sm,
  },
  botonPublicarInner: {
    paddingVertical: ESPACIADO.md,
    alignItems: 'center',
  },
  botonPublicarTexto: {
    color: '#fff',
    fontSize: TAMAÑOS.fontoMedio,
    fontWeight: '700',
  },

  // ── Barra sticky acciones ──────────────────────────────────
  barraAcciones: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: ESPACIADO.lg,
    paddingTop: 12,
    gap: ESPACIADO.md,
    backgroundColor: '#FFFFFF',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E8EAED',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 10,
  },
  botonCompartir: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: COLORES.acento,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonRuta: {
    flex: 1,
    borderRadius: 23,
    overflow: 'hidden',
  },
  botonRutaInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    gap: 8,
  },
  botonRutaTexto: {
    color: '#fff',
    fontSize: TAMAÑOS.fontoMedio,
    fontWeight: '700',
  },
});
