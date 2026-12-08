export interface MoodInfo {
  value: number
  label: string
  color: string
}

/** 5 = Rất vui … 1 = Tệ. Màu dùng chung cho mọi nơi trong app. */
export const MOODS: MoodInfo[] = [
  { value: 5, label: 'Rất vui', color: '#FFD86B' },
  { value: 4, label: 'Vui', color: '#FFB5C8' },
  { value: 3, label: 'Bình thường', color: '#C9B8F5' },
  { value: 2, label: 'Buồn', color: '#9FB7F0' },
  { value: 1, label: 'Tệ', color: '#B0A8B9' },
]

export function moodInfo(v?: number): MoodInfo | undefined {
  return MOODS.find((m) => m.value === v)
}

export const ENERGY_LABELS = ['', 'Cạn pin', 'Hơi đuối', 'Tạm ổn', 'Khá khoẻ', 'Tràn năng lượng']
