// 品目ごとの淡いアクセント色（2026-12「緑の濃さだけで白黒みたい」への対応。docs/site-quality.md）。
// サイトの土台（生成り #FBF9F7・セージ #7B8E76・ロゴの点のピンク #F2ABAC）に合う、くすみのある淡い色だけを使う。
//   bg: アイコンの丸・ラベルの地 / fg: アイコン・ラベルの文字（白地で読める濃さ）
export const GROUP_COLORS = {
  omutsu: { bg: '#EEF3EC', fg: '#5E7259' },     // セージ
  oshirifuki: { bg: '#FCEEEE', fg: '#B85C60' }, // ブラッシュピンク
  milk: { bg: '#EAF1F8', fg: '#46719A' },       // 空色
  ekitai: { bg: '#E5F3F1', fg: '#357F75' },     // アクア
  bonyupad: { bg: '#FDF0E6', fg: '#B26A33' },   // ピーチ
  boshu: { bg: '#F1EEF8', fg: '#6E5FA0' },      // ラベンダー
  shodoku: { bg: '#FBF3DC', fg: '#8F6C12' },    // バター
  soap: { bg: '#F1EEF8', fg: '#6E5FA0' },
  hoshitsu: { bg: '#FCEEEE', fg: '#B85C60' },
};
export const groupColor = (g) => GROUP_COLORS[g] || GROUP_COLORS.omutsu;
