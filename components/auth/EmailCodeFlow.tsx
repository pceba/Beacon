import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Mail, ShieldCheck } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { Radius, Spacing } from '../../constants/spacing';
import { Type, tabular } from '../../constants/typography';
import { useMachine } from '../../lib/machine';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { emailCodeMachine, isEmailValid, normalizeEmail } from './emailCodeMachine';

type Props = {
  visible: boolean;
  title: string;
  body: string;
  onClose: () => void;
  onRequest: (email: string) => Promise<void>;
  onConfirm: (email: string, code: string) => Promise<void>;
};

export const EmailCodeFlow = ({ visible, title, body, onClose, onRequest, onConfirm }: Props) => {
  const { state, stateRef, send } = useMachine(emailCodeMachine);
  const [focused, setFocused] = useState(false);

  const close = useCallback(() => {
    send({ type: 'RESET' });
    onClose();
  }, [onClose, send]);

  const requestCode = useCallback(async () => {
    const current = stateRef.current;
    if (current.status !== 'editing') return;
    if (current.step === 'email') {
      const nextEmail = normalizeEmail(current.email);
      if (!isEmailValid(nextEmail)) {
        send({ type: 'SUBMIT_EMAIL' });
        return;
      }
      const requestId = current.requestId + 1;
      send({ type: 'SUBMIT_EMAIL' });
      try {
        await onRequest(nextEmail);
        send({ type: 'REQUEST_OK', requestId, email: nextEmail });
      } catch (err) {
        send({
          type: 'REQUEST_ERR',
          requestId,
          message: err instanceof Error ? err.message : 'No se ha podido enviar el código.',
        });
      }
      return;
    }

    const requestId = current.requestId + 1;
    send({ type: 'RESEND_CODE' });
    try {
      await onRequest(current.email);
      send({ type: 'REQUEST_OK', requestId, email: current.email });
    } catch (err) {
      send({
        type: 'REQUEST_ERR',
        requestId,
        message: err instanceof Error ? err.message : 'No se ha podido enviar el código.',
      });
    }
  }, [onRequest, send, stateRef]);

  const confirmCode = useCallback(async () => {
    const current = stateRef.current;
    if (current.step !== 'code' || current.status !== 'editing') return;
    const trimmed = current.code.trim();
    if (trimmed.length < 6) {
      send({ type: 'SUBMIT_CODE' });
      return;
    }
    const requestId = current.requestId + 1;
    send({ type: 'SUBMIT_CODE' });
    try {
      await onConfirm(current.email, trimmed);
      const latest = stateRef.current;
      send({ type: 'VERIFY_OK', requestId });
      if (latest.step === 'code' && latest.requestId === requestId) onClose();
    } catch (err) {
      send({
        type: 'VERIFY_ERR',
        requestId,
        message: err instanceof Error ? err.message : 'No se ha podido verificar.',
      });
    }
  }, [onClose, onConfirm, send, stateRef]);

  const busy = state.status !== 'editing';
  const Icon = state.step === 'code' ? ShieldCheck : Mail;

  return (
    <Sheet visible={visible} onClose={close} label={title}>
      <View style={styles.head}>
        <View style={styles.medallion}>
          <Icon color={Colors.accent} size={20} strokeWidth={2.2} />
        </View>
        <View style={styles.copy}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.body}>{state.step === 'code' ? `Te hemos enviado un código a ${state.email}.` : body}</Text>
        </View>
      </View>
      {state.step === 'code' ? (
        <TextInput
          value={state.code}
          onChangeText={(value) => send({ type: 'EDIT_CODE', value })}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          editable={!busy}
          keyboardType="number-pad"
          maxLength={6}
          placeholder="000000"
          placeholderTextColor={Colors.text4}
          accessibilityLabel="Código de 6 cifras"
          style={[styles.code, focused ? styles.inputFocused : null]}
          maxFontSizeMultiplier={1.3}
        />
      ) : (
        <TextInput
          value={state.email}
          onChangeText={(value) => send({ type: 'EDIT_EMAIL', value })}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          editable={!busy}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="tu@email.com"
          placeholderTextColor={Colors.text4}
          accessibilityLabel="Email"
          style={[styles.email, focused ? styles.inputFocused : null]}
        />
      )}
      {state.error ? <Text style={styles.error}>{state.error}</Text> : null}
      <Button
        title={state.step === 'code' ? 'Verificar código' : 'Enviar código'}
        onPress={() => void (state.step === 'code' ? confirmCode() : requestCode())}
        loading={busy}
      />
      {state.step === 'code' ? (
        <View style={styles.secondaryActions}>
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => void requestCode()}
            style={({ pressed }) => [styles.again, busy ? styles.disabled : null, pressed ? styles.pressed : null]}
          >
            <Text style={styles.againText}>Enviar otro código</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => send({ type: 'BACK_TO_EMAIL' })}
            style={({ pressed }) => [styles.again, busy ? styles.disabled : null, pressed ? styles.pressed : null]}
          >
            <Text style={styles.changeEmailText}>Cambiar email</Text>
          </Pressable>
        </View>
      ) : null}
    </Sheet>
  );
};

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, marginBottom: Spacing.lg },
  medallion: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Colors.accentSoft,
    borderWidth: 1,
    borderColor: 'rgba(26, 75, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { flex: 1, gap: 4 },
  title: { ...Type.headline, fontSize: 20, lineHeight: 26, color: Colors.ink },
  body: { ...Type.body, fontSize: 15, lineHeight: 21, color: Colors.text2 },
  email: {
    ...Type.body,
    color: Colors.ink,
    minHeight: 52,
    paddingHorizontal: 14,
    borderRadius: Radius.md,
    backgroundColor: Colors.fill,
    borderWidth: 1.5,
    borderColor: Colors.hairline,
    marginBottom: Spacing.md,
  },
  code: {
    ...Type.display,
    ...tabular,
    fontSize: 32,
    lineHeight: 40,
    color: Colors.ink,
    letterSpacing: 10,
    textAlign: 'center',
    minHeight: 62,
    paddingHorizontal: 14,
    borderRadius: Radius.md,
    backgroundColor: Colors.fill,
    borderWidth: 1.5,
    borderColor: Colors.hairline,
    marginBottom: Spacing.md,
  },
  inputFocused: { borderColor: Colors.accent, backgroundColor: Colors.surface },
  error: { ...Type.caption, color: Colors.danger, marginBottom: Spacing.sm },
  secondaryActions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: Spacing.xs },
  again: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  againText: { ...Type.bodyStrong, color: Colors.accent },
  changeEmailText: { ...Type.body, color: Colors.text2 },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.65 },
});
