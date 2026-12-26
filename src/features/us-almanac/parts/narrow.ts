// Room for large text. Measured in rem inside an `@container`, so a phone set to 200% text counts as narrow. The UI kit
// does this for its own rows and headings; these are for a row that has buttons of its own beside it.

/** On whatever holds the rows. */
export const HOLDER = '@container';

/** A row next to its own buttons: beside them, or above them when narrow. */
export const BESIDE = 'flex flex-wrap items-center justify-end @min-[15rem]:flex-nowrap';
/** The row itself; its icon goes above its words when narrow. */
export const BESIDE_ROW = 'min-w-0 grow basis-full @min-[15rem]:basis-0 @max-[15rem]:flex-col @max-[15rem]:items-start';
