/**
 * The game's ids for the story chapters, by the id the app makes up from a chapter's name. tarkov.dev
 * stopped naming them (since 1.74.1 they're kept here), and the logs and saved ticks go by them.
 * Not known: The Ticket and They Are Already Here.
 */
const STORY_IDS: Readonly<Record<string, string>> = {
  'story-tour': '68cbd33676fe74b1e80bfd91',
  'story-falling-skies': '68cbcdc4c964ab83cc0c928e',
  'story-batya': '68da36cf7cff54fc6109874a',
  'story-accidental-witness': '69052e18e680c2d3e3034d3a',
  'story-blue-fire': '68e784b7fa3f1fa3770094ba',
  'story-boreas': '69d38381cea4b428690ea1d9',
  'story-the-labyrinth': '68e3a35002661eb2d30ce387',
  'story-the-unheard': '6900927ab7d28358f80b9421'
}

/** The game's id for a chapter's made-up one; any other quest id as it is. */
export const gameQuestId = (id: string): string => STORY_IDS[id] ?? id
