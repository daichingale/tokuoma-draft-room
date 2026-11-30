import type {MiniResult} from '../../mini-game-results';
import type {Title} from './title-definition';
import {challenge} from './title-definition';

const qualifies=(id:string,name:string,condition:string,goal:number,check:(result:MiniResult)=>boolean)=>
  challenge('mini-'+id,name,condition,({miniGames})=>miniGames.filter(check).length>=goal);

export const miniGameTitles:Title[]=[
  qualifies('mines-first','初出勤、地雷原','マインスイーパーを初クリア',1,r=>r.game==='mines'),
  qualifies('mines-hard','爆処班の残業','マインスイーパーのハードをクリア',1,r=>r.game==='mines'&&r.level==='hard'),
  qualifies('mines-ultra','地雷原に春が来る','マインスイーパーのウルトラハードをクリア',1,r=>r.game==='mines'&&r.level==='ultra'),
  qualifies('mines-fast','爆発より先に帰る','マインスイーパーのノーマルを45秒以内にクリア',1,r=>r.game==='mines'&&r.level==='normal'&&r.time<=45_000),
  qualifies('mines-flagless','旗は家に置いてきた','マインスイーパーのハード以上を一度も旗を立てずにクリア',1,r=>r.game==='mines'&&r.level!=='normal'&&r.flagless),
  qualifies('mines-veteran','地雷原に定期券','マインスイーパーを通算15回クリア',15,r=>r.game==='mines'),
  qualifies('sudoku-first','数字のおためしパック','数独を初クリア',1,r=>r.game==='sudoku'),
  qualifies('sudoku-hard','空欄の錬金術師','数独のハードをクリア',1,r=>r.game==='sudoku'&&r.level==='hard'),
  qualifies('sudoku-ultra','九界の観測者','数独のウルトラハードをクリア',1,r=>r.game==='sudoku'&&r.level==='ultra'),
  qualifies('sudoku-clean','消しゴムは新品','重複を一度も出さず、入力した数字の消去や上書きもせずに数独をクリア',1,r=>r.game==='sudoku'&&r.clean),
  qualifies('sudoku-fast','81マスを駆ける影','数独のノーマルを3分以内にクリア',1,r=>r.game==='sudoku'&&r.level==='normal'&&r.time<=180_000),
  qualifies('sudoku-veteran','ナンプレ沼の住人','数独を通算15回クリア',15,r=>r.game==='sudoku'),
  qualifies('gomoku-first','五つで起こして','五目並べでCPUに初勝利',1,r=>r.game==='gomoku'&&r.outcome==='win'),
  qualifies('gomoku-standard','五連星の盤上支配','五目並べの「ふつう」のCPUに勝つ',1,r=>r.game==='gomoku'&&r.mode==='standard'&&r.outcome==='win'),
  qualifies('gomoku-no-undo','待ったなしの五連星','五目並べの「ふつう」のCPUに、待ったを使わず勝つ',1,r=>r.game==='gomoku'&&r.mode==='standard'&&r.outcome==='win'&&!r.undone),
  qualifies('gomoku-loss','CPUの読みが深すぎる','五目並べでCPUに負ける',1,r=>r.game==='gomoku'&&r.outcome==='loss'),
  qualifies('gomoku-local','同じ画面に好敵手','同じ端末の2人で五目並べを3局終える',3,r=>r.game==='gomoku'&&r.mode==='local'),
  qualifies('gomoku-veteran','五目の向こう側','五目並べでCPUに通算10勝',10,r=>r.game==='gomoku'&&r.outcome==='win'),
  qualifies('four-first','重力には勝てない','四目落としを1局終える',1,r=>r.game==='four'),
  qualifies('four-quick','最短落下ルート','四目落としで7手目に決着がつく',1,r=>r.game==='four'&&r.moves===7),
  qualifies('four-diagonal','斜め上から失礼','四目落としで斜めに4つそろえて決着する',1,r=>r.game==='four'&&r.outcome==='diagonal'),
  qualifies('four-draw','満席、異常なし','四目落としで盤面を埋めて引き分ける',1,r=>r.game==='four'&&r.outcome==='draw'),
  challenge('mini-four-all','重力の三段活用','四目落としで縦・横・斜めの決着をすべて記録',({miniGames})=>
    ['vertical','horizontal','diagonal'].every(outcome=>miniGames.some(r=>r.game==='four'&&r.outcome===outcome))),
  qualifies('wolf-local','端末は黙って回せ','ワンナイト人狼を最後の投票まで遊ぶ',1,r=>r.game==='wolf-local'),
  qualifies('wolf-local-full','容疑者、全員集合','6人でワンナイト人狼を最後の投票まで遊ぶ',1,r=>r.game==='wolf-local'&&r.players===6),
  qualifies('wolf-first','村に入りました','オンライン人狼を1局終える',1,r=>r.game==='wolf-online'),
  qualifies('wolf-win','月下のアリバイ','オンライン人狼で人狼として勝つ',1,r=>r.game==='wolf-online'&&r.role==='人狼'&&r.won),
  qualifies('wolf-villager','ただの村人です（本当）','オンライン人狼で村人として生存して勝つ',1,r=>r.game==='wolf-online'&&r.role==='村人'&&r.won&&r.alive),
  qualifies('wolf-seer','夜を透かす眼','オンライン人狼で占い師として勝つ',1,r=>r.game==='wolf-online'&&r.role==='占い師'&&r.won),
  qualifies('wolf-posthumous','墓場から勝利報告','オンライン人狼で脱落後に自分の陣営が勝つ',1,r=>r.game==='wolf-online'&&!r.alive&&r.won),
  qualifies('wolf-big','十人村の証言者','10人のオンライン人狼を1局終える',1,r=>r.game==='wolf-online'&&r.players===10),
  challenge('mini-tour','待ち時間が本編','マインスイーパー・数独をクリアし、五目並べ・四目落とし・人狼の対局をそれぞれ終える',({miniGames})=>
    ['mines','sudoku','gomoku','four','wolf'].every(game=>miniGames.some(r=>r.game===game||game==='wolf'&&r.game.startsWith('wolf-')))),
];
