export interface SpeakerDef {
  name: string;
  portrait: string | number; // string = text placeholder, number = require() asset id
  nameColor: string;         // color for speaker name in dialogue
  textColor: string;         // color for dialogue text
  fontSize: number;          // font size for dialogue text
  fontStyle?: 'normal' | 'italic';
}

const DEFAULT_SPEAKER_STYLE: Omit<SpeakerDef, 'name' | 'portrait'> = {
  nameColor: '#d4af37',
  textColor: '#e0e0e0',
  fontSize: 16,
  fontStyle: 'normal',
};

export const SPEAKERS: Record<string, SpeakerDef> = {
  'Old Captain': {
    name: 'Old Captain',
    portrait: ':)',
    ...DEFAULT_SPEAKER_STYLE,
  },
  'Doc Remedy': {
    name: 'Doc Remedy',
    portrait: ':)',
    ...DEFAULT_SPEAKER_STYLE,
  },
  'Sword Beast': {
    name: 'Sword Beast',
    portrait: require('../../assets/character_art/sword_beast_standard.jpeg'),
    ...DEFAULT_SPEAKER_STYLE,
  },
  'Jolly Rodish': {
    name: 'Jolly Rodish',
    portrait: require('../../assets/character_art/jolly_rodish_standard.jpeg'),
    ...DEFAULT_SPEAKER_STYLE,
  },
  'Barnacle Bill': {
    name: 'Barnacle Bill',
    portrait: ':)',
    ...DEFAULT_SPEAKER_STYLE,
  },
  'Mystic Morgan': {
    name: 'Mystic Morgan',
    portrait: ':)',
    ...DEFAULT_SPEAKER_STYLE,
  },
  'Old Salt Pete': {
    name: 'Old Salt Pete',
    portrait: ':)',
    ...DEFAULT_SPEAKER_STYLE,
  },
};

/** Narration style for dialogue with no speaker */
export const NARRATION_STYLE: Omit<SpeakerDef, 'name' | 'portrait'> = {
  nameColor: '#a0a0a0',
  textColor: '#c8c8d0',
  fontSize: 16,
  fontStyle: 'italic',
};

export function getSpeaker(name: string | undefined): SpeakerDef | null {
  if (!name) return null;
  return SPEAKERS[name] ?? {
    name,
    portrait: ':)',
    ...DEFAULT_SPEAKER_STYLE,
  };
}
