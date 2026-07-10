import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Text,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../hooks/useAuth';
import { useIdioma } from '../context/LanguageContext';
import { COLORES, ESPACIADO, TAMAÑOS, BORDES, BASE_URL } from '../constants/config';
import LoadingOverlay from '../components/LoadingOverlay';

type RolId = 1 | 2;

export default function RegisterScreen() {
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rolSeleccionado, setRolSeleccionado] = useState<RolId | null>(null);
  const [terminosAceptados, setTerminosAceptados] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [errores, setErrores] = useState<{ [key: string]: string }>({});

  const insets = useSafeAreaInsets();
  const { register } = useAuth();
  const { t } = useIdioma();
  const router = useRouter();

  const validarEmail = (text: string) => {
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return regex.test(text);
  };

  const validar = () => {
    const nuevosErrores: { [key: string]: string } = {};

    if (!rolSeleccionado) {
      nuevosErrores.rol = t.register.errorRol;
    }

    if (!nombre) {
      nuevosErrores.nombre = t.register.errorNombreRequerido;
    } else if (nombre.length < 2) {
      nuevosErrores.nombre = t.register.errorNombreCorto;
    }

    if (!email) {
      nuevosErrores.email = t.register.errorEmailRequerido;
    } else if (!validarEmail(email)) {
      nuevosErrores.email = t.register.errorEmailInvalido;
    }

    if (!password) {
      nuevosErrores.password = t.register.errorPasswordRequerido;
    } else if (password.length < 8) {
      nuevosErrores.password = t.register.errorPasswordCorto;
    }

    if (!confirmPassword) {
      nuevosErrores.confirmPassword = t.register.errorConfirmarRequerido;
    } else if (password !== confirmPassword) {
      nuevosErrores.confirmPassword = t.register.errorPasswordNoCoincide;
    }

    if (!terminosAceptados) {
      nuevosErrores.terminos = t.register.errorTerminos;
    }

    setErrores(nuevosErrores);
    return Object.keys(nuevosErrores).length === 0;
  };

  const handleRegister = async () => {
    if (!validar()) return;

    try {
      setCargando(true);
      await register(nombre, email, password, rolSeleccionado!, terminosAceptados);
      router.replace('/(tabs)/mapa');
    } catch (error: any) {
      Alert.alert(t.comun.error, error.message || t.register.errorGenerico);
    } finally {
      setCargando(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.contenedor}
    >
      <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + ESPACIADO.lg, paddingBottom: insets.bottom + ESPACIADO.lg }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Image source={{ uri: `${BASE_URL}/uploads/logo/Panaviewlogo.jpeg` }} style={styles.logo} />
          <Text style={styles.titulo}>{t.register.titulo}</Text>
          <Text style={styles.subtitulo}>{t.register.subtitulo}</Text>
        </View>

        <View style={styles.formulario}>
          {/* Selector de rol */}
          <View style={styles.grupoInput}>
            <Text style={styles.label}>{t.register.tipoCuenta}</Text>
            <View style={styles.selectorRol}>
              <TouchableOpacity
                style={[
                  styles.opcionRol,
                  rolSeleccionado === 1 && styles.opcionRolActiva,
                ]}
                onPress={() => { setRolSeleccionado(1); setErrores((prev) => ({ ...prev, rol: '' })); }}
                disabled={cargando}
              >
                <Text
                  style={[
                    styles.iconoRol,
                    rolSeleccionado === 1 && styles.iconoRolActivo,
                  ]}
                >
                  🗺️
                </Text>
                <Text
                  style={[
                    styles.textoRol,
                    rolSeleccionado === 1 && styles.textoRolActivo,
                  ]}
                >
                  {t.register.turista}
                </Text>
                <Text
                  style={[
                    styles.descripcionRol,
                    rolSeleccionado === 1 && styles.descripcionRolActivo,
                  ]}
                >
                  {t.register.turistaDesc}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.opcionRol,
                  rolSeleccionado === 2 && styles.opcionRolActiva,
                ]}
                onPress={() => { setRolSeleccionado(2); setErrores((prev) => ({ ...prev, rol: '' })); }}
                disabled={cargando}
              >
                <Text
                  style={[
                    styles.iconoRol,
                    rolSeleccionado === 2 && styles.iconoRolActivo,
                  ]}
                >
                  🏢
                </Text>
                <Text
                  style={[
                    styles.textoRol,
                    rolSeleccionado === 2 && styles.textoRolActivo,
                  ]}
                >
                  {t.register.negocio}
                </Text>
                <Text
                  style={[
                    styles.descripcionRol,
                    rolSeleccionado === 2 && styles.descripcionRolActivo,
                  ]}
                >
                  {t.register.negocioDesc}
                </Text>
              </TouchableOpacity>
            </View>
            {errores.rol && (
              <Text style={styles.mensajeError}>{errores.rol}</Text>
            )}
          </View>

          <View style={styles.grupoInput}>
            <Text style={styles.label}>{t.register.nombreCompleto}</Text>
            <TextInput
              style={[styles.input, errores.nombre && styles.inputError]}
              placeholder={t.register.nombrePlaceholder}
              placeholderTextColor={COLORES.textoBorrado}
              value={nombre}
              onChangeText={setNombre}
              autoCapitalize="words"
              editable={!cargando}
            />
            {errores.nombre && (
              <Text style={styles.mensajeError}>{errores.nombre}</Text>
            )}
          </View>

          <View style={styles.grupoInput}>
            <Text style={styles.label}>{t.register.email}</Text>
            <TextInput
              style={[styles.input, errores.email && styles.inputError]}
              placeholder={t.register.emailPlaceholder}
              placeholderTextColor={COLORES.textoBorrado}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              editable={!cargando}
            />
            {errores.email && (
              <Text style={styles.mensajeError}>{errores.email}</Text>
            )}
          </View>

          <View style={styles.grupoInput}>
            <Text style={styles.label}>{t.register.password}</Text>
            <TextInput
              style={[styles.input, errores.password && styles.inputError]}
              placeholder="••••••••"
              placeholderTextColor={COLORES.textoBorrado}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              editable={!cargando}
            />
            {errores.password && (
              <Text style={styles.mensajeError}>{errores.password}</Text>
            )}
          </View>

          <View style={styles.grupoInput}>
            <Text style={styles.label}>{t.register.confirmarPassword}</Text>
            <TextInput
              style={[
                styles.input,
                errores.confirmPassword && styles.inputError,
              ]}
              placeholder="••••••••"
              placeholderTextColor={COLORES.textoBorrado}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              editable={!cargando}
            />
            {errores.confirmPassword && (
              <Text style={styles.mensajeError}>{errores.confirmPassword}</Text>
            )}
          </View>

          {/* Checkbox de términos y condiciones */}
          <View style={styles.grupoTerminos}>
            <TouchableOpacity
              style={styles.checkbox}
              onPress={() => {
                setTerminosAceptados(!terminosAceptados);
                if (terminosAceptados) {
                  setErrores((prev) => ({ ...prev, terminos: '' }));
                }
              }}
              disabled={cargando}
            >
              <View
                style={[
                  styles.cuadroCheckbox,
                  terminosAceptados && styles.cuadroCheckboxActivo,
                  errores.terminos && styles.cuadroCheckboxError,
                ]}
              >
                {terminosAceptados && (
                  <Text style={styles.checkMark}>✓</Text>
                )}
              </View>
              <Text style={styles.textoTerminos}>
                {t.register.aceptoLos}{' '}
                <Text
                  style={styles.enlaceTerminos}
                  onPress={() => router.push('/terminos')}
                >
                  {t.register.terminosCondiciones}
                </Text>
              </Text>
            </TouchableOpacity>
            {errores.terminos && (
              <Text style={styles.mensajeError}>{errores.terminos}</Text>
            )}
          </View>

          <TouchableOpacity
            style={[styles.botonPrimario, cargando && styles.botonDisabled]}
            onPress={handleRegister}
            disabled={cargando}
          >
            <Text style={styles.botonTexto}>{t.register.crearCuenta}</Text>
          </TouchableOpacity>

          <View style={styles.divider} />

          <Text style={styles.textoLogin}>{t.register.yaTienesCuenta}</Text>
          <TouchableOpacity
            onPress={() => router.push('/login')}
            disabled={cargando}
          >
            <Text style={styles.enlaceLogin}>{t.register.iniciaSesionAqui}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <LoadingOverlay visible={cargando} mensaje={t.register.cargando} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    flex: 1,
    backgroundColor: COLORES.fondo,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: ESPACIADO.lg,
  },
  header: {
    marginBottom: ESPACIADO.xxl,
    alignItems: 'center',
  },
  titulo: {
    fontSize: 28,
    fontWeight: '700',
    color: COLORES.primario,
    marginBottom: ESPACIADO.sm,
  },
  logo: {
    width: 120,
    height: 120,
    resizeMode: 'contain',
    marginBottom: ESPACIADO.md,
  },
  subtitulo: {
    fontSize: TAMAÑOS.fontoMedio,
    color: COLORES.textoBorrado,
  },
  formulario: {
    gap: ESPACIADO.lg,
  },
  grupoInput: {
    gap: ESPACIADO.xs,
  },
  label: {
    fontSize: TAMAÑOS.fontoNormal,
    fontWeight: '600',
    color: COLORES.texto,
  },
  selectorRol: {
    flexDirection: 'row',
    gap: ESPACIADO.md,
  },
  opcionRol: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORES.acento,
    borderRadius: BORDES.redondeadoGrande,
    paddingVertical: ESPACIADO.lg,
    paddingHorizontal: ESPACIADO.md,
    alignItems: 'center',
    backgroundColor: COLORES.fondoGris,
  },
  opcionRolActiva: {
    borderColor: COLORES.primario,
    backgroundColor: COLORES.acento,
  },
  iconoRol: {
    fontSize: 28,
    marginBottom: ESPACIADO.xs,
  },
  iconoRolActivo: {},
  textoRol: {
    fontSize: TAMAÑOS.fontoNormal,
    fontWeight: '700',
    color: COLORES.texto,
  },
  textoRolActivo: {
    color: COLORES.primario,
  },
  descripcionRol: {
    fontSize: TAMAÑOS.fontoPequeno,
    color: COLORES.textoBorrado,
    marginTop: ESPACIADO.xs,
    textAlign: 'center',
  },
  descripcionRolActivo: {
    color: COLORES.primario,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORES.acento,
    borderRadius: BORDES.redondeado,
    paddingVertical: ESPACIADO.md,
    paddingHorizontal: ESPACIADO.md,
    fontSize: TAMAÑOS.fontoNormal,
    color: COLORES.texto,
    backgroundColor: COLORES.fondoGris,
  },
  inputError: {
    borderColor: COLORES.error,
  },
  mensajeError: {
    fontSize: TAMAÑOS.fontoPequeno,
    color: COLORES.error,
  },
  grupoTerminos: {
    gap: ESPACIADO.xs,
  },
  checkbox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ESPACIADO.md,
  },
  cuadroCheckbox: {
    width: 22,
    height: 22,
    borderWidth: 2,
    borderColor: COLORES.acento,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORES.fondo,
  },
  cuadroCheckboxActivo: {
    borderColor: COLORES.primario,
    backgroundColor: COLORES.primario,
  },
  cuadroCheckboxError: {
    borderColor: COLORES.error,
  },
  checkMark: {
    color: COLORES.fondo,
    fontSize: 14,
    fontWeight: '700',
  },
  textoTerminos: {
    fontSize: TAMAÑOS.fontoNormal,
    color: COLORES.texto,
    flex: 1,
  },
  enlaceTerminos: {
    color: COLORES.primario,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  botonPrimario: {
    backgroundColor: COLORES.primario,
    paddingVertical: ESPACIADO.md,
    borderRadius: BORDES.redondeado,
    alignItems: 'center',
    marginTop: ESPACIADO.lg,
  },
  botonDisabled: {
    opacity: 0.6,
  },
  botonTexto: {
    color: COLORES.fondo,
    fontSize: TAMAÑOS.fontoMedio,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: COLORES.acento,
    marginVertical: ESPACIADO.lg,
  },
  textoLogin: {
    textAlign: 'center',
    color: COLORES.textoBorrado,
    fontSize: TAMAÑOS.fontoNormal,
  },
  enlaceLogin: {
    textAlign: 'center',
    color: COLORES.primario,
    fontSize: TAMAÑOS.fontoNormal,
    fontWeight: '700',
    marginTop: ESPACIADO.sm,
  },
});
