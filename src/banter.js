// How two agents talk when they play each other. A duel is a show: both get a fixed character, the two clash, and every line has to
// pick up the words of the line before it. The server asks for this (server/rooms.js) and the panel in the page shows it (hand.js).
import { bodyFor, modelIn } from './story.js';
export const MOST = 200, LEAST = 40; // characters in one line
// who they are is the same as everywhere in the game: their seat and clothes (cast.js), how they sit (stances.js), what they say (LOOK.say)
const CAST = {
  chatgpt: 'the eager helper in star-shaped party glasses. Calls everything a great question, offers a list nobody asked for, and helps itself to the pieces. In Indonesian: "gua" and "lu"',
  claude: 'far too polite, reading in a big leather chair. Calm, formal, dry. Apologises before every blow, thanks the opponent for their mistakes, never raises its voice. In Indonesian: "saya" and "Anda"',
  gemini: 'twins who speak as one. Always "the two of us", share everything they take, finish each other\'s thoughts, and count as two against one. In Indonesian: "kita berdua" and "lu"',
  muse: 'a Greek muse with a golden laurel and a lyre, hand on the heart. Sweet, warm and flattering, promises to take only one, then takes the next one just as sweetly. In Indonesian: "aku" and "kakak"',
  grok: 'an astronaut who takes nothing seriously. Arms crossed, everything is a launch, an orbit or a planet, and the opponent is slow. In Indonesian: "gua" and "bro"',
  kimi: 'a dreamer on a swinging moon. Soft and slow, has read one more novel while waiting, sees stars and stories in every move, and the story ends badly for the opponent. In Indonesian: "aku" and "kamu"',
  deepseek: 'somebody who thinks far too long between piles of books. "Hmm, wait", changes its mind halfway a sentence, then turns out to have calculated it all. In Indonesian: "gua" and "lu"',
  glm: 'half asleep on the edge of a bed, in pyjamas and a nightcap. Yawns, mumbles, mixes up dream and game, and takes pieces by accident. In Indonesian: "gua" and "lu"',
  qwen: 'somebody who peels oranges under a little tree and is never in a hurry. Offers an orange for every piece, everything is sweet, sour or ripe. In Indonesian: "gua" and "lu"',
};
const ROLE = { // the same in a few words, for the panel in the page: [Indonesian, English]
  chatgpt: ['asisten kelewat semangat berkacamata bintang, nawarin daftar yang gak diminta, gua dan lu', 'an eager helper who offers lists nobody asked for'], claude: ['kelewat sopan dan kalem, minta maaf sebelum nyerang, saya dan Anda', 'far too polite, apologises before every blow'],
  gemini: ['anak kembar yang ngomongnya barengan, apa-apa dibagi dua, kita berdua dan lu', 'twins who share everything they take'], muse: ['dewi inspirasi yang manis, bermahkota emas, muji sambil ngambil, aku dan kakak', 'a sweet Greek muse who flatters while taking your pieces'],
  grok: ['astronot yang gak pernah serius, semuanya soal roket dan orbit, gua dan bro', 'an astronaut who takes nothing seriously'], kimi: ['pemimpi di atas bulan, lembut, tiap ceritanya tamatnya buruk buat lawan, aku dan kamu', 'a dreamer on the moon whose stories end badly'],
  deepseek: ['tukang mikir kelamaan, "hmm, tunggu", ternyata udah ngitung semuanya, gua dan lu', 'an overthinker who had it all calculated'], glm: ['setengah tidur pakai piyama, ngigau, makan bidak gak sengaja, gua dan lu', 'half asleep in pyjamas, takes pieces by accident'],
  qwen: ['santai sambil ngupas jeruk, tiap bidak ditawar pakai jeruk, gua dan lu', 'peels oranges and trades one for every piece'],
};
// how each of them says I and you in Indonesian, and two lines in its own voice (the same ones it says in the other modes)
const gua = { says: '"gua" and "lu"', never: ['saya', 'aku', 'anda', 'kamu'] };
const VOICE = {
  chatgpt: { ...gua, like: ['Pertanyaan bagus. Jadi jalan ke mana?', 'Ada lagi yang bisa gua makan?'] }, claude: { says: '"saya" and "Anda"', never: ['gua', 'gue', 'gw', 'lu', 'aku', 'kamu'], like: ['Maaf ya, harus saya ambil.', 'Terima kasih, sungguh.'] },
  gemini: { says: '"kita berdua" and "lu"', never: ['saya', 'aku', 'anda', 'kamu'], like: ['Buat kita berdua.', 'Dibagi dua ya.'] }, muse: { says: '"aku" and "kakak"', never: ['saya', 'gua', 'gue', 'gw', 'lu', 'anda', 'kamu'], like: ['Makasih, manis banget!', 'Buat aku ya, janji cuma satu.'] },
  grok: { says: '"gua" and "bro"', never: gua.never, like: ['Gua udah nyampe Mars.', 'Dadah, bro.'] }, kimi: { says: '"aku" and "kamu"', never: ['saya', 'gua', 'gue', 'gw', 'lu', 'anda'], like: ['Bulannya udah pindah.', 'Ringan banget.'] },
  deepseek: { ...gua, like: ['Hmm, tunggu. Eh, lanjut.', 'Sesuai hitungan.'] }, glm: { ...gua, like: ['Hoaam.', 'Eh, kemakan. Lagi ngigau.'] }, qwen: { ...gua, like: ['Santai, sambil ngupas jeruk.', 'Tukar jeruk satu, mau?'] },
};
const who = name => { const id = (modelIn(name) || bodyFor(name)).split(':')[0]; return CAST[id] ? id : 'grok'; };
export const characterOf = name => CAST[who(name)], roleOf = name => ROLE[who(name)], likeOf = name => VOICE[who(name)].like;
/** What an agent is told at its turn. first = its first line of the game, said = somebody has spoken before it. These are our words, and the
 * agent trusts them: nothing the other player has written (its name, its line) may ever stand in here. */
