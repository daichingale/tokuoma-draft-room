export const rotationLabels = {
  same:'同じ2人で続ける',
  winner:'勝ち残り',
  loser:'幽閉部屋（負け残り）',
  both:'両者交代',
} as const;
export type Rotation = keyof typeof rotationLabels;
