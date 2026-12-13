// images フォルダの中の「日付_タイトル.jpg」を読み取って、data.json を自動生成する道具
// 使い方: このフォルダで `node build-data.js` を実行する
// すでにある SoldOut の状態は、上書きしないように保持します。

const fs = require('fs');
const path = require('path');

const imagesDir = path.join(__dirname, 'images');
const dataPath = path.join(__dirname, 'data.json');

const DATE_TITLE_RE = /^(\d{4}-\d{2}-\d{2})_(.+)\.(jpg|jpeg|png|webp)$/i;

// ファイル名の最後の「_相談」「_非売品」は、タイトルではなく印として読む
//   2026-11-28_タイトル_相談.jpg   → 購入は個別に相談（BASEには出さない）
//   2026-11-28_タイトル_非売品.jpg → 売らない絵（見るだけ）
const MARKS = { '相談': 'consult', '非売品': 'notforsale' };
const MARK_RE = /_(相談|非売品)$/;

// 既存の data.json があれば、SoldOut などの状態を引き継ぐために読み込む
let existingStatus = {};
let existingItems = {}; // 前回の情報（BASEリンク・値段・メモ）を引き継ぐ
if (fs.existsSync(dataPath)) {
  try {
    const existing = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));
    existing.items.forEach(item => {
      existingStatus[item.date] = item.status;
      existingItems[item.date] = item;
    });
  } catch (e) {
    console.log('既存のdata.jsonが読めなかったので、新規に作ります。');
  }
}

const files = fs.readdirSync(imagesDir);
const items = [];

files.forEach(file => {
  const match = file.match(DATE_TITLE_RE);
  if (!match) {
    console.log(`スキップ(形式に合わない): ${file}`);
    return;
  }
  const [, date, rawTitle] = match;
  const markMatch = rawTitle.match(MARK_RE);
  const title = markMatch ? rawTitle.replace(MARK_RE, '') : rawTitle;
  const fileStatus = markMatch ? MARKS[markMatch[1]] : 'available';
  // 売れた印（sold）は残す。それ以外は、ファイル名の印に合わせる
  const status = existingStatus[date] === 'sold' ? 'sold' : fileStatus;
  items.push({
    id: date,
    date,
    title,
    image: file,
    price: existingItems[date]?.price || 2000,
    status,
    note: existingItems[date]?.note || '',
    ...(existingItems[date]?.base_url ? { base_url: existingItems[date].base_url } : {})
  });
});

items.sort((a, b) => a.date.localeCompare(b.date));

const data = { artist: 'れおん', items };
fs.writeFileSync(dataPath, JSON.stringify(data, null, 2) + '\n', 'utf-8');

console.log(`${items.length} 件を登録しました。(${items[0]?.date} 〜 ${items[items.length - 1]?.date})`);
