import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface Props {
  onSimulateSteps: (count: number) => void;
  onSimulateAway: (steps: number) => void;
  onResetData: () => void;
  totalSteps: number;
  questInfo: string;
}

export default function DevControls({
  onSimulateSteps,
  onSimulateAway,
  onResetData,
  totalSteps,
  questInfo,
}: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>DEV MODE</Text>
      <Text style={styles.info}>
        Steps: {totalSteps} | {questInfo}
      </Text>
      <View style={styles.buttons}>
        <TouchableOpacity
          style={styles.btn}
          onPress={() => onSimulateSteps(10)}
        >
          <Text style={styles.btnText}>+10</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.btn}
          onPress={() => onSimulateSteps(50)}
        >
          <Text style={styles.btnText}>+50</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.btn}
          onPress={() => onSimulateSteps(100)}
        >
          <Text style={styles.btnText}>+100</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.btn}
          onPress={() => onSimulateSteps(200)}
        >
          <Text style={styles.btnText}>+200</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.btn, styles.resetBtn]}
          onPress={onResetData}
        >
          <Text style={styles.btnText}>RESET</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.buttons}>
        <TouchableOpacity
          style={[styles.btn, styles.awayBtn]}
          onPress={() => onSimulateAway(3000)}
        >
          <Text style={styles.btnText}>Away 3k</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.btn, styles.awayBtn]}
          onPress={() => onSimulateAway(5000)}
        >
          <Text style={styles.btnText}>Away 5k</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.btn, styles.awayBtn]}
          onPress={() => onSimulateAway(10000)}
        >
          <Text style={styles.btnText}>Away 10k</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 60,
    left: 10,
    right: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#ff6b6b',
  },
  label: {
    color: '#ff6b6b',
    fontSize: 10,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  info: {
    color: '#aaa',
    fontSize: 10,
    textAlign: 'center',
    marginBottom: 6,
  },
  buttons: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  btn: {
    backgroundColor: '#333',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#555',
  },
  resetBtn: {
    borderColor: '#e74c3c',
  },
  awayBtn: {
    borderColor: '#d4af37',
  },
  btnText: {
    color: '#e0e0e0',
    fontSize: 12,
    fontWeight: 'bold',
  },
});
