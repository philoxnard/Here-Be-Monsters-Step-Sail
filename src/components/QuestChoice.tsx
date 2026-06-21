import React from 'react';
import { Platform, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { QuestChoiceDef } from '../types/questDef';

interface Props {
  visible: boolean;
  choiceDef: QuestChoiceDef;
  onChoose: (optionId: string) => void;
}

export default function QuestChoice({ visible, choiceDef, onChoose }: Props) {
  if (!visible) return null;

  const content = (
    <View style={styles.overlay}>
      <View style={styles.container}>
        <Text style={styles.header}>{choiceDef.header}</Text>
        <Text style={styles.subtitle}>{choiceDef.subtitle}</Text>

        {choiceDef.options.map((option, index) => (
          <React.Fragment key={option.optionId}>
            {index > 0 && <Text style={styles.orText}>- OR -</Text>}
            <TouchableOpacity
              style={styles.questOption}
              onPress={() => onChoose(option.optionId)}
            >
              <View style={styles.questRow}>
                <View style={styles.portrait}>
                  <Text style={styles.portraitFace}>:)</Text>
                </View>
                <View style={styles.questText}>
                  <Text style={styles.questTitle}>{option.label}</Text>
                  <Text style={styles.questDesc}>{option.description}</Text>
                </View>
              </View>
            </TouchableOpacity>
          </React.Fragment>
        ))}
      </View>
    </View>
  );

  if (Platform.OS === 'web') {
    return content;
  }

  return (
    <Modal transparent animationType="fade" visible={visible}>
      {content}
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...Platform.select({
      web: {
        position: 'absolute' as const,
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 100,
      },
      default: {
        flex: 1,
      },
    }),
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  container: {
    backgroundColor: '#16213e',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    borderWidth: 2,
    borderColor: '#d4af37',
  },
  header: {
    color: '#d4af37',
    fontSize: 22,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    color: '#a0a0a0',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
  },
  questOption: {
    backgroundColor: '#0f3460',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1a5276',
  },
  questRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  portrait: {
    width: 56,
    height: 56,
    backgroundColor: '#16213e',
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#d4af37',
    justifyContent: 'center',
    alignItems: 'center',
  },
  portraitFace: {
    fontSize: 22,
    color: '#d4af37',
  },
  questText: {
    flex: 1,
  },
  questTitle: {
    color: '#e0e0e0',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  questDesc: {
    color: '#a0a0a0',
    fontSize: 14,
  },
  orText: {
    color: '#666',
    fontSize: 14,
    textAlign: 'center',
    marginVertical: 12,
  },
});
