/** Avatar colors: vivid on dark background, always paired with dark text (contrast ≥ 7:1). */
export const COLORS = [
  '#FACC15', '#F472B6', '#38BDF8', '#A3E635', '#FB923C', '#C084FC',
  '#2DD4BF', '#FB7185', '#60A5FA', '#E879F9', '#4ADE80', '#FDBA74',
]
export const INK = '#0F0F23'
export const colorOf = (i: number) => COLORS[i % COLORS.length]
