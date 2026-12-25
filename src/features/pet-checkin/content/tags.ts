// Tags (spec 6.3): neutral facts about a day, never judgments. Four groups of six.
export type TagGroup = 'Body' | 'People' | 'Doing' | 'Around me';
export interface TagDef { id: string; icon: string; label: string; group: TagGroup }

export const TAG_GROUPS: TagGroup[] = ['Body', 'People', 'Doing', 'Around me'];

export const TAGS: TagDef[] = [
  { id: 'slept-well', icon: '🛌', label: 'Slept well', group: 'Body' },
  { id: 'short-night', icon: '🌙', label: 'Short night', group: 'Body' },
  { id: 'moved', icon: '🤸', label: 'Moved a bit', group: 'Body' },
  { id: 'ate-well', icon: '🍲', label: 'Ate properly', group: 'Body' },
  { id: 'water', icon: '💧', label: 'Drank water', group: 'Body' },
  { id: 'body-stuff', icon: '🩹', label: 'Body stuff', group: 'Body' },
  { id: 'us-time', icon: '💞', label: 'Time with us', group: 'People' },
  { id: 'friends', icon: '💬', label: 'Friends', group: 'People' },
  { id: 'family', icon: '🏡', label: 'Family', group: 'People' },
  { id: 'people', icon: '👥', label: 'Lots of people', group: 'People' },
  { id: 'alone-time', icon: '🫧', label: 'Time alone', group: 'People' },
  { id: 'helped', icon: '🤝', label: 'Helped someone', group: 'People' },
  { id: 'work', icon: '💼', label: 'Work', group: 'Doing' },
  { id: 'learning', icon: '📚', label: 'Learning', group: 'Doing' },
  { id: 'chores', icon: '🧺', label: 'Chores', group: 'Doing' },
  { id: 'made', icon: '🎨', label: 'Made something', group: 'Doing' },
  { id: 'played', icon: '🎲', label: 'Played', group: 'Doing' },
  { id: 'rested', icon: '🛋', label: 'Rested', group: 'Doing' },
  { id: 'outside', icon: '🌤', label: 'Got outside', group: 'Around me' },
  { id: 'weather', icon: '☔', label: 'The weather', group: 'Around me' },
  { id: 'screens', icon: '📱', label: 'Lots of screen', group: 'Around me' },
  { id: 'on-the-move', icon: '🚌', label: 'On the move', group: 'Around me' },
  { id: 'money', icon: '🪙', label: 'Money stuff', group: 'Around me' },
  { id: 'news', icon: '📰', label: 'The news', group: 'Around me' },
];

export const TAG_BY_ID: Record<string, TagDef> = Object.fromEntries(TAGS.map((t) => [t.id, t]));
