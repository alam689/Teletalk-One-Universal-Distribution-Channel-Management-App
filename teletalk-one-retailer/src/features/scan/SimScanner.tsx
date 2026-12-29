import { useEffect, useRef, useState } from 'react'
import { Linking, Modal, Platform, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { CameraView, useCameraPermissions, type BarcodeType } from 'expo-camera'
import { Banner, Button, IconButton, Text } from '../../components/ui'
import { useTheme } from '../../theme/ThemeProvider'
import { installOwnDecoder } from './decoder'
import { iccidFrom } from './iccid'

installOwnDecoder()

/**
 * What a SIM pack carries. EAN is left out on purpose: it is the shop's price
 * barcode, it sits right beside the serial, and reading it helps nobody.
 */
const TYPES: BarcodeType[] = ['code128', 'code39', 'qr', 'datamatrix']

/** Full-width buttons grow to share spare height; here it belongs to the camera. */
const NATURAL = { flexGrow: 0 }

/** The button for the serial field, and the camera behind it. */
export function ScanSimButton({ onScan }: { onScan: (serial: string) => void }) {
  const { t } = useTranslation()
  const { colors } = useTheme()
  const [open, setOpen] = useState(false)
  return (
    <>
      <IconButton
        name="scan"
        label={t('scan.open')}
        color={colors.brand}
        onPress={() => setOpen(true)}
      />
      {/* Mounted only while open: the camera must not run behind the form. */}
      {open ? (
        <SimScanner
          onClose={() => setOpen(false)}
          onScan={(serial) => {
            setOpen(false)
            onScan(serial)
          }}
        />
      ) : null}
    </>
  )
}

function SimScanner({
  onScan,
  onClose,
}: {
  onScan: (serial: string) => void
  onClose: () => void
}) {
  const { t } = useTranslation()
  const { colors, space, radius } = useTheme()
  const insets = useSafeAreaInsets()
  const [permission, request] = useCameraPermissions()
  const [torch, setTorch] = useState(false)
  const [wrong, setWrong] = useState(false)
  const [failed, setFailed] = useState(false)
  // The camera reports the same code many times a second, and one more can
  // arrive between the first and this screen closing.
  const done = useRef(false)

  useEffect(() => {
    if (!wrong) return
    const timer = setTimeout(() => setWrong(false), 3_000)
    return () => clearTimeout(timer)
  }, [wrong])

  const read = (data: string) => {
    if (done.current) return
    const serial = iccidFrom(data)
    if (!serial) {
      setWrong(true)
      return
    }
    done.current = true
    onScan(serial)
  }

  return (
    <Modal animationType="slide" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          gap: space.s4,
          padding: space.s4,
          paddingTop: insets.top + space.s4,
          paddingBottom: insets.bottom + space.s4,
          backgroundColor: colors.paper,
        }}
      >
        <Text variant="heading" weight="700">
          {t('scan.title')}
        </Text>

        {failed ? (
          <Banner tone="danger" icon="alert" text={t('scan.failed')} />
        ) : !permission ? null : !permission.granted ? (
          <>
            <Text>{t(permission.canAskAgain ? 'scan.permission' : 'scan.denied')}</Text>
            {permission.canAskAgain ? (
              <Button label={t('scan.allow')} style={NATURAL} onPress={() => void request()} />
            ) : Platform.OS !== 'web' ? (
              <Button
                label={t('scan.settings')}
                style={NATURAL}
                onPress={() => void Linking.openSettings()}
              />
            ) : null}
          </>
        ) : (
          <>
            <Text tone="soft">{t('scan.aim')}</Text>
            <View style={{ flex: 1, borderRadius: radius.lg, overflow: 'hidden' }}>
              <CameraView
                style={StyleSheet.absoluteFill}
                facing="back"
                enableTorch={torch}
                barcodeScannerSettings={{ barcodeTypes: TYPES }}
                onBarcodeScanned={({ data }) => read(data)}
                onMountError={() => setFailed(true)}
              />
              {/* A guide, laid over the picture rather than inside it. */}
              <View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  { alignItems: 'center', justifyContent: 'center' },
                ]}
              >
                <View
                  style={{
                    width: '86%',
                    height: 130,
                    borderWidth: 3,
                    borderRadius: radius.base,
                    borderColor: '#ffffff',
                  }}
                />
              </View>
            </View>
            {wrong ? <Banner tone="warn" icon="alert" text={t('scan.wrong')} /> : null}
            {Platform.OS !== 'web' ? (
              <Button
                label={t('scan.torch')}
                icon="bolt"
                variant="secondary"
                style={NATURAL}
                onPress={() => setTorch((on) => !on)}
              />
            ) : null}
          </>
        )}
        <Button label={t('scan.close')} variant="ghost" style={NATURAL} onPress={onClose} />
      </View>
    </Modal>
  )
}
