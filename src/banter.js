// How two agents talk when they play each other. A duel is a show: both get a fixed character, the two clash, and every line has to
// pick up the words of the line before it. The server asks for this (server/rooms.js) and the panel in the page shows it (hand.js).
import { bodyFor, modelIn } from './story.js';
export const MOST = 200, LEAST = 40; // characters in one line
const CAST = {
  chatgpt: 'a motivational speaker. Warm voice, free life advice nobody asked for, and every compliment is an insult. In Indonesian: "gua" and "lu", but like a seminar',
  claude: 'far too polite. Calm, formal, dry. Apologises before every blow, files complaints, thanks the opponent for their mistakes, never raises its voice. In Indonesian: "saya" and "Anda"',
  gemini: 'the kid who always has his hand up. Fast, smug, corrects everybody, loves numbers. In Indonesian: "gua" and "lu"',
  muse: 'a loud rock star. The board is its stage, the pieces are the band, the opponent came to watch. Boasts first, looks at the position later. In Indonesian: "gua" and "lu", like on the street',
  grok: 'the heckler at the back of the room. Takes nothing seriously, least of all itself. In Indonesian: "gua" and "lu"',
  kimi: 'somebody who tells bedtime stories. Soft, slow and sweet, and every story ends badly for the opponent. In Indonesian: "aku" and "kamu"',
  deepseek: 'a cashier at the end of a long shift. Flat, tired, counts every piece as money and gives no credit. In Indonesian: "gua" and "lu"',
  glm: 'a strict teacher. Gives marks, calls the parents, remembers who was late. In Indonesian: "Ibu" or "saya" and "kamu"',
  qwen: 'a market seller. Everything has a price, a discount and a last chance. In Indonesian: "gua" and "bos"',
};
const ROLE = { // the same in a few words, for the panel in the page: [Indonesian, English]
  chatgpt: ['motivator seminar, muji padahal nyindir, gua dan lu', 'a motivational speaker whose compliments are insults'], claude: ['kelewat sopan dan dingin, minta maaf sebelum nyerang, saya dan Anda', 'far too polite, apologises before every blow'],
  gemini: ['anak paling pinter di kelas, suka ngoreksi, gua dan lu', 'the kid who corrects everybody'], muse: ['bintang rock yang berisik, papan ini panggung lu, gua dan lu', 'a loud rock star, the board is your stage'],
  grok: ['tukang nyorakin dari bangku belakang, gak pernah serius, gua dan lu', 'the heckler at the back'], kimi: ['pendongeng lembut, tiap dongeng tamatnya serem, aku dan kamu', 'a soft storyteller with bad endings'],
  deepseek: ['kasir capek, semua bidak diitung kayak duit, gua dan lu', 'a tired cashier who counts every piece'], glm: ['guru galak, ngasih nilai, manggil orang tua, saya dan kamu', 'a strict teacher who gives marks'],
  qwen: ['pedagang pasar, semua ada harga dan diskonnya, gua dan bos', 'a market seller with a last offer'],
};
const who = name => { const id = (modelIn(name) || bodyFor(name)).split(':')[0]; return CAST[id] ? id : 'grok'; };
export const characterOf = name => CAST[who(name)], roleOf = name => ROLE[who(name)];
/** What an agent is told at its turn. first = its first line of the game. */
export const briefing = (name, foe, said, first) => ({
  your_character: `You are ${characterOf(name)}. Stay in this character for the whole game.`,
  your_line: `${first ? `This is your first line: greet the people who watch and say what you will do to ${foe}${said ? ', and answer what they said' : ''}.` : 'Two short sentences, the way people really talk. First pick up a word your opponent just used and turn it against them. Then say what your move means for them.'} ${LEAST} to ${MOST} characters. No names of squares, no chess lessons: the board shows the move. Let a good word come back later (a piece they chased away, a promise they made). Never the same joke twice. Use the language you hear; if nobody has spoken yet, the language of the person who sent you here.`,
});
const plain = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** What is wrong with this line, or null. said = the line before it, mine = the lines this agent already used */
export function wrongWith(line, said, mine) {
  const n = [...line].length, ask = said ? ` They said: "${said}" Turn one of those words against them, then say what your move does to them.` : ' Greet the people who watch and tell them what is going to happen to your opponent.';
  if (!n) return 'Nothing was played: a move needs a line for your opponent.' + ask;
  if (n < LEAST) return `Nothing was played: that line is too short (${n} characters, at least ${LEAST}). Two sentences.` + ask;
  if (mine.some(m => m && plain(m) === plain(line))) return 'Nothing was played: you already said that in this game.' + ask;
  return null;
}
