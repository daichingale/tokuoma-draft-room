import {draw} from './fighters';

export const bluffRounds = 6;

type Decision = 'believe' | 'doubt';
type Round = {candidates: number[]; actual: number; claim?: number; message?: string};
type Result = {speaker: number; actual: number; claim: number; decision: Decision; point: number; message?: string};

export type BluffGame = {
  kind: 'bluff';
  id: string;
  seats: number[];
  phase: 'waiting' | 'claim' | 'judge' | 'reveal' | 'finished';
  round?: Round;
  results: Result[];
  departed?: number;
};

export type BluffView = Pick<BluffGame, 'kind' | 'id' | 'seats' | 'phase' | 'results' | 'departed'> & {
  speaker?: number;
  candidates?: number[];
  claim?: number;
  message?: string;
  ownCard?: number;
};

function deal(): Round {
  const candidates = draw().slice(0, 3);
  const roll = new Uint8Array(1);
  do {
    crypto.getRandomValues(roll);
  } while (roll[0] === 255);
  return {candidates, actual: candidates[roll[0] % candidates.length]};
}

export function leaveBluff(game: BluffGame | undefined, member: number): BluffGame | undefined {
  if (!game?.seats.includes(member) || game.phase === 'finished') return game;
  if (game.phase === 'waiting') return undefined;
  return {...game, phase: 'finished', round: undefined, departed: member};
}

export function bluffAction(
  game: BluffGame | undefined, member: number, body: Record<string, unknown>,
): {game: BluffGame | undefined} | {error: string} {
  if (body.move === 'join') {
    if (!game || game.phase === 'finished') {
      return {game: {kind: 'bluff', id: crypto.randomUUID(), seats: [member], phase: 'waiting', results: []}};
    }
    if (game.seats.includes(member)) return {game};
    if (game.phase !== 'waiting') return {error: '対戦席は満員です。このまま観戦できます。'};
    return {game: {...game, seats: [...game.seats, member], phase: 'claim', round: deal()}};
  }

  if (!game?.seats.includes(member)) return {error: '対戦席に入ってください。'};
  if (body.move === 'leave') return {game: leaveBluff(game, member)};
  if (body.step !== game.results.length) return {error: 'ラウンドが進みました。最新の画面を確認してください。'};

  const speaker = game.seats[game.results.length % 2];
  const round = game.round;
  if (body.move === 'claim' && game.phase === 'claim' && member === speaker && round) {
    if (typeof body.fighter !== 'number' || !round.candidates.includes(body.fighter)) {
      return {error: '候補のファイターから宣言してください。'};
    }
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    if (message.length > 60) return {error: 'ひと言は60文字以内で入力してください。'};
    return {game: {...game, phase: 'judge', round: {...round, claim: body.fighter, message: message || undefined}}};
  }
  if (body.move === 'judge' && game.phase === 'judge' && member !== speaker && round?.claim !== undefined) {
    const decision = body.decision;
    if (decision !== 'believe' && decision !== 'doubt') return {error: '信じるか疑うかを選んでください。'};
    const correct = (decision === 'believe') === (round.claim === round.actual);
    const result: Result = {speaker, claim: round.claim, actual: round.actual, decision,
      point: correct ? member : speaker, message: round.message};
    const results = [...game.results, result];
    return {game: {...game, phase: results.length === bluffRounds ? 'finished' : 'reveal', round: undefined, results}};
  }
  if (body.move === 'next' && game.phase === 'reveal') {
    return {game: {...game, phase: 'claim', round: deal()}};
  }
  return {error: '手番とラウンドを確認してください。'};
}

export function bluffView(game: BluffGame, member: number): BluffView {
  const {kind, id, seats, phase, results, departed, round} = game;
  const view: BluffView = {kind, id, seats, phase, results, departed};
  if (!round) return view;
  const speaker = seats[results.length % 2];
  return {...view, speaker, candidates: round.candidates, claim: round.claim, message: round.message,
    ...(speaker === member ? {ownCard: round.actual} : {})};
}
