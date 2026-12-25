// What the app is built with, by the name each project uses for itself, and the packages that stand for it.
// credits.test.ts fails when package.json gains a dependency that is not credited here.
export const TYPEFACES: Readonly<Record<string, readonly string[]>> = {
  Fraunces: ['@fontsource-variable/fraunces'],
  Nunito: ['@fontsource-variable/nunito'],
};

export const LIBRARIES: Readonly<Record<string, readonly string[]>> = {
  React: ['react', 'react-dom'],
  Motion: ['motion'],
  Lucide: ['lucide-react'],
  wouter: ['wouter'],
  'dnd kit': ['@dnd-kit/core', '@dnd-kit/sortable', '@dnd-kit/utilities'],
  'chess.js': ['chess.js'],
  clsx: ['clsx'],
  'date-fns': ['date-fns'],
  'idb-keyval': ['idb-keyval'],
  'qrcode-generator': ['qrcode-generator'],
  'word-list': ['word-list'],
};
