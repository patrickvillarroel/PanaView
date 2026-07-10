import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Text,
  ScrollView,
  Alert,
  Image,
  ImageBackground,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../hooks/useAuth';
import { useIdioma } from '../context/LanguageContext';
import { COLORES, ESPACIADO, TAMAÑOS, BORDES, GOOGLE_WEB_CLIENT_ID, GOOGLE_LOGIN_ENABLED } from '../constants/config';
import LoadingOverlay from '../components/LoadingOverlay';

// Import condicional: el módulo nativo no existe en Expo Go y rompe al cargarlo,
// así que solo se hace `require` cuando el login de Google está habilitado.
let GoogleSignin: typeof import('@react-native-google-signin/google-signin').GoogleSignin;
let statusCodes: typeof import('@react-native-google-signin/google-signin').statusCodes;
if (GOOGLE_LOGIN_ENABLED) {
  ({ GoogleSignin, statusCodes } = require('@react-native-google-signin/google-signin'));
  GoogleSignin.configure({
    webClientId: GOOGLE_WEB_CLIENT_ID,
    offlineAccess: false,
  });
}

const AZUL_VIVO = '#1A73E8';
const AZUL_VIVO_OSCURO = '#1558B0';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [errores, setErrores] = useState<{ [key: string]: string }>({});

  const { login, loginWithGoogle } = useAuth();
  const { idioma, cambiarIdioma, t } = useIdioma();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height: alturaVentana } = useWindowDimensions();

  const handleGooglePress = async () => {
    if (!GOOGLE_LOGIN_ENABLED) return;
    try {
      setCargando(true);
      await GoogleSignin.hasPlayServices();
      const response = await GoogleSignin.signIn();
      if (response.type === 'success' && response.data.idToken) {
        await handleGoogleLogin(response.data.idToken);
      } else {
        setCargando(false);
      }
    } catch (error: any) {
      console.error('GoogleSignin error:', error.code, error.message, error);
      if (error.code !== statusCodes.SIGN_IN_CANCELLED) {
        Alert.alert(t.comun.error, `${t.login.errorGoogle} (${error.code ?? 'sin código'})`);
      }
      setCargando(false);
    }
  };

  const handleGoogleLogin = async (idToken: string) => {
    try {
      setCargando(true);
      await loginWithGoogle(idToken);
      router.replace('/(tabs)/mapa');
    } catch (error: any) {
      Alert.alert(t.comun.error, error.message || t.login.errorGoogle);
    } finally {
      setCargando(false);
    }
  };

  const validarEmail = (text: string) => {
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return regex.test(text);
  };

  const validar = () => {
    const nuevosErrores: { [key: string]: string } = {};

    if (!email) {
      nuevosErrores.email = t.login.errorEmailRequerido;
    } else if (!validarEmail(email)) {
      nuevosErrores.email = t.login.errorEmailInvalido;
    }

    if (!password) {
      nuevosErrores.password = t.login.errorPasswordRequerido;
    }

    setErrores(nuevosErrores);
    return Object.keys(nuevosErrores).length === 0;
  };

  const handleLogin = async () => {
    if (!validar()) return;

    try {
      setCargando(true);
      await login(email, password);
      router.replace('/(tabs)/mapa');
    } catch (error: any) {
      Alert.alert(t.comun.error, error.message || t.login.errorGenerico);
    } finally {
      setCargando(false);
    }
  };

  return (
    <View style={styles.contenedor}>
      {/* ── Fondo con skyline de Panamá ─────────────────────────── */}
      <ImageBackground
        source={require('../assets/wallpaper_login.png')}
        style={[styles.wallpaperWrap, { height: alturaVentana * 0.42 }]}
        resizeMode="cover"
        fadeDuration={0}
      >
        {/* Selector de idioma (turistas) */}
        <View style={[styles.idiomaToggleWrap, { top: insets.top + 12 }]}>
          <View style={styles.idiomaToggle}>
            <TouchableOpacity
              style={[styles.idiomaOpcion, idioma === 'es' && styles.idiomaOpcionActiva]}
              onPress={() => cambiarIdioma('es')}
              activeOpacity={0.8}
            >
              <Text style={[styles.idiomaTexto, idioma === 'es' && styles.idiomaTextoActivo]}>ES</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.idiomaOpcion, idioma === 'en' && styles.idiomaOpcionActiva]}
              onPress={() => cambiarIdioma('en')}
              activeOpacity={0.8}
            >
              <Text style={[styles.idiomaTexto, idioma === 'en' && styles.idiomaTextoActivo]}>EN</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={[styles.headerContent, { paddingTop: insets.top + 48 }]}>
          <View style={styles.logoWrap}>
            <Image
              source={require('../assets/icon.png')}
              style={styles.logo}
              resizeMode="contain"
              fadeDuration={0}
            />
          </View>
          <View style={styles.tituloFila}>
            <Text style={styles.tituloPana}>Pana</Text>
            <Text style={styles.tituloView}>View</Text>
          </View>
          <Text style={styles.subtitulo}>{t.login.subtitulo}</Text>
        </View>
      </ImageBackground>

      {/* ── Formulario ───────────────────────────────────────────── */}
      <View style={styles.cardWrap}>
        <View style={styles.card}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.grupoInput}>
              <View style={styles.labelFila}>
                <Ionicons name="mail-outline" size={16} color={AZUL_VIVO} />
                <Text style={styles.label}>{t.login.email}</Text>
              </View>
              <View style={[styles.inputPill, errores.email && styles.inputPillError]}>
                <TextInput
                  style={styles.inputCampo}
                  placeholder={t.login.emailPlaceholder}
                  placeholderTextColor={COLORES.textoBorrado}
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  editable={!cargando}
                />
              </View>
              {errores.email && <Text style={styles.mensajeError}>{errores.email}</Text>}
            </View>

            <View style={styles.grupoInput}>
              <View style={styles.labelFila}>
                <Ionicons name="lock-closed-outline" size={16} color={AZUL_VIVO} />
                <Text style={styles.label}>{t.login.password}</Text>
              </View>
              <View style={[styles.inputPill, errores.password && styles.inputPillError]}>
                <TextInput
                  style={styles.inputCampo}
                  placeholder="••••••••"
                  placeholderTextColor={COLORES.textoBorrado}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!mostrarPassword}
                  editable={!cargando}
                />
                <TouchableOpacity
                  onPress={() => setMostrarPassword((v) => !v)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons
                    name={mostrarPassword ? 'eye-outline' : 'eye-off-outline'}
                    size={19}
                    color={COLORES.textoBorrado}
                  />
                </TouchableOpacity>
              </View>
              {errores.password && <Text style={styles.mensajeError}>{errores.password}</Text>}
            </View>

            <TouchableOpacity
              style={[styles.botonPrimarioWrap, cargando && styles.botonDisabled]}
              onPress={handleLogin}
              disabled={cargando}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={[AZUL_VIVO, AZUL_VIVO_OSCURO]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.botonPrimario}
              >
                <Text style={styles.botonPrimarioTexto}>{t.login.iniciarSesion}</Text>
                <Ionicons
                  name="arrow-forward"
                  size={20}
                  color="#fff"
                  style={styles.botonPrimarioFlecha}
                />
              </LinearGradient>
            </TouchableOpacity>

            {GOOGLE_LOGIN_ENABLED && (
              <>
                <View style={styles.dividerConTexto}>
                  <View style={styles.dividerLinea} />
                  <Text style={styles.dividerTexto}>{t.login.o}</Text>
                  <View style={styles.dividerLinea} />
                </View>

                <TouchableOpacity
                  style={[styles.botonGoogle, cargando && styles.botonDisabled]}
                  onPress={handleGooglePress}
                  disabled={cargando}
                  activeOpacity={0.85}
                >
                  <Ionicons name="logo-google" size={19} color="#4285F4" />
                  <Text style={styles.botonGoogleTexto}>{t.login.continuarGoogle}</Text>
                </TouchableOpacity>
              </>
            )}

            <View style={styles.footer}>
              <Text style={styles.textoRegistro}>{t.login.sinCuenta}</Text>
              <TouchableOpacity
                style={styles.enlaceRegistroFila}
                onPress={() => router.push('/register')}
                disabled={cargando}
              >
                <Text style={styles.enlaceRegistro}>{t.login.crearCuenta}</Text>
                <Ionicons name="chevron-forward" size={16} color={AZUL_VIVO} />
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>

      <LoadingOverlay visible={cargando} mensaje={t.login.cargando} />
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    flex: 1,
    backgroundColor: '#EAF2FB',
  },

  // ── Header / wallpaper ────────────────────────────────────────
  wallpaperWrap: {
    width: '100%',
    backgroundColor: '#EAF2FB',
    overflow: 'hidden',
  },
  headerContent: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: ESPACIADO.lg,
  },
  idiomaToggleWrap: {
    position: 'absolute',
    right: ESPACIADO.lg,
    zIndex: 10,
  },
  idiomaToggle: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderRadius: BORDES.circulo,
    padding: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 4,
  },
  idiomaOpcion: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: BORDES.circulo,
  },
  idiomaOpcionActiva: {
    backgroundColor: AZUL_VIVO,
  },
  idiomaTexto: {
    fontSize: 12,
    fontWeight: '800',
    color: '#5F6B7C',
    letterSpacing: 0.3,
  },
  idiomaTextoActivo: {
    color: '#fff',
  },
  logoWrap: {
    width: 100,
    height: 100,
    borderRadius: 26,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: ESPACIADO.md,
    shadowColor: AZUL_VIVO,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 10,
  },
  logo: {
    width: 90,
    height: 90,
  },
  tituloFila: {
    flexDirection: 'row',
  },
  tituloPana: {
    fontSize: 32,
    fontWeight: '800',
    color: '#16294A',
  },
  tituloView: {
    fontSize: 32,
    fontWeight: '800',
    color: AZUL_VIVO,
  },
  subtitulo: {
    fontSize: TAMAÑOS.fontoNormal,
    color: '#5F6B7C',
    fontWeight: '500',
    marginTop: 2,
    textAlign: 'center',
  },

  // ── Card / formulario ─────────────────────────────────────────
  cardWrap: {
    flex: 1,
    marginTop: -28,
  },
  card: {
    flex: 1,
    backgroundColor: COLORES.fondo,
    borderTopLeftRadius: BORDES.redondeadoExtraGrande * 2,
    borderTopRightRadius: BORDES.redondeadoExtraGrande * 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 8,
  },
  scrollContent: {
    padding: ESPACIADO.xl,
    paddingTop: ESPACIADO.xl + ESPACIADO.sm,
    paddingBottom: ESPACIADO.xl,
    gap: ESPACIADO.lg,
  },
  grupoInput: {
    gap: ESPACIADO.xs,
  },
  labelFila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ESPACIADO.xs,
  },
  label: {
    fontSize: TAMAÑOS.fontoNormal,
    fontWeight: '700',
    color: COLORES.texto,
  },
  inputPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORES.fondoGris,
    borderRadius: BORDES.circulo,
    paddingHorizontal: ESPACIADO.lg,
    height: 52,
  },
  inputPillError: {
    borderWidth: 1.5,
    borderColor: COLORES.error,
  },
  inputCampo: {
    flex: 1,
    fontSize: TAMAÑOS.fontoNormal,
    color: COLORES.texto,
    paddingVertical: 0,
  },
  mensajeError: {
    fontSize: TAMAÑOS.fontoPequeno,
    color: COLORES.error,
    marginLeft: ESPACIADO.xs,
  },

  // ── Botones ────────────────────────────────────────────────────
  botonPrimarioWrap: {
    marginTop: ESPACIADO.xs,
  },
  botonDisabled: {
    opacity: 0.6,
  },
  botonPrimario: {
    height: 56,
    borderRadius: BORDES.circulo,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: AZUL_VIVO,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 8,
  },
  botonPrimarioTexto: {
    color: '#fff',
    fontSize: TAMAÑOS.fontoMedio,
    fontWeight: '800',
  },
  botonPrimarioFlecha: {
    position: 'absolute',
    right: 22,
  },

  dividerConTexto: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ESPACIADO.md,
  },
  dividerLinea: {
    flex: 1,
    height: 1,
    backgroundColor: '#E3E7ED',
  },
  dividerTexto: {
    color: COLORES.textoBorrado,
    fontSize: TAMAÑOS.fontoNormal,
    fontWeight: '600',
  },

  botonGoogle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: ESPACIADO.sm,
    height: 54,
    borderRadius: BORDES.circulo,
    borderWidth: 1.5,
    borderColor: '#E3E7ED',
    backgroundColor: '#fff',
  },
  botonGoogleTexto: {
    color: COLORES.texto,
    fontSize: TAMAÑOS.fontoMedio,
    fontWeight: '700',
  },

  // ── Footer ─────────────────────────────────────────────────────
  footer: {
    alignItems: 'center',
    marginTop: ESPACIADO.xs,
    gap: ESPACIADO.xs,
  },
  textoRegistro: {
    color: COLORES.textoBorrado,
    fontSize: TAMAÑOS.fontoNormal,
  },
  enlaceRegistroFila: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  enlaceRegistro: {
    color: AZUL_VIVO,
    fontSize: TAMAÑOS.fontoNormal,
    fontWeight: '800',
  },
});
