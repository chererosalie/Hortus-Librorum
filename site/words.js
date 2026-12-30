/* What is written at the door. Each line was checked word for word on 26 December 2026 against
   the Project Gutenberg texts: Milton 608, de Bury 626 (E. C. Thomas), Thoreau 205, Bacon 575, Carlyle 1091, Dickinson 12242.
   Two begin or end inside a longer sentence: Milton's follows "but", de Bury's and Thoreau's last go on after it. */
import { store } from './base.js';
export const WORDS = [
  ['A good book is the precious life-blood of a master spirit, embalmed and treasured up on purpose to a life beyond life.', 'John Milton', 'Areopagitica'],
  ['In books I find the dead as if they were alive; in books I foresee things to come.', 'Richard de Bury', 'Philobiblon'],
  ['How many a man has dated a new era in his life from the reading of a book.', 'Henry David Thoreau', 'Walden'],
  ['Reading maketh a full man; conference a ready man; and writing an exact man.', 'Francis Bacon', 'Of Studies'],
  ['All that Mankind has done, thought, gained or been: it is lying as in magic preservation in the pages of Books.', 'Thomas Carlyle', 'On Heroes'],
  ['Books are the treasured wealth of the world and the fit inheritance of generations and nations.', 'Henry David Thoreau', 'Walden'],
  ['There is no frigate like a book\nTo take us lands away,\nNor any coursers like a page\nOf prancing poetry.', 'Emily Dickinson', 'Poems, Third Series'],
  ['Read not to contradict and confute; nor to believe and take for granted; nor to find talk and discourse; but to weigh and consider.', 'Francis Bacon', 'Of Studies'],
  ['To read well, that is, to read true books in a true spirit, is a noble exercise.', 'Henry David Thoreau', 'Walden'],
];
let turn = store.get('word', -1);
export const next = () => { turn = (turn + 1) % WORDS.length; store.set('word', turn, false); return WORDS[turn]; };
