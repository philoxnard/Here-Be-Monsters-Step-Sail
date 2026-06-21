import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../App';

type Props = NativeStackScreenProps<RootStackParamList, 'MainMenu'>;

export default function MainMenuScreen({ navigation }: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.titleSection}>
        <Text style={styles.title}>Pirate</Text>
        <Text style={styles.title}>Walking</Text>
        <Text style={styles.title}>Game</Text>
        <Text style={styles.subtitle}>High Seas & Monster Bucks</Text>
      </View>

      <View style={styles.menuButtons}>
        <TouchableOpacity
          style={styles.playButton}
          onPress={() => navigation.navigate('Home')}
        >
          <Text style={styles.playButtonText}>Play</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.menuButton} onPress={() => {}}>
          <Text style={styles.menuButtonText}>Settings</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.menuButton} onPress={() => {}}>
          <Text style={styles.menuButtonText}>How to Play</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.menuButton} onPress={() => {}}>
          <Text style={styles.menuButtonText}>Credits</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.version}>v0.1.0</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a2e',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  titleSection: {
    alignItems: 'center',
    marginBottom: 48,
  },
  title: {
    fontSize: 42,
    fontWeight: 'bold',
    color: '#d4af37',
    lineHeight: 50,
  },
  subtitle: {
    fontSize: 14,
    color: '#a0a0a0',
    marginTop: 8,
    fontStyle: 'italic',
  },
  menuButtons: {
    width: '100%',
    gap: 12,
  },
  playButton: {
    backgroundColor: '#c0392b',
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 8,
  },
  playButtonText: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
  },
  menuButton: {
    backgroundColor: '#16213e',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#0f3460',
  },
  menuButtonText: {
    color: '#e0e0e0',
    fontSize: 16,
    fontWeight: 'bold',
  },
  version: {
    color: '#444',
    fontSize: 12,
    position: 'absolute',
    bottom: 24,
  },
});
