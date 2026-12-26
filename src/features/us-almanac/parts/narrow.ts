// Spacing between sections, and room for large text. Widths are in rem inside an `@container`, so a phone set to 200% text
// counts as narrow.

/** On whatever holds the rows. */
export const HOLDER = '@container';

/** On a Stack of Sections: the Stack's gap is the whole distance between them. */
export const EVEN = '[&>.oh-section]:mt-0';

/** On a `ListRow`: when narrow, its icon, words and value go one under the other, so that no word has to break. */
export const ROW = '@max-[15rem]:flex-col @max-[15rem]:items-start @max-[15rem]:[&>[class*=trail]]:ml-0 @max-[15rem]:[&>[class*=chev]]:hidden';

/** A row next to its own buttons: beside them, or above them when narrow. */
export const BESIDE = 'flex flex-wrap items-center justify-end @min-[15rem]:flex-nowrap';
/** The row itself. */
export const BESIDE_ROW = `min-w-0 grow basis-full @min-[15rem]:basis-0 ${ROW}`;
