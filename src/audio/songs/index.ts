import type { SongDef } from '../song';
import { lounge } from './lounge';
import { pitboss } from './pitboss';
import { theme } from './theme';

/** Every song, by id. Add a file per song and register it here. */
export const SONGS: Record<string, SongDef> = { theme, lounge, pitboss };
export const SONG_IDS = Object.keys(SONGS);