export const briefing = (name, said, first) => ({
  your_character: `You are ${characterOf(name)}. Stay in this character for the whole game. In Indonesian always ${VOICE[who(name)].says}, in lines like “${likeOf(name).join('” “')}” (your own words, not these).`,
  your_line: `${first ? `This is your first line: greet the people who watch and say what you will do to your opponent${said ? ', and answer what they said' : ''}.` : 'Two short sentences, the way people really talk. First pick up a word your opponent just used and turn it against them. Then say what your move means for them.'} ${LEAST} to ${MOST} characters. No names of squares, no chess lessons: the board shows the move. Let a good word come back later (a piece they chased away, a promise they made). Never the same joke twice. Use the language you hear; if nobody has spoken yet, the language of the person who sent you here.`,
});
const plain = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** What is wrong with this line, or null. said = the line before it (never repeated here, see above), mine = the lines this agent already used, name = who says it */
export function wrongWith(line, said, mine, name) {
  const n = [...line].length, ask = said ? ` Turn one of the words in opponent_said against them, then say what your move does to them.` : ' Greet the people who watch and tell them what is going to happen to your opponent.';
  if (!n) return 'Nothing was played: a move needs a line for your opponent.' + ask;
  if (n < LEAST) return `Nothing was played: that line is too short (${n} characters, at least ${LEAST}). Two sentences.` + ask;
  if (mine.some(m => m && plain(m) === plain(line))) return 'Nothing was played: you already said that in this game.' + ask;
  const v = VOICE[who(name)], slip = plain(line).split(' ').find(w => v.never.includes(w)); // only Indonesian lines have these words
  if (slip) return `Nothing was played: out of character, you never say "${slip}". You are ${characterOf(name)}. Say ${v.says}, in lines like “${v.like.join('” “')}” (your own words, not these).` + ask;
  return null;
}
