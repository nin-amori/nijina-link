import type { Liver, MediaFormat, Stream } from "@nijina/schema";

const MEMBERS_ONLY_PATTERNS = [
  /メン限/,
  /メンバー限定/,
  /メンバーシップ限定/,
  /member[- ]?only/i,
  /members[- ]?only/i,
  /membership[- ]?only/i,
  /ファンクラブ限定/,
  /FC限定/,
];

export function isMembersOnlyText(text: string): boolean {
  return MEMBERS_ONLY_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * Strips unambiguous channel-membership perk/promo boilerplate from stream
 * descriptions so regular public streams are not misclassified as members-only,
 * while preserving stream-level members-only declarations.
 */
function stripMembershipPromoFromDescription(description: string): string {
  let s = description.replace(/\s+/g, " ").trim();
  // 1. Non-stream perks (stamps, emoji, wallpaper, posts, blogs, plans, FC content)
  s = s.replace(
    /(?:メンバー(?:シップ)?|ファンクラブ|FC|メン)(?:限定|限)(?:の|で|での)?(?:スタンプ|絵文字|イラスト|壁紙|コミュニティ(?:投稿)?|投稿|コンテンツ|特典|プラン|先行公開|おたより|日記|ブログ|ボイス)/gi,
    " "
  );
  s = s.replace(/メン限(?:スタンダード|クリエイティブ)?プラン/gi, " ");
  s = s.replace(/(?:スタンプ|絵文字|バッジ|バッチ)[＋+]メン限配信/gi, " ");
  // 2. Non-current-stream references (archive policy, past streams, conditional)
  s = s.replace(/アーカイブは?時と場合によってメン限/gi, " ");
  s = s.replace(/(?:飲酒配信|雑談配信)は基本メン限/gi, " ");
  s = s.replace(
    /(?:メンバー(?:シップ)?|メン)限(?:定)?(?:配信|の配信)?で(?:決めた|描いた|セリフ(?:を募り|読み配信を実施))/gi,
    " "
  );
  // 3. Explicit membership perk / recurring schedule items (narrow, phrase-bounded)
  s = s.replace(
    /(?:【?特典[^】\n]{0,8}】?|\b[Ll]evel\s*[0-9０-９]+[^\n]{0,30}?)[：:»\s]*(?:不定期(?:で|の)?\/?)?(?:メンバー(?:シップ)?|メン)限(?:定)?(?:の)?(?:雑談)?(?:配信|動画|歌枠)?/gi,
    " "
  );
  s = s.replace(
    /(?:月(?:数|[0-9０-９]+)回(?:以上)?の?|週[0-9０-９]+回の?|きまぐれで行われる|不定期(?:で|の)?\/?(?:月[0-9０-９]+回以上開催の)?)(?:メンバー(?:シップ)?|メン)限(?:定)?(?:の)?(?:雑談|歌枠)?(?:配信|動画|歌枠|配)?/gi,
    " "
  );
  s = s.replace(
    /(?:メンバー(?:シップ)?|メン)限(?:定)?(?:の)?(?:雑談|歌枠)?(?:配信|動画|歌枠)(?:[や、,・も]*(?:動画|同時視聴|Shorts投稿|ごはん日記|ブログ投稿|うみゃみー交換日記|その他色々|【[^】\n]{1,30}】))*?(?:[（(][^）)\n]{1,40}[）)])?(?:が|を|も|など)?(?:月に[0-9０-９]*回(?:行ってい)?|週に[0-9０-９]*回|不定期で|コミュニティ投稿してい|見られ|見れ|見れたり|視聴でき|視聴できる|やってます|やって|あります|行い|行って|して|しており|投稿中|予定して)/gi,
    " "
  );
  s = s.replace(
    /(?:メンバー(?:シップ)?|メン)限(?:定)?(?:の)?(?:配信|動画|歌枠)(?:（不定期）)?[：:]\s*[^\n]{1,60}(?:雑談|同時視聴|配信)/gi,
    " "
  );
  s = s.replace(
    /(?:メンバー(?:シップ)?|メン)限(?:定)?(?:の)?(?:配信|動画|歌枠)\s*(?:→|⇒)[^\n]{1,60}(?:見れる|見れ|視聴)/gi,
    " "
  );
  // 4. Numbered/bulleted perk items in channel membership lists
  s = s.replace(
    /(?:[・•]|(?:①|②|➂|③|④|1\.|2\.|3\.))\s*(?:メンバー(?:シップ)?|メン)限(?:定)?(?:の)?(?:配信|動画|歌枠)(?:[、,やも\s]*(?:同時視聴|動画|その他色々?[.…]*|その$))*(?:[（(][^）)\n]{1,40}[）)])?(?=\s*(?:[・•]|①|②|➂|③|④|\d\.|【|💡|▼|▽|✦|◆|$|！|\())/gi,
    " "
  );
  s = s.replace(/メンバー限定で、オリジナル絵文字がつかえたり、限定配信や/gi, " ");
  s = s.replace(/メン限配信では、[^）)\n]{1,80}(?:予定|行っていく|雑談)/gi, " ");
  return s;
}

export function isMembersOnlyStream(stream: {
  title: string;
  description?: string;
  isMembersOnly?: boolean;
}): boolean {
  if (stream.isMembersOnly) return true;
  const title = stream.title.normalize("NFC");
  if (isMembersOnlyText(title)) return true;
  if (!stream.description) return false;
  return isMembersOnlyText(stripMembershipPromoFromDescription(stream.description.normalize("NFC")));
}

export interface RawStreamMetadata {
  title: string;
  description: string;
  hostLiverId: string;
  isMembersOnly?: boolean;
}

export interface ExtractionResult {
  excluded: boolean;
  reason?: string;
  participantIds: string[];
  matchedBy: Record<string, string[]>;
}

const URL_RE = /https?:\/\/\S+/gi;
const ASCII_NAME_RE = /^[a-z0-9 ._-]+$/;
const KATAKANA_ONLY_RE = /^[\u30A0-\u30FFー]+$/;
const HIRAGANA_PURE_RE = /^[\u3040-\u309F]+$/;
const KANJI_2_RE = /^[\u4E00-\u9FFF々]{2}$/;
const KATAKANA_CHAR_CLASS = "[\\u30A0-\\u30FFー]";
const KATAKANA_LETTER_CLASS = "[\\u30A1-\\u30F6]";
const ALL_JA_CHAR_CLASS = "[\\u3040-\\u309F\\u30A1-\\u30F6\\u4E00-\\u9FFF々ー]";
const JAPANESE_HONORIFICS = "さん|ちゃん|くん|様|先輩|先生|氏";

// Generic nouns or common words that remain searchable as aliases but cause
// high false-positive rates in automated stream collaborator extraction.
const GENERIC_COLLAB_ALIAS_SKIP = new Set([
  "魔王",
  "探偵",
  "王子",
  "女神",
  "教授",
  "イブ",
  "レイ",
  "ンゴ",
  "まる",
  "まめねこ",
  "山田",
  "社長",
  "ver",
  "ex",
  "air",
  "ray",
  "petit",
  "pog",
]);

// Unambiguous proper-name hiragana aliases that do not occur inside common
// Japanese words, allowing detection in concatenated or particle-adjacent
// clip/stream titles (e.g., 葛葉りりむ, りりむが, ほんひまの).
const DISTINCTIVE_HIRAGANA_SUBSTRINGS = new Set([
  "りりむ",
  "ほんひま",
  "ふわっち",
  "あまみゃ",
  "あみゃ",
  "ぷてち",
  "はかちぇ",
  "しいしい",
  "しずりん",
  "げんづき",
  "こんるる",
  "くどちと",
  "せとみや",
  "あづもも",
  "しがりこ",
  "たまのい",
  "まひまひ",
  "なちゅめ",
  "えるえる",
]);

/**
 * Strips recurring non-collaborator promo/credit templates (merch bundles,
 * wave-mate channel links, Vocaloid credits) before collaborator matching.
 */
