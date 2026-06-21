import React, { useState, useEffect } from 'react';
import { Image, Platform, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { DialogueLine, DialogueStyle } from '../types/questDef';
import { getSpeaker, NARRATION_STYLE } from '../data/speakers';

interface Props {
  visible: boolean;
  defaultSpeaker?: string;
  lines: DialogueLine[];
  onComplete: () => void;
}

function resolveLine(
  line: DialogueLine,
  defaultSpeaker?: string,
): { speaker?: string; text: string; style: DialogueStyle } {
  if (typeof line === 'string') {
    return { speaker: defaultSpeaker, text: line, style: 'normal' };
  }
  return {
    speaker: line.speaker ?? defaultSpeaker,
    text: line.line,
    style: line.style ?? 'normal',
  };
}

export default function TutorialDialogue({
  visible,
  defaultSpeaker,
  lines,
  onComplete,
}: Props) {
  const [lineIndex, setLineIndex] = useState(0);

  // Reset line index when dialogue opens with new lines
  useEffect(() => {
    if (visible) setLineIndex(0);
  }, [visible]);

  const handleNext = () => {
    if (lineIndex < lines.length - 1) {
      setLineIndex(lineIndex + 1);
    } else {
      setLineIndex(0);
      onComplete();
    }
  };

  if (!visible || lines.length === 0) return null;

  const { speaker, text, style } = resolveLine(lines[lineIndex], defaultSpeaker);
  const speakerDef = getSpeaker(speaker);
  const isNarration = !speaker;
  const isShouting = style === 'shout';

  const nameColor = speakerDef?.nameColor ?? NARRATION_STYLE.nameColor;
  const baseTextColor = isNarration ? NARRATION_STYLE.textColor : (speakerDef?.textColor ?? '#e0e0e0');
  const baseFontSize = isNarration ? NARRATION_STYLE.fontSize : (speakerDef?.fontSize ?? 16);
  const baseFontStyle = isNarration ? NARRATION_STYLE.fontStyle : (speakerDef?.fontStyle ?? 'normal');

  // Shout overrides: bigger, bold, slight rotation
  const textColor = isShouting ? '#ffffff' : baseTextColor;
  const fontSize = isShouting ? baseFontSize + 3 : baseFontSize;
  const fontWeight = isShouting ? 'bold' as const : 'normal' as const;
  const fontStyle = isShouting ? 'normal' as const : baseFontStyle;
  const textTransform = isShouting ? 'uppercase' as const : 'none' as const;
  const lineTransform = isShouting
    ? [{ rotate: '-1.5deg' }]
    : undefined;

  const content = (
    <View style={styles.overlay}>
      {/* Portrait - only shown when there's a speaker */}
      {speakerDef && (
        <View style={styles.portrait}>
          <View style={styles.portraitInner}>
            {typeof speakerDef.portrait !== 'string' ? (
              <Image source={speakerDef.portrait} style={styles.portraitImage} />
            ) : (
              <Text style={styles.portraitFace}>{speakerDef.portrait}</Text>
            )}
          </View>
          <Text style={styles.portraitLabel}>{speakerDef.name}</Text>
        </View>
      )}
      <View style={styles.dialogueBox}>
        {speaker ? (
          <Text style={[styles.speaker, { color: nameColor }]}>{speaker}</Text>
        ) : null}
        <Text
          style={[
            styles.line,
            {
              color: textColor,
              fontSize,
              fontWeight,
              fontStyle,
              textTransform,
              transform: lineTransform,
              letterSpacing: isShouting ? 0.5 : 0,
            },
          ]}
        >
          {text}
        </Text>
        <TouchableOpacity style={styles.nextButton} onPress={handleNext}>
          <Text style={styles.nextButtonText}>
            {lineIndex < lines.length - 1 ? 'Continue' : 'Done'}
          </Text>
        </TouchableOpacity>
        <Text style={styles.pageIndicator}>
          {lineIndex + 1} / {lines.length}
        </Text>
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
  portrait: {
    alignItems: 'center',
    marginBottom: 12,
  },
  portraitInner: {
    width: 100,
    height: 100,
    backgroundColor: '#0f3460',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#d4af37',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  portraitImage: {
    width: '100%',
    height: '100%',
    borderRadius: 10,
  },
  portraitFace: {
    fontSize: 36,
    color: '#d4af37',
  },
  portraitLabel: {
    color: '#a0a0a0',
    fontSize: 12,
    marginTop: 4,
  },
  dialogueBox: {
    backgroundColor: '#16213e',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    borderWidth: 2,
    borderColor: '#d4af37',
  },
  speaker: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  line: {
    lineHeight: 24,
    marginBottom: 20,
    minHeight: 48,
  },
  nextButton: {
    backgroundColor: '#0f3460',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    alignSelf: 'flex-end',
  },
  nextButtonText: {
    color: '#e0e0e0',
    fontSize: 16,
    fontWeight: 'bold',
  },
  pageIndicator: {
    color: '#666',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 8,
  },
});
