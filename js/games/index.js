import luegen from './luegen.js';
import doppelkopf from './doppelkopf.js';
import maumau from './maumau.js';
import arschloch from './arschloch.js';
import schwimmen from './schwimmen.js';
import durak from './durak.js';
import stiche from './stiche.js';
import herzeln from './herzeln.js';
import poker from './poker.js';
import siebzehnvier from './siebzehnvier.js';
import busfahrer from './busfahrer.js';
import schwarzerpeter from './schwarzerpeter.js';
import quartett from './quartett.js';

export const GAMES = [luegen, doppelkopf, maumau, arschloch, schwimmen, busfahrer, durak, poker, stiche, herzeln, siebzehnvier, schwarzerpeter, quartett];
export const byId = id => GAMES.find(g => g.id === id);