function stripCollabPromoBoilerplate(text: string): string {
  return text
    .replace(/(?:kagamine\s*(?:rin|len)|鏡音\s*(?:リン|レン))/gi, " ")
    .replace(/(?:megurine\s*luka|巡音\s*ルカ)/gi, " ")
    .replace(/ルカミクグミIAリン/gi, " ")
    .replace(/ルカルカ★ナイトフィーバー/g, " ")
    .replace(/(?:hatsune\s*miku|初音\s*ミク)/gi, " ")
    .replace(/椎名\s*(?:林檎|もた)/g, " ")
    .replace(/KANA-BOON/gi, " ")
    .replace(/Shu\s+Kanematsu/gi, " ")
    .replace(/(?:Taro\s+Hakase|葉加瀬\s*太郎)/gi, " ")
    .replace(/(?:山崎\s*翼(?:\s*\/\s*Tsubasa\s*Yamazaki)?|Tsubasa\s+Yamazaki)/gi, " ")
    .replace(/叢雲\s*るい/g, " ")
    .replace(/Alice\s+(?:or\s+Guilty|in\s+冷凍庫)/gi, " ")
    .replace(/Baby\s+Sweet\s+Berry\s+Love/gi, " ")
    .replace(/チューリングラブ\s*feat\.?\s*Sou/gi, " ")
    .replace(/#yoasobi\s+#haruka\s+#ハルカ/gi, " ")
    .replace(
      /Selamat\s+Hari\b|\bHari\s+(?:ini|Kartini|Raya|Ibu|Kemerdekaan|Guru|Pahlawan|Natal|Valentine|Minggu|Senin|Selasa|Rabu|Kamis|Jumat|Sabtu)\b/gi,
      " "
    )
    .replace(/Ayumu\s*Imazu/gi, " ")
    .replace(/@ayumuimazu0512/gi, " ")
    .replace(/Toru\s*Hidaka/gi, " ")
    .replace(/有栖\s*永真/g, " ")
    .replace(/(?:如月\s*れん\s*[-–—:]?\s*)?(?:\bRen\s+Kisaragi\b|\bKisaragi\s+Ren\b)(?:\s*[-–—])?|如月\s*れん/gi, " ")
    .replace(/(?:Ayato\s*Shinozaki|篠崎\s*あやと)/gi, " ")
    .replace(/Lauren\s*Kaori/gi, " ")
    .replace(/Hana\s+no\s+Uta/gi, " ")
    .replace(/ハルカ\s+Haruka/gi, " ")
    .replace(/lulu\.\s*\/\s*Mrs\.?\s*GREEN\s*APPLE/gi, " ")
    .replace(/\bMARiA\s*様/g, " ")
    .replace(/\bSoma\s+Genda\b/gi, " ")
    .replace(/\bNara\s+Aprillia\b/gi, " ")
    .replace(/闇ノ社/g, " ")
    .replace(/Naraka\s*:?\s*Bladepoint/gi, " ")
    .replace(/\bNina\s+Bobo\b/gi, " ")
    .replace(/恋愛フィロソフィア/g, " ")
    .replace(/ヒスイ(?:へ飛ぶ|地方)/g, " ")
    .replace(/Molotov\s+Mocktail\s*-\s*Zeal\s*Ginjoka/gi, "Molotov Mocktail ")
    .replace(/やってみナイト！?\s*\/\s*フレン・E・ルスタリオ/g, "やってみナイト！ ")
    .replace(/フレン(?:さん|先輩|ちゃん)?の[『「]\s*#?やってみナイト！?\s*[』」]/g, " ")
    .replace(/アイスブレイクブレイカー\s*\/\s*#?甲斐田\s*晴(?:\s*氏)?/g, "アイスブレイクブレイカー ")
    .replace(/#甲斐田\s*晴\s*氏(?=\s*#にじさんじ)/g, " ")
    .replace(/MV、スゴカッタ。\s*@KaidaHaru/gi, " ")
    .replace(/[#＃]?OBF\s*\/\s*ジョー・?力一/gi, "OBF ")
    .replace(/ジョー・?力一(?:さん|先輩)?の[『「\s]*OBF[』」\s]*(?:を)?/gi, " ")
    .replace(/#?OBF\s+OjisanBunbunFestival\s*【[^】]*ジョー・?力一】/gi, " ")
    .replace(/オネンネ・ネンネ\s*\/\s*でびでび・でびる(?=\s*#?踊ってみた)/g, "オネンネ・ネンネ ")
    .replace(/加賀美ハヤト\s*\(Kagami Hayato nii-sama\)\s*[–-]\s*キャリィ\s*\(Carrie\)\s*https?:\/\/\S+/gi, " ")
    .replace(/◆\s*原曲\s*[│|｜:]\s*【MV】\s*〜↑↑\s*-KARAAGE-\s*\/\s*赤城ウェン【にじさんじ】/gi, " ")
    .replace(/〜↑↑\s*-KARAAGE-\s*赤城ウェン(?=\s*ᯓ★|\s*#?踊ってみた)/gi, " ")
    .replace(/赤城ウェン(?:くん|さん)?の『\s*〜↑↑\s*-KARAAGE-\s*』/gi, " ")
    .replace(/【\s*Cheeky\s*Wink\s*\/\s*#?星川サラ\s*】/gi, " ")
    .replace(/Cheeky\s*Wink\s*\/\s*#?星川サラ(?=\s*#?踊ってみた)/gi, " ")
    .replace(
      /▼\s*同期のチャンネル(?:\s*[\u200B-\u200F\u202A-\u202E\u2066-\u2069]*(?:[^\s@：:【\n]{1,20}[：:]\s*[\u200B-\u200F\u202A-\u202E\u2066-\u2069]*)?@[A-Za-z0-9_.-]+)+/g,
      " "
    )
    .replace(/@[A-Za-z0-9_.-]+\s*[（(][^）)\n]{0,16}(?:不参加|お休み|欠席)[^）)\n]*[）)]/g, " ")
    .replace(/【[^】\n]*オリジナルグッズ販売[^】\n]*】/g, " ")
    .replace(
      /\bDrawing\s+[A-Za-z0-9\u3040-\u30FF\u4E00-\u9FFF・ー._-]{1,30}(?:\s+[A-Za-z0-9\u3040-\u30FF\u4E00-\u9FFF・ー._-]{1,20})?\s+from\s+memory\b/gi,
      "Drawing from memory"
    )
    .replace(
      /(?:◇おしらせ[①②③]?◇\s*)?[A-Za-z0-9\u3040-\u309F\u30A1-\u30F6\u4E00-\u9FFF・ー]{1,20}\s*[×xX]\s*[A-Za-z0-9\u3040-\u309F\u30A1-\u30F6\u4E00-\u9FFF・ー]{1,20}\s*個人グッズ販売/g,
      " "
    );
}

/**
 * Strips description-only promo/credit footers (wave-mate link footers,
 * voice/concert/song announcements, adjacent radio-relay links, thumbnail
 * creator credits, and festival ticket cast lists) before collaborator matching.
 */
function stripCollabDescriptionBoilerplate(description: string): string {
  return description
    .replace(/\s+/g, " ")
    .trim()
    .replace(/✦✧✦\s*【KRISIS】[\s\S]{0,400}?(?=✦✧✦|$)/gi, " ")
    .replace(/【KRISIS】\s*★\s*[^【\n]{1,180}/gi, " ")
    .replace(/【Denauth】\s*✿[\s\S]{0,600}?(?=【|$)/gi, " ")
    .replace(/【Denauth\s*[-–—]\s*Follow my genmates!】[\s\S]{0,600}?(?=【|▪|$)/gi, " ")
    .replace(/【TTT】\s*・[\s\S]{0,600}?(?=【|━|$)/gi, " ")
    .replace(
      /\bTTT\s+Genmates\b(?=(?:[\s\S]{0,400}?(?:Twitter|YouTube)\s*:){2,})[\s\S]{0,700}?(?=✦•|NIJISANJI Official|【|$)/gi,
      " "
    )
    .replace(
      /『BY THE BEAT』(?=(?:[\s\S]{0,500}?https?:\/\/(?:x\.com|twitter\.com|youtube\.com)\/){2,})[\s\S]{0,800}?(?=⁘♪|『|【|$)/gi,
      " "
    )
    .replace(/『LazuLight』\s*Pomu\s+Rainpuff[\s\S]{0,400}?(?=『Official|-:\s*✧\s*:-|\s+ft\.|$)/gi, " ")
    .replace(/Movie\s+獅冬ろう\s*[┆|｜]\s*Rou\s+Shitou(?:\s+https?:\/\/\S+)?/gi, " ")
    .replace(
      /にゃるぱかBGM工房\s+https?:\/\/\S+\s+Reo\s+https?:\/\/www\.youtube\.com\/@ReoMusicCH/gi,
      " "
    )
    .replace(
      /■\s*illustration\s+G9\s*&\s*Alice[\s\S]{0,200}?https?:\/\/x\.com\/AliceShiroi\s*\(Alice\)/gi,
      " "
    )
    .replace(/■\s*illustration\.\s*Momo\s+twitter\s*\(x\)\.\s*https?:\/\/x\.com\/momojii_e/gi, " ")
    .replace(
      /NOTE:\s*THE OTHER CHARACTER IN THIS VIDEO IS\s*\*{0,2}NOT\*{0,2}\s*VANTACROW[^\n]{0,220}/gi,
      " "
    )
    .replace(/■\s*Heroes of the West[^【\n]*【キャスト】[\s\S]{0,200}?(?=[⋄◇■【]|$)/gi, " ")
    .replace(
      /(?:🦇|🎵)?\s*(?:릴레이 공개[^\n]*?)?(?:\s+\d{1,2}:\d{2}(?:\s+[^\s]{1,24}){1,3}\s+https?:\/\/\S+){3,10}/gi,
      " "
    )
    .replace(/(?:レヴィ・エリファ(?:\s*\(@[A-Za-z0-9_.-]+\))?)?のオリジナル新曲\s*『[^』\n]{1,80}(?:』が公開|$)/g, " ")
    .replace(
      /【ギャングスターボイス】\s*にじさんじギャングスター（[^）\n]{1,100}）によるボイスドラマ/g,
      " "
    )
    .replace(/MAIMOTO\s*[＆&×xX]\s*RIKIICHI\s*グッズ(?:\s*[^\n]{0,40})?/gi, " ")
    .replace(/舞元力一グ(?:ッズ[^\n]{0,80})?/g, " ")
    .replace(
      /▼公演概要\s*タイトル：フレン・E・ルスタリオ\s*1st LIVE[^特\n]{1,220}ゲスト：[^特\n]{1,120}(?=特設サイト|チケット情報)/g,
      " "
    )
    .replace(/(?:前の枠|後の枠|次の枠|前の配信|後の配信|次の配信)\s*(?:→|⇒|⇨|[:：])[^\n]{1,120}?https?:\/\/\S+/g, " ")
    .replace(/(?:前の枠|後の枠|次の枠)\s*(?:→|⇒|⇨)[^\n]{1,80}?\s+https?:\/\/\S+/g, " ")
    .replace(/(?:^|\s)[前後次]\s*[（(][^）)\n]{1,80}[）)]\s*(?:→|⇒|⇨|[:：])\s*https?:\/\/\S+/g, " ")
    .replace(/▼?マイクラリレーの次の動画は、[^\n]{1,80}?https?:\/\/\S+/g, " ")
    .replace(/(?:新作(?:歌|踊)ってみた)\s*【[^】\n]{1,50}】[^\n]{1,100}?https?:\/\/\S+/g, " ")
    .replace(/▼[^\n]{1,80}\(covered\s+by\s+[^\n)]{1,80}\)【歌ってみた(?:\/[^】\n]{1,80})?】\s*https?:\/\/\S+/gi, " ")
    .replace(/[~～]\s*原曲歌唱メンバー\s*[~～][\s\S]{0,200}?(?=[~～▼◆■]|$)/g, " ")
    .replace(
      /にじさんじ所属\s*演奏ユニット\s*「楽団V!VO\(ヴィーヴォ\)」[\s\S]{0,240}?男性陣[：:]\s*(?:@[A-Za-z0-9_.-]+\s*)+/g,
      " "
    )
    .replace(/(?:↓\s*切り抜き師\s*↓|◆\s*切り抜き師|切り抜き師\s*[：:])[^\n]{0,48}?(?:様|さま)✨?(?=\s|$|https?:\/\/)/g, " ")
    .replace(
      /(?:告知用画像・配信用サムネイル作成|サムネイル制作|サムネ制作)[：:]\s*[^\n@]{0,24}@[A-Za-z0-9_.-]+|(?:告知用画像・配信用サムネイル作成|サムネイルイラスト|サムネイラスト|サムネイル|サムネ)(?:[：:]\s*(?:[（(₍]?|[^\n@]{1,24}(?:様|さん|ちゃん|くん|氏)\s*[（(₍]?)|[^\n@：:の]{1,4}\s*[^\n@]{1,24}様\s*)@[A-Za-z0-9_.-]+|(?:サムネイルイラスト|サムネイラスト|サムネイル|サムネ)[：:]\s*[^\n@]{1,24}@[A-Za-z0-9_.-]+(?!(?:[A-Za-z0-9_.-]|\s+@[A-Za-z0-9_.-]+))/g,
      " "
    )
    .replace(/Thumbnail\s*[-:：]\s*(?:N\/A\s*)?\(TY\s+[^)\n]{1,40}\)/gi, " ")
    .replace(
      /ଳ\s*【\s*まどかちゃん\s*\(\s*水面まどか\s*\)\s*のX(?:とYouTube)?\s*】\s*ଳ(?:\s+(?:https?:\/\/\S+|@[A-Za-z0-9_.-]+)){0,4}/gi,
      " "
    )
    .replace(
      /♡\s*白砂あやね[^\n♡]{0,12}♡\s*X\s*:\s*https?:\/\/\S+(?:\s+YouTube\s*:\s*@[A-Za-z0-9_.-]+)?/gi,
      " "
    )
    .replace(/本家様\s*@AkagiWen(?:\s+https?:\/\/\S+)?/gi, " ")
    .replace(/本家様\s*@(?:FurenELustario|JoeRikiichi)(?:\s+https?:\/\/\S+)?/gi, " ")
    .replace(/OBF[：:]\s*https?:\/\/\S+\s*@JoeRikiichi(?:\s*\/\s*https?:\/\/\S+)?/gi, " ")
    .replace(/🍽️?\s*Speciale2周年歌ってみたリレー\s*🍽️?[\s\S]{0,700}?(?=୨୧|┈┈┈┈|ෆ\s*ᴏʀɪɢɪɴᴀʟ|$)/g, " ")
    .replace(/すぺしゃーれ(?:二|2)周年記念\s*歌ってみたリレー[\s\S]{0,600}?(?=各種クレジット|X\s*:|※|【|▼|$)/g, " ")
    .replace(/【Blu-ray情報】[\s\S]{0,700}?(?=※|▼|【|$)/g, " ")
    .replace(/(?:◎|●|■|▼)?\s*inst\s*[：:]\s*しの(?=\s|$|https?:\/\/)/gi, " ")
    .replace(/フミ[・･]鈴木勝\s*オリジナルステッカー\s*▼?/g, " ")
    .replace(/ꕤ\s*あやかきミュージック・アワー\s*ꕤ[\s\S]{0,700}?(?=･･━━|ꕤ\s*お問い合わせ|$)/g, " ")
    .replace(
      /[~～〰〜\-＝=]{2,}\s*#あの8人でナユタンメドレー(?:\s*【[^】\n]{1,30}】\s*(?:https?:\/\/\S*)?){1,10}/g,
      " "
    )
    .replace(/@AkagiWen(?=\s*Kの形には自信があります)/gi, " ")
    .replace(/星川サラ(?:さん|そん)?のオリ曲「Cheeky\s*Wink」/gi, " ")
    .replace(/原本\s*[：:]\s*葛葉さんのテキトーリョク/gi, " ")
    .replace(/(?<![A-Za-z0-9_])FA[：:]\s*[A-Za-z0-9_.-]+/gi, " ")
    .replace(
      /同期(?:\s+[^\s]{1,20}\s+https?:\/\/www\.youtube\.com(?:\/[^\s]*)?){2,8}/g,
      " "
    )
    .replace(/同期(?:\s+[^\s]{1,20}\s+https?:\/\/(?:www\.youtube\.com\S*)?){1,8}$/g, " ")
    .replace(
      /お借りした音源[／/]セットリスト[\s\S]{0,800}?(?=【X|https?:\/\/(?:twitter|x)\.com\/|$)/g,
      " "
    )
    .replace(
      /(?:Movie|MIX|Mix|Mixing|Inst|Illust|Illustration|MV|Mix\s*&\s*Mastering|Mastering|Arrangement|Edit|Tuning|Encode|動画制作|動画|イラスト|絵|音源|編集|編曲|撮影|ロゴ|デザイン)[,、/\s:：■◼︎◆●・]{0,6}[^\n:：@\/|｜]{1,24}?様(?=\s|$|https?:\/\/|[（(])/gi,
      " "
    )
    .replace(/📹?\s*製作者様\s*mugi様/gi, " ")
    .replace(/◆\s*Editor\s+Kou\s*\(\s*@kousubs\s*\)/gi, " ")
    .replace(/\bTN\s*credit\s*[：:]\s*Luis\b/gi, " ")
    .replace(/素敵なサムネイルありがとうございます[！!]?\s*[^\n：:@]{1,24}?様(?=\s|$|https?:\/\/)/g, " ")
    .replace(/\bZerpent\s+animation\s+by\s+Momo\s+Shi\b/gi, " ")
    .replace(/\bSou\s+@niconicoSou/gi, " ")
    .replace(/MORE\s+DOPPIO\s+SONGS[\s\S]{0,600}?(?=━━|☆━|⭒|【|$)/gi, " ")
    .replace(/👔\s*By\s+The\s+Beat\s*✧[-—\s☾✧]+[\s\S]{0,480}?(?=\s+(?:ft\.|▽|※|【)|$)/gi, " ")
    .replace(/\boriginal\s+@ZealGinjoka\b/gi, " ")
    .replace(/\b\d{1,2}:\d{2}(?::\d{2})?\s+vs\s*キョウ(?=\s|$|\d)/gi, " ")
    .replace(/MV:\s*Aki(?=\s+https?:\/\/x\.com\/autumnwhitecat)/gi, " ")
    .replace(/(?:【\s*illustration\s*】|Illust(?:ration)?[：:\s]+)霜月四葉/gi, " ")
    .replace(/「アリア」\s*(?:➝|→)\s*「マリア」です！?/g, " ")
    .replace(
      /Song:\s*Our Way\s+Music\s*&\s*Arrangement:\s*Ayato Shinozaki[\s\S]{0,600}?syunka\s*\([^\n)]+\)\s*Aia/gi,
      " "
    )
    .replace(
      /MECHATU-A（[^）\n]{10,160}）初のミニアルバム「On-Deck!」[\s\S]{0,200}?(?:#MECHATUA_1stミニアルバム|$)/g,
      " "
    )
    .replace(
      /「?にじさんじ Girls Idol Festival[^」\n]{0,40}」?[\s\S]{0,160}?12月19日\(土\)[\s⟡･・]*Iris Stage[\s\S]{0,600}?(?=🌈|:rainbow:|チケット詳細|特設サイト|$)/g,
      " "
    )
    .replace(
      /同期の素敵なオリジナル曲を歌わせていただきました\s*ルンルンをリスペクトしつつ[\s\S]{0,140}?#ルンルン\s*✦Original\s*-\s*ルンルン様\s*@Lunlun_nijisanji(?:\s*https?:\/\/\S+)?/g,
      " "
    )
    .replace(/本家踊ってみた\s*(?:▼|👇\uFE0F?)\s*[^\n]{1,100}?https?:\/\/\S+/g, " ")
    .replace(
      /本家\s*(?:▼|👇\uFE0F?)\s*(?:新曲\s*#OBF\s*ぶんぶん踊るジョー・力一|【#にぎにじダンス\s*踊ってみた】[^\n]{1,80}?#周央サンゴ)\s*https?:\/\/\S+/g,
      " "
    )
    .replace(/【MV】テキトーリョク\/葛葉\s*https?:\/\/\S+/g, " ")
    .replace(
      /ネスP\s*ありがとー！\s*榊ネス\s*\/\s*Sakaki\s*Ness【にじさんじ】\s*https?:\/\/www\.youtube\.com\/@SakakiNess\s*とっておきの一撃を！\s*https?:\/\/\S+/g,
      " "
    )
    .replace(
      /天宮こころ\s+レイン・パターソン\s+ルイス・キャミー\s+のオリジナルソング！\s*オリジナル楽曲「いただきハート×ルート」/g,
      " "
    )
    .replace(
      /#にじきみ\s*振り返り雑談[\s\S]{0,180}?‧₊˚\s*Iris Stage\s*˚₊[\s\S]{0,450}?(?=▼アイドルフェス|特設サイト|$)/g,
      " "
    )
    .replace(
      /大好きな\s*Iris\s*Stage\s*メンバー[\s\S]{0,400}?(?=—{3,}|˗ˏˋ|にじさんじ\s*Girls\s*Idol\s*Festival|$)/gi,
      " "
    )
    .replace(
      /(?:神過ぎる)?本家様\s+https?:\/\/\S+\s+ChroNoiR\s*様[\s\S]{0,200}?@Kanae\b/gi,
      " "
    )
    .replace(/▼\s*[^\n]{1,30}バージョンも見てね[！!]?\s*@[A-Za-z0-9_.-]+/gi, " ")
    .replace(
      /▼にじさんじ公式YouTubeチャンネルでの同時視聴配信が決定！\s*(?:🌈\s*)?日時[^\n]*?【出演者】[\s\S]{0,360}?(?=🌈|▼|$)/g,
      " "
    )
    .replace(
      /※許可を得たライバーのみお名前をお借りしています。?[\s\S]{0,1600}?(?=game→|https?:\/\/store\.steampowered|$)/g,
      " "
    )
    .replace(
      /(?:リレーだ！\s*|▼\s*)?(?:#?にじ24ラジオ\s*)?(?:主催|企画)(?:\s*の左京)?[：:!\s☽▼]*?(?:五木(?:左京)?(?:さん|先輩)?\s*)?@ItsukiSakyo/gi,
      " "
    )
    .replace(/五木さんの企画にお呼ばれしました！[^@\n]{0,40}@ItsukiSakyo/gi, " ")
    .replace(/にじ24ラジオ主催[^\n@]{0,40}@ItsukiSakyo/gi, " ")
    .replace(/五木左京さん\s*@ItsukiSakyo\s*主催の『にじさんじ24時間ラジオリレー』/gi, " ")
    .replace(
      /最高の企画\s+https?:\/\/\S+\s+ジョー・?力一\s+@JoeRikiichi\s*さん\s*狂蘭メロコ\s*[\u200B-\u200F\u202A-\u202E\u2066-\u2069]*@MelocoKyoran\s*さん\s*ありがとうございました！?/gi,
      " "
    )
    .replace(/[^\s：:／/]{1,24}[（(]NEFTED[）)]様/gi, " ")
    .replace(
      /(?:[、,\s]*[^\n、,。！!]{1,20}様){1,5}からいただいた電子ピアノを使用させていただいております/g,
      " "
    )
    .replace(
      /健屋(?:花那)?(?:先輩|さん)?の「?これって浮気[？?]?判定シート」?(?:[^@#【\n]{0,40}?(?:https?:\/\/\S+[\s\u200B-\u200F\u202A-\u202E\u2066-\u2069]*)?@SukoyaKana\b)?/gi,
      " "
    )
    .replace(
      /(?:[^\s、。・\n/／|｜:：【】]{1,24}(?:さん|ちゃん|くん|様)?\s*)?切り抜き許諾(?:申請)?済み/g,
      " "
    )
    .replace(/\b\d{1,2}:\d{2}(?::\d{2})?\s+[^\s]{1,24}を巡る(?:争い|戦い|議論|騒動)(?=\s|$)/g, " ")
    .replace(/\bTHUMBNAIL\s+ART\s*[：:]\s*@[A-Za-z0-9_.-]+/gi, " ")
    .replace(/(?:サムネイル|サムネ)\s+[^\s@：:]{1,20}様(?:\s*x\s*[^\s]+)?/gi, " ")
    .replace(
      /(?:サムネイルイラスト|サムネイラスト|サムネイル作成|サムネ作成|サムネイル制作|サムネ制作|サムネイル|サムネ)[：:]\s*[^\n@：:]{1,24}(?:様|先輩|さん|ちゃん|くん|氏)?(?=\s*(?:https?:\/\/(?:twitter|x)\.com\/\S+|[-=─━*✧☆■●◆▼▽▷▶※【]|$))/gi,
      " "
    )
    .replace(
      /(?:素敵なサムネ(?:イル)?|素敵なイラスト)\s*[☽✧✦◆●■・：:]+\s*[^\n@：:]{1,24}?様(?=\s|$)/g,
      " "
    )
    .replace(
      /(?:サムネイル|サムネ)(?:は|を)?\s*(?:[^\n@：:]{1,20}(?:ちゃん|さん|様|くん|先輩)[!！]*\s*(?:ありがとうございます[!！]*\s*)?)?@[A-Za-z0-9_.-]+(?!(?:\s+@[A-Za-z0-9_.-]+))/gi,
      " "
    )
    .replace(/サムネイル[^\s@：:]{1,16}(?:さん|くん|ちゃん|様)が用意してくれ[^\s]*/gi, " ")
    .replace(/\bIllust\s*\(\s*Special\s+thanks[^)\n]{0,30}\)\s*[：:]\s*(?:@[A-Za-z0-9_.-]+\s*)+/gi, " ")
    .replace(
      /[^\s、。・\n]{1,20}(?:さん|先輩|ちゃん|くん)の[^\s、。・\n]{2,28}\s+https?:\/\/(?:x|twitter)\.com\/[A-Za-z0-9_]+\/status\/\d+\S*/gi,
      " "
    )
    .replace(/夜見＆でびちゃんの描き下ろし＆デザインになります[。.]?/g, " ")
    .replace(
      /(?<![a-zA-Z0-9_\u3040-\u309F\u30A1-\u30F6\u4E00-\u9FFF])(?:編集|動画編集|MIXミックス|MIX|Mix|Illustration|Illust(?:ration)?)\s*[：:➠]?\s*(?:[^\n@/／|｜:：▼▽■▾●★♡]{0,20}?\s*[（(]?)?@[A-Za-z0-9_.-]+\)?(?:\s+https?:\/\/(?:x|twitter)\.com\/\S+)?/gi,
      " "
    );
}

const HANDLE_BRANCH_SUFFIX_RE = /_(?:nijisanji|2434|y4t4|en|jp|id|kr)$/i;

function collapseAsciiHandleKey(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/**
 * Builds unambiguous lookups from collapsed English names to liver IDs:
 * - `handleMap`: single-word and FirstLast/LastFirst names (length >= 5) for `@handle` mentions
 * - `multiWordMap`: multi-word FirstLast/LastFirst names (length >= 5) for `#hashtag` mentions
 */
function buildUniqueCollapsedHandleMaps(livers: Liver[]): {
  handleMap: Map<string, string>;
  multiWordMap: Map<string, string>;
} {
  const counts = new Map<string, number>();
  const target = new Map<string, string>();
  const multiWordKeys = new Set<string>();

  for (const liver of livers) {
    const parts = liver.nameEn.trim().split(/\s+/).filter(Boolean);
    const keys = new Set<string>();
    const collapsed = collapseAsciiHandleKey(parts.join(""));
    if (collapsed.length >= 5 && !GENERIC_COLLAB_ALIAS_SKIP.has(collapsed)) {
      keys.add(collapsed);
      if (parts.length >= 2) multiWordKeys.add(collapsed);
    }
    if (parts.length === 2) {
      const reversed = collapseAsciiHandleKey(`${parts[1]}${parts[0]}`);
      if (reversed.length >= 5 && !GENERIC_COLLAB_ALIAS_SKIP.has(reversed)) {
        keys.add(reversed);
        multiWordKeys.add(reversed);
      }
    }
    for (const key of keys) {
      counts.set(key, (counts.get(key) ?? 0) + 1);
      target.set(key, liver.id);
    }
  }

  const handleMap = new Map<string, string>();
  const multiWordMap = new Map<string, string>();
  for (const [key, count] of counts.entries()) {
    if (count === 1) {
      const id = target.get(key);
      if (id) {
        handleMap.set(key, id);
        if (multiWordKeys.has(key)) multiWordMap.set(key, id);
      }
    }
  }
  return { handleMap, multiWordMap };
}

function extractMentionedCollapsedTagLiverIds(
  text: string,
  lookupMap: Map<string, string>,
  prefix: "@" | "#"
): Set<string> {
  const matched = new Set<string>();
  const targetText =
    prefix === "@"
      ? text.replace(/(@[a-z0-9_.-]{4,})(?=@[a-z0-9_.-]{4,})/gi, "$1 ")
      : text;
  const tokenBody = prefix === "@" ? "[a-z0-9_.-]{5,}" : "[a-z0-9_]{5,}";
  const re = new RegExp(`(?<![a-z0-9_])${prefix}(${tokenBody})(?![a-z0-9_])`, "gi");
  for (const match of targetText.matchAll(re)) {
    const rawHandle = match[1];
    if (!rawHandle) continue;
    const stripped = rawHandle.replace(HANDLE_BRANCH_SUFFIX_RE, "");
    const key = collapseAsciiHandleKey(stripped);
    const liverId = lookupMap.get(key);
    if (liverId) matched.add(liverId);
  }
  return matched;
}

function normalize(input: string): string {
  return input.toLowerCase().replace(/\s+/g, " ").trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildAmbiguousAliasSet(livers: Liver[]): Set<string> {
  const counts = new Map<string, number>();
  for (const liver of livers) {
    const uniqueCandidates = new Set(
      [liver.nameJa, liver.nameEn, ...liver.aliases]
        .map((s) => normalize(s))
        .filter((s) => s.length >= 2)
    );
    for (const c of uniqueCandidates) {
      counts.set(c, (counts.get(c) ?? 0) + 1);
    }
  }
  const ambiguous = new Set<string>();
  for (const [c, count] of counts.entries()) {
    if (count > 1) ambiguous.add(c);
  }
  return ambiguous;
}

function matchesCandidateName(
  rawNoUrl: string,
  normalizedNoUrl: string,
  rawCandidate: string
): boolean {
  const trimmed = rawCandidate.trim();
  const c = normalize(trimmed);
  if (c === "叶") {
    return /(?:^|[\s/／・×xX＆&+＋,、|｜【「『(（#＃])叶(?=$|[\s/／・×xX＆&+＋,、|｜】」』)）#＃]|さん|くん|先輩|ちゃん|[とのがをはも])/.test(
      normalizedNoUrl
    );
  }
  if (c.length < 2 || GENERIC_COLLAB_ALIAS_SKIP.has(c)) return false;

  if (DISTINCTIVE_HIRAGANA_SUBSTRINGS.has(c)) {
    return normalizedNoUrl.includes(c);
  }

  if (ASCII_NAME_RE.test(c)) {
    if (c.length <= 3) {
      const re = new RegExp(`(^|[^a-zA-Z0-9_])${escapeRegExp(trimmed)}([^a-zA-Z0-9_]|$)`);
      return re.test(rawNoUrl);
    }
    const re = new RegExp(`(^|[^a-z0-9])${escapeRegExp(c)}([^a-z0-9]|$)`, "i");
    return re.test(normalizedNoUrl);
  }

  if (KATAKANA_ONLY_RE.test(c) && c.length <= 3) {
    const re = new RegExp(
      `(?<!${KATAKANA_CHAR_CLASS})${escapeRegExp(c)}(?!${KATAKANA_CHAR_CLASS}|編|視点|ルート)`
    );
    return re.test(normalizedNoUrl);
  }

  if (KATAKANA_ONLY_RE.test(c) && c.length >= 4) {
    const re = new RegExp(`(?<!${KATAKANA_LETTER_CLASS})${escapeRegExp(c)}`);
    return re.test(normalizedNoUrl);
  }

  if (HIRAGANA_PURE_RE.test(c) && c.length <= 4) {
    const escaped = escapeRegExp(c);
    const hasTrailingHonorific = /(?:さん|ちゃん|くん)$/.test(c);
    const suffixBoundary = hasTrailingHonorific
      ? `(?!${ALL_JA_CHAR_CLASS})|(?=[とのがをはも]|${JAPANESE_HONORIFICS})`
      : c.length === 4
        ? `(?!${ALL_JA_CHAR_CLASS})|(?=${JAPANESE_HONORIFICS}|と(?![\\u3040-\\u309F]))`
        : `(?!${ALL_JA_CHAR_CLASS})|(?=${JAPANESE_HONORIFICS})`;
    const re = new RegExp(
      `(?<!${ALL_JA_CHAR_CLASS})${escaped}(?:${suffixBoundary})|(?<=[とやも])${escaped}(?=${JAPANESE_HONORIFICS})`
    );
    return re.test(normalizedNoUrl);
  }

  if (KANJI_2_RE.test(c)) {
    const re = new RegExp(`${escapeRegExp(c)}(?!${KATAKANA_LETTER_CLASS})`);
    return re.test(normalizedNoUrl);
  }

  return normalizedNoUrl.includes(c);
}

const TOPIC_MENTION_TITLE_RE =
  /([^\s、。・/／|｜【】「」『』()（）#＃]{2,24})を巡(?:って|る(?:争い|戦い|議論|騒動))/g;

const SOLO_TOPIC_MENTION_TITLE_PATTERNS: readonly RegExp[] = [
  /[^\s、。・/／|｜【】「」『』()（）#＃]{1,12}が思う([^\s、。・/／|｜【】「」『』()（）#＃]{2,24})の(?:すっきゃねん|好きな|いい|良い|すごい)?[^\s#＃]{0,6}(?:ところ|とこ|魅力|良さ)/g,
  /を([^\s、。・/／|｜【】「」『』()（）!！?？#＃]{2,24})に例えて/g,
  /([^\s、。・/／|｜【】「」『』()（）!！?？#＃]{2,24})(?:さん|くん|ちゃん|先輩|氏)?(?:オススメ|おすすめ)の/g,
];

interface DuoComboRule {
  label: string;
  members: readonly [string, string];
  pattern: RegExp;
  /** Limit matching to title when the unit/combo name commonly appears in solo description footers. */
  titleOnly?: boolean;
}

const DUO_COMBO_RULES: readonly DuoComboRule[] = [
  { label: "ソフィろこ", members: ["sophia-valentine", "roco-kaburaki"], pattern: /(?:ソフィろこ|そふぃろこ)/ },
  { label: "ベルアン", members: ["belmond-banderas", "ange-katrina"], pattern: /(?:ベルアン|べるあん)/ },
  { label: "さくゆい", members: ["saku-sasaki", "yuika-shiina"], pattern: /(?:さくゆい|\bsakuyui\b)/i },
  { label: "Crossick", members: ["kana-sukoya", "tomoe-shirayuki"], pattern: /(?:\bcrossick\b|クロシック)/i },
  { label: "えりぶり", members: ["ayato-hitotsubashi", "sakyo-itsuki"], pattern: /えりぶり/ },
  { label: "おしぃりぃ", members: ["yuika-shiina", "ririmu-makaino"], pattern: /おしぃりぃ/ },
  { label: "リゼるる", members: ["lize-helesta", "lulu-suzuhara"], pattern: /リゼるる/ },
  { label: "でびるる", members: ["debidebi-debiru", "lulu-suzuhara"], pattern: /でびるる/ },
  { label: "紅ズワイガニ", members: ["manami-aizono", "akina-saegusa"], pattern: /紅ズワイガニ|紅ずわいがに/ },
  { label: "スローンズ", members: ["lauren-iroas", "axia-krone"], pattern: /(?:スローンズ|\bthronez\b)/i },
  { label: "LAN_Nee3s", members: ["layla-alstroemeria", "nara-haramaung"], pattern: /\blan_?nee3s\b/i },
  { label: "ChroNoiR", members: ["kuzuha", "kanae"], pattern: /(?:\bchronoir\b|くろのわ|クロノワ)/i, titleOnly: true },
  { label: "咎人", members: ["kenmochi-toya", "gaku-fushimi"], pattern: /(?:咎人|とがびと)/, titleOnly: true },
  { label: "舞元力一", members: ["maimoto-keisuke", "rikiichi-joe"], pattern: /舞元力一/, titleOnly: true },
  { label: "Denauth", members: ["klara-charmwood", "ryoma-barrenwort"], pattern: /\bdenauth\b/i, titleOnly: true },
  { label: "うみゃみー", members: ["madoka-minamo", "ayane-shirasa"], pattern: /うみゃみー/, titleOnly: true },
  { label: "RhyZyGy", members: ["taiga-kaminaga", "ryuichiro-yamada"], pattern: /\brhyzygy\b/i, titleOnly: true },
  { label: "ぽっぷん・パーラー", members: ["purin-lala-mode", "pomelo-punch"], pattern: /ぽっぷん[・･]?パーラー|ぽぷぱら/, titleOnly: true },
  { label: "るるあみゃ", members: ["lulu-suzuhara", "kokoro-amamiya"], pattern: /るるあみゃ/, titleOnly: true },
  { label: "らぶスノ", members: ["manami-aizono", "tomoe-shirayuki"], pattern: /(?:らぶスノ|ラブスノ)/ },
];

interface UnitCollabRule {
  unitId: string;
  patternSource: string;
  tightJaSource?: string;
}

const UNIT_COLLAB_RULES: readonly UnitCollabRule[] = [
  { unitId: "voltaction", patternSource: "(?:voltaction|ヴォルタ)", tightJaSource: "ヴォルタ" },
  { unitId: "valz", patternSource: "(?:vΔlz|ヴァルツ|ばるつ)", tightJaSource: "(?:ヴァルツ|ばるつ)" },
  { unitId: "3skm", patternSource: "(?:\\b3skm\\b|すくみ)", tightJaSource: "すくみ" },
  { unitId: "splare", patternSource: "(?:すぷれあ|\\bsplare\\b)", tightJaSource: "すぷれあ" },
  { unitId: "krisis", patternSource: "\\bkrisis\\b" },
  { unitId: "by-the-beat", patternSource: "(?:\\bby\\s*the\\s*beat\\b|\\bbtb\\b)" },
  { unitId: "rof-mao", patternSource: "(?:\\brof-mao\\b|ろふまお)", tightJaSource: "ろふまお" },
  { unitId: "sanbaka", patternSource: "さんばか", tightJaSource: "さんばか" },
  { unitId: "idios", patternSource: "(?:\\bidios\\b|いでぃおす)", tightJaSource: "いでぃおす" },
  { unitId: "oriens", patternSource: "(?:\\boriens\\b|オリエンス)", tightJaSource: "オリエンス" },
  { unitId: "dytica", patternSource: "(?:\\bdytica\\b|ディティカ)", tightJaSource: "ディティカ" },
  { unitId: "speciale", patternSource: "(?:\\bspeciale\\b|すぺしゃーれ)", tightJaSource: "すぺしゃーれ" },
  { unitId: "ayakaki", patternSource: "(?:あやかき|いずれ菖蒲か杜若)", tightJaSource: "あやかき" },
  { unitId: "yoiyume", patternSource: "(?:よいゆめ|今宵、××と夢を見る)", tightJaSource: "よいゆめ" },
  { unitId: "xsoleil", patternSource: "\\bxsoleil\\b" },
  { unitId: "lazulight", patternSource: "\\blazulight\\b" },
];

interface SubgroupCollabRule {
  unitId: string;
  members: readonly string[];
  pattern: RegExp;
}

const SUBGROUP_COLLAB_RULES: readonly SubgroupCollabRule[] = [
  {
    unitId: "y4t4-boys",
    members: ["onotora", "daichi-tsukahara", "rayon", "eita-kuri"],
    pattern: /Y4T4男/i,
  },
  {
    unitId: "nijisanji-busters",
    members: [
      "chaika-hanabatake",
      "ange-katrina",
      "rito-usami",
      "kenmochi-toya",
      "nes-sakaki",
      "saku-sasaki",
      "sango-suo",
      "furen-e-lustario",
    ],
    pattern: /にじさんじバスターズ/,
  },
  {
    unitId: "krisisis",
    members: ["yu-q-wilson", "vantacrow-bringer", "vezalius-bandage", "claude-clawmark"],
    pattern: /\bkrisisis\b/i,
  },
  {
    unitId: "nova-en",
    members: ["shu-yamino", "luca-kaneshiro", "sonny-brisko", "ren-zotto"],
    pattern: /NØVA\s+(?:plays|collab)\b/i,
  },
];

const MUSIC_UNIT_MV_RULES: readonly SubgroupCollabRule[] = [
  {
    unitId: "lolicoroll",
    members: ["kokoro-amamiya", "lain-paterson", "luis-cammy"],
    pattern: /ロリコロール/,
  },
];

const UNIT_TITLE_COLLAB_PHRASES: ReadonlyArray<{ unitId: string; pattern: RegExp }> = [
  { unitId: "krisis", pattern: /\bkrisis\s+word\s+wolf\b/i },
  { unitId: "xsoleil", pattern: /\bxsoleil\s+has\s+gone\b/i },
  { unitId: "lazulight", pattern: /\blazulight\s+3d\b/i },
  { unitId: "idios", pattern: /推し色QTTA最強決定戦.*【\s*Idios\s*】/i },
];

const SLASH_UNIT_PAIR_PHRASES: ReadonlyArray<{ unitIds: readonly [string, string]; pattern: RegExp }> = [
  {
    unitIds: ["voltaction", "3skm"],
    pattern: /(?:voltaction|ヴォルタ)\s*\/\s*(?:3skm|すくみ)|(?:3skm|すくみ)\s*\/\s*(?:voltaction|ヴォルタ)/i,
  },
];

const UNIT_COLLAB_SKIP_TITLE_RE = /もし|想像|妄想|振り返|思い出/;
const UNIT_SUBSET_SUFFIX_SOURCE =
  "(?:の)?(?:女子組|男子組|酒飲み|先輩|後輩|グッズ|ボイス|ライブ|楽曲|曲|オリ曲|切り抜き|記念|イラスト|まとめ)";

function resolveActiveUnitMemberIds(unitId: string, livers: Liver[]): string[] {
  return livers
    .filter(
      (liver) =>
        liver.status === "active" &&
        (liver.waveId === unitId || liver.unitIds.includes(unitId))
    )
    .map((liver) => liver.id);
}

function toFullWidthDigits(n: number): string {
  return String(n).replace(/[0-9]/g, (d) => String.fromCharCode(d.charCodeAt(0) + 0xfee0));
}

function extractExplicitUnitCollabLiverIds(
  cleanedTitle: string,
  hostLiverId: string,
  livers: Liver[],
  cleanedDescription = ""
): Array<{ liverId: string; unitId: string }> {
  if (!cleanedTitle) return [];
  if (UNIT_COLLAB_SKIP_TITLE_RE.test(cleanedTitle) && !/集合/.test(cleanedTitle)) return [];
  if (inferStreamType(cleanedTitle, 1) === "music") return [];

  const memberCache = new Map<string, string[]>();
  const getMembers = (unitId: string): string[] => {
    const cached = memberCache.get(unitId);
    if (cached) return cached;
    const resolved = resolveActiveUnitMemberIds(unitId, livers);
    memberCache.set(unitId, resolved);
    return resolved;
  };

  const results: Array<{ liverId: string; unitId: string }> = [];
  const seen = new Set<string>();
  const addUnit = (unitId: string, members: string[]) => {
    for (const liverId of members) {
      if (liverId === hostLiverId || seen.has(liverId)) continue;
      seen.add(liverId);
      results.push({ liverId, unitId });
    }
  };

  // 1. Pairwise cross-unit collab (e.g. "VΔLZ×すぷれあ", "VOLTACTION×3SKM", "ヴォルタもすくみも")
  for (let i = 0; i < UNIT_COLLAB_RULES.length; i++) {
    const ruleA = UNIT_COLLAB_RULES[i]!;
    const membersA = getMembers(ruleA.unitId);
    if (membersA.length < 2) continue;

    for (let j = i + 1; j < UNIT_COLLAB_RULES.length; j++) {
      const ruleB = UNIT_COLLAB_RULES[j]!;
      const membersB = getMembers(ruleB.unitId);
      if (membersB.length < 2) continue;
      if (!membersA.includes(hostLiverId) && !membersB.includes(hostLiverId)) continue;

      const pairPattern = new RegExp(
        `(?:${ruleA.patternSource})(?:\\s*さん)?\\s*(?:[×✕＆&と]|\\bvs\\.?\\b)\\s*(?:${ruleB.patternSource})(?!\\s*${UNIT_SUBSET_SUFFIX_SOURCE})|` +
          `(?:${ruleB.patternSource})(?:\\s*さん)?\\s*(?:[×✕＆&と]|\\bvs\\.?\\b)\\s*(?:${ruleA.patternSource})(?!\\s*${UNIT_SUBSET_SUFFIX_SOURCE})|` +
          `(?:${ruleA.patternSource})も\\s*(?:${ruleB.patternSource})\\s*も(?!\\s*${UNIT_SUBSET_SUFFIX_SOURCE})|` +
          `(?:${ruleB.patternSource})も\\s*(?:${ruleA.patternSource})\\s*も(?!\\s*${UNIT_SUBSET_SUFFIX_SOURCE})`,
        "i"
      );
      const tightPattern =
        ruleA.tightJaSource && ruleB.tightJaSource
          ? new RegExp(
              `(?:${ruleA.tightJaSource}${ruleB.tightJaSource}|${ruleB.tightJaSource}${ruleA.tightJaSource})(?!\\s*${UNIT_SUBSET_SUFFIX_SOURCE})`
            )
          : null;

      if (pairPattern.test(cleanedTitle) || (tightPattern && tightPattern.test(cleanedTitle))) {
        addUnit(ruleA.unitId, membersA);
        addUnit(ruleB.unitId, membersB);
      }
    }
  }

  // 2. Host's own unit in explicit accompaniment context (e.g. "with ヴォルタdeリベンジ", "w/BY THE BEAT", "頭はヴォルタで！！")
  for (const rule of UNIT_COLLAB_RULES) {
    const members = getMembers(rule.unitId);
    if (members.length < 2 || !members.includes(hostLiverId)) continue;

    const withRe = new RegExp(
      `(?<![a-zA-Z0-9])(?:with|w/)\\s*(?:${rule.patternSource})(?:$|(?=[\\s(（【\\[)）】\\]!！?？.,、。])|(?=de(?![a-zA-Z])))(?!\\s*${UNIT_SUBSET_SUFFIX_SOURCE})`,
      "i"
    );
    const deRe = new RegExp(
      `(?:^|[^a-zA-Z0-9ァ-ヶー]|は)(?:${rule.patternSource})(?:で[!！]{1,}|と過ごす|と遊ぶ|とコラボ)(?![a-zA-Z0-9ぁ-んァ-ヶ一-龥])`
    );
    const countMatchRe = new RegExp(
      `(?:^|[^0-9０-９])(?:${members.length}|${toFullWidthDigits(members.length)})人で`
    );
    const lastUnitRe = new RegExp(
      `(?:20\\d{2}\\s*)?ラスト\\s*(?:${rule.patternSource})(?![a-zA-Z0-9ぁ-んァ-ヶ一-龥])`,
      "i"
    );
    const combinedUnitText = cleanedDescription
      ? `${cleanedTitle}\n${cleanedDescription}`
      : cleanedTitle;
    if (
      withRe.test(cleanedTitle) ||
      deRe.test(cleanedTitle) ||
      (countMatchRe.test(cleanedTitle) && lastUnitRe.test(combinedUnitText))
    ) {
      addUnit(rule.unitId, members);
    }
  }

  // 3. Explicit unit-event title phrases (e.g. "Krisis Word Wolf", "LAZULIGHT 3D ...", "XSOLEIL Has Gone ...")
  for (const phrase of UNIT_TITLE_COLLAB_PHRASES) {
    const members = getMembers(phrase.unitId);
    if (members.length < 2 || !members.includes(hostLiverId)) continue;
    if (phrase.pattern.test(cleanedTitle)) {
      addUnit(phrase.unitId, members);
    }
  }

  // 4. Explicit slash-separated cross-unit collabs (e.g. "VOLTACTION/3SKM")
  if (!/切り抜き/.test(cleanedTitle)) {
    for (const pair of SLASH_UNIT_PAIR_PHRASES) {
      if (!pair.pattern.test(cleanedTitle)) continue;
      const membersA = getMembers(pair.unitIds[0]);
      const membersB = getMembers(pair.unitIds[1]);
      if (!membersA.includes(hostLiverId) && !membersB.includes(hostLiverId)) continue;
      addUnit(pair.unitIds[0], membersA);
      addUnit(pair.unitIds[1], membersB);
    }
  }

  // 5. Fixed-roster subgroup collabs (e.g. "Y4T4男")
  for (const subgroup of SUBGROUP_COLLAB_RULES) {
    if (!subgroup.members.includes(hostLiverId)) continue;
    if (subgroup.pattern.test(cleanedTitle)) {
      addUnit(subgroup.unitId, [...subgroup.members]);
    }
  }

  return results;
}

export function extractCollaborators(
  stream: RawStreamMetadata,
  livers: Liver[]
): ExtractionResult {
  if (isMembersOnlyStream(stream)) {
    return {
      excluded: true,
      reason: "members_only_excluded",
      participantIds: [],
      matchedBy: {},
    };
  }

  const normalizedTitle = stream.title.normalize("NFC");
  const normalizedDescription = stream.description.normalize("NFC");
  const cleanedTitle = stripCollabPromoBoilerplate(normalizedTitle);
  const descriptionForStrip =
    !/(?:コラボ|ゲスト|凸待ち|サシ飲み|\bw\/|\bwith\b)/i.test(normalizedTitle)
      ? (normalizedDescription.includes("\n")
          ? normalizedDescription.replace(/(?:^|\n)\s*話したこと[：:][^\n]{1,240}/g, "\n")
          : normalizedDescription
        ).replace(
          /話したこと[：:][\s\S]{1,240}?(?=\s+(?:皆様こんばんは|今日も1日お疲れ|美紅のノクターにゃルラジオ|❁|▼|◆|■)|$)/g,
          " "
        )
      : normalizedDescription;
  let cleanedDescription = stripCollabPromoBoilerplate(
    stripCollabDescriptionBoilerplate(descriptionForStrip)
  );
  if (/試聴動画/.test(normalizedTitle) && /ルート/.test(normalizedTitle)) {
    cleanedDescription = cleanedDescription
      .replace(/[^\s×]{1,20}×[^\sに]{1,20}による.{0,30}?(?:ASMR)?ボイスが発売しました[！!]?/g, " ")
      .replace(/[^\sと]{1,20}と[^\sに]{1,20}に取り合われる/g, " ")
      .replace(/[^\s／/]{1,20}ルートセット[^\s]*/g, " ");
  }
  const topicTargets: string[] = [];
  for (const m of cleanedTitle.matchAll(TOPIC_MENTION_TITLE_RE)) {
    if (m[1]) topicTargets.push(m[1]);
  }
  let titleWithoutTopic = cleanedTitle.replace(TOPIC_MENTION_TITLE_RE, " ");
  let descWithoutTopic = cleanedDescription.replace(TOPIC_MENTION_TITLE_RE, " ");
  if (!/(?:コラボ|ゲスト|対談|凸待ち|逆凸)/.test(cleanedTitle)) {
    for (const pattern of SOLO_TOPIC_MENTION_TITLE_PATTERNS) {
      for (const m of titleWithoutTopic.matchAll(pattern)) {
        if (m[1]) topicTargets.push(m[1]);
      }
      titleWithoutTopic = titleWithoutTopic.replace(pattern, " ");
      descWithoutTopic = descWithoutTopic.replace(pattern, " ");
    }
  }
  const titleWithoutTopicNorm = normalize(titleWithoutTopic.replace(URL_RE, " "));
  const cleanedForCollabRaw = `${titleWithoutTopic}\n${descWithoutTopic}`;
  let cleanedForCollab = /@sudama_chitose\b/i.test(cleanedForCollabRaw)
    ? cleanedForCollabRaw.replace(/\bChitose\b/gi, " ")
    : cleanedForCollabRaw;
  if (/焔魔\s*るり|enma\s*ruri/i.test(cleanedForCollabRaw) && !/栞葉/.test(cleanedForCollabRaw)) {
    cleanedForCollab = cleanedForCollab.replace(/(?:\bRuri(?:-?chan)?\b|ルリ(?:ちゃん)?)/gi, " ");
  }
  if (
    /(?:ペトラ\s*ナイトメア|@ptrrr_nightmare\b|petra\s*nightmare)/i.test(cleanedForCollabRaw) &&
    !/(?:ペトラ[・\s]?グリン|petra\s*gurin|@petra_gurin\b)/i.test(cleanedForCollabRaw)
  ) {
    cleanedForCollab = cleanedForCollab
      .replace(/(?:ペトラ\s*ナイトメア|@ptrrr_nightmare\b|petra\s*nightmare)/gi, " ")
      .replace(/ペトラ(?:さん|ちゃん|くん|様|先輩|氏)?|\bPetra(?:-?san|-?chan)?\b/gi, " ");
  }
  if (
    (/#?にじさんじサイレン甲子園/.test(normalizedTitle) || /全部わたくし/.test(normalizedTitle)) &&
    !/樋口\s*楓|@HiguchiKaede\b/i.test(cleanedForCollabRaw)
  ) {
    cleanedForCollab = cleanedForCollab.replace(/でろーん監督/g, " ");
  }
  if (
    /とっておきの一撃を！?/.test(cleanedForCollab) &&
    stream.hostLiverId !== "nes-sakaki" &&
    !/榊\s*ネス\s*(?:先輩|せんぱい|さん|くん)?と(?:踊|歌|コラボ)/.test(cleanedForCollab)
  ) {
    cleanedForCollab = cleanedForCollab.replace(
      /(?:榊\s*ネス|ネス)\s*(?:先輩|せんぱい|さん|くん|君|P)?(?:の[!！]*|がボカロPの曲)?|@SakakiNess\b/gi,
      " "
    );
  }
  if (
    /(?:#?Cheeky\s*Wink|#?初恋リプライ)/i.test(cleanedForCollab) &&
    !/星川\s*(?:先輩|さん|ちゃん)?と踊/i.test(cleanedForCollab)
  ) {
    cleanedForCollab = cleanedForCollab.replace(/#星川サラ/g, " ");
  }
  if (
    /(?:#?テキトーリョク|#?テキトーダンス)/i.test(cleanedForCollab) &&
    !/(?:葛葉|kuzuha)\s*(?:先輩|さん|くん)?と(?:踊|歌)/i.test(cleanedForCollab)
  ) {
    cleanedForCollab = cleanedForCollab.replace(
      /(?:葛葉(?:さん|ｧさん|先輩)?(?:の)?|\/?\s*#?葛葉(?:\s*先輩)?|@Kuzuha\b)/gi,
      " "
    );
  }
  if (
    /#?ボクラノヨル/.test(cleanedForCollab) &&
    stream.hostLiverId !== "meruto-kuramochi" &&
    !/(?:倉持\s*めると|めると)\s*(?:先輩|さん|ちゃん)?と(?:踊|歌|コラボ)/.test(cleanedForCollab)
  ) {
    cleanedForCollab = cleanedForCollab.replace(
      /(?:倉持\s*めると|めると)(?:\s*(?:先輩|さん|ちゃん))?の(?:オリ曲|曲)?|\/?\s*#?倉持\s*めると/g,
      " "
    );
  }
  if (
    /#?アイスブレイクブレイカー/i.test(cleanedForCollab) &&
    !/(?:甲斐田\s*晴|kaida\s*haru)\s*(?:先輩|さん|くん)?と(?:踊|歌)/i.test(cleanedForCollab)
  ) {
    cleanedForCollab = cleanedForCollab.replace(
      /(?:\/?\s*#?甲斐田\s*晴(?:\s*氏)?|@KaidaHaru\b)/gi,
      " "
    );
  }
  if (
    /(?:#?OBF\b|おけつぶんぶんフェスティバル)/i.test(cleanedForCollab) &&
    !/ジョー・?力一\s*(?:先輩|さん|氏)?と(?:踊|歌|弾)/i.test(cleanedForCollab)
  ) {
    cleanedForCollab = cleanedForCollab.replace(
      /(?:\/?\s*#?ジョー・?力一(?:\s*(?:先輩|さん|氏))?|@JoeRikiichi\b)/gi,
      " "
    );
  }
  if (
    /#?マティーニダンス/.test(cleanedForCollab) &&
    stream.hostLiverId !== "kisara" &&
    !/綺沙良\s*(?:先輩|さん|ちゃん)?と(?:踊|歌|コラボ)/.test(cleanedForCollab)
  ) {
    cleanedForCollab = cleanedForCollab.replace(
      /(?:\/?\s*#綺沙良|綺沙良(?:さん|先輩|ちゃん)?の[『「\s]*#?マティーニダンス[』」\s]*)/g,
      " "
    );
  }
  if (
    /(?:踊ると見せかけ|#?フェイント返し)/.test(cleanedForCollab) &&
    stream.hostLiverId !== "nes-sakaki" &&
    !/榊\s*ネス\s*(?:先輩|さん|くん)?と踊ってみた/.test(cleanedForCollab)
  ) {
    cleanedForCollab = cleanedForCollab.replace(
      /#?榊\s*ネス(?:\s*(?:先輩|さん|くん))?(?:\s*と踊ると見せかけ(?:ました)?[!！]?)?/g,
      " "
    );
  }
  for (const combo of DUO_COMBO_RULES) {
    if (!combo.titleOnly && !combo.members.includes(stream.hostLiverId)) {
      const globalPattern = new RegExp(
        combo.pattern.source,
        combo.pattern.flags.includes("g") ? combo.pattern.flags : `${combo.pattern.flags}g`
      );
      cleanedForCollab = cleanedForCollab.replace(globalPattern, " ");
    }
  }
  const normalized = normalize(cleanedForCollab);
  const rawNoUrl = cleanedForCollab
    .replace(URL_RE, " ")
    // Strip compound @handles (containing _, -, or digits) for plain-name matching;
    // exact xHandle and full FirstLast/LastFirst @handle mentions already ran above.
    .replace(/@\s*[a-z0-9_.-]*[_0-9-][a-z0-9_.-]*/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  const normalizedNoUrl = rawNoUrl.toLowerCase();
  const ambiguousAliases = buildAmbiguousAliasSet(livers);
  const { handleMap, multiWordMap } = buildUniqueCollapsedHandleMaps(livers);
  const mentionedHandleIds = extractMentionedCollapsedTagLiverIds(cleanedForCollab, handleMap, "@");
  const mentionedHashtagIds = extractMentionedCollapsedTagLiverIds(
    cleanedForCollab.replace(URL_RE, " "),
    multiWordMap,
    "#"
  );

  const topicOnlyLiverIds = new Set<string>();
  if (topicTargets.length > 0) {
    for (const liver of livers) {
      if (liver.id === stream.hostLiverId) continue;
      const candidates = [liver.nameJa, liver.nameEn, ...liver.aliases].filter(
        (c) => !ambiguousAliases.has(normalize(c))
      );
      const mentionedAsTopic = topicTargets.some((target) => {
        const normTarget = normalize(target);
        return candidates.some((c) => matchesCandidateName(target, normTarget, c));
      });
      if (!mentionedAsTopic) continue;
      const alsoInTitleOutsideTopic = candidates.some((c) =>
        matchesCandidateName(titleWithoutTopic, titleWithoutTopicNorm, c)
      );
      if (!alsoInTitleOutsideTopic) {
        topicOnlyLiverIds.add(liver.id);
      }
    }
  }

  const participants = new Set<string>([stream.hostLiverId]);
  const matchedBy: Record<string, string[]> = {};

  for (const combo of DUO_COMBO_RULES) {
    if (combo.members[0] !== stream.hostLiverId && combo.members[1] !== stream.hostLiverId) {
      continue;
    }
    const targetText = combo.titleOnly ? cleanedTitle : cleanedForCollab;
    if (combo.pattern.test(targetText)) {
      const partnerId =
        combo.members[0] === stream.hostLiverId ? combo.members[1] : combo.members[0];
      participants.add(partnerId);
      const prev = matchedBy[partnerId] ?? [];
      matchedBy[partnerId] = [...prev, `combo:${combo.label}`];
    }
  }

  for (const { liverId, unitId } of extractExplicitUnitCollabLiverIds(
    cleanedTitle,
    stream.hostLiverId,
    livers,
    cleanedDescription
  )) {
    participants.add(liverId);
    const prev = matchedBy[liverId] ?? [];
    matchedBy[liverId] = [...prev, `unit:${unitId}`];
  }

  if (
    /(?:Dance\s*MV|\bMV\b|オリジナル曲)/i.test(cleanedTitle) &&
    !/(?:練習|ソロ)/.test(cleanedTitle)
  ) {
    for (const unit of MUSIC_UNIT_MV_RULES) {
      if (!unit.members.includes(stream.hostLiverId) || !unit.pattern.test(cleanedTitle)) {
        continue;
      }
      for (const memberId of unit.members) {
        if (memberId === stream.hostLiverId) continue;
        participants.add(memberId);
        const prev = matchedBy[memberId] ?? [];
        matchedBy[memberId] = [...prev, `unit_mv:${unit.unitId}`];
      }
    }
  }

  for (const liver of livers) {
    if (liver.id === stream.hostLiverId) continue;

    const reasons: string[] = [];

    if (cleanedForCollab.includes(liver.youtubeChannelId)) {
      reasons.push("youtube_channel_id");
    }
    if (
      liver.xHandle &&
      new RegExp(
        `(?<![a-z0-9_])${escapeRegExp(`@${liver.xHandle.toLowerCase()}`)}(?![a-z0-9_])`
      ).test(normalized)
    ) {
      reasons.push("x_handle");
    }
    if (mentionedHandleIds.has(liver.id)) {
      reasons.push("youtube_handle");
    }
    if (mentionedHashtagIds.has(liver.id)) {
      reasons.push("name_hashtag");
    }

    if (!topicOnlyLiverIds.has(liver.id)) {
      const candidates = [liver.nameJa, liver.nameEn, ...liver.aliases];
      if (liver.nameJa.includes("・")) {
        const dotlessJa = liver.nameJa.replace(/・/g, "");
        if (dotlessJa.length >= 5) {
          candidates.push(dotlessJa);
        }
      }
      for (const candidate of candidates) {
        const c = normalize(candidate);
        if (ambiguousAliases.has(c)) continue;
        if (matchesCandidateName(rawNoUrl, normalizedNoUrl, candidate)) {
          reasons.push(`name:${candidate}`);
          break;
        }
      }
      if (
        reasons.length === 0 &&
        liver.id === "yuhi-riri" &&
        new RegExp(`(?<!${KATAKANA_CHAR_CLASS})リリと(?:踊|歌|コラボ)`).test(rawNoUrl)
      ) {
        reasons.push("name:リリ");
      }
    }

    if (reasons.length > 0) {
      participants.add(liver.id);
      const prev = matchedBy[liver.id] ?? [];
      matchedBy[liver.id] = [...prev, ...reasons];
    }
  }

  return {
    excluded: false,
    participantIds: Array.from(participants),
    matchedBy,
  };
}

export function inferStreamType(
  title: string,
  participantCount: number,
  fallback?: string
): Stream["streamType"] {
  const streamTypeTitle = title.replace(
    /\bbefore\s+[^.!?\n]{0,40}(?<![a-z])mv(?:\s+premiere)?(?![a-z])/gi,
    " "
  );
  if (
    /歌枠|歌ってみ(?:た|ました)|踊ってみ(?:た|ました)|(?:#|【\s*)(?:歌みた|踊みた)|歌リレー|歌コラボ|オリジナル曲|オリジナルソング|オリ曲|アカペラ|弾き語り|演奏動画|演奏してみた|弾いてみた|ミニライブ|アコースティック(?:バンド)?演奏|ピアノ初見耳コピ|全体曲|\bsolo\s*(?:short\s*)?ver(?:sion)?\b|(?<!\b(?:pc|steam|switch|ps4|ps5|xbox|demo|trial|beta|alpha)\s)\bver\.(?!\s*\d)(?=\s|\)|\]|$)|\boriginal\s+song\b|\bkaraoke\b|(?<![a-z])mv(?![a-z])|\bcover(?:ed|s|song)?\b|\bmusic\b|\bsing(?:ing)?\b/i.test(
      streamTypeTitle
    )
  ) {
    return "music";
  }
  if (/誕生日|birthday|周年|anniversary|(?<!有馬)記念(?!日|館|撮影)|\b3d\b/i.test(title)) return "anniversary";
  if (/大会|甲子園|gta|(?<![一乾っ])(?<!朝日)杯|\bfest(?:ival)?\b|祭り/i.test(title)) return "event";
  if (participantCount >= 2) return "collab";
  if (
    fallback === "music" ||
    fallback === "anniversary" ||
    fallback === "event" ||
    fallback === "collab"
  ) {
    return fallback;
  }
  return "live";
}

const GAME_TAG_RULES: Array<[RegExp, string]> = [
  [/minecraft|マイクラ|マインクラフト|にじ鯖|にじサバ|にじクラ|vcraftenchanted|経験値トラップ/i, "Minecraft"],
  [/apex|(?<![ァ-ヴー])エペ(?![ァ-ヴー])|peace祭/i, "APEX Legends"],
  [/valorant|ヴァロ|valo\s*部門|(?:team\s*rolen|麻倉シノ|おーめん).*にじクアドラ|にじクアドラ.*(?:team\s*rolen|麻倉シノ|おーめん)/i, "VALORANT"],
  [/\bgta\s*(?:6|vi)\b|grand\s*theft\s*auto\s*(?:6|vi)\b/i, "GTA VI"],
  [
    /(?<![a-z0-9])gta(?:\s*(?:5|v))?(?![a-z0-9])|にじgta|ストグラ|vcr\s*gta(?:\s*[23])?|スト鯖\s*gta|vcr\s*story|#?vcrstory|#?vstcity|(?<![a-z0-9])#?madtown(?:\s*[αβ])?(?![a-z0-9])|grand\s*theft\s*auto/i,
    "GTA V",
  ],
  [/マリカ|マリオカート|mario\s*kart/i, "Mario Kart"],
  [/スト6|スト６|street\s*fighter|ストリートファイター/i, "Street Fighter 6"],
  [/雀魂|麻雀|じゃんたま|ジャンタマ|mahjong\s*soul|#?にじさんじ\s*l\s*リーグ/i, "雀魂"],
  [/パワプロ|栄冠ナイン/i, "パワプロ"],
  [/スプラ|splatoon|イカ祭り|ビックラン|ビッグラン|サーモンラン/i, "Splatoon"],
  [/ポケモン|ポケットモンスター|pok[eé]mon|ぽこ\s*あ(?:\s*ポケモン)?|ぽこポケ|ポケチャン/i, "ポケモン"],
  [/\bark\b|にじark/i, "ARK"],
  [/モンハン|モンスターハンター|monster\s*hunter|ワイルズ|mhwilds/i, "Monster Hunter"],
  [
    /league\s+of\s+legends|しゃるる杯|(?:#|【\s*|［\s*)ltk\d*\b|\bltk\s+season\b|(?:#|【\s*|［\s*)lol\b|#?にじ(?:さんじ)?lol\b|にじ3D\s*lol\b|(?<=[\u3040-\u30FF\u4E00-\u9FFF])lol(?![a-z0-9])|(?<![a-z0-9])lol\s*(?:カスタム|ランク|配信|練習|本番|大会|スクリム|ソロ|デュオ|フルパ|部門|コラボ|初心者)|(?:ヤスオ|botレーン).*にじクアドラ|にじクアドラ.*(?:ヤスオ|botレーン)/i,
    "League of Legends",
  ],
  [/(?<![A-Za-z0-9])LoL(?![A-Za-z0-9])/, "League of Legends"],
  [/overwatch|オーバーウォッチ|\bow2\b/i, "Overwatch"],
  [/(?<![A-Za-z0-9])OW(?![A-Za-z0-9])/, "Overwatch"],
  [/マスターデュエル|遊戯王|master duel/i, "遊戯王マスターデュエル"],
  [/dead by daylight|\bdbd\b/i, "Dead by Daylight"],
  [/among\s*us|アモアス|あもあす/i, "Among Us"],
  [/trpg|クトゥルフ|\bcoc\b/i, "TRPG"],
  [/elden ring|エルデンリング/i, "Elden Ring"],
  [/スマブラ|smash bros/i, "スマブラ"],
  [/pukey\s*goddess|#pukey\b/i, "PUKEY GODDESS SHOT TRICK"],
  [
    /ゼルダ|zelda|\btloz\b|時のオカリナ|時オカ|ocarina\s+of\s+time|majora's\s+mask|twilight\s+princess|wind\s+waker|breath\s+of\s+the\s+wild|tears\s+of\s+the\s+kingdom/i,
    "ゼルダの伝説",
  ],
  [/恐応研式|恐怖診断/i, "恐応研式 恐怖診断"],
  [/potato\s*please/i, "Potato Please"],
  [/\bdeadlock\b|デッドロック/i, "Deadlock"],
  [/R\.E\.P\.O\.?|(?<![A-Za-z0-9])REPO(?![A-Za-z0-9])|#[Rr][Ee][Pp][Oo]\b/, "R.E.P.O."],
  [/魔法少女ノ魔女裁判|まのさば/i, "魔法少女ノ魔女裁判"],
  [/あつまれ\s*どうぶつの森|あつ森|animal\s*crossing/i, "あつまれ どうぶつの森"],
  [/ペルソナ|\bpersona\s*[345]/i, "ペルソナ"],
  [/ドラクエ|ドラゴンクエスト|dragon\s*quest|\bdqm\d*\b/i, "ドラゴンクエスト"],
  [/バイオハザード|biohazard|resident\s*evil|(?<![ァ-ヴー])リッカー(?![ァ-ヴー])/i, "バイオハザード"],
  [/マリオパーティ|マリオパティー|マリパ|mario\s*party/i, "マリオパーティ"],
  [/tarkov|タルコフ/i, "Escape from Tarkov"],
  [/phasmophobia|ファズモフォビア/i, "Phasmophobia"],
  [/原神|genshin/i, "原神"],
  [/ファイナルファンタジー|final\s*fantasy|\bff\s*(?:7|14|16|xiv|vii)\b/i, "FINAL FANTASY"],
  [/deltarune|デルタルーン/i, "DELTARUNE"],
  [/逆転裁判|ace\s*attorney/i, "逆転裁判"],
  [/スターレイル|star\s*rail/i, "崩壊：スターレイル"],
  [/星のカービィ|カービィ|kirby/i, "星のカービィ"],
  [/ゼンレスゾーンゼロ|ゼンゼロ|zenless/i, "ゼンレスゾーンゼロ"],
  [/hollow\s*knight|silksong/i, "Hollow Knight"],
  [/都市伝説解体センター/i, "都市伝説解体センター"],
  [/8番出口|8番のりば/i, "8番出口"],
  [/学マス|学園アイドルマスター/i, "学園アイドルマスター"],
  [/shadowverse|シャドバ|シャドウバース/i, "Shadowverse"],
  [/ブルーアーカイブ|ブルアカ|blue\s*archive/i, "ブルーアーカイブ"],
  [/プチプラネット|petit\s*planet/i, "プチプラネット"],
  [/path\s*of\s*exile\s*2|\bpoe\s*2\b/i, "Path of Exile 2"],
  [/drunken\s*goddess/i, "Drunken Goddess Reflux"],
  [/\boutlier\b|アウトライアー/i, "OUTLIER"],
  [
    /スーパーマリオ(?!パーティ|パーティー)|super\s*mario(?!\s*party)|ペーパーマリオ|paper\s*mario|マリオ64|マリオギャラクシー|マリオサンシャイン|マリオワンダー|マリオrpg|mario\s*rpg/i,
    "スーパーマリオ",
  ],
  [/パラノマサイト|paranormasight/i, "パラノマサイト"],
  [/メタファー(?:[：:\s]|リファンタジオ)|【[^】]*メタファー[^】]*】|metaphor:\s*refantazio/i, "メタファー：リファンタジオ"],
  [/鳴潮|wuthering\s*waves/i, "鳴潮"],
  [/slay\s*the\s*spire/i, "Slay the Spire"],
  [/逆転検事|ace\s*attorney\s*investigations/i, "逆転検事"],
  [/silent\s*hill|サイレントヒル/i, "SILENT HILL"],
  [/(?:【|［|\[)\s*#?\s*PEAK\s*(?:】|］|\])|#[Pp][Ee][Aa][Kk]\b/, "PEAK"],
  [/龍が如く|\byakuza\b/i, "龍が如く"],
  [/白銀の城|silver\s*palace/i, "白銀の城"],
  [/デュエプレ|デュエル・?マスターズ/i, "デュエプレ"],
  [/valheim|ヴァルヘイム/i, "Valheim"],
  [/ドラゴンボール|dragon\s*ball/i, "ドラゴンボール"],
  [/デジモンストーリー|digimon\s*story/i, "デジモンストーリー"],
  [/(?<![A-Za-z0-9])dayz(?![A-Za-z0-9])|にじ\s*one\s*life/i, "DayZ"],
  [/スイカゲーム|suika\s*game/i, "スイカゲーム"],
  [/goose\s*goose\s*duck/i, "Goose Goose Duck"],
  [/gartic\s*phone/i, "Gartic Phone"],
  [/lobotomy\s*corporation/i, "Lobotomy Corporation"],
  [/bloodborne|ブラッドボーン/i, "Bloodborne"],
  [/アークナイツ[:：]?エンドフィールド|arknights:\s*endfield/i, "アークナイツ：エンドフィールド"],
  [/seven\s*nights?\s*ghost/i, "Seven Nights Ghost"],
  [/sekiro|隻狼/i, "SEKIRO"],
  [/undertale|アンダーテール/i, "UNDERTALE"],
  [/ウマ娘|umamusume/i, "ウマ娘"],
  [/トモダチコレクション|トモコレ/i, "トモダチコレクション"],
  [/skyrim|スカイリム/i, "Skyrim"],
  [/bombanana/i, "BOMBANANA!"],
  [/グランブルーファンタジー|グラブル/i, "グランブルーファンタジー"],
  [/\byapyap\b/i, "YAPYAP"],
  [/ほの暮しの庭|고요한\s*시골\s*정원\s*이야기/i, "ほの暮しの庭"],
  [/夜の植物店|the\s*plant\s*shop/i, "夜の植物店"],
  [/深夜焼肉|midnight\s*yakiniku/i, "深夜焼肉"],
  [/クロノ・?トリガー|chrono\s*trigger/i, "クロノ・トリガー"],
  [/\bpubg\b|パブジ/i, "PUBG"],
  [/darktide/i, "Warhammer 40K: Darktide"],
  [/parking\s*together/i, "Parking Together!"],
  [/テトリス|\btetris(?:\s*99)?\b|ぷよテト/i, "テトリス"],
  [/プロセカ|プロジェクトセカイ/i, "プロジェクトセカイ"],
  [/雨のちハレ女/i, "雨のちハレ女"],
  [/\bmother\s*[123]\b|【\s*mother\s*】|マザー[123]/i, "MOTHER"],
  [/気のせいすぎる\s*(?:rpg|ｒｐｇ)/i, "気のせいすぎるRPG"],
  [/絶対遵守/i, "絶対遵守"],
  [/project\s*zomboid|#?district\s*v\s*2\b/i, "Project Zomboid"],
  [/trees\s*hate\s*you/i, "Trees Hate You"],
  [/now\s*loadingが終わらない/i, "NowLoadingが終わらない"],
  [/ツイステ(?:ッドワンダーランド)?|twisted\s*wonderland/i, "ツイステッドワンダーランド"],
  [/\bfgo\b|fate\/grand\s*order|페그오/i, "Fate/Grand Order"],
  [/呪ショッ?ピング/i, "呪ショッピング"],
  [/\btrash\s*day\b/i, "Trash Day"],
  [/\breshine\b/i, "Reshine"],
  [/リズム天国|rhythm\s*heaven/i, "リズム天国"],
  [/everything\s*is\s*crab/i, "Everything is Crab"],
  [/デジモンアリシオン|digimon\s*alysion/i, "デジモンアリシオン"],
  [/fields\s*of\s*mistria/i, "Fields of Mistria"],
  [/tricky\s*madness/i, "Tricky Madness"],
  [/最後のエレベーター/i, "最後のエレベーター"],
  [/マビノギモバイル|mabinogi\s*mobile/i, "マビノギモバイル"],
  [/japanese\s*ramen\s*simulator/i, "Japanese Ramen Simulator"],
  [/リ・ストーリー|思い出修理屋|\brestory\b/i, "リ・ストーリー: 思い出修理屋-ReStory-"],
  [/ウィズジェネレーション/i, "ウィズジェネレーション"],
  [/kuloniku/i, "KuloNiku: Bowl Up!"],
  [/super\s*battle\s*golf/i, "Super Battle Golf"],
  [/たまごっち|tamagotchi/i, "たまごっち"],
  [/armored\s*core|アーマード・?コア/i, "Armored Core"],
  [/leaf\s*it\s*alone/i, "Leaf it Alone"],
  [/lost\s*judgment|ロストジャッジメント/i, "LOST JUDGMENT"],
  [/レイトン教授/i, "レイトン教授と蒸気の新世界"],
  [/\bwoodo\b/i, "Woodo"],
  [/dinobones/i, "DinoBones"],
  [/アズールプロミリア|azur\s*promilia/i, "アズールプロミリア"],
  [/(?<![A-Za-z0-9])NTE(?![A-Za-z0-9])|ネバエバ|neverness\s*to\s*everness/, "NTE"],
  [/空の軌跡/i, "空の軌跡"],
  [/ドキドキ文芸部|doki\s*doki\s*literature/i, "ドキドキ文芸部"],
  [/風燕伝|where\s*winds\s*meet/i, "風燕伝：Where Winds Meet"],
  [/fears\s*to\s*fathom/i, "Fears to Fathom"],
  [/plants\s*vs\.?\s*zombies|(?<![A-Za-z0-9])pvz(?![A-Za-z0-9])/i, "Plants vs. Zombies"],
  [/cabin\s*factory/i, "The Cabin Factory"],
  [/the\s*classrooms/i, "The Classrooms"],
  [/地獄銭湯/i, "地獄銭湯"],
  [/jump\s*king/i, "Jump King"],
  [/wish\s*impossible/i, "Wish Impossible"],
  [/アビスの宝石職人/i, "アビスの宝石職人"],
  [/the\s*midnight\s*walk/i, "The Midnight Walk"],
  [/endacopia/i, "Endacopia"],
  [/stardew\s*valley|スタバレ/i, "Stardew Valley"],
  [/phantom\s*blade\s*zero/i, "Phantom Blade Zero"],
  [/めっちゃカメレオン|meccha\s*chameleon/i, "めっちゃカメレオン"],
  [/ゴースト\s*トリック|ghost\s*trick/i, "ゴースト トリック"],
  [/アマガミ/i, "アマガミ"],
  [/ルーンファクトリー|rune\s*factory/i, "ルーンファクトリー"],
  [/\baion\s*2\b/i, "AION2"],
  [/moldwasher/i, "Moldwasher"],
  [/little\s*goody\s*two\s*shoes/i, "Little Goody Two Shoes"],
  [/astrophobia/i, "Astrophobia"],
  [/folded\s*fables/i, "Folded Fables"],
  [/bills\s*must\s*be\s*paid/i, "BILLS MUST BE PAID"],
  [/incursion\s*red\s*river/i, "Incursion Red River"],
  [/\bbackrooms\b/i, "Backrooms"],
  [/宇宙恐竜-?ゼットン-?に恋して/i, "宇宙恐竜-ゼットン-に恋して"],
  [/don't\s*drop\s*the\s*cake/i, "Don't Drop The Cake"],
  [/warhammer\s*survivors/i, "Warhammer Survivors"],
  [/dice\s*hoarder/i, "Dice Hoarder"],
  [/strangepool|変なプール/i, "StrangePool"],
  [/fall\s*guys/i, "Fall Guys"],
  [/\bplayrooms\b/i, "PLAYROOMS"],
  [/santa\s*claus\s*in\s*trouble/i, "Santa Claus in Trouble"],
  [/\bliminoid\b/i, "LIMINOID"],
  [/\bball\s*picker\b/i, "BALL PICKER"],
  [/\bpool\s*loop\b/i, "POOL LOOP"],
  [/double\s*whammy/i, "Double Whammy"],
  [/brick\s*by\s*brick/i, "Brick by Brick"],
  [/浮気判定(?:チェック)?シート|これって浮気[？?]?判定シート|is\s*it\s*cheating/i, "浮気判定シート"],
  [/dress\s*maker/i, "Dressmaker"],
  [/\bbig\s*walk\b/i, "Big Walk"],
  [/\bvholume\b/i, "vholume"],
  [/青鬼/i, "青鬼"],
  [/妹に運転(?:を)?教(?:える|わる)/i, "妹に運転を教える"],
  [/tanuki:\s*pon.?s\s*summer|タヌキ[:：]ポンの夏/i, "TANUKI: Pon’s Summer"],
  [/ピクミン|\bpikmin\b/i, "ピクミン"],
  [/sloppy\s*forgeries/i, "Sloppy Forgeries"],
  [/no\s*visitors\s*allowed/i, "No Visitors Allowed"],
  [/just\s*weeding/i, "Just Weeding"],
  [/code\s*vein/i, "CODE VEIN"],
  [/roll\s*for\s*order/i, "Roll for Order"],
  [/dead\s*letter\s*dept/i, "DEAD LETTER DEPT."],
  [/\bportal\s*[12]\b/i, "Portal"],
  [/(?<![A-Za-z0-9])UNO(?![A-Za-z0-9])/, "UNO"],
  [/リングフィット|ring\s*fit/i, "リングフィット アドベンチャー"],
  [/helldivers/i, "Helldivers 2"],
  [/rocket\s*league/i, "Rocket League"],
  [/子育てクイズ/i, "子育てクイズ もっとマイエンジェル"],
  [/鯖サバイバー/i, "鯖サバイバー"],
  [/ラーメンオーケストラ/i, "ラーメンオーケストラ"],
  [/one\s*piece\s*カードゲーム|ワンピカード/i, "ONE PIECEカードゲーム"],
  [/【\s*ハイシン\s*】|ハイシン\s*-?haishin-?|ハイシン.*ルームツアー/i, "ハイシン"],
  [/進撃の巨人|attack\s*on\s*titan/i, "進撃の巨人"],
  [/mega\s*man|ロックマン/i, "ロックマン"],
  [/ドンキーコング|donkey\s*kong/i, "ドンキーコング"],
  [/nintendo\s*switch\s*(?:sports(?:\s*resort)?|resort)/i, "Nintendo Switch Sports"],
  [/地獄アパート/i, "地獄アパート"],
  [/\bratshaker(?:tm)?\b/i, "RATSHAKER"],
  [/rec:?\s*rewind/i, "REC:REWIND"],
  [/\b13z\b|十三座戦記/i, "13Z-十三座戦記-"],
  [/\borbitals\b|オービタルズ/i, "ORBITALS"],
  [/a\s*place\s*for\s*hue/i, "A Place for Hue"],
  [/【\s*the\s*library\s*】/i, "The Library"],
  [/\bthe\s*pale(?:\s*demo)?\b/i, "The Pale"],
  [/shred\s*a\s*billion/i, "SHRED A BILLION"],
  [/the\s*dandelion\s*endures/i, "The Dandelion Endures."],
  [/サンリオ\s*パーティランド|にじパーティランド/i, "サンリオ パーティランド"],
  [/イナイレ|イナズマイレブン/i, "イナズマイレブン"],
  [/ファイアーエムブレム|fire\s*emblem|\bfe\s*万紫千紅/i, "ファイアーエムブレム"],
  [/\b18trip\b|エイトリ/i, "18TRIP"],
  [/グランツーリスモ\s*7?|gran\s*turismo/i, "グランツーリスモ7"],
  [/オブラ・?ディン号|obra\s*dinn/i, "オブラ・ディン号の帰還"],
  [/ネタバレが激しすぎる\s*rpg/i, "ネタバレが激しすぎるRPG"],
  [/i\s*am\s*your\s*beast/i, "I AM YOUR BEAST"],
  [/naraka:\s*bladepoint/i, "Naraka: Bladepoint"],
  [/rwby:\s*grimm\s*eclipse/i, "RWBY: Grimm Eclipse"],
  [/totally\s*reliable\s*delivery/i, "Totally Reliable Delivery Service"],
  [/\bsupernormal\b/i, "SUPERNORMAL"],
  [/\bphotomaly\b/i, "PHOTOMALY"],
  [/\bgateholt\b/i, "GATEHOLT"],
  [/find\s*the\s*needle/i, "Find the needle"],
  [/boo\s*&\s*bones/i, "BOO & BONES"],
  [/desktop\s*explorer/i, "DESKTOP EXPLORER"],
  [/地獄怨[恨根]/i, "地獄怨恨"],
  [/stockroom\s*syndrome/i, "Stockroom Syndrome"],
  [/village\s*in\s*the\s*shade/i, "VILLAGE IN THE SHADE"],
  [/bloodstained/i, "Bloodstained"],
  [/トリッカル|trickcal/i, "トリッカル"],
  [/マダミス|マーダーミステリー/i, "マーダーミステリー"],
  [/\bratopia\b/i, "Ratopia"],
  [/maplestory|メイプルストーリー/i, "MapleStory"],
  [/leviathan:\s*rhino/i, "Leviathan: Rhino"],
  [/megastore:\s*tidy\s*up/i, "Megastore: Tidy Up Together"],
  [/\bratatan\b|ラタタン/i, "RATATAN"],
  [/dave\s*the\s*diver|デイヴ・?ザ・?ダイバー/i, "Dave the Diver"],
  [/coral\s*island|コーラルアイランド/i, "Coral Island"],
  [/\bunderward\b/i, "UNDERWARD"],
  [/夜間警備/i, "夜間警備"],
  [/chants\s*of\s*sennaar/i, "Chants of Sennaar"],
  [/cold\s*shelter/i, "Cold Shelter"],
  [/カニノケンカ|fight\s*crab/i, "カニノケンカ"],
  [/漢字で\s*go(?:go)?/i, "漢字でGO!"],
  [/妖怪ウォッチ|yo-?kai\s*watch/i, "妖怪ウォッチ"],
  [/\baotenjo\b/i, "Aotenjo"],
  [/ポケコロツイン/i, "ポケコロツイン"],
  [/baldur'?s\s*gate\s*3|\bbg3\b/i, "Baldur's Gate 3"],
  [/step\s*theater|ステップシアター/i, "STEP THEATER"],
  [/capsule\s*hotel|カプセルホテル/i, "Capsule Hotel"],
  [/\bsandcastle\b/i, "SANDCASTLE"],
  [/\bam\s+i\s+nima\b/i, "Am I Nima"],
  [/凝視男/i, "凝視男"],
  [/\brest\s+in\s+order\b/i, "Rest in Order"],
  [/round\s*and\s*round\s*inc/i, "Round and Round Inc."],
  [/capcom\s*fighting\s*collection/i, "Capcom Fighting Collection"],
  [/piece\s+and\s+quiet/i, "Piece and Quiet"],
  [/cursed\s*companions?\b|#?cursedcompanions\b/i, "Cursed Companions"],
  [/acts\s+of\s+blood/i, "Acts of Blood"],
  [/that'?s\s*not\s*my\s*neighbor/i, "That's Not My Neighbor"],
  [/インボ[キギ]ア|\binvokyr\b/i, "インボキア"],
  [/escape\s*from\s*playtime/i, "Escape from Playtime"],
  [/her\s*trees/i, "HER TREES: THE PUZZLE HOUSE"],
  [/\bhow\s+to\s+fish\b/i, "How To Fish"],
  [/ピグパーティ|ピグパ/i, "ピグパーティ"],
  [/文字矯正クイズ/i, "文字矯正クイズ"],
  [/ゆるゆる生配信する推しは100万回死ぬ/i, "ゆるゆる生配信する推しは100万回死ぬ"],
  [/miside|ミサイド/i, "MiSide：ミサイド"],
  [/ダクソ\d*|dark\s*souls/i, "DARK SOULS"],
  [/\b(?:the\s*)?sims\s*4\b|シムズ\s*4/i, "The Sims 4"],
  [/世界のアソビ大全(?:\s*51)?|アソビ大全|アソビ大会\s*51/i, "世界のアソビ大全51"],
  [/lethal\s*company|リーサルカンパニー/i, "Lethal Company"],
  [/poppy\s*playtime|ポピープレイタイム/i, "Poppy Playtime"],
  [/overcooked|オーバークック/i, "Overcooked"],
  [/chained\s*together/i, "Chained Together"],
  [/party\s*animals|パーティーアニマルズ/i, "Party Animals"],
  [/\bfallout\s*(?:3|4|76|new\s*vegas)\b|【\s*fallout\s*】|フォールアウト/i, "Fallout"],
  [/outlast(?:\s*trials)?|アウトラスト/i, "Outlast"],
  [/assetto\s*corsa|アセットコルサ/i, "Assetto Corsa"],
  [/マインスイーパー|minesweeper/i, "マインスイーパー"],
  [/パラソーシャル|\bparasocial\b/i, "Parasocial | パラソーシャル"],
  [/don'?t\s*scream/i, "DON'T SCREAM"],
  [/キャサリン・?フルボディ/i, "キャサリン・フルボディ"],
  [/divinity(?::?\s*original\s*sin)|#divinityoriginalsin/i, "Divinity: Original Sin"],
  [/buckshot\s*roulette|バックショットルーレット/i, "Buckshot Roulette"],
  [/power\s*wash\s*(?:simulator)?|パワーウォッシュ/i, "PowerWash Simulator"],
  [/first\s*class\s*trouble/i, "First Class Trouble"],
  [/\bpragmata\b|プラグマタ/i, "PRAGMATA"],
  [
    /\btouhou\b|東方(?:紅魔郷|妖々夢|永夜抄|風神録|地霊殿|星蓮船|紺珠伝|project)/i,
    "東方Project",
  ],
  [
    /(?:【|\[|\()\s*we\s*were\s*here(?:\s*(?:too|together|forever))?\s*(?:】|\]|\))|\bwe\s*were\s*here\s+(?:too|together|forever)\b/i,
    "We Were Here",
  ],
  [/デス桃太郎/i, "デス桃太郎"],
  [/ignited\s*entry/i, "IGNITED ENTRY"],
  [/is\s*this\s*seat\s*taken/i, "Is This Seat Taken?"],
  [/スクジサマ/i, "スクジサマ"],
  [/detroit\s*:?\s*become\s*human|デトロイト\s*ビカム/i, "Detroit: Become Human"],
  [/ムーミン谷の夏まつり|snufkin:\s*melody\s*of\s*moominvalley/i, "ムーミン谷の夏まつり"],
  [
    /黒神話[：:\s]*悟空|black\s*myth[：:\s]*wukong|(?<![ァ-ヴー])ウーコン(?![ァ-ヴー])/i,
    "黒神話：悟空",
  ],
  [/(?:【|［|\[|\()\s*pratfall\s*(?:】|］|\]|\))/i, "Pratfall"],
  [/one\s*billion\s*ducks/i, "One Billion Ducks"],
  [/\bsobosuba\b/i, "sobosuba"],
  [/カサネメ様/i, "カサネメ様"],
  [/horsey\s*game/i, "HORSEY GAME"],
  [/迷宮校舎/i, "迷宮校舎"],
  [/what\s*the\s*buck/i, "What the Buck?!"],
  [/デスバーガー/i, "デスバーガー"],
  [/タンポポは耐える/i, "タンポポは耐える。"],
  [/ぼくのなつやすみ/i, "ぼくのなつやすみ"],
  [/(?:【|［|\[)\s*ito\s*(?:】|］|\])/i, "ito"],
  [
    /シミュレーションゲーム『\s*spore\s*』|(?:【|［|\[)\s*spore\s*(?:】|］|\])|#spore\b/i,
    "Spore",
  ],
  [/シャインポスト/i, "シャインポスト Be Your アイドル！"],
  [/house\s*of\s*the\s*dead/i, "THE HOUSE OF THE DEAD"],
  [/nuclear\s*nightmare/i, "Nuclear Nightmare"],
  [/a\s*dance\s*of\s*fire\s*and\s*ice/i, "A Dance of Fire and Ice"],
  [/산나비|\bsanabi\b/i, "SANABI"],
  [/in\s*stars\s*and\s*time/i, "IN STARS AND TIME"],
  [/survival\s*quiz\s*city/i, "Survival Quiz CITY"],
  [/ライダーズ\s*リパブリック|riders\s*republic/i, "Riders Republic"],
  [/(?:【|［|\[|〔)\s*icarus\s*(?:】|］|\]|〕)/i, "ICARUS"],
  [/(?:【|［|\[|\b)darq(?:\s*¦|\s*】|\s*\]|\s*\|)/i, "DARQ"],
  [/thief\s*simulator|泥棒シミュ/i, "Thief Simulator"],
  [/はぁって言うゲーム/i, "はぁって言うゲーム"],
  [/the\s*game\s*of\s*life\s*2|(?:【|\[)\s*tgol2\s*(?:】|\])/i, "The Game of Life 2"],
  [/\bwii\s*sports\b/i, "Wii Sports"],
  [/\bnight\s*plane\b/i, "Night Plane"],
  [/(?:【|［|\[|\()\s*bokura\s*(?:】|］|\]|\))|違う冬のぼくら/i, "違う冬のぼくら"],
  [/dance\s*dance\s*revolution|(?:【|［|\[)\s*ddr\s*(?:】|］|\])/i, "DanceDanceRevolution"],
  [/five\s*nights\s*at\s*freddy(?:'?s)?|\bfnaf\b/i, "Five Nights at Freddy's"],
  [/みんなでティア表/i, "みんなでティア表!"],
  [/midnight\s*rest\s*stop|深夜ドライブイン/i, "Midnight Rest Stop | 深夜ドライブイン"],
  [/夜勤清掃/i, "夜勤清掃"],
  [/\bmimesis\b|ミメシス/i, "MIMESIS"],
  [/司書のお仕事/i, "司書のお仕事"],
  [/言い訳キング|excuse,?\s*me!?\s*king/i, "言い訳キング"],
  [/one\s*million\s*coins/i, "One Million Coins"],
  [/ワンワンバトル/i, "ワンワンバトル"],
  [/ジャンプスケア・?スケアジャンプ/i, "ジャンプスケア・スケアジャンプ"],
  [/ぽちケロ|ぽちっとケロロ/i, "ケロロ軍曹 ぽちっとケロロ"],
  [/age\s+of\s+empires(?:\s*(?:ii|2)(?:\s*:\s*de)?)?/i, "Age of Empires II"],
  [/\bmoving\s*out(?:\s*2)?\b/i, "Moving Out"],
  [/\bproject\s*winter\b|プロジェクトウィンター/i, "Project Winter"],
  [/\b(?:sons\s+of\s+)?the\s+forest\b/i, "The Forest"],
  [/\bthe\s+escapists(?:\s*2)?\b/i, "The Escapists 2"],
  [/(?:【|\[|\()\s*devour\s*(?:】|\]|\))|\bdevour\b/i, "Devour"],
  [/bird\s*roll\s*64/i, "Bird Roll 64"],
  [/\bplate\s*up\b|plateup!?/i, "PlateUp!"],
  [
    /(?:【|［|\[)\s*誘拐事件\s*(?:】|］|\])|the\s*kidnapping\s*incident|chillas?_?art_?the_?kidnap\b/i,
    "誘拐事件",
  ],
  [/\bcodenames(?:\s+online)?\b|コードネーム/i, "CODENAMES"],
  [
    /テイルズ\s*オブ|\btales\s+of\s+(?:the\s+abyss|vesperia|symphonia|berseria|arise|xillia|graces|innocence|hearts|zestiria|phantasia|destiny|eternia|rebirth|legendia)\b/i,
    "テイルズ オブ",
  ],
  [/pico\s*park|ピコパーク/i, "PICO PARK"],
  [/voidling\s*bound/i, "Voidling Bound"],
  [/\bdrain\s*sim\b|drainsim/i, "DrainSim"],
  [/魔界村/i, "魔界村"],
  [/\bpropnight\b/i, "Propnight"],
  [/\bspy\s*party\b/i, "SpyParty"],
  [/違う星のぼくら/i, "違う星のぼくら"],
  [/home\s*sweet\s*home/i, "Home Sweet Home"],
  [/bakery\s*simulator/i, "Bakery Simulator"],
  [/world\s*of\s*horrors?|恐怖の世界/i, "World of Horror"],
  [/(?:【|\[|〖|〔)\s*gogh(?:\s*:[^】\]〗〕]{0,20})?\s*(?:】|\]|〗|〕)/i, "gogh"],
  [/\bunrailed!?/i, "Unrailed!"],
  [/escape\s*simulator|脱出ルームシミュレーター/i, "Escape Simulator"],
  [/golf\s*with\s*(?:your\s*)?friends/i, "Golf With Your Friends"],
  [
    /keep\s*talking\s*and\s*nobody\s*explodes|(?:【|\[)\s*爆弾解除\s*(?:】|\])/i,
    "Keep Talking and Nobody Explodes",
  ],
  [/left\s*4\s*dead(?:\s*2)?|\bl4d2?\b/i, "Left 4 Dead 2"],
  [/(?:【|\[|〖)\s*trine(?:\s*[1-5]|コラボ)?\s*(?:】|\]|〗)/i, "Trine"],
  [/neverending\s*nightmares/i, "Neverending Nightmares"],
  [/100%\s*orange\s*juice/i, "100% Orange Juice"],
  [/tower\s*of\s*fantasy|幻塔/i, "Tower of Fantasy"],
  [/don.?t\s*starve(?:\s*together)?/i, "Don't Starve Together"],
  [/(?:【|\[|〖)\s*biped\s*(?:】|\]|〗)/i, "Biped"],
  [/waterpark\s*simulator/i, "Waterpark Simulator"],
  [/\bpanicore\b/i, "PANICORE"],
  [/pummel\s*party/i, "Pummel Party"],
  [/unravel\s*(?:2|two)/i, "Unravel Two"],
  [/fortnite|フォートナイト/i, "Fortnite"],
  [/kemono\s*friends:\s*kingdom/i, "Kemono Friends: Kingdom"],
  [/shadow\s*corridor|影廊|그림자복도/i, "Shadow Corridor"],
  [/にじなな|nijisanji\s*7\s*colors\s*card\s*game/i, "NIJISANJI 7 Colors Card Game"],
  [/マリオスポーツミックス|mario\s*sports\s*mix/i, "マリオスポーツミックス"],
  [/\bmage\s*arena\b/i, "Mage Arena"],
  [/\bphogs!?(?![a-z0-9])/i, "PHOGS!"],
  [/rabbit\s*(?:&|and)\s*steel/i, "Rabbit and Steel"],
  [/lockdown\s*protocol/i, "LOCKDOWN Protocol"],
  [/\bdeceit(?:\s*2)?\b/i, "Deceit"],
  [/凶寓/, "凶寓"],
  [/\bthe\s*quarry\b/i, "The Quarry"],
  [/human[:\s]*fall\s*flat|ヒューマン\s*フォール\s*フラット/i, "Human: Fall Flat"],
  [/\bthe\s*past\s*within\b/i, "The Past Within"],
  [/tick\s*tock(?:\s*:\s*a\s*tale\s*for\s*two)?|チックタック/i, "Tick Tock: A Tale for Two"],
  [/事故物件鑑定士試験/i, "事故物件鑑定士試験"],
  [/(?:【|\[|〖|:\s*)事故物件|事故物件(?:ゲーム|ホラー)/i, "事故物件"],
  [/はーとふる彼氏|hatoful\s*boyfriend/i, "はーとふる彼氏"],
  [/\bdjmax\b/i, "DJMAX"],
  [/\bfootsies\b/i, "FOOTSIES"],
  [/\btoheart\b/i, "ToHeart"],
  [/i'?m\s+on\s+observation\s+duty/i, "I'm on Observation Duty"],
  [/ドキドキサバイバル/i, "ドキドキサバイバル"],
  [/santa\s*simulator/i, "Santa Simulator"],
  [/(?:【|『|「|\[)\s*夜勤事件\s*(?:】|』|」|\])/, "夜勤事件"],
  [/(?:【|\[|『|「|\b)1\/8192(?:\b|】|\]|』|」)/i, "1/8192"],
  [/(?:【|\[|『|「)\s*ウラヤマ\s*(?:】|\]|』|」)/, "ウラヤマ"],
  [/にじらす|にじ\s*rust|(?:【|\[|〖)\s*rust\s*(?:】|\]|〗)/i, "Rust"],
  [/(?<![A-Za-z0-9])RUST(?![A-Za-z0-9])/, "Rust"],
  [/a\s*short\s*hike/i, "A Short Hike"],
  [/a\s*little\s*to\s*the\s*left/i, "A Little to the Left"],
  [/日本事故物件監視協会/i, "日本事故物件監視協会"],
  [/castle\s*crashers?/i, "Castle Crashers"],
  [/(?:【|\[|『|「)\s*the\s+watchers\s*(?:】|\]|』|」)/i, "The Watchers"],
  [/super\s*animal\s*royale/i, "Super Animal Royale"],
  [/horse\s*magnifier/i, "HORSE MAGNIFIER"],
  [/\bit\s+takes\s+two\b/i, "It Takes Two"],
  [/人生ゲーム/i, "人生ゲーム"],
  [/\binfliction\b/i, "Infliction"],
  [/めっちゃカメレオン|meccha\s*chameleon/i, "めっちゃカメレオン"],
  [/キーボードパズル/i, "キーボードパズル"],
  [/マリオメーカ(?:ー)?\s*2|マリメ\s*2|mario\s*maker\s*2/i, "スーパーマリオメーカー2"],
];

export interface InferGameTagOptions {
  publishedAt?: string;
  hostLiverId?: string;
  description?: string;
}

const NIJI_QUADRA_LOL_ONLY_HOSTS = new Set([
  "toru-koshimizu",
  "purin-lala-mode",
  "sho-hoshirube",
  "yuhi-riri",
  "onotora",
  "yuika-shiina",
  "ars-almal",
]);

const NIJI_QUADRA_VALO_ONLY_HOSTS = new Set([
  "hibari-watarai",
  "rai-inami",
  "sophia-valentine",
  "kanato-fura",
  "wen-akagi",
  "tsubasa-hanakago",
  "daichi-tsukahara",
  "reina",
]);

const NIJI_QUADRA_LOL_CUE_RE =
  /セラフィーン|ヤスオ|botレーン|男虎|椎名唯華|アルス・?アルマル|星導ショウ|夕陽リリ|小清水\s*透|ぷりん|しゃるる|らいじん|\brecap\b|\beugeo\b/i;

const NIJI_QUADRA_VALO_CUE_RE =
  /ウェイレイ|ツルギ|渡会雲雀|塚原大地|伊波ライ|ソフィア|風楽奏斗|\brei7\b|赤城ウェン|花籠つばさ|clutch_fi|\bpepper\b|麻倉シノ|おーめん|オーメン/i;

function inferNijiQuadraGameTag(
  normalizedText: string,
  options?: InferGameTagOptions
): string | undefined {
  if (!normalizedText.includes("にじクアドラ")) return undefined;
  if (NIJI_QUADRA_LOL_CUE_RE.test(normalizedText)) {
    return "League of Legends";
  }
  if (NIJI_QUADRA_VALO_CUE_RE.test(normalizedText)) {
    return "VALORANT";
  }
  const hostId = options?.hostLiverId;
  if (hostId) {
    if (NIJI_QUADRA_LOL_ONLY_HOSTS.has(hostId)) return "League of Legends";
    if (NIJI_QUADRA_VALO_ONLY_HOSTS.has(hostId)) return "VALORANT";
  }
  const date = options?.publishedAt?.slice(0, 10);
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    // にじさんじQUADRA BATTLE: LoL部門 (2026-12-05開催) / VALORANT部門 (2026-12-12開催)
    if (date >= "2026-12-01" && date <= "2026-12-08") return "League of Legends";
    if (date >= "2026-12-09" && date <= "2026-12-16") return "VALORANT";
  }
  return undefined;
}

const EXPLICIT_PLAYING_GAME_RE =
  /(?:(?:プレイ中のゲーム|・\s*ゲーム)\s*[：:]\s*([^\n※]+?)(?=\s+https?:|\s+編集[：:]|\s+※|\s+\S+\s*[：:]\s*@|$)|(?:プレイしたゲーム|遊んだゲーム|今回利用させていただいたゲーム(?:はこちら)?)(?:\s*[：:]|\s+)\s*([^\n※]+?)(?=\s+ゲームURL|\s+https?:|\s+編集[：:]|\s+※|$))/i;
const EXPLICIT_STEAM_GAME_URL_RE =
  /(?:プレイ中のゲーム|プレイゲーム|遊んだゲーム|Game)[：:]\s*(https?:\/\/store\.steampowered\.com\/app\/\d+\/[^\s]+)/i;
const FRAMED_STEAM_BLOCK_RE =
  /(?:={4,}|୨୧[┈\-─]{4,}୨୧)\s*([^=୨୧\n]{2,100}?)\s+https?:\/\/store\.steampowered\.com\/app\/\d+\/[^\s]+\s*(?:={4,}|୨୧[┈\-─]{4,}୨୧)/i;
const FRAMED_GAME_URL_BLOCK_RE =
  /(?:={3,}|୨୧[┈\-─]{4,}୨୧)\s*([^=୨୧\n]{2,100}?)\s+https?:\/\/alliance-arts\.co\.jp\/products\/[^\s]+\s*(?:={3,}|୨୧[┈\-─]{4,}୨୧)/i;
const STEAM_POINTER_LABEL_RE =
  /([^\s\n/／|｜▼▽■●◆※:：↓]{2,32})\s*(?:👇|☟|▼|▽|→|⇒|⇨)\s*(https?:\/\/store\.steampowered\.com\/app\/(\d+)\/[^\s]*)/i;
const SINGLE_STEAM_URL_RE = /https?:\/\/store\.steampowered\.com\/app\/(\d+)/i;
const SINGLE_STEAM_URL_GLOBAL_RE = /https?:\/\/store\.steampowered\.com\/app\/\d+/gi;
const STEAM_APP_ID_GAME_TAGS: Readonly<Record<string, string>> = {
  "2939550": "ウラヤマ",
  "3948460": "妹に運転を教える",
  "4968640": "Japanese Ramen Simulator",
};
const OPENING_PLAYS_GAME_RE =
  /^.{0,120}?\bplays\s+([A-Za-z0-9][A-Za-z0-9:\s'’.-]{1,40}?)(?=\s+[『「【(]|\s+https?:|\s*[.!?\n]|$)/i;
const OPENING_BRACKET_GAME_RE = /^\s*【\s*([^】]{2,40})\s*】/;
const OPENING_YORI_GAME_RE = /^([^\n]{2,45}?)より(?=\s|$)/;
const EXPLICIT_DESC_GAME_HASHTAG_RE =
  /#(?:にじ(?:さんじ)?lol|minecraft|valorant|apex|mahjongsoul|cursedcompanions|japaneseramensimulator|castlecrashers?)\b/gi;

function matchGameTagRules(normalizedText: string): string | undefined {
  for (const [re, tag] of GAME_TAG_RULES) {
    if (re.test(normalizedText)) return tag;
  }
  return undefined;
}

/**
 * Extracts a game tag only from unambiguous game metadata cues in stream
 * descriptions (never from generic boilerplate, past-stream links, or rules).
 */
function inferGameTagFromDescription(description: string): string | undefined {
  const normalizedDesc = description.normalize("NFKC").replace(/\s+/g, " ").trim();
  if (!normalizedDesc) return undefined;

  const playingMatch = normalizedDesc.match(EXPLICIT_PLAYING_GAME_RE);
  const playingGameText = playingMatch?.[1] ?? playingMatch?.[2];
  if (playingGameText) {
    const tag = matchGameTagRules(playingGameText);
    if (tag) return tag;
  }

  const steamUrlMatch = normalizedDesc.match(EXPLICIT_STEAM_GAME_URL_RE);
  if (steamUrlMatch?.[1]) {
    const tag = matchGameTagRules(steamUrlMatch[1]);
    if (tag) return tag;
  }

  if ((normalizedDesc.match(SINGLE_STEAM_URL_GLOBAL_RE)?.length ?? 0) === 1) {
    const framedSteamMatch = normalizedDesc.match(FRAMED_STEAM_BLOCK_RE);
    if (framedSteamMatch?.[1]) {
      const tag = matchGameTagRules(framedSteamMatch[1]);
      if (tag) return tag;
    }
    const steamPointerMatch = normalizedDesc.match(STEAM_POINTER_LABEL_RE);
    if (steamPointerMatch && steamPointerMatch.index !== undefined) {
      const prefixContext = normalizedDesc.slice(
        Math.max(0, steamPointerMatch.index - 20),
        steamPointerMatch.index
      );
      if (!/やるかも|やる予定|プレイ予定/.test(prefixContext)) {
        const appTag = steamPointerMatch[3] ? STEAM_APP_ID_GAME_TAGS[steamPointerMatch[3]] : undefined;
        const tag =
          appTag ??
          (steamPointerMatch[2] ? matchGameTagRules(steamPointerMatch[2]) : undefined) ??
          (steamPointerMatch[1] ? matchGameTagRules(steamPointerMatch[1]) : undefined);
        if (tag) return tag;
      }
    }
    const singleSteamMatch = normalizedDesc.match(SINGLE_STEAM_URL_RE);
    if (singleSteamMatch && singleSteamMatch.index !== undefined) {
      const prefixContext = normalizedDesc.slice(
        Math.max(0, singleSteamMatch.index - 30),
        singleSteamMatch.index
      );
      if (!/やるかも|やる予定|プレイ予定/.test(prefixContext)) {
        const appTag = singleSteamMatch[1] ? STEAM_APP_ID_GAME_TAGS[singleSteamMatch[1]] : undefined;
        if (appTag) return appTag;
      }
    }
  }

  const framedGameUrlMatch = normalizedDesc.match(FRAMED_GAME_URL_BLOCK_RE);
  if (framedGameUrlMatch?.[1]) {
    const tag = matchGameTagRules(framedGameUrlMatch[1]);
    if (tag) return tag;
  }

  const playsMatch = normalizedDesc.match(OPENING_PLAYS_GAME_RE);
  if (playsMatch?.[1]) {
    const tag = matchGameTagRules(playsMatch[1]);
    if (tag) return tag;
  }

  const bracketMatch = normalizedDesc.match(OPENING_BRACKET_GAME_RE);
  if (bracketMatch?.[1]) {
    const tag = matchGameTagRules(bracketMatch[1]);
    if (tag) return tag;
  }

  const yoriMatch = normalizedDesc.match(OPENING_YORI_GAME_RE);
  if (yoriMatch?.[1]) {
    const tag = matchGameTagRules(yoriMatch[1]);
    if (tag) return tag;
  }

  const hashtagMatches = normalizedDesc.match(EXPLICIT_DESC_GAME_HASHTAG_RE);
  if (hashtagMatches) {
    for (const hashtag of hashtagMatches) {
      const tag = matchGameTagRules(hashtag);
      if (tag) return tag;
    }
  }

  return undefined;
}

export function inferGameTag(
  text: string,
  existing?: string | null,
  streamType?: Stream["streamType"],
  options?: InferGameTagOptions
): string | undefined {
  if (existing && existing.trim().length > 0) return existing.trim();
  if (streamType === "music") return undefined;
  const normalizedText = text.normalize("NFKC");
  const ruleTag = matchGameTagRules(normalizedText);
  if (ruleTag) return ruleTag;
  const quadraTag = inferNijiQuadraGameTag(normalizedText, options);
  if (quadraTag) return quadraTag;
  if (options?.description) {
    return inferGameTagFromDescription(options.description);
  }
  return undefined;
}

const SHORT_HINT_RE = /(?:#\s*shorts?\b|#\s*ショート(?![\u30A0-\u30FFー])|\byoutube\s*shorts\b)/i;
const LIVE_FRAME_HINT_RE = /歌枠|雑談枠|朝活|同時視聴|待機所|生放送|生配信|\bkaraoke\b|\blive\s*stream\b|\bstreaming\b/i;
const VIDEO_UPLOAD_HINT_RE =
  /歌ってみ(?:た|ました)|踊ってみ(?:た|ました)|(?:#|【\s*)(?:歌みた|踊みた)|オリジナル曲|オリジナルソング|オリ曲|演奏動画|演奏してみた|弾いてみた|切り抜き動画|official\s*(?:music\s*)?video|\boriginal\s+song\b|(?<![a-z])mv(?![a-z])|\bcover\b|\bmusic\s*video\b/i;

export const MEDIA_FORMAT_PRIORITY: Record<MediaFormat, number> = {
  short: 3,
  video: 2,
  stream: 1,
};

export function inferMediaFormat(input: {
  mediaFormat?: MediaFormat | null;
  url?: string | null;
  title?: string;
  streamType?: string;
}): MediaFormat {
  if (
    input.mediaFormat === "video" ||
    input.mediaFormat === "short" ||
    input.mediaFormat === "stream"
  ) {
    return input.mediaFormat;
  }
  if (input.url && /\/shorts\//i.test(input.url)) {
    return "short";
  }
  const title = input.title ?? "";
  if (SHORT_HINT_RE.test(title)) {
    return "short";
  }
  if (!LIVE_FRAME_HINT_RE.test(title) && VIDEO_UPLOAD_HINT_RE.test(title)) {
    return "video";
  }
  return "stream";
}

/**
 * Resolves a stream's mediaFormat when merging sources (such as D1's migration
 * default 'stream' with richer UULF/UUSH snapshot classifications), preserving
 * short > video > stream specificity and rescuing unambiguous #shorts titles.
 */
export function resolveMergedMediaFormat(input: {
  primary?: MediaFormat | null;
  secondary?: MediaFormat | null;
  url?: string | null;
  title?: string;
  streamType?: string;
}): MediaFormat {
  const candidates: MediaFormat[] = [];
  if (
    input.primary === "short" ||
    input.primary === "video" ||
    input.primary === "stream"
  ) {
    candidates.push(input.primary);
  }
  if (
    input.secondary === "short" ||
    input.secondary === "video" ||
    input.secondary === "stream"
  ) {
    candidates.push(input.secondary);
  }
  const title = input.title ?? "";
  if ((input.url && /\/shorts\//i.test(input.url)) || SHORT_HINT_RE.test(title)) {
    candidates.push("short");
  }
  if (candidates.length === 0) {
    return inferMediaFormat({
      url: input.url,
      title: input.title,
      streamType: input.streamType,
    });
  }
  let best = candidates[0]!;
  for (let i = 1; i < candidates.length; i++) {
    const next = candidates[i]!;
    if (MEDIA_FORMAT_PRIORITY[next] > MEDIA_FORMAT_PRIORITY[best]) {
      best = next;
    }
  }
  return best;
}

/**
 * Keeps up to `minPerLiverPerFormat` newest items per (hostLiverId, mediaFormat)
 * so high-frequency live streamers cannot crowd out videos and Shorts when
 * trimming to `maxTotal`.
 */
export function mergeStreamsBalanced(
  streams: Stream[],
  maxTotal = 6000,
  minPerLiverPerFormat = 8
): Stream[] {
  const sorted = [...streams].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  if (sorted.length <= maxTotal) return sorted;

  const bucketCounts = new Map<string, number>();
  const reserved: Stream[] = [];
  const overflow: Stream[] = [];

  for (const stream of sorted) {
    const format = resolveMergedMediaFormat({
      primary: stream.mediaFormat,
      title: stream.title,
      streamType: stream.streamType,
    });
    const key = `${stream.hostLiverId}::${format}`;
    const count = bucketCounts.get(key) ?? 0;
    if (count < minPerLiverPerFormat) {
      bucketCounts.set(key, count + 1);
      reserved.push(stream);
    } else {
      overflow.push(stream);
    }
  }

  if (reserved.length >= maxTotal) {
    return reserved.slice(0, maxTotal);
  }
  const remaining = maxTotal - reserved.length;
  return [...reserved, ...overflow.slice(0, remaining)].sort((a, b) =>
    b.publishedAt.localeCompare(a.publishedAt)
  );
}
