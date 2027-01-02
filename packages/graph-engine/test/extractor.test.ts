import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  extractCollaborators,
  inferGameTag,
  inferMediaFormat,
  inferStreamType,
  isMembersOnlyStream,
  mergeStreamsBalanced,
  resolveMergedMediaFormat,
} from "../src/extractor.js";
import { loadMasterDataset } from "../src/loader.js";

const dataDir = resolve(import.meta.dirname, "../../../data");

interface GoldenCollabCase {
  id: string;
  title: string;
  description: string;
  hostLiverId: string;
  isMembersOnly: boolean;
  expectedParticipantIds: string[];
  expectedExcluded: boolean;
}

describe("collaborator extraction golden set", () => {
  const dataset = loadMasterDataset(dataDir);
  const goldenCases: GoldenCollabCase[] = JSON.parse(
    readFileSync(resolve(dataDir, "golden-set/collab-extraction.json"), "utf8")
  );

  for (const tc of goldenCases) {
    it(`passes golden case: ${tc.id}`, () => {
      const result = extractCollaborators(
        {
          title: tc.title,
          description: tc.description,
          hostLiverId: tc.hostLiverId,
          isMembersOnly: tc.isMembersOnly,
        },
        dataset.livers
      );
      expect(result.excluded).toBe(tc.expectedExcluded);
      expect([...result.participantIds].sort()).toEqual([...tc.expectedParticipantIds].sort());
    });
  }

  it("ignores URL paths and generic common words while matching explicit mentions", () => {
    const res = extractCollaborators(
      {
        title: "【歌ってみた】オリジナル曲 Ado ver. / Petit Planet プレイ",
        description:
          "詳細: https://www.pokemon.co.jp/ex/pocoapokemon/ja/ 魔王魂様 せかいせいふく ヴァレンタイン",
        hostLiverId: "kaisei",
      },
      dataset.livers
    );
    expect(res.excluded).toBe(false);
    expect(res.participantIds).toEqual(["kaisei"]);
  });

  it("prevents shared short aliases on host streams from matching other livers", () => {
    const res = extractCollaborators(
      {
        title: "【Valheim】Rai Galilei solo stream",
        description: "Support Rai on stream!",
        hostLiverId: "rai-galilei",
      },
      dataset.livers
    );
    expect(res.participantIds).toEqual(["rai-galilei"]);
  });

  it("excludes promo boilerplate and short-alias false positives while preserving real collabs", () => {
    const ohJiyuSolo = extractCollaborators(
      {
        title: "【#VCRSTORY】＃04 ファームをしよう！【にじさんじ／ジユ】",
        description:
          "【オ ジユ リュ ハリ オリジナルグッズ販売開始！】アクキー https://nijisanji.booth.pm/items/9100477",
        hostLiverId: "oh-jiyu",
      },
      dataset.livers
    );
    expect(ohJiyuSolo.participantIds).toEqual(["oh-jiyu"]);

    const peakWithLunlun = extractCollaborators(
      {
        title: "【PEAK】ちょまと一緒にクリスマスのお星さまを頂上まで届ける！【夜見れな】",
        description:
          "ルンルン @Lunlun_nijisanji ◇おしらせ②◇ 夜見れな×でびでび・でびる 個人グッズ販売",
        hostLiverId: "rena-yorumi",
      },
      dataset.livers
    );
    expect(peakWithLunlun.participantIds.sort()).toEqual(["lunlun", "rena-yorumi"]);
  });

  it("matches YouTube @handle mentions in FirstLast/LastFirst and suffix forms while guarding emails and absences", () => {
    const res = extractCollaborators(
      {
        title: "【コラボ】w/ @MariaMarionette & @ShuYamino",
        description:
          "Guests: @petragurin @MononobeAlice @Kaisei_nijisanji @KokonamiIruka_Y4T4 @YuQ.Wilson / Absent: @UshimiIchigo (今回不参加) / Contact: info@MariaMarionette.example",
        hostLiverId: "millie-parfait",
      },
      dataset.livers
    );
    expect(res.excluded).toBe(false);
    expect(res.participantIds.sort()).toEqual([
      "alice-mononobe",
      "iruka-kokonami",
      "kaisei",
      "maria-marionette",
      "millie-parfait",
      "petra-gurin",
      "shu-yamino",
      "yu-q-wilson",
    ]);

    const emailOnly = extractCollaborators(
      {
        title: "【雑談】お問い合わせについて",
        description: "連絡先: support@MariaMarionette.example / @UshimiIchigo (お休み)",
        hostLiverId: "millie-parfait",
      },
      dataset.livers
    );
    expect(emailOnly.participantIds).toEqual(["millie-parfait"]);
  });

  it("ignores description promo footers, voice/concert/song promos, radio relay links, and thumbnail credits", () => {
    const furenDance = extractCollaborators(
      {
        title: "💗デフォ衣装で #やってみナイト 踊ってみた",
        description:
          "▼公演概要 タイトル：フレン・E・ルスタリオ 1st LIVE ゲスト：星川サラ(@HoshikawaSara)、イブラヒム(@Ibrahim) 特設サイト：https://www.nijisanji.jp/events/furen_smilE/",
        hostLiverId: "furen-e-lustario",
      },
      dataset.livers
    );
    expect(furenDance.participantIds).toEqual(["furen-e-lustario"]);

    const idolCallShort = extractCollaborators(
      {
        title: "#にじきみ「超次元エンカウント」コーレス練習！",
        description:
          "「にじさんじ Girls Idol Festival 〜虹をつないで〜」 12月19日(土) Iris Stage #石神のぞみ #月ノ美兎 12月20日(日) Prism Stage #リゼ・ヘルエスタ チケット詳細 https://example.com",
        hostLiverId: "mito-tsukino",
      },
      dataset.livers
    );
    expect(idolCallShort.participantIds).toEqual(["mito-tsukino"]);

    const rikiichiRadio = extractCollaborators(
      {
        title: "【#にじ24ラジオ】ジョー・力一の空昼ブランコ",
        description:
          "前の枠→ののとみかのらじお https://www.youtube.com/live/aaa\n後の枠→舞元力一 https://www.youtube.com/live/bbb\n舞元力一グッズ・ギャングスター ボイスドラマその他グッズ展開中",
        hostLiverId: "rikiichi-joe",
      },
      dataset.livers
    );
    expect(rikiichiRadio.participantIds).toEqual(["rikiichi-joe"]);

    const krisisRealCollab = extractCollaborators(
      {
        title: "【KRISIS】Collab with Vezalius Bandage",
        description:
          "【KRISIS】 ★ Vezalius Bandage https://twitter.com/VezaliusBandage",
        hostLiverId: "yu-q-wilson",
      },
      dataset.livers
    );
    expect(krisisRealCollab.participantIds.sort()).toEqual(["vezalius-bandage", "yu-q-wilson"]);
  });

  it("guards generic 社長 alias while matching 加賀美社長, and strips relay organizer, borrowed-name, NEFTED staff, and piano gift credits", () => {
    const genericCeo = extractCollaborators(
      {
        title: "【 社長のおごり 】えにからに存在する謎の福利厚生！？ 【 にじさんじ / 水面まどか / 白砂あやね】",
        description: "",
        hostLiverId: "madoka-minamo",
      },
      dataset.livers
    );
    expect(genericCeo.participantIds.sort()).toEqual(["ayane-shirasa", "madoka-minamo"]);

    const kagamiCeo = extractCollaborators(
      {
        title: "加賀美社長と🎶変身【星川サラ/にじさんじ】#shorts",
        description: "",
        hostLiverId: "sara-hoshikawa",
      },
      dataset.livers
    );
    expect(kagamiCeo.participantIds.sort()).toEqual(["hayato-kagami", "sara-hoshikawa"]);

    const relayOrganizerSlots = [
      {
        title: "【 #にじ24ラジオ 】ののとみかのらじお",
        description: "リレーだ！主催 @ItsukiSakyo\nのの @TogawaNonoha",
        hostLiverId: "mikaru-kadou",
        expected: ["mikaru-kadou", "nonoha-togawa"],
      },
      {
        title: "【#にじ24ラジオ】朝が似合わない漢の朝活ラジオ",
        description: "▼主催の左京▼ @ItsukiSakyo",
        hostLiverId: "kaisei",
        expected: ["kaisei"],
      },
      {
        title: "【#やまなつ晩酌RADIO #にじ24ラジオ】",
        description: "なんと今回は五木さんの企画にお呼ばれしました！ ありがとうございます！ @ItsukiSakyo\n@YamagamiKaruta",
        hostLiverId: "natsume-kurusu",
        expected: ["karuta-yamagami", "natsume-kurusu"],
      },
      {
        title: "✧︎* #にじ24ラジオ ┊美紅のノクターにゃルラジオ",
        description: "📻にじ24ラジオ主催 🕐 ‪五木左京先輩：@ItsukiSakyo",
        hostLiverId: "miku-nekoyashiki",
        expected: ["miku-nekoyashiki"],
      },
      {
        title: "【#ぶるくだラジオ】#にじ24ラジオ",
        description: "五木左京さん @ItsukiSakyo 主催の『にじさんじ24時間ラジオリレー』にぶるくだも参加 空星きらめ",
        hostLiverId: "mahiro-yukishiro",
        expected: ["kirame-sorahoshi", "mahiro-yukishiro"],
      },
    ];
    for (const tc of relayOrganizerSlots) {
      const res = extractCollaborators(
        { title: tc.title, description: tc.description, hostLiverId: tc.hostLiverId },
        dataset.livers
      );
      expect(res.participantIds.sort()).toEqual(tc.expected);
    }

    const borrowedNames = extractCollaborators(
      {
        title: "【Lobotomy Corporation】最終回",
        description:
          "※許可を得たライバーのみお名前をお借りしています。 退社リスト ・静凛 ・加賀美ハヤト ・五木左京 game→https://store.steampowered.com/",
        hostLiverId: "mashiro-meme",
      },
      dataset.livers
    );
    expect(borrowedNames.participantIds).toEqual(["mashiro-meme"]);

    const neftedCredit = extractCollaborators(
      {
        title: "【歌ってみた】好きすぎて滅！ / 赤城ウェン、宇佐美リト、星導ショウ、叢雲カゲツ",
        description: "Edit / Character Motion：Hibari（NEFTED）様\n◆Vocal：赤城ウェン、宇佐美リト、星導ショウ、叢雲カゲツ",
        hostLiverId: "rito-usami",
      },
      dataset.livers
    );
    expect(neftedCredit.participantIds.sort()).toEqual([
      "kagetsu-murakumo",
      "rito-usami",
      "sho-hoshirube",
      "wen-akagi",
    ]);

    const pianoGift = extractCollaborators(
      {
        title: "一 人 合 唱 コ ン ク ー ル ２ ０ ２ ６【周央サンゴ】",
        description: "リゼ・ヘルエスタ様、加賀美ハヤト様からいただいた電子ピアノを使用させていただいております",
        hostLiverId: "sango-suo",
      },
      dataset.livers
    );
    expect(pianoGift.participantIds).toEqual(["sango-suo"]);
  });

  it("guards Ayumu Imazu song credits, external Movie/MIX staff credits, FA credits, karaoke setlists, and genmate channel footers", () => {
    const danceCoverWithGuest = extractCollaborators(
      {
        title: "✧ 結び/Ayumu Imazu ちまちゃんと踊ってみたよリボン #結び #AyumuImazu",
        description: "Ayumu Imazu - 結び [Music Video] https://youtu.be/example @ayumuimazu0512",
        hostLiverId: "sister-claire",
      },
      dataset.livers
    );
    expect(danceCoverWithGuest.participantIds.sort()).toEqual(["chima-machita", "sister-claire"]);

    const mvStaffCredits = extractCollaborators(
      {
        title: "【 歌ってみた 】JANE DOE / 伊波ライ × 珠乃井ナナ",
        description:
          "Movie : 有栖 永真 様 https://x.com/alice_eishin Vocal : 伊波ライ @InamiRai Vocal : 珠乃井ナナ @TamanoiNana",
        hostLiverId: "rai-inami",
      },
      dataset.livers
    );
    expect(mvStaffCredits.participantIds.sort()).toEqual(["nana-tamanoi", "rai-inami"]);

    const mixStaffCredit = extractCollaborators(
      {
        title: "打上花火 / covered by 男虎＆小々波いるか【にじさんじ / Y4T4】",
        description:
          "◼︎MIX RION様 https://x.com/rion_on_on ◼︎Vocal 男虎 小々波いるか",
        hostLiverId: "onotora",
      },
      dataset.livers
    );
    expect(mixStaffCredit.participantIds.sort()).toEqual(["iruka-kokonami", "onotora"]);

    const faAndSetlist = extractCollaborators(
      {
        title: "【歌枠】クリスマス & 今年最後の歌枠",
        description:
          "FA：uren_mito ありがとうございます！ お借りした音源／セットリスト ・嘘 https://www.youtube.com/watch?v=1 ・メリッサ https://youtu.be/2 【X：旧Twitter】空星きらめ",
        hostLiverId: "kirame-sorahoshi",
      },
      dataset.livers
    );
    expect(faAndSetlist.participantIds).toEqual(["kirame-sorahoshi"]);

    const genmateFooter = extractCollaborators(
      {
        title: "【アコギ歌枠】クリスマスパーティ【北小路ヒスイ/にじさんじ】",
        description:
          "同期 東堂コハク https://www.youtube.com/channel/UCebT4Aq-3XWb5je1S1FvR_A 西園チグサ https://www.youtube.com/channel/UCkngxfPbmGyGl_RIq4FA3MQ 朝日南アカネ https://www.youtube.com/channel/UCe_p3YEuYJb8Np0Ip9dk-FQ 北小路ヒスイ https://www.youtube.com/channel/UCRqBKoKuX30ruKAq05pCeRQ 周央サンゴ https://www.youtube.com/cha",
        hostLiverId: "hisui-kitakoji",
      },
      dataset.livers
    );
    expect(genmateFooter.participantIds).toEqual(["hisui-kitakoji"]);

    const realGenmateCollabProse = extractCollaborators(
      {
        title: "【コラボ】同期の東堂コハクと雑談！",
        description: "今日は同期の東堂コハクちゃんと遊びます！",
        hostLiverId: "hisui-kitakoji",
      },
      dataset.livers
    );
    expect(realGenmateCollabProse.participantIds.sort()).toEqual([
      "hisui-kitakoji",
      "kohaku-todo",
    ]);
  });

  it("guards Toru Hidaka, un-honorific Arisu Eishin, editor credits, truncated sync footers, unit footers, voice casts, relay schedules, and Nijikimi promo blocks", () => {
    const coverCredits = extractCollaborators(
      {
        title: "HIT IN THE USA covered by 加賀美ハヤト ＆ 雨森小夜",
        description:
          "Lyrics : Toru Hidaka / Vocal : 加賀美ハヤト / Vocal & Movie : 雨森小夜 / movie :有栖 永真 https://twitter.com/alice_eishin / 編集：mugi.様",
        hostLiverId: "sayo-amemori",
      },
      dataset.livers
    );
    expect(coverCredits.participantIds.sort()).toEqual(["hayato-kagami", "sayo-amemori"]);

    const truncatedSyncFooter = extractCollaborators(
      {
        title: "領 域 展 開【北小路ヒスイ/にじさんじ】",
        description:
          "同期 東堂コハク https://www.youtube.com/channel/UCebT4Aq-3XWb5je1S1FvR_A 西園チグサ https://www.youtube.com/channel/UCkngxfPbmGyGl_RIq4FA3MQ 朝日南アカネ https://www.youtube.com/channel/UCe_p3YEuYJb8Np0Ip9dk-FQ 北小路ヒスイ https://www.youtube.com/channel/UCRqBKoKuX30ruKAq05pCeRQ 周央サンゴ https://www.youtube.com",
        hostLiverId: "hisui-kitakoji",
      },
      dataset.livers
    );
    expect(truncatedSyncFooter.participantIds).toEqual(["hisui-kitakoji"]);

    const krisisFooterAndCast = extractCollaborators(
      {
        title: "GOOD BYE / covered by 小柳ロウ【歌ってみた/にじさんじ】",
        description:
          "■Heroes of the West -First meeting- 【キャスト】 ・小柳ロウ ・星導ショウ ・叢雲カゲツ ・伊波ライ ✦✧✦ 【KRISIS】 ✦ Vezalius Bandage @VezaliusBandage ✧ VantacrowBringer @VantacrowBringer ✦ Yu Q. Wilson @YuQ.Wilson ✦✧✦",
        hostLiverId: "rou-koyanagi",
      },
      dataset.livers
    );
    expect(krisisFooterAndCast.participantIds).toEqual(["rou-koyanagi"]);

    const relaySchedule = extractCollaborators(
      {
        title: "🧛ヴァンパイア(Vampire)｜Suha (cover) 【歌ってみた】",
        description:
          "🦇릴레이 공개🩹 20:00 Seffyna 💗🌕 https://youtu.be/aMl1YqVEFwM 20:30 Yang Nari 📌 https://youtu.be/YdcUVp3R7Xs 20:45 Gaon 👔 https://youtu.be/R3l34mHWmas 21:00 So Nagi 🌧️ https://youtu.be/CCPlV0x4liw 21:15 Min Suha 🌊 https://t.co/Ak8OiQx17z",
        hostLiverId: "suha-min",
      },
      dataset.livers
    );
    expect(relaySchedule.participantIds).toEqual(["suha-min"]);

    const nijikimiReflection = extractCollaborators(
      {
        title: "⋆˳˙୨୧ #にじきみ ୨୧˙˳⋆ 振り返り雑談♡",
        description:
          "#にじきみ 振り返り雑談 ✧˙⁎⋆┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈ にじさんじ Girls Idol Festival 〜虹をつないで、未来を見つけて〜 ‧₊˚ Iris Stage ˚₊‎ 石神のぞみ @IshigamiNozomi ラトナ・プティ @RatnaPetit 立伝都々 @TachitsuteToto 月ノ美兎 @TsukinoMito ▼アイドルフェス イベント詳細\n▼にじさんじ公式YouTubeチャンネルでの同時視聴配信が決定！ 🌈日時12月27日(日) 21:00〜 【出演者】 早乙女ベリー (@Saotomeberry) 雲母たまこ(@KiraraTamako) 司賀りこ(@ShigaRiko)",
        hostLiverId: "rena-yorumi",
      },
      dataset.livers
    );
    expect(nijikimiReflection.participantIds).toEqual(["rena-yorumi"]);

    const nijikimiRealCollab = extractCollaborators(
      {
        title: "⋆˳˙୨୧ #にじきみ ୨୧˙˳⋆ Day1 Irisメンバーで「みんなでティア表! 」",
        description:
          "🎮 みんなでティア表! === ✧˙⁎⋆ にじさんじ Girls Idol Festival ‧₊˚ Iris Stage ˚₊‎ 石神のぞみ @IshigamiNozomi ラトナ・プティ @RatnaPetit 立伝都々 @TachitsuteToto 月ノ美兎 @TsukinoMito ▼アイドルフェス イベント詳細",
        hostLiverId: "rena-yorumi",
      },
      dataset.livers
    );
    expect(nijikimiRealCollab.participantIds.sort()).toEqual([
      "mito-tsukino",
      "nozomi-ishigami",
      "ratna-petit",
      "rena-yorumi",
      "toto-tachitsute",
    ]);
  });

  it("guards songwriters, Vocaloid/Sheena credits, compound @handles, MECHATU-A promo, and truncated genmate footers while keeping standalone @handles", () => {
    const ourWaySolo = extractCollaborators(
      {
        title: "Our Way | Aia Amare Solo Ver. 【NIJISANJI EN Original】",
        description:
          "Song: Our Way Music & Arrangement: Ayato Shinozaki Lyrics: Lauren Kaori Artist: Yuko Ikemoto (https://x.com/yuko666_666) Enna, Kaelix, Millie, Petra, Ryoma, Vox Nai2 (https://x.com/p9_nai) Claude, Ren, Shu, Uki, Ver, Vezalius Hanaarare (https://x.com/mg_rui1777) Doppio, Freodore, Sonny, Vantacrow, Zeal syunka (https://x.com/syunka_tunakan) Aia",
        hostLiverId: "aia-amare",
      },
      dataset.livers
    );
    expect(ourWaySolo.participantIds).toEqual(["aia-amare"]);

    const mechatuaTrioWithAlbumPromo = extractCollaborators(
      {
        title: "『捌 -HACHI-』#小柳ロウ #にじさんじ #vtuber #shorts",
        description:
          "「捌 -HACHI-」 歌唱：#緋八マナ #星導ショウ #小柳ロウ ------ MECHATU-A（佐伯イッテツ、赤城ウェン、宇佐美リト、緋八マナ、星導ショウ、叢雲カゲツ、小柳ロウ、伊波ライ）初のミニアルバム「On-Deck!」好評発売中 #MECHATUA_1stミニアルバム",
        hostLiverId: "rou-koyanagi",
      },
      dataset.livers
    );
    expect(mechatuaTrioWithAlbumPromo.participantIds.sort()).toEqual([
      "mana-hibachi",
      "rou-koyanagi",
      "sho-hoshirube",
    ]);

    const coverFalsePositives = extractCollaborators(
      {
        title: "【歌ってみた】人生は夢だらけ / 椎名林檎 feat. 初音ミク (cover)",
        description:
          "Words and Music 遼遼 様 @Haruka-Ryo / Mixing：RION 様 / MV: Aki https://x.com/autumnwhitecat / 【illustration】霜月四葉 / movie たんしお様 (@ shino_bu15)様 / @alice_eishin / @mizuki_nana / Hana no Uta / ハルカ Haruka / 「アリア」➝「マリア」です！ / 同期 東堂コハク https://www.youtube.com/channel/UCebT4Aq-3",
        hostLiverId: "hisui-kitakoji",
      },
      dataset.livers
    );
    expect(coverFalsePositives.participantIds).toEqual(["hisui-kitakoji"]);

    const standaloneShortHandle = extractCollaborators(
      {
        title: "【Splatoon3】あーそーぼーう！【にじさんじ | ガオン】",
        description: "今日は @Dola と @Elu と遊びます！",
        hostLiverId: "gaon",
      },
      dataset.livers
    );
    expect(standaloneShortHandle.participantIds.sort()).toEqual(["dola", "eru", "gaon"]);

    const bandCoverAndCredits = extractCollaborators(
      {
        title: "ないものねだり / KANA-BOON【Band Cover by 2時だとか】",
        description:
          "▼Music：KANA-BOON 様 https://youtu.be/UgS7vgquBvo ▼2時だとか guitar/chorus:不破湊 guitar:イブラヒム bass:ローレン・イロアス vocal:渡会雲雀",
        hostLiverId: "hibari-watarai",
      },
      dataset.livers
    );
    expect(bandCoverAndCredits.participantIds.sort()).toEqual([
      "hibari-watarai",
      "ibrahim",
      "lauren-iroas",
      "minato-fuwa",
    ]);

    const arrangerCreditSolo = extractCollaborators(
      {
        title: "森の小さなレストラン / 手嶌葵 ver. Uki Violeta【NIJISANJI EN】",
        description:
          "『 Original Credits 』 ✧ Vocals by Aoi Teshima ✧ Arranged by Shu Kanematsu ✧ https://www.youtube.com/watch?v=EYGGd2NKwtI",
        hostLiverId: "uki-violeta",
      },
      dataset.livers
    );
    expect(arrangerCreditSolo.participantIds).toEqual(["uki-violeta"]);

    const clipperCreditSolo = extractCollaborators(
      {
        title: "【深夜ドライブイン】鈴原るる【にじさんじ切り抜き】",
        description:
          "▼本配信はこちら https://www.youtube.com/live/RmJFts75PKA ✨Special Thanks✨ ↓切り抜き師↓ ✨ルカさま✨ ※この配信はネタバレを含みます",
        hostLiverId: "lulu-suzuhara",
      },
      dataset.livers
    );
    expect(clipperCreditSolo.participantIds).toEqual(["lulu-suzuhara"]);

    const relayColonSolo = extractCollaborators(
      {
        title: "【 #にじ24ラジオ ⚡きらかつらじお 】にじさんじ24時間ラジオリレー【にじさんじ | セフィナ】",
        description:
          "前の配信 : 魁星「朝が似合わない僕の朝活ラジオ」 https://www.youtube.com/watch?v=Sae-salQVyQ 次の配信 : 狂蘭メロコ, 闇ノシュウ「にじENラジオ」 https://www.youtube.com/live/yyjdiA8rnaY 今回の「#きらかつらじお」は セフィナの個人ラジオ よろしくお願いします！",
        hostLiverId: "seffyna",
      },
      dataset.livers
    );
    expect(relayColonSolo.participantIds).toEqual(["seffyna"]);
  });

  it("guards Shizuka Rin RP character Murakumo Rui, Denauth/TTT wave footers, NOT VANTACROW disclaimer, and paren radio relay arrows", () => {
    const rpMurakumoRui = extractCollaborators(
      {
        title: "2026 11 21 21 03 26 🔔",
        description:
          "叢雲るい Day107 好きなゲームを好きな時にやる ※基本RPですが、一人のときはスタゲ（観測者、視聴者）といっぱい話します",
        hostLiverId: "rin-shizuka",
      },
      dataset.livers
    );
    expect(rpMurakumoRui.participantIds).toEqual(["rin-shizuka"]);

    const denauthFooterSolo = extractCollaborators(
      {
        title: "【Night Plane】Air Stewardess Maid!【NIJISANJI EN | Klara Charmwood】",
        description:
          "─────────·༻𖥸༺·───────── 【Denauth】 ✿ Twisty Amanozako ✧ トゥイスティー アマノザコ ✿ Twitter: https://twitter.com/TwistyAmanozako Youtube: https://www.youtube.com/@TwistyAmanozako ✿ Ryoma Barrenwort ✧ 凉舞 バレンウォート",
        hostLiverId: "klara-charmwood",
      },
      dataset.livers
    );
    expect(denauthFooterSolo.participantIds).toEqual(["klara-charmwood"]);

    const tttFooterAndDisclaimerSolo = extractCollaborators(
      {
        title: "【Lore Video】A Cleric's Tale【NIJISANJI EN | Claude Clawmark】",
        description:
          "NOTE: THE OTHER CHARACTER IN THIS VIDEO IS **NOT** VANTACROW I am aware there are jokes regarding this.\n━━━━━━━━━━━━━━━ 【TTT】 ・Claude Clawmark https://twitter.com/ClaudeClawmark @ClaudeClawmark ・Kunai Nakasato https://twitter.com/KunaiNakasato @KunaiNakasato ・Victoria Brightshield https://twitter.com/VBrigh",
        hostLiverId: "claude-clawmark",
      },
      dataset.livers
    );
    expect(tttFooterAndDisclaimerSolo.participantIds).toEqual(["claude-clawmark"]);

    const parenRelayArrowsSolo = extractCollaborators(
      {
        title: "【#にじ24ラジオ 特別編】２０２６締めくくりhEN 🐔【にじENラジオ！ENのここきにならhEN？】",
        description:
          "前（セフィナさん！）⇨https://www.youtube.com/watch?v=Q8ExpJKu7OQ 次（十河ののはさん！／蝸堂みかるさん！）⇨https://youtube.com/live/wzKHLUND3pE ラジオ全般タグ： #きにならhEN",
        hostLiverId: "shu-yamino",
      },
      dataset.livers
    );
    expect(parenRelayArrowsSolo.participantIds).toEqual(["shu-yamino"]);
  });

  it("guards song titles, Vocaloid Rin, external creators/VTuber @sudama_chitose, LazuLight footer, and Indonesian Hari", () => {
    const songAndCreatorCredits = extractCollaborators(
      {
        title: "【Afterparty】 Alice or Guilty 【NIJISANJI EN | Zeal Ginjoka】",
        description:
          "ft. @Seible_nijisanji / Alice in 冷凍庫 / Baby Sweet Berry Love / Kagamine Rin / チューリングラブ feat.Sou / Movie 獅冬ろう┆Rou Shitou https://x.com/Aza_x_x / にゃるぱかBGM工房 https://youtu.be/r7g4NY4kAsw Reo https://www.youtube.com/@ReoMusicCH / ■ illustration G9 & Alice https://x.com/G9_3_ (G9) https://x.com/AliceShiroi (Alice) / ■ illustration. Momo twitter (x). https://x.com/momojii_e / #yoasobi #haruka #ハルカ",
        hostLiverId: "zeal-ginjoka",
      },
      dataset.livers
    );
    expect(songAndCreatorCredits.participantIds.sort()).toEqual(["seible", "zeal-ginjoka"]);

    const externalChitoseCover = extractCollaborators(
      {
        title: "【歌ってみた】 恋人たちのハッピーバースデー／LeeRoha × Chitose",
        description: "Vocal : @LeeRoha × @sudama_chitose",
        hostLiverId: "lee-roha",
      },
      dataset.livers
    );
    expect(externalChitoseCover.participantIds).toEqual(["lee-roha"]);

    const indonesianHariAndLazuLightFooter = extractCollaborators(
      {
        title: "Selamat Hari Kartini 【Layla Alstroemeria | NIJISANJI ID】#shorts",
        description:
          "Hari ini tanggal 21 April! 『LazuLight』 Pomu Rainpuff (ぽむ れいんぱふ) twitter.com/PomuRainpuff https://www.youtube.com/channel/UCP4nMSTdwU1KqYWu3UH5DHQ Finana Ryugu (フィナーナ 竜宮) twitter.com/FinanaRyugu",
        hostLiverId: "layla-alstroemeria",
      },
      dataset.livers
    );
    expect(indonesianHariAndLazuLightFooter.participantIds).toEqual(["layla-alstroemeria"]);
  });

  it("guards Taro Hakase credits, bidi genmate channel footers, recent cover promo footers, original-singer blocks, and Minecraft relay next-video links", () => {
    const taroHakaseAndVivo = extractCollaborators(
      {
        title: "【3Dで演奏してみた】情熱大陸 / 葉加瀬太郎【楽団V!VO/にじさんじ】",
        description:
          "music : Taro Hakase / 楽団V!VOメンバー Piano：@SuzukiMasaru Flute：@EliConifer Cello：@EmmaAugust Trombone：@TachitsuteToto Violin：@SeraphDazzlegarden",
        hostLiverId: "emma-august",
      },
      dataset.livers
    );
    expect(taroHakaseAndVivo.participantIds.sort()).toEqual([
      "eli-conifer",
      "emma-august",
      "masaru-suzuki",
      "seraph-dazzlegarden",
      "toto-tachitsute",
    ]);

    const vivoFemaleCoverWithOriginalSingers = extractCollaborators(
      {
        title:
          "【「ゲームる？ゲームる！」EDテーマ】女子会えぶりでいっ！(cover)／えま★おうがすと・エリー・コニファー・立伝都々【にじさんじ】",
        description:
          "~cover歌唱メンバー~ エリー・コニファー@EliConifer 立伝都々@TachitsuteToto えま★おうがすと@EmmaAugust にじさんじ所属 演奏ユニット 「楽団V!VO(ヴィーヴォ)」 https://x.com/ViVO_info 男性陣：@SuzukiMasaru @SeraphDazzlegarden ~原曲歌唱メンバー~ 夜見れな@YorumiRena 天宮 こころ@AmamiyaKokoro 魔使マオ@MatsukaiMao ~力になって下さったクリエイターの皆さん~",
        hostLiverId: "emma-august",
      },
      dataset.livers
    );
    expect(vivoFemaleCoverWithOriginalSingers.participantIds.sort()).toEqual([
      "eli-conifer",
      "emma-august",
      "toto-tachitsute",
    ]);

    const bidiGenmateFooter = extractCollaborators(
      {
        title: "【告知あり】クリスマスイブなのをいいことに豪遊するぜぇ？【北見遊征/にじさんじ】",
        description:
          "▼3SKM_Youtube @3SKM_nijisanji ▼同期のチャンネル 魁星：\u202a@Kaisei_nijisanji 榊ネス：\u202a@SakakiNess 【タグ】 #配信来た民",
        hostLiverId: "yusei-kitami",
      },
      dataset.livers
    );
    expect(bidiGenmateFooter.participantIds).toEqual(["yusei-kitami"]);

    const recentCoverPromoFooter = extractCollaborators(
      {
        title: "【スプラトゥーン3】いつ遊んでも楽しいこのゲーム【にじさんじ/東堂コハク】",
        description:
          "ꕥ 新作歌ってみた 【歌ってみた】天天天国地獄国/cover【東堂コハク/周央サンゴ】 https://youtu.be/WPBCrF9qGt4?si=1 ꕤ新作踊ってみた 【#Twilime】ヴィラン 歌って踊ってみた 【にじさんじ/山神カルタ/東堂コハク】 https://youtu.be/RSi_n0osm58?si=2",
        hostLiverId: "kohaku-todo",
      },
      dataset.livers
    );
    expect(recentCoverPromoFooter.participantIds).toEqual(["kohaku-todo"]);

    const rinePromoAndMaikuraNext = extractCollaborators(
      {
        title: "【マインスイーパー】現実逃避マインスイーパーな【にじさんじ/矢車りね】",
        description:
          "▼ファタール / GEMN (covered by 矢車りね × 町田ちま)【歌ってみた】 https://youtu.be/FOzJPNGg1qo\n▼マイクラリレーの次の動画は、七瀬 すず菜 / Nanase Suzuna【にじさんじ】さん https://www.youtube.com/watch?v=0n82TWeqaU4",
        hostLiverId: "rine-yaguruma",
      },
      dataset.livers
    );
    expect(rinePromoAndMaikuraNext.participantIds).toEqual(["rine-yaguruma"]);
  });

  it("guards Megurine Luka credits, Shinozaki Ayato, external Sou/mugi/Hajime Taguchi credits, and MORE DOPPIO SONGS promo blocks", () => {
    const megurineLukaChorus = extractCollaborators(
      {
        title: "CR詠ZY(Cover）【立伝都々×北見遊征×珠乃井ナナ×早乙女ベリー×渚トラウト】",
        description:
          "ルクミク / ルカミクグミIAリン Ver… https://youtu.be/1 Vivid BAD SQUAD × 巡音ルカ Ver… https://youtu.be/2 【vocal】 立伝都々 @TachitsuteToto 北見遊征 @KitamiYusei 珠乃井ナナ @TamanoiNana 早乙女ベリー @SaotomeBerry 渚トラウト @NagisaTrout",
        hostLiverId: "toto-tachitsute",
      },
      dataset.livers
    );
    expect(megurineLukaChorus.participantIds.sort()).toEqual([
      "berry-saotome",
      "nana-tamanoi",
      "toto-tachitsute",
      "trout-nagisa",
      "yusei-kitami",
    ]);

    const megurineLukaSolo = extractCollaborators(
      {
        title: "ルカルカ★ナイトフィーバー 踊ってみた！【にじさんじ／空星きらめ】#shorts",
        description: "原曲：ルカルカ★ナイトフィーバー / 巡音ルカ / 抜錨 / 巡音ルカ",
        hostLiverId: "kirame-sorahoshi",
      },
      dataset.livers
    );
    expect(megurineLukaSolo.participantIds).toEqual(["kirame-sorahoshi"]);

    const staffCreditsWithParens = extractCollaborators(
      {
        title: "「Our Way」 🌈🕒 Solo Ver. (Petra Gurin) #NIJISANJI_EN",
        description:
          "MUSIC & ARRANGEMENT Ayato Shinozaki 篠崎 あやと / MIX Sou @niconicoSou / 編曲：Deu様, Hajime Taguchi様（ @Laffine4 ） / 動画制作：mugi.様（@muqicha） / 📹製作者様 mugi様✨",
        hostLiverId: "petra-gurin",
      },
      dataset.livers
    );
    expect(staffCreditsWithParens.participantIds).toEqual(["petra-gurin"]);

    const moreDoppioSongsBlock = extractCollaborators(
      {
        title: "とんとんまーえ！- Sonny + Doppio【歌ってみた】",
        description:
          "WITH MY FRIEND @SonnyBrisko\nMORE DOPPIO SONGS ・PLAYBACK w/ Ren: https://youtu.be/psp_opqfX9c ・MELTIC HELL w/ Rosemi: https://youtu.be/Dz_v3RjRzHc",
        hostLiverId: "doppio-dropscythe",
      },
      dataset.livers
    );
    expect(moreDoppioSongsBlock.participantIds.sort()).toEqual([
      "doppio-dropscythe",
      "sonny-brisko",
    ]);
  });

  it("guards nijikimi diamond-prefixed stage promo, truncated Levi promo, and solo dance/cover original-song references", () => {
    const nijikimiSoloShort = extractCollaborators(
      {
        title: "⟡ #にじきみ 「超次元エンカウント」 コーレス練習！💙⟡˖· #shorts #vtuber",
        description:
          "「にじさんじ Girls Idol Festival 〜虹をつないで、未来を見つけて〜」 2026年12月19日、12月20日開催！ 配信視聴チケット好評発売中！✨ 12月19日(土) ⟡ Iris Stage #石神のぞみ ❤️ #ラトナ・プティ 🧡 #立伝都々 💛 #月ノ美兎 💚 #栞葉るり 🩵 #山神カルタ 💙 #倉持めると 💜 #夜見れな 🩷 12月20日(日) ⟡ Prism Stage #早乙女ベリー ❤️ #雲母たまこ 🧡 #司賀りこ 💛 #五十嵐梨花 💚 #リゼ・ヘルエスタ 🩵 #天宮こころ 💙 #七瀬すず菜 💜 #鈴原るる 🩷 🌈チケット詳細 dwango-ticket.jp/project/AiWUI8Ggxg",
        hostLiverId: "karuta-yamagami",
      },
      dataset.livers
    );
    expect(nijikimiSoloShort.participantIds).toEqual(["karuta-yamagami"]);

    const truncatedLeviPromo = extractCollaborators(
      {
        title: "名前のない怪物【LIVE from #レヴィ3Dライブ_人間燦歌】【にじさんじ/レヴィ・エリファ】",
        description:
          "🔲出演ゲストライバー 早瀬走 @HayaseSou 🔲レヴィ・エリファ(@Levi_E_2434)のオリジナル新曲 『アジンガマサラfeat.RRR(竜胆尊、鷹宮リオン、ジョー・力一)",
        hostLiverId: "levi-elipha",
      },
      dataset.livers
    );
    expect(truncatedLeviPromo.participantIds.sort()).toEqual([
      "hayase-sou",
      "levi-elipha",
    ]);

    const soloDanceAndCoverRefs = extractCollaborators(
      {
        title: "【踊ってみた/練習】いただきハート×ルート/ロリコロール【#shorts ルイス・キャミー】",
        description:
          "天宮こころ レイン・パターソン ルイス・キャミー のオリジナルソング！ オリジナル楽曲「いただきハート×ルート」が、 1/20(火)00:00より順次配信開始！\n本家踊ってみた▼ 【3D】叶と葛葉が #不可Boom 踊ってみた https://youtube.com/shorts/eeyNUo29zLA\n本家▼ 新曲 #OBF ぶんぶん踊るジョー・力一 https://youtube.com/shorts/Ew9YWn2Gqo0\n本家👇️ 【#にぎにじダンス 踊ってみた】「にぎにぎにじたうん！」#周央サンゴ https://youtube.com/shorts/Z9Ie3bEpH24\n【MV】テキトーリョク/葛葉 https://www.youtube.com/watch?v=2e_RIgqczc8\nネスP ありがとー！ 榊ネス / Sakaki Ness【にじさんじ】 https://www.youtube.com/@SakakiNess とっておきの一撃を！ https://www.youtube.com/watch?v=wQNs1l0U7rI",
        hostLiverId: "luis-cammy",
      },
      dataset.livers
    );
    expect(soloDanceAndCoverRefs.participantIds).toEqual(["luis-cammy"]);

    const soloCoverRespectRef = extractCollaborators(
      {
        title: "✦新天体 -Clock mercy ver.- / 綺沙良【歌ってみた】",
        description:
          "同期の素敵なオリジナル曲を歌わせていただきました ルンルンをリスペクトしつつ、\"自分だったらこう歌う\"を詰めてました #綺沙良 #歌ってみた #ルンルン ✦Original - ルンルン様 @Lunlun_nijisanji https://www.youtube.com/watch?v=sgdPiGIP-II",
        hostLiverId: "kisara",
      },
      dataset.livers
    );
    expect(soloCoverRespectRef.participantIds).toEqual(["kisara"]);

    const realRoricorollMv = extractCollaborators(
      {
        title: "✦ 【MV】いただきハート×ルート ┊ロリコロール",
        description:
          "天宮こころ、レイン・パターソン、ルイス・キャミーによるユニット「ロリコロール」 初のオリジナル楽曲「いただきハート×ルート」が、 1/20(火)00:00より順次配信開始！",
        hostLiverId: "kokoro-amamiya",
      },
      dataset.livers
    );
    expect(realRoricorollMv.participantIds.sort()).toEqual([
      "kokoro-amamiya",
      "lain-paterson",
      "luis-cammy",
    ]);
  });

  it("ignores umyammy genmate footers, emoji thumbnail credits, and dance cover original-artist refs while preserving real dance collabs", () => {
    const ayaneSolo = extractCollaborators(
      {
        title: "【歌ってみた】カルテNo.2222 / きゅるりんってしてみて【白砂あやね / にじさんじ】",
        description:
          "ଳ【白砂あやねのX】ଳ https://Twitter.com/shirasa_ayane ଳ【まどかちゃん(水面まどか)のXとYouTube】ଳ https://Twitter.com/Madoka_Minamo https://www.youtube.com/@MinamoMadoka",
        hostLiverId: "ayane-shirasa",
      },
      dataset.livers
    );
    expect(ayaneSolo.participantIds).toEqual(["ayane-shirasa"]);

    const madokaSolo = extractCollaborators(
      {
        title: "【歌ってみた】私は、わたしの事が好き。【にじさんじ / 水面まどか】",
        description:
          "🔗リンクたち🔗 ♡わたしのX♡ X : https://Twitter.com/Madoka_Minamo ♡白砂あやね🏖️🫶♡ X : https://Twitter.com/shirasa_ayane YouTube : @ShirasaAyane",
        hostLiverId: "madoka-minamo",
      },
      dataset.livers
    );
    expect(madokaSolo.participantIds).toEqual(["madoka-minamo"]);

    const phonyGroupCover = extractCollaborators(
      {
        title: "【歌って踊ってみた】フォニイ【にじさんじ】",
        description:
          "サムネ🦊西園チグサ様 @NishizonoChigusa 歌って踊った人🦊 える🦊@Elu 山神カルタ🦊@YamagamiKaruta レイン・パターソン🦊@LainPaterson",
        hostLiverId: "lain-paterson",
      },
      dataset.livers
    );
    expect(phonyGroupCover.participantIds.sort()).toEqual([
      "eru",
      "karuta-yamagami",
      "lain-paterson",
    ]);

    const soloDanceRefs = extractCollaborators(
      {
        title: "#CheekyWink 踊らせていただきました！【Cheeky Wink / #星川サラ】",
        description:
          "#CheekyWink #星川サラ #加賀美ハヤト ◆ 原曲│【MV】〜↑↑ -KARAAGE- / 赤城ウェン【にじさんじ】 https://www.youtube.com/watch?v=KxiCV_IAkcU\n原本 ：葛葉さんのテキトーリョク",
        hostLiverId: "hayato-kagami",
      },
      dataset.livers
    );
    expect(soloDanceRefs.participantIds).toEqual(["hayato-kagami"]);

    const hatsukoiReplySolo = extractCollaborators(
      {
        title: "【踊ってみた】初恋リプライ【#shorts ｜レイン・パターソン】",
        description: "#踊ってみた #にじさんじ #honeyworks #星川サラ #しおあま",
        hostLiverId: "lain-paterson",
      },
      dataset.livers
    );
    expect(hatsukoiReplySolo.participantIds).toEqual(["lain-paterson"]);

    const realCheekyWinkCollab = extractCollaborators(
      {
        title: "#CheekyWink 星川先輩と踊ってみた【榊ネス】#にじさんじ #踊ってみた #shorts",
        description: "#CheekyWink #榊ネス",
        hostLiverId: "nes-sakaki",
      },
      dataset.livers
    );
    expect(realCheekyWinkCollab.participantIds.sort()).toEqual([
      "nes-sakaki",
      "sara-hoshikawa",
    ]);
  });

  it("ignores Speciale/Ayakaki cover relay promos, lulu. song title, and Nijisanji dance/cover original-artist refs while preserving real collabs", () => {
    const luluSongSolo = extractCollaborators(
      {
        title: "lulu. / Mrs. GREEN APPLE 歌ってみた【渡会雲雀/にじさんじ】",
        description: "▼Music：Mrs. GREEN APPLE 様 ▼Vocal：渡会雲雀",
        hostLiverId: "hibari-watarai",
      },
      dataset.livers
    );
    expect(luluSongSolo.participantIds).toEqual(["hibari-watarai"]);

    const specialeAndAyakakiRelays = extractCollaborators(
      {
        title: "【歌ってみた】極楽浄土 【梢桃音/にじさんじ】",
        description:
          "🍽️Speciale2周年歌ってみたリレー🍽️\nメルト / 雲母たまこ https://www.youtube.com/watch?v=tVEpgcuwxhI\n【歌ってみた】DISCOTHEQUE covered by 七瀬すず菜 https://www.youtube.com/watch?v=bYL92PcxIBU\n୨୧ 本家様\nꕤ あやかきミュージック・アワー ꕤ\n📒司賀りこ https://youtu.be/gtdY9j6eOQM 🛼珠乃井ナナ https://youtu.be/GRTYdWyuzjM 🪞綺沙良 https://youtu.be/rl0guT7ut_k 🥨🍚ルンルン https://youtu.be/7yTCBnabZug\n･･━━",
        hostLiverId: "mone-kozue",
      },
      dataset.livers
    );
    expect(specialeAndAyakakiRelays.participantIds).toEqual(["mone-kozue"]);

    const danceAndCoverOriginalArtistRefs = extractCollaborators(
      {
        title: "やってみナイト！/ フレン・E・ルスタリオ＿踊ってみた💃 #shorts 【にじさんじ/東堂コハク】",
        description:
          "フレンさんの『 #やってみナイト！ 』 本家様 @FurenELustario https://youtu.be/Di4-a50q3Ro\n" +
          "アイスブレイクブレイカー / #甲斐田晴 氏 #にじさんじ MV、スゴカッタ。 @KaidaHaru\n" +
          "#OBF / ジョー・力一 踊ってみた ジョー力一さんの『 OBF 』 本家様 @JoeRikiichi https://youtu.be/SfjSTlEHCSg\n" +
          "3Dで👿オネンネ・ネンネ / でびでび・でびる #踊ってみた\n" +
          "加賀美ハヤト (Kagami Hayato nii-sama) – キャリィ (Carrie) https://www.youtube.com/watch?v=fmO68_GVIGA",
        hostLiverId: "kohaku-todo",
      },
      dataset.livers
    );
    expect(danceAndCoverOriginalArtistRefs.participantIds).toEqual(["kohaku-todo"]);

    const tekitouryokuDanceKeepsActualDancers = extractCollaborators(
      {
        title: "ATELIER FLOSで #テキトーリョク /#葛葉 先輩 踊ってみた 【#あとふろ /#テキトーダンス/緑仙/弦月藤士郎/渚トラウト/にじさんじ】",
        description: "緑仙先輩 @Ryushen 弦月藤士郎先輩 @GenzukiTojiro @Kuzuha",
        hostLiverId: "trout-nagisa",
      },
      dataset.livers
    );
    expect(tekitouryokuDanceKeepsActualDancers.participantIds.sort()).toEqual([
      "ryushen",
      "tojiro-genzuki",
      "trout-nagisa",
    ]);

    const iceBreakBreakerDescHashtagSolo = extractCollaborators(
      {
        title: "#アイスブレイクブレイカー 踊らせていただきました！【アイスブレイクブレイカー / #甲斐田晴】",
        description: "#アイスブレイクブレイカー #甲斐田晴 #加賀美ハヤト",
        hostLiverId: "hayato-kagami",
      },
      dataset.livers
    );
    expect(iceBreakBreakerDescHashtagSolo.participantIds).toEqual(["hayato-kagami"]);

    const obfHashtagSolo = extractCollaborators(
      {
        title: "ジョー力一さんの『 OBF 』華麗に踊ってみました🌹✨️ #OBF #ジョー力一 #shorts",
        description: "#踊ってみた #おけつぶんぶんフェスティバル 本家様 @JoeRikiichi https://youtu.be/SfjSTlEHCSg",
        hostLiverId: "tomoe-shirayuki",
      },
      dataset.livers
    );
    expect(obfHashtagSolo.participantIds).toEqual(["tomoe-shirayuki"]);

    const realYatteminiteAndObfAndOnenne = extractCollaborators(
      {
        title: "💗イブラヒムとやってみナイト！ #shorts",
        description: "【 オネンネ・ネンネ 】無理やり一緒にしてみた 【 でびでび・でびる / 夜見れな 】",
        hostLiverId: "furen-e-lustario",
      },
      dataset.livers
    );
    expect(realYatteminiteAndObfAndOnenne.participantIds.sort()).toEqual([
      "debidebi-debiru",
      "furen-e-lustario",
      "ibrahim",
      "rena-yorumi",
    ]);
  });

  it("ignores Naraka: Bladepoint, Nina Bobo, Hisui region, vsキョウ, 恋愛フィロソフィア, Enma Ruri, Sakaki Ness song refs, Zeal original, and By The Beat footer", () => {
    const narakaGame = extractCollaborators(
      {
        title: "Finally convinced Bluebell to play (it took $25) | Naraka: Bladepoint",
        description: "",
        hostLiverId: "ryoma-barrenwort",
      },
      dataset.livers
    );
    expect(narakaGame.participantIds).toEqual(["ryoma-barrenwort"]);

    const ninaBoboAndHisui = extractCollaborators(
      {
        title: "【 Content 】Nina Bobo di-Inggris-in be like【 NIJISANJI | Derem Kado 】",
        description: "【＃１】女神、ヒスイへ飛ぶ【Pokémon LEGENDS アルセウス】",
        hostLiverId: "derem-kado",
      },
      dataset.livers
    );
    expect(ninaBoboAndHisui.participantIds).toEqual(["derem-kado"]);

    const vsKogaAndPhilosophia = extractCollaborators(
      {
        title: "恋愛フィロソフィア / 黒うさP (coverd by 家長むぎ)",
        description: "52:35 vsキョウ 54:23 vsカツラ",
        hostLiverId: "mugi-ienaga",
      },
      dataset.livers
    );
    expect(vsKogaAndPhilosophia.participantIds).toEqual(["mugi-ienaga"]);

    const enmaRuriCollab = extractCollaborators(
      {
        title: "「ころしちゃった !!」 #焔魔るり#EnnaAlouette #踊ってみた",
        description: "ルリちゃんと初めて踊りました！！ I danced with Ruri-chan !!",
        hostLiverId: "enna-alouette",
      },
      dataset.livers
    );
    expect(enmaRuriCollab.participantIds).toEqual(["enna-alouette"]);

    const totteokiSoloDances = extractCollaborators(
      {
        title: "くらえ！榊ネスPの『とっておきの一撃を！』踊ってみた🎮⚡️💖 #shorts",
        description: "ネスせんぱいの！とっておきの一撃を！ 本家様 @SakakiNess https://youtu.be/wQNs1l0U7rI",
        hostLiverId: "tomoe-shirayuki",
      },
      dataset.livers
    );
    expect(totteokiSoloDances.participantIds).toEqual(["tomoe-shirayuki"]);

    const byTheBeatSoloCoverAndZealOriginal = extractCollaborators(
      {
        title: "Loveit? – bizxZERA / Seible (Cover) / Molotov Mocktail - Zeal Ginjoka",
        description:
          "original @ZealGinjoka\n" +
          "👔 By The Beat ✧---- ☾----✧\n" +
          "🍸 Zeal Ginjoka (ジール・ギンジョウカ) https://youtube.com/@ZealGinjoka\n" +
          "💿 Freodore (フリオドール) https://youtube.com/@Freodore_nijisanji\n" +
          "🎫 Kaelix Debonair (ケイリクス・デボネア) https://youtube.com/@KaelixDebonair",
        hostLiverId: "seible",
      },
      dataset.livers
    );
    expect(byTheBeatSoloCoverAndZealOriginal.participantIds).toEqual(["seible"]);

    const sophiaRealCollabPreserved = extractCollaborators(
      {
        title: "【#推し色QTTA】推し色食べよ？【獅子堂あかり＆ソフィア・ヴァレンタイン/にじさんじ】",
        description: "",
        hostLiverId: "akari-shishido",
      },
      dataset.livers
    );
    expect(sophiaRealCollabPreserved.participantIds.sort()).toEqual([
      "akari-shishido",
      "sophia-valentine",
    ]);
  });

  it("ignores Japanese Speciale cover relay promos, Blu-ray guest/cast info, mastering engineer Tsubasa Yamazaki, external inst creator しの, and Fumi/Masaru sticker promos", () => {
    const specialeJpRelaySpace = extractCollaborators(
      {
        title: "拝啓、いつかの君へ/感覚ピエロ Covered by 渚トラウト",
        description:
          "すぺしゃーれ二周年記念 歌ってみたリレー 七瀬すず菜 https://www.youtube.com/watch?v=bYL92PcxIBU 早乙女ベリー https://www.youtube.com/watch?v=1O6z-7lm63w 雲母たまこ https://www.youtube.com/watch?v=tVEpgcuwxhI 酒寄颯馬 https://www.youtube.com/watch?v=J4dwNXUFOeQ Speciale https://www.youtube.com/watch?v=W5_WSpmcba8 各種クレジット Vo:渚トラウト",
        hostLiverId: "trout-nagisa",
      },
      dataset.livers
    );
    expect(specialeJpRelaySpace.participantIds).toEqual(["trout-nagisa"]);

    const specialeJpRelayCompact = extractCollaborators(
      {
        title: "メランコリーキッチン - Covered by 酒寄颯馬",
        description:
          "すぺしゃーれ2周年記念歌ってみたリレー 七瀬すず菜 https://www.youtube.com/watch?v=bYL92PcxIBU 早乙女ベリー https://www.youtube.com/watch?v=1O6z-7lm63w 雲母たまこ https://www.youtube.com/watch?v=tVEpgcuwxhI 渚トラウト https://www.youtube.com/watch?v=TDNICA47KY8 Speciale https://www.youtube.com/watch?v=W5_WSpmcba8 X : https://twitter.com/sakayori_soma",
        hostLiverId: "soma-sakayori",
      },
      dataset.livers
    );
    expect(specialeJpRelayCompact.participantIds).toEqual(["soma-sakayori"]);

    const blurayCastAndGuest = extractCollaborators(
      {
        title: "【渡会雲雀】裸の勇者 / Vaundy 【NIJISANJI COUNTDOWN LIVE “CROSSING TONES”】",
        description:
          "▼にじストアでのご購入はこちら https://shop.nijisanji.jp/ACN-30031.html 【Blu-ray情報】 出演者：壱百満天原サロメ / 渡会雲雀 / 石神のぞみ / 赤城ウェン / 小柳ロウ",
        hostLiverId: "hibari-watarai",
      },
      dataset.livers
    );
    expect(blurayCastAndGuest.participantIds).toEqual(["hibari-watarai"]);

    const blurayBonusGuest = extractCollaborators(
      {
        title: "【LIVE】愛して愛して愛して / 不破湊 Cover",
        description:
          "【Blu-ray情報】 ■豪華版 商品概要 ・不破湊 1st LIVE ②撮り下ろし映像「Club Personaへようこそ」 ゲスト：葛葉、エクス・アルビオ ・特製収納ボックス",
        hostLiverId: "minato-fuwa",
      },
      dataset.livers
    );
    expect(blurayBonusGuest.participantIds).toEqual(["minato-fuwa"]);

    const externalStaffAndMerch = extractCollaborators(
      {
        title: "夢追翔 MV「鈍色に拍動めく」",
        description:
          "●Mastering Engineer 山崎 翼 / Tsubasa Yamazaki\n◎inst : しの https://x.com/shino8820\nフミ・鈴木勝 オリジナルステッカー▼ https://booth.pm/ja/items/2889055",
        hostLiverId: "kakeru-yumeoi",
      },
      dataset.livers
    );
    expect(externalStaffAndMerch.participantIds).toEqual(["kakeru-yumeoi"]);

    const realTsubasaAndShinoCollab = extractCollaborators(
      {
        title: "【 ゆのっち寿司 】",
        description: "【今回のターゲット】 @YagyuShino @HanakagoTsubasa 出演：花籠つばさ、夜牛詩乃",
        hostLiverId: "yuno-shinomiya",
      },
      dataset.livers
    );
    expect(realTsubasaAndShinoCollab.participantIds.sort()).toEqual([
      "shino-yagyu",
      "tsubasa-hanakago",
      "yuno-shinomiya",
    ]);
  });

  it("normalizes multiline RSS descriptions before stripping boilerplate and ignores unit cover promo links", () => {
    const multilineVoicePromo = extractCollaborators(
      {
        title: "【STREET FIGHTER 6】朝練とランクマ【ベルモンド・バンデラス/にじさんじ】",
        description:
          "【ギャングスターボイス】\nにじさんじギャングスター（ベルモンド・バンデラス、舞元啓介、社築、\n花畑チャイカ、ジョー・力一）によるボイスドラマ https://shop.nijisanji.jp/dig-00980.html",
        hostLiverId: "belmond-banderas",
      },
      dataset.livers
    );
    expect(multilineVoicePromo.participantIds).toEqual(["belmond-banderas"]);

    const multilineClipperCredit = extractCollaborators(
      {
        title: "鬼ころしを飲みながら配信していたら鈴原るる【にじさんじ切り抜き】",
        description: "✨Special Thanks✨\n↓切り抜き師↓\n✨ルカさま✨\n※ネタバレ注意",
        hostLiverId: "lulu-suzuhara",
      },
      dataset.livers
    );
    expect(multilineClipperCredit.participantIds).toEqual(["lulu-suzuhara"]);

    const multilineConcertGuest = extractCollaborators(
      {
        title: "💗デフォ衣装で #やってみナイト 踊ってみた",
        description:
          "▼公演概要\nタイトル：フレン・E・ルスタリオ 1st LIVE “smilE”\nゲスト：星川サラ(@HoshikawaSara)、イブラヒム(@Ibrahim)\n特設サイト：https://www.nijisanji.jp/events/furen_smilE/",
        hostLiverId: "furen-e-lustario",
      },
      dataset.livers
    );
    expect(multilineConcertGuest.participantIds).toEqual(["furen-e-lustario"]);

    const multilineNewCoverPromo = extractCollaborators(
      {
        title: "【スプラトゥーン3】このゲーム好きすぎじゃないですかみなさん【にじさんじ/東堂コハク】",
        description:
          "ꕥ 新作歌ってみた\n【歌ってみた】天天天国地獄国/cover【東堂コハク/周央サンゴ】\nhttps://youtu.be/WPBCrF9qGt4",
        hostLiverId: "kohaku-todo",
      },
      dataset.livers
    );
    expect(multilineNewCoverPromo.participantIds).toEqual(["kohaku-todo"]);

    const unitCoverPromoLink = extractCollaborators(
      {
        title: "【雑談】親知らずってやつ抜いてきたけど、なんか質問ある？笑【にじさんじ/矢車りね】",
        description:
          "▼ココロオドル / nobodyknows+ (covered by じつどう)【歌ってみた/矢車りね/黒井しば/ベルモンド・バンデラス/夢追翔】\nhttps://youtu.be/8KJwN1vmNEo",
        hostLiverId: "rine-yaguruma",
      },
      dataset.livers
    );
    expect(unitCoverPromoLink.participantIds).toEqual(["rine-yaguruma"]);

    const realGroupCoverStream = extractCollaborators(
      {
        title: "【歌ってみた】ココロオドル / covered by じつどう【矢車りね/黒井しば/ベルモンド・バンデラス/夢追翔】",
        description: "Vocal：@YagurumaRine @KuroiShiba @BelmondBanderas @JoeRikiichi",
        hostLiverId: "rine-yaguruma",
      },
      dataset.livers
    );
    expect(realGroupCoverStream.participantIds.sort()).toEqual([
      "belmond-banderas",
      "kakeru-yumeoi",
      "rikiichi-joe",
      "rine-yaguruma",
      "shiba-kuroi",
    ]);
  });

  it("guards #マティーニダンス #綺沙良, MARiA様, Soma Genda, 闇ノ社, and #あの8人でナユタンメドレー solo links while keeping real collabs", () => {
    const martiniDanceSolo = extractCollaborators(
      {
        title: "『 演じないあたしのまま、I will shine until the end 』🍸 #マティーニダンス #綺沙良",
        description: "Original: https://www.youtube.com/watch?v=wJwacpiYLFM #shorts #踊ってみた",
        hostLiverId: "uki-violeta",
      },
      dataset.livers
    );
    expect(martiniDanceSolo.participantIds).toEqual(["uki-violeta"]);

    const martiniDanceRealCollab = extractCollaborators(
      {
        title: "綺沙良とマティーニダンス踊ってみた！ #shorts",
        description: "先輩とコラボ！",
        hostLiverId: "uki-violeta",
      },
      dataset.livers
    );
    expect(martiniDanceRealCollab.participantIds.sort()).toEqual(["kisara", "uki-violeta"]);

    const mariaAndYaminoshaSolo = extractCollaborators(
      {
        title: "〖 #西園チグサ生誕祭2026 〗✧ BIRTHDAY 3D DANCE LIVE ✧",
        description:
          "「極楽浄土」 ■音楽｜MARiA様 ■inst｜symny様\nそう、闇ノ社に勤めるカイジンが！",
        hostLiverId: "chigusa-nishizono",
      },
      dataset.livers
    );
    expect(mariaAndYaminoshaSolo.participantIds).toEqual(["chigusa-nishizono"]);

    const somaGendaWithRealCollab = extractCollaborators(
      {
        title: "【3D Live Cover】Sun and Moon - aespa【セフィナ マリアマリオネット シスター・クレア 倉持めると】",
        description:
          "作曲: Soma Genda, Dirty Orange, ERECA\n歌唱: セフィナ@Seffyna / マリアマリオネット@MariaMarionette / シスター・クレア@Sister_Claire / 倉持めると@KuramochiMeruto",
        hostLiverId: "seffyna",
      },
      dataset.livers
    );
    expect(somaGendaWithRealCollab.participantIds.sort()).toEqual([
      "maria-marionette",
      "meruto-kuramochi",
      "seffyna",
      "sister-claire",
    ]);

    const nayutanMedleySoloLinks = extractCollaborators(
      {
        title: "【#あの8人でナユタンメドレー】猫猫的宇宙論 / 天ヶ瀬むゆ ₍cover₎",
        description:
          "Illustration＆Vocal：天ヶ瀬むゆ 〰〰〰 #あの8人でナユタンメドレー 【 先斗寧 】 https://youtu.be/35wvqpbBtDU 【 四季凪アキラ 】 https://youtu.be/ZDYxtnwrvS4 【 風楽奏斗 】 https://youtu.be/lKqoSZQBiaU",
        hostLiverId: "muyu-amagase",
      },
      dataset.livers
    );
    expect(nayutanMedleySoloLinks.participantIds).toEqual(["muyu-amagase"]);

    const nayutanMedleyGroupCover = extractCollaborators(
      {
        title: "【#あの8人でナユタンメドレー】エイリアンエイリアン【covered by あの8人/にじさんじ】",
        description:
          "あの8人▽ 四季凪アキラ @ShikinagiAkira セラフ・ダズルガーデン @SeraphDazzlegarden 風楽奏斗 @FuraKanato 渡会雲雀 @WataraiHibari 天ヶ瀬むゆ @AmagaseMuyu 海妹四葉 @UmiseYotsuha 鏑木ろこ @KaburakiRoco 先斗寧 @PontoNei",
        hostLiverId: "ponto-nei",
      },
      dataset.livers
    );
    expect(nayutanMedleyGroupCover.participantIds.sort()).toEqual([
      "akira-shikinagi",
      "hibari-watarai",
      "kanato-fura",
      "muyu-amagase",
      "ponto-nei",
      "roco-kaburaki",
      "seraph-dazzlegarden",
      "yotsuha-umise",
    ]);
  });

  it("guards MV Nara Aprillia, ChroNoiR original song credit, Iris Stage reflection roster, and other-version short promos", () => {
    const naraAprilliaCredit = extractCollaborators(
      {
        title: "Cover - うまぴょい伝説 - Derem Kado & Rai Galilei",
        description:
          "Original : うまぴょい伝説 Vocals: Derem Kado @RaiGalilei MV: Nara Aprillia https://x.com/naraaprilia_id",
        hostLiverId: "derem-kado",
      },
      dataset.livers
    );
    expect(naraAprilliaCredit.participantIds.sort()).toEqual(["derem-kado", "rai-galilei"]);

    const chronoirOriginalCover = extractCollaborators(
      {
        title: "ブラッディ・グルービー / ChroNoiR 歌ってみた【風楽奏斗＆渡会雲雀/にじさんじ】",
        description:
          "神過ぎる本家様 https://youtu.be/RGELbl63AQI ChroNoiR 様 ◇葛葉 様 https://x.com/Vamp_Kuzu @Kuzuha ◇叶 様 https://x.com/Kanae_2434 @Kanae ▼Vocal ・風楽奏斗 @FuraKanato ・渡会雲雀 @WataraiHibari",
        hostLiverId: "hibari-watarai",
      },
      dataset.livers
    );
    expect(chronoirOriginalCover.participantIds.sort()).toEqual([
      "hibari-watarai",
      "kanato-fura",
    ]);

    const irisStageReflectionSolo = extractCollaborators(
      {
        title: "【 #にじきみ 】虹をつないで、キミを見つけたよ。【にじさんじ/山神カルタ】",
        description:
          "にじきみの大切な想い出をここにずっと残させてね。 大好きなIris Stage メンバー 🌈⟡˖· ❤️@IshigamiNozomi 🧡@RatnaPetit 💛@TachitsuteToto 💚@TsukinoMito 🩵@ShiorihaRuri 💙@YamagamiKaruta 💜@KuramochiMeruto 🩷@YorumiRena —————————— ˗ˏˋ📢 にじさんじ Girls Idol Festival",
        hostLiverId: "karuta-yamagami",
      },
      dataset.livers
    );
    expect(irisStageReflectionSolo.participantIds).toEqual(["karuta-yamagami"]);

    const otherVersionPromoSolo = extractCollaborators(
      {
        title: "さつまいもタイム2026",
        description: "▼矢車のさつまいもタイムバージョンも見てね！ @YagurumaRine #やぐるまちた",
        hostLiverId: "chima-machita",
      },
      dataset.livers
    );
    expect(otherVersionPromoSolo.participantIds).toEqual(["chima-machita"]);
  });

  it("guards solo Drawing from memory Shorts, Sukoya Kana cheating-sheet credits, and #フェイント返し feint Shorts", () => {
    const drawingKaelixSolo = extractCollaborators(
      {
        title: "✨ Drawing Kaelix from memory in 1 minute",
        description: "Support me https://streamlabs.com/millieparfaitnijisanjien",
        hostLiverId: "millie-parfait",
      },
      dataset.livers
    );
    expect(drawingKaelixSolo.participantIds).toEqual(["millie-parfait"]);

    const drawingZealSolo = extractCollaborators(
      {
        title: "✨ Drawing Zeal from memory in 1 minute",
        description: "",
        hostLiverId: "millie-parfait",
      },
      dataset.livers
    );
    expect(drawingZealSolo.participantIds).toEqual(["millie-parfait"]);

    const drawingFreoSolo = extractCollaborators(
      {
        title: "✨ Drawing Freo from memory in 1 minute",
        description: "",
        hostLiverId: "millie-parfait",
      },
      dataset.livers
    );
    expect(drawingFreoSolo.participantIds).toEqual(["millie-parfait"]);

    const cheatingSheetClipSolo = extractCollaborators(
      {
        title: "【浮気は悪。】浮気判定シートでアイドルらしからぬ発言をする城瀬いすみ 【 城瀬いすみ / にじさんじ 】",
        description:
          "動画 : かま太郎様 https://x.com/oudon_chururin 健屋先輩の「これって浮気？判定シート」 https://x.com/sukosuko_sukoya/status/2107121927278166034?s=20 \u202a @SukoyaKana #にじさんじ #shorts",
        hostLiverId: "isumi-shirose",
      },
      dataset.livers
    );
    expect(cheatingSheetClipSolo.participantIds).toEqual(["isumi-shirose"]);

    const cheatingSheetCollabPreserved = extractCollaborators(
      {
        title: "【激重】実は1番重たい女が判明した瞬間 #浮気判定シート #にじさんじ #VTuber #五十嵐梨花 #立伝都々 #先斗寧",
        description: "重さは人それぞれ🙂‍↕️ 編集:中野ぽう 様",
        hostLiverId: "ponto-nei",
      },
      dataset.livers
    );
    expect(cheatingSheetCollabPreserved.participantIds.sort()).toEqual([
      "ponto-nei",
      "rika-igarashi",
      "toto-tachitsute",
    ]);

    const feintDanceSolo = extractCollaborators(
      {
        title: "#CheekyWink #榊ネス さんと踊ると見せかけました！#フェイント返し #急にやったので滅茶苦茶音割れしている【Cheeky Wink / #星川サラ】",
        description: "#CheekyWink #星川サラ #榊ネス #加賀美ハヤト",
        hostLiverId: "hayato-kagami",
      },
      dataset.livers
    );
    expect(feintDanceSolo.participantIds).toEqual(["hayato-kagami"]);
  });

  it("extracts ろってぃと / ソフィろこ / えるえると collabs and guards English Thumbnail TY credits", () => {
    const rottiShort = extractCollaborators(
      {
        title: "ろってぃと🏃🏻‍♀️🏃🏻‍♀️『 NOT CUTE ANYMORE 』",
        description: "ソフィろこで走ったのだ！！ 師走だからな！！",
        hostLiverId: "sophia-valentine",
      },
      dataset.livers
    );
    expect(rottiShort.participantIds.sort()).toEqual(["roco-kaburaki", "sophia-valentine"]);

    const sophiRocoSambaShort = extractCollaborators(
      {
        title: "今週もおつかれ～！ソフィろこで『 otukare 』🐰🎡✨",
        description: "そふぃろこでサンバだ！！！",
        hostLiverId: "sophia-valentine",
      },
      dataset.livers
    );
    expect(sophiRocoSambaShort.participantIds.sort()).toEqual([
      "roco-kaburaki",
      "sophia-valentine",
    ]);

    const sophiRocoThirdPartyNotMatched = extractCollaborators(
      {
        title: "ソフィろこの切り抜きを見た雑談",
        description: "",
        hostLiverId: "akari-shishido",
      },
      dataset.livers
    );
    expect(sophiRocoThirdPartyNotMatched.participantIds).toEqual(["akari-shishido"]);

    const eruEruWithFuren = extractCollaborators(
      {
        title: "💗えるえると #やってみナイト #shorts",
        description: "",
        hostLiverId: "furen-e-lustario",
      },
      dataset.livers
    );
    expect(eruEruWithFuren.participantIds.sort()).toEqual(["eru", "furen-e-lustario"]);

    const thumbnailTyPetraSolo = extractCollaborators(
      {
        title: "【Arknights: Endfield】 2.0 SEE YOU AGAIN RHODES ISLAND !! OMG !!",
        description: "Sponsor: Arknights: Endfield ☆ Thumbnail - N/A (TY PETRA!) ⭒☆━━☆⭒",
        hostLiverId: "finana-ryugu",
      },
      dataset.livers
    );
    expect(thumbnailTyPetraSolo.participantIds).toEqual(["finana-ryugu"]);

    const petraRealCollabPreserved = extractCollaborators(
      {
        title: "【Orbitals オービタルズ】Retro Sci-Fi Coop w/Petra-senpai【NIJISANJI EN | Freodore】",
        description: "",
        hostLiverId: "freodore",
      },
      dataset.livers
    );
    expect(petraRealCollabPreserved.participantIds.sort()).toEqual(["freodore", "petra-gurin"]);
  });

  it("matches dotless Japanese names (>= 5 chars) in hashtags/titles and guards external editor/TN/animation credits", () => {
    const dotlessHashtagAndList = extractCollaborators(
      {
        title: "楽団V!VOで #にじたうんでまちあわせ #shorts 【鈴木勝・エリーコニファー・セラフダズルガーデン・立伝都々・えま★おうがすと/にじさんじ】",
        description: "#シスタークレア #リゼヘルエスタ #ぷりんららもーど",
        hostLiverId: "emma-august",
      },
      dataset.livers
    );
    expect(dotlessHashtagAndList.participantIds.sort()).toEqual([
      "eli-conifer",
      "emma-august",
      "lize-helesta",
      "masaru-suzuki",
      "purin-lala-mode",
      "seraph-dazzlegarden",
      "sister-claire",
      "toto-tachitsute",
    ]);

    const shortDotlessNotMatched = extractCollaborators(
      {
        title: "イロハ歌の練習をする雑談枠",
        description: "ソナギという単語のメモ",
        hostLiverId: "mito-tsukino",
      },
      dataset.livers
    );
    expect(shortDotlessNotMatched.participantIds).toEqual(["mito-tsukino"]);

    const externalCreatorCreditsGuarded = extractCollaborators(
      {
        title: "Solo Highlight Clip",
        description:
          "◆Editor Kou (@kousubs)\nTN credit: Luis\n素敵なサムネイルありがとうございます！ Sou 様 https://x.com/sou_tn\nZerpent animation by Momo Shi",
        hostLiverId: "millie-parfait",
      },
      dataset.livers
    );
    expect(externalCreatorCreditsGuarded.participantIds).toEqual(["millie-parfait"]);
  });

  it("preserves @mentions immediately following bare サムネ:name labels while guarding genuine thumbnail credits", () => {
    const valzSplareOutlier = extractCollaborators(
      {
        title: "【 OUTLIER 】ばるつすぷれあコラボ！仲良くかくれんぼだってほんとかなぁ^^【 長尾景/にじさんじ 】",
        description:
          "サムネ:れおぴ @KaidaHaru @GenzukiTojiro @SumeragiReo @HanakagoTsubasa @ShiroseIsumi @ShinomiyaYuno ながおからのお願い",
        hostLiverId: "kei-nagao",
      },
      dataset.livers
    );
    expect(valzSplareOutlier.participantIds.sort()).toEqual([
      "haru-kaida",
      "isumi-shirose",
      "kei-nagao",
      "reo-sumeragi",
      "tojiro-genzuki",
      "tsubasa-hanakago",
      "yuno-shinomiya",
    ]);

    const genuineThumbCredit = extractCollaborators(
      {
        title: "【 お披露目 】大人可愛い衣装を仕立てて頂きました💜【にじさんじ/える】",
        description: "サムネ：ちぐちゃん @NishizonoChigusa",
        hostLiverId: "eru",
      },
      dataset.livers
    );
    expect(genuineThumbCredit.participantIds).toEqual(["eru"]);

    const explicitThumbMakerCredit = extractCollaborators(
      {
        title: "【すごく】重大告知します。【大事】",
        description: "告知用画像・配信用サムネイル作成：西園チグサ @NishizonoChigusa",
        hostLiverId: "dola",
      },
      dataset.livers
    );
    expect(explicitThumbMakerCredit.participantIds).toEqual(["dola"]);
  });

  it("guards clipper permission footers (勇気ちひろさん切り抜き許諾済み) and generic まる alias false positives while preserving real collabs", () => {
    const maruExternalClip = extractCollaborators(
      {
        title: "【VCR STORY】まるくんの風呂キャンに説法ケモーノになるちょま【ルンルン/にじさんじ切り抜き/日向まる/まるたけ/GTA】",
        description: "【VCR STORY】デッキ組んでみたけれど・・・；；【ルンルン/にじさんじ】 #ルンルン #日向まる #まるたけ",
        hostLiverId: "lunlun",
      },
      dataset.livers
    );
    expect(maruExternalClip.participantIds).toEqual(["lunlun"]);

    const clipperPermFooter = extractCollaborators(
      {
        title: "【2視点】激アツすのらびユニオン利確！【切り抜き/叶/叢雲カゲツ/エクス・アルビオ/VCRSTORY】",
        description: "にじさんじ／連絡先登録フォームに登録済み\n勇気ちひろさん切り抜き許諾済み",
        hostLiverId: "kanae",
      },
      dataset.livers
    );
    expect(clipperPermFooter.participantIds.sort()).toEqual([
      "ex-albio",
      "kagetsu-murakumo",
      "kanae",
    ]);

    const realArsCollabPreserved = extractCollaborators(
      {
        title: "【Minecraft】エビマルでエンドラ討伐！",
        description: "アルス・アルマル @ArsAlmal と冒険します",
        hostLiverId: "ex-albio",
      },
      dataset.livers
    );
    expect(realArsCollabPreserved.participantIds.sort()).toEqual(["ars-almal", "ex-albio"]);
  });

  it("matches spaceless multi-word English #hashtags while ignoring URL fragments and single-word game tags, and matches 風楽/戌亥/オリバ・エバンス", () => {
    const danceHashtags = extractCollaborators(
      {
        title: "「HOT LIMIT (Overture ver.) #MariaMarionette #EnnaAlouette 」 #にじさんじ",
        description: "More clips at https://example.com/archive#ukivioleta and #naraka bladepoint",
        hostLiverId: "enna-alouette",
      },
      dataset.livers
    );
    expect(danceHashtags.participantIds.sort()).toEqual([
      "enna-alouette",
      "maria-marionette",
    ]);

    const shortHashtags = extractCollaborators(
      {
        title: "ソーラン節 自由形 ft. #UkiVioleta #ShuYamino",
        description: "",
        hostLiverId: "shu-yamino",
      },
      dataset.livers
    );
    expect(shortHashtags.participantIds.sort()).toEqual(["shu-yamino", "uki-violeta"]);

    const furaQuadra = extractCollaborators(
      {
        title:
          "【 VALORANT 】#にじクアドラ 本番れつご～！✨ w/叶さん、風楽さん、伊波さん、Rei7さん、Pepperさん 【 ソフィア・ヴァレンタイン / にじさんじ 】",
        description: "",
        hostLiverId: "sophia-valentine",
      },
      dataset.livers
    );
    expect(furaQuadra.participantIds.sort()).toEqual([
      "kanae",
      "kanato-fura",
      "rai-inami",
      "reina",
      "sophia-valentine",
    ]);

    const inuiBokura = extractCollaborators(
      {
        title: "戌亥にライン越えの刺し方をされて配信を終わらせるアンジュ・カトリーナ #にじさんじ #切り抜き",
        description: "",
        hostLiverId: "ange-katrina",
      },
      dataset.livers
    );
    expect(inuiBokura.participantIds.sort()).toEqual(["ange-katrina", "toko-inui"]);

    const oliverTypo = extractCollaborators(
      {
        title:
          "【STREET FIGHTER 6】アルジュンの凶悪な戦い方を伝授してもらおう！【ベルモンド・バンデラス/オリバ・エバンス/にじさんじ】",
        description: "",
        hostLiverId: "belmond-banderas",
      },
      dataset.livers
    );
    expect(oliverTypo.participantIds.sort()).toEqual(["belmond-banderas", "oliver-evans"]);
  });

  it("extracts duo combo nicknames (ベルアン/さくゆい/ChroNoiR/咎人/Denauth/LAN_Nee3s) only for combo members and guards topic-only を巡って mentions", () => {
    const belan = extractCollaborators(
      {
        title: "【#にじパラとお正月】ベルアンでスイパラコラボ紹介🍰💕試食もするしてぇてぇもありまァす！！",
        description: "",
        hostLiverId: "ange-katrina",
      },
      dataset.livers
    );
    expect(belan.participantIds.sort()).toEqual(["ange-katrina", "belmond-banderas"]);

    const sakuyui = extractCollaborators(
      {
        title: "VCR STORY┊︎今日もさくゆいさんぽ！6日目。",
        description: "",
        hostLiverId: "saku-sasaki",
      },
      dataset.livers
    );
    expect(sakuyui.participantIds.sort()).toEqual(["saku-sasaki", "yuika-shiina"]);

    const chronoirTitle = extractCollaborators(
      {
        title: "【VCR STORY】ChroNoiR報告会【葛葉/にじさんじ/切り抜き】",
        description: "",
        hostLiverId: "kuzuha",
      },
      dataset.livers
    );
    expect(chronoirTitle.participantIds.sort()).toEqual(["kanae", "kuzuha"]);

    const chronoirFooterOnlyNotMatched = extractCollaborators(
      {
        title: "【VCR STORY】Day12｜閉店間際の葛葉",
        description: "ChroNoiR公式チャンネルもチェック！",
        hostLiverId: "kuzuha",
      },
      dataset.livers
    );
    expect(chronoirFooterOnlyNotMatched.participantIds).toEqual(["kuzuha"]);

    const denauthCover = extractCollaborators(
      {
        title: "ロメオ / Romeo【Cover by Denauth】",
        description: "Denauth's first group cover!",
        hostLiverId: "klara-charmwood",
      },
      dataset.livers
    );
    expect(denauthCover.participantIds.sort()).toEqual(["klara-charmwood", "ryoma-barrenwort"]);

    const lanNee3s = extractCollaborators(
      {
        title: "Kaboonga!! HAPPY 3RD ANNIVERSARY #LAN_NEE3s!",
        description: "",
        hostLiverId: "layla-alstroemeria",
      },
      dataset.livers
    );
    expect(lanNee3s.participantIds.sort()).toEqual(["layla-alstroemeria", "nara-haramaung"]);

    const topicOnlyMegutte = extractCollaborators(
      {
        title: "狂蘭メロコを巡ってリモーネ先生と怒鳴り合うルンルン【にじさんじ切り抜き】",
        description: "#ルンルン #るんちょま #狂蘭メロコ #リモーネ先生 #VCRSTORY",
        hostLiverId: "lunlun",
      },
      dataset.livers
    );
    expect(topicOnlyMegutte.participantIds).toEqual(["lunlun"]);

    const explicitCollabWithTopicPreserved = extractCollaborators(
      {
        title: "狂蘭メロコを巡って勝負するルンルン【ルンルン / 狂蘭メロコ】",
        description: "#ルンルン #狂蘭メロコ",
        hostLiverId: "lunlun",
      },
      dataset.livers
    );
    expect(explicitCollabWithTopicPreserved.participantIds.sort()).toEqual([
      "lunlun",
      "meloco-kyoran",
    ]);
  });

  it("does not exclude public streams with channel membership perk boilerplate", () => {
    const promoCases = [
      {
        title: "POE2 13 | シャドウ | #pathofexile2",
        description:
          "🥦専用の絵文字が使える！ 🥦名前の横にバッジがつくよ！ 🥦メンバー限定の配信や、動画も投稿中！",
        hostLiverId: "rin-shizuka",
      },
      {
        title: "【#にじ24ラジオ】ラジオタイトルは（仮）です",
        description:
          "【特典②】オリジナルの絵文字が使えます 【特典③】不定期メンバー限定配信を視聴できます",
        hostLiverId: "lize-helesta",
      },
      {
        title: "【恐応研式 恐怖診断】ちゃんとホラゲがしたい",
        description:
          "③メンバー限定配信を月に2回行っています。 32メン限でセリフを募り、16メン限でセリフ読み配信を実施しています。",
        hostLiverId: "kei-nagao",
      },
      {
        title: "【VCR STORY】ロマンを追い求めロマンに生きる。Day13",
        description:
          "①名前の後ろにバッチがつきます ②メンバー限定のスタンプが使えます ③メン限配信やメン限での先行公開やその他色々... ▽SNS▽",
        hostLiverId: "daichi-tsukahara",
      },
      {
        title: "【 深夜焼肉 】日本の焼肉店 不気味ホラーゲーム",
        description:
          "・月１回のメンバー限定配信 ・メンバー限定のコミュニティ投稿 ・名前の横にメンバーバッジ",
        hostLiverId: "mao-matsukai",
      },
      {
        title: "【 プチプラネット 】星礼祭だ～✨",
        description: "アーカイブは時と場合によってメン限になります！",
        hostLiverId: "chigusa-nishizono",
      },
    ];

    for (const tc of promoCases) {
      expect(isMembersOnlyStream(tc)).toBe(false);
      const res = extractCollaborators(tc, dataset.livers);
      expect(res.excluded).toBe(false);
      expect(res.participantIds).toContain(tc.hostLiverId);
    }
  });

  it("still excludes genuine members-only streams even when promo text is also present", () => {
    expect(
      isMembersOnlyStream({
        title: "【メン限】まったり雑談",
        description: "【特典③】不定期メンバー限定配信を視聴できます",
      })
    ).toBe(true);
    expect(
      isMembersOnlyStream({
        title: "【雑談】今夜の秘密トーク",
        description:
          "特典①スタンプが使えます。この配信はメンバー限定配信です！お楽しみください。",
      })
    ).toBe(true);
    expect(
      isMembersOnlyStream({
        title: "【雑談】深夜トーク",
        description: "Members only stream. Thank you for joining!",
      })
    ).toBe(true);
  });

  it("matches concatenated distinctive hiragana aliases, delimiter/particle-bounded 叶, and NFD kana while blocking verb false positives", () => {
    const concatClip = extractCollaborators(
      {
        title: "迷惑客(葛葉りりむ)にブチ切れるおまわりさん(釈迦)【VCR STORY】【にじさんじ/切り抜き】 #shorts",
        description: "元の動画 https://www.youtube.com/watch?v=s193ZYnj7FE",
        hostLiverId: "kuzuha",
      },
      dataset.livers
    );
    expect(concatClip.participantIds.sort()).toEqual(["kuzuha", "ririmu-makaino"]);

    const particleRirimu = extractCollaborators(
      {
        title: "【VCR STORY】かるびとりりむの大切さを痛感する葛葉【切り抜き/葛葉/にじさんじ/GTA】",
        description: "",
        hostLiverId: "kuzuha",
      },
      dataset.livers
    );
    expect(particleRirimu.participantIds.sort()).toEqual(["kuzuha", "ririmu-makaino"]);

    const particleHonhima = extractCollaborators(
      {
        title: "【#にじクアドラ】練習最終日【葛葉/にじさんじ/切り抜き】",
        description: "00:00 乾ききったほんひまの笑い",
        hostLiverId: "kuzuha",
      },
      dataset.livers
    );
    expect(particleHonhima.participantIds.sort()).toEqual(["himawari-honma", "kuzuha"]);

    const kanaeClip = extractCollaborators(
      {
        title:
          "【VCR STORY】コヴァ高にじさんじまとめver.1【切り抜き/にじさんじ/葛葉/りりむ/叶/GTA】",
        description: "",
        hostLiverId: "kuzuha",
      },
      dataset.livers
    );
    expect(kanaeClip.participantIds.sort()).toEqual(["kanae", "kuzuha", "ririmu-makaino"]);

    const kanaeParticleAndHonorific = extractCollaborators(
      {
        title: "【#にじZIPPO】ZIPPOとコラボしちゃいます【叶と】",
        description: "w/叶さん、夜見れなと参加",
        hostLiverId: "kuzuha",
      },
      dataset.livers
    );
    expect(kanaeParticleAndHonorific.participantIds.sort()).toEqual([
      "kanae",
      "kuzuha",
      "rena-yorumi",
    ]);

    const nfdTitleOnly = extractCollaborators(
      {
        title: "花籠つは\u3099さ と 夜牛詩乃 #にし\u3099さんし\u3099",
        description: "",
        hostLiverId: "shino-yagyu",
      },
      dataset.livers
    );
    expect(nfdTitleOnly.participantIds.sort()).toEqual(["shino-yagyu", "tsubasa-hanakago"]);

    const verbFalsePositiveGuard = extractCollaborators(
      {
        title: "夢が叶いますように！今年の目標を叶える配信",
        description: "願いが叶う瞬間、3.0は社長がダーツで決めるという",
        hostLiverId: "kuzuha",
      },
      dataset.livers
    );
    expect(verbFalsePositiveGuard.participantIds).toEqual(["kuzuha"]);

    const renKisaragiGuard = extractCollaborators(
      {
        title: "【MADTOWNβ】エクスにチェイスの仕方を教わる伊波【にじさんじ/伊波ライ/エクス・アルビオ/クロノア/如月れん】",
        description:
          "エクス・アルビオ -Ex Albio- https://www.youtube.com/@ExAlbio\n如月れん -Ren kisaragi- https://www.youtube.com/@ren_kisaragi__",
        hostLiverId: "rai-inami",
      },
      dataset.livers
    );
    expect(renKisaragiGuard.participantIds.sort()).toEqual(["ex-albio", "rai-inami"]);

    const realRenZotto = extractCollaborators(
      {
        title: "【NIJISANJI EN】Among Us w/ Ren Zotto & Alban",
        description: "Ren is imposter!",
        hostLiverId: "alban-knox",
      },
      dataset.livers
    );
    expect(realRenZotto.participantIds.sort()).toEqual(["alban-knox", "ren-zotto"]);

    const chapterConflictGuard = extractCollaborators(
      {
        title: "【#VCRSTORY】＃最終日 今回のVCR STORYを振り返り感想を語る叶【にじさんじ/叶/切り抜き】",
        description:
          "◇チャプター 00:00 大型犯罪「サーバールーム●盗」 26:06 狂蘭メロコを巡る争い 33:25 VCR STORY完結",
        hostLiverId: "kanae",
      },
      dataset.livers
    );
    expect(chapterConflictGuard.participantIds).toEqual(["kanae"]);

    const realChapterInteraction = extractCollaborators(
      {
        title: "【VCR STORY】Day13｜怪盗キッドが大量発生し、収拾がつかなくなる葛葉たち 【葛葉/にじさんじ/切り抜き】",
        description: "〇タイムスタンプ 00:00 お宝は頂いていくぜ 15:44 vsルンルン",
        hostLiverId: "kuzuha",
      },
      dataset.livers
    );
    expect(realChapterInteraction.participantIds.sort()).toEqual(["kuzuha", "lunlun"]);
  });

  it("extracts active unit members for explicit unit-collab titles while guarding solo/subset/music mentions", () => {
    const voltactionWith = extractCollaborators(
      {
        title: "【Phasmophobia】ホラゲークリスマス、数年ぶりのファスモフォビア。withヴォルタ【四季凪アキラ/にじさんじ】",
        description: "",
        hostLiverId: "akira-shikinagi",
      },
      dataset.livers
    );
    expect(voltactionWith.participantIds.sort()).toEqual([
      "akira-shikinagi",
      "hibari-watarai",
      "kanato-fura",
      "seraph-dazzlegarden",
    ]);

    const voltactionDe = extractCollaborators(
      {
        title: "【Splatoon3】新シーズン頭はヴォルタで！！【セラフ・ダズルガーデン/にじさんじ】",
        description: "",
        hostLiverId: "seraph-dazzlegarden",
      },
      dataset.livers
    );
    expect(voltactionDe.participantIds.sort()).toEqual([
      "akira-shikinagi",
      "hibari-watarai",
      "kanato-fura",
      "seraph-dazzlegarden",
    ]);

    const voltaction3skmMo = extractCollaborators(
      {
        title: "【OUTLIER】ヴォルタもすくみも、全員騙せ。【四季凪アキラ視点/3SKM/VOLTACTION/にじさんじ】",
        description: "",
        hostLiverId: "akira-shikinagi",
      },
      dataset.livers
    );
    expect(voltaction3skmMo.participantIds.sort()).toEqual([
      "akira-shikinagi",
      "hibari-watarai",
      "kaisei",
      "kanato-fura",
      "nes-sakaki",
      "seraph-dazzlegarden",
      "yusei-kitami",
    ]);

    const soloAffiliation = extractCollaborators(
      {
        title: "【 雑談 】今年を緩く振り返っていきましょう。【城瀬いすみ / すぷれあ / にじさんじ】",
        description: "すぷれあ所属！",
        hostLiverId: "isumi-shirose",
      },
      dataset.livers
    );
    expect(soloAffiliation.participantIds).toEqual(["isumi-shirose"]);

    const subsetGuard = extractCollaborators(
      {
        title: "【Feather Party】あやかき×すぺしゃーれ女子組で楽しくわちゃわちゃゲームだ【にじさんじ/梢桃音】",
        description: "",
        hostLiverId: "mone-kozue",
      },
      dataset.livers
    );
    expect(subsetGuard.participantIds).toEqual(["mone-kozue"]);

    const musicCoverGuard = extractCollaborators(
      {
        title: "3, 2, 1 Check It 🪄 #3SKM #Magicチャレンジ #Magic",
        description: "with 3SKM",
        hostLiverId: "uki-violeta",
      },
      dataset.livers
    );
    expect(musicCoverGuard.participantIds).toEqual(["uki-violeta"]);
  });

  it("strips extended thumbnail/illust credits, X status post refs, and solo ASMR route promos while preserving jammed handles", () => {
    const bareThumbCredit = extractCollaborators(
      {
        title: "【Vlog】故郷のイギリスでゆる旅してきた！！！【にじさんじ/星川サラ】",
        description: "サムネイラスト：しろこ サムネ制作：西園チグサ",
        hostLiverId: "sara-hoshikawa",
      },
      dataset.livers
    );
    expect(bareThumbCredit.participantIds).toEqual(["sara-hoshikawa"]);

    const enThumbCredit = extractCollaborators(
      {
        title: "【NEW OUTFIT REVEAL TRAILER】",
        description: "_CREDIT _ 🕊 THUMBNAIL ART: @petragurin 🕊 TRAILER: Some Fiverr Guy !!",
        hostLiverId: "enna-alouette",
      },
      dataset.livers
    );
    expect(enThumbCredit.participantIds).toEqual(["enna-alouette"]);

    const particleThumbCredit = extractCollaborators(
      {
        title: "【 咀嚼音ASMR / KU100 】メリークリスマス🎄💓お菓子とかいろいろ食べる！【 椎名唯華/にじさんじ】",
        description: "サムネ ちぐちゃん @NishizonoChigusa",
        hostLiverId: "yuika-shiina",
      },
      dataset.livers
    );
    expect(particleThumbCredit.participantIds).toEqual(["yuika-shiina"]);

    const thumbUrlCredit = extractCollaborators(
      {
        title: "【Minecraft】#11 ありがとう。涙の最終回！デスしたら企画終了！【花籠つばさ / にじさんじ】",
        description: "▷Special Thanks サムネイル：西園チグサ先輩 https://twitter.com/Chigusa_24zono",
        hostLiverId: "tsubasa-hanakago",
      },
      dataset.livers
    );
    expect(thumbUrlCredit.participantIds).toEqual(["tsubasa-hanakago"]);

    const soloAsmrRoute = extractCollaborators(
      {
        title: "【ASMR/KU100】『お試しカノジョ！』森中花咲ルート【試聴動画】",
        description:
          "˗ˏˋ 雪城眞尋×森中花咲による\"KU100\"使用ASMRボイスが発売しました！ˎˊ˗ ෆ後輩の雪城眞尋と森中花咲に取り合われる よくばりセット￥4000円(税込)／森中花咲ルートセット￥2500円(税込)／雪城眞尋ルートセット￥3000円(税込)",
        hostLiverId: "kazaki-morinaka",
      },
      dataset.livers
    );
    expect(soloAsmrRoute.participantIds).toEqual(["kazaki-morinaka"]);

    // Preserve UWAKI sheet guard ordering so kana-sukoya is not leaked
    const uwakiSheetGuard = extractCollaborators(
      {
        title: "【浮気は悪。】浮気判定シートでアイドルらしからぬ発言をする城瀬いすみ 【 城瀬いすみ / にじさんじ 】",
        description:
          "健屋先輩の「これって浮気？判定シート」 https://x.com/sukosuko_sukoya/status/2107121927278166034?s=20 @SukoyaKana",
        hostLiverId: "isumi-shirose",
      },
      dataset.livers
    );
    expect(uwakiSheetGuard.participantIds).toEqual(["isumi-shirose"]);

    // Positive check: bare thumbnail label followed by collab @mentions still works
    const bareThumbCollab = extractCollaborators(
      {
        title: "【 OUTLIER 】コラボ配信！",
        description: "サムネ:れおぴ @KaidaHaru @GenzukiTojiro",
        hostLiverId: "kei-nagao",
      },
      dataset.livers
    );
    expect(bareThumbCollab.participantIds.sort()).toEqual([
      "haru-kaida",
      "kei-nagao",
      "tojiro-genzuki",
    ]);

    const petraNightmareGuarded = extractCollaborators(
      {
        title:
          "【VCR STORY】VCRSTORY最終日/ペトラさんのカドショデッキに涙/サーバー終わりにひとり号泣するちょま【ルンルン/にじさんじ切り抜き/天開司/ペトラナイトメア/リグゼ/GTA】",
        description: "#ルンルン#るんちょま #にじさんじ切り抜き#天開司#ペトラナイトメア#リグゼ#gta5",
        hostLiverId: "lunlun",
      },
      dataset.livers
    );
    expect(petraNightmareGuarded.participantIds).toEqual(["lunlun"]);

    const petraNightmareHandleGuarded = extractCollaborators(
      {
        title: "【Phasmophobia】久々の幽霊調査のアルバイトだ！【にじさんじ／空星きらめ】",
        description: "👻メンバー🔦 ペトラナイトメア@ptrrr_nightmare ペトラさんありがとう！",
        hostLiverId: "kirame-sorahoshi",
      },
      dataset.livers
    );
    expect(petraNightmareHandleGuarded.participantIds).toEqual(["kirame-sorahoshi"]);

    const petraGurinStillMatched = extractCollaborators(
      {
        title: "MVを公開してないのにすでにSpotifyで聞かれてるライバーに愛されてるでび様【でびでび・でびる/レンゾット/ペトラ/七瀬すず菜/にじさんじ/切り抜き】",
        description: "@RenZotto",
        hostLiverId: "debidebi-debiru",
      },
      dataset.livers
    );
    expect(petraGurinStillMatched.participantIds.sort()).toEqual([
      "debidebi-debiru",
      "petra-gurin",
      "ren-zotto",
      "suzuna-nanase",
    ]);

    const petraGurinCooccurringWithNightmare = extractCollaborators(
      {
        title: "ペトラ グリンと遊ぶVCR枠",
        description: "昨夜ペトラナイトメアとも会った話",
        hostLiverId: "lunlun",
      },
      dataset.livers
    );
    expect(petraGurinCooccurringWithNightmare.participantIds.sort()).toEqual([
      "lunlun",
      "petra-gurin",
    ]);
  });

  it("guards solo radio topic summaries, extended #にじ24ラジオ organizer credits, and サイレン甲子園 solo references", () => {
    const soloRadioTopics = extractCollaborators(
      {
        title: "✧︎* 深夜ラジオ┊2026年12月30日(水)のにゃるらじ🌙〖猫屋敷美紅 / にじさんじ〗",
        description:
          "話したこと：詩乃ちゃん10万人耐久通話/今年のベスト配信！/富士フィルムX100VIをレンタルしたよ！/緊張のほぐし方 皆様こんばんは🌙 今日も1日お疲れさまでした☕ 美紅のノクターにゃルラジオ",
        hostLiverId: "miku-nekoyashiki",
      },
      dataset.livers
    );
    expect(soloRadioTopics.participantIds).toEqual(["miku-nekoyashiki"]);

    const soloRadioMultilineTopics = extractCollaborators(
      {
        title: "✧︎* 深夜ラジオ┊2027年1月1日のにゃるらじ🌙〖猫屋敷美紅 / にじさんじ〗",
        description: "話したこと：詩乃ちゃんとお話した思い出\n今日の雑談テーマ",
        hostLiverId: "miku-nekoyashiki",
      },
      dataset.livers
    );
    expect(soloRadioMultilineTopics.participantIds).toEqual(["miku-nekoyashiki"]);

    const niji24PlanCredit = extractCollaborators(
      {
        title: "【#にじ24ラジオ】出張版3Cラジオ！ド深夜？ド早朝？を担当する！！！【花籠つばさ 篠宮ゆの / にじさんじ】",
        description: "企画：五木さん @ItsukiSakyo ゲスト兼レギュラー @ShinomiyaYuno",
        hostLiverId: "tsubasa-hanakago",
      },
      dataset.livers
    );
    expect(niji24PlanCredit.participantIds.sort()).toEqual([
      "tsubasa-hanakago",
      "yuno-shinomiya",
    ]);

    const niji24OrganizerCredit = extractCollaborators(
      {
        title: "【 #にじ24ラジオ 】トップバッター行くぞ✨️1夜限りの復活!? のぞめるRadio!!【倉持めると/にじさんじ】",
        description: "☽ #にじ24ラジオ 主催!! ☽ @ItsukiSakyo ☽ のぞめるの「のぞ」の方 ☽ @IshigamiNozomi",
        hostLiverId: "meruto-kuramochi",
      },
      dataset.livers
    );
    expect(niji24OrganizerCredit.participantIds.sort()).toEqual([
      "meruto-kuramochi",
      "nozomi-ishigami",
    ]);

    const sirenSoloCoachRef = extractCollaborators(
      {
        title: "【#にじさんじ甲子園】全部わたくし：はんなり大人ラジオCMかと思ったらサイレンでしたあああああああああーーーーー #にじさんじサイレン甲子園 【#エリーコニファー/#にじさんじ】",
        description:
          "エリコニサイレン、リターンズ📣 全部わたくしです。 エリコニナインで、でろーん監督の入場時のハカ：",
        hostLiverId: "eli-conifer",
      },
      dataset.livers
    );
    expect(sirenSoloCoachRef.participantIds).toEqual(["eli-conifer"]);

    const sirenOrganizerThanks = extractCollaborators(
      {
        title: "【#にじさんじサイレン甲子園 2024】 いぃぃぃぃぃぃぃぃぃいー！！！！",
        description:
          "最高の企画 https://www.youtube.com/live/gAdDArdgBjA?si=uamgUk-STCERnVPh ジョー・力一 @JoeRikiichi さん 狂蘭メロコ \u202A@MelocoKyoran さん ありがとうございました！",
        hostLiverId: "gaon",
      },
      dataset.livers
    );
    expect(sirenOrganizerThanks.participantIds).toEqual(["gaon"]);

    // Positive check: real collab with ゲスト in title keeps description names
    const realGuestCollab = extractCollaborators(
      {
        title: "【コラボラジオ】ゲスト回！",
        description: "話したこと：夜牛詩乃ちゃんとゲームの話",
        hostLiverId: "miku-nekoyashiki",
      },
      dataset.livers
    );
    expect(realGuestCollab.participantIds.sort()).toEqual([
      "miku-nekoyashiki",
      "shino-yagyu",
    ]);
  });

  it("extracts duo/subgroup/unit collabs (ぽぷぱら, るるあみゃ, Y4T4男, VOLTACTION/3SKM, Krisis/XSOLEIL/LazuLight/Idios, でびちゃん・ドラちゃん) while guarding clip slash tags and merch footers", () => {
    const ruruamyaDance = extractCollaborators(
      {
        title: "*.『もっふんろ〜る』癒しまちゅ🐻┊るるあみゃ新人二人で踊ってみた♡ #すぷれあ",
        description: "#shorts #踊ってみた",
        hostLiverId: "kokoro-amamiya",
      },
      dataset.livers
    );
    expect(ruruamyaDance.participantIds.sort()).toEqual(["kokoro-amamiya", "lulu-suzuhara"]);

    const krisisWordWolf = extractCollaborators(
      {
        title: "Krisis Word Wolf!!!",
        description: "#vtuber #NijisanjiEn #Krisis",
        hostLiverId: "vantacrow-bringer",
      },
      dataset.livers
    );
    expect(krisisWordWolf.participantIds.sort()).toEqual([
      "vantacrow-bringer",
      "vezalius-bandage",
      "yu-q-wilson",
    ]);

    const xsoleilBombanana = extractCollaborators(
      {
        title: "【BOMBANANA】 XSOLEIL Has Gone Absolutely BANANAS 🍌💥 (Send Help) 【NIJISANJI EN ♦️ Ver Vermillion】",
        description: "Our annual XSOLEIL collab lol",
        hostLiverId: "ver-vermillion",
      },
      dataset.livers
    );
    expect(xsoleilBombanana.participantIds.sort()).toEqual([
      "doppio-dropscythe",
      "meloco-kyoran",
      "ver-vermillion",
    ]);

    const lazulight3d = extractCollaborators(
      {
        title: "LAZULIGHT 3D KEHAIGIRI CHALLENGE 【NIJISANJI EN | Elira Pendora】",
        description: "LazuLight tries the popular sword fighting game Kehaigiri",
        hostLiverId: "elira-pendora",
      },
      dataset.livers
    );
    expect(lazulight3d.participantIds.sort()).toEqual(["elira-pendora", "finana-ryugu"]);

    const idiosQtta = extractCollaborators(
      {
        title: "【#推し色QTTA】あなたの推し色はどれだ！？推し色QTTA最強決定戦！！【Idios】",
        description: "提供：MARUCHAN QTTA 5名のメンバーがそれぞれの #推し色QTTA を紹介！",
        hostLiverId: "sophia-valentine",
      },
      dataset.livers
    );
    expect(idiosQtta.participantIds.sort()).toEqual([
      "akari-shishido",
      "meruto-kuramochi",
      "nozomi-ishigami",
      "rika-igarashi",
      "roco-kaburaki",
      "sophia-valentine",
      "toru-koshimizu",
    ]);

    const clipSlashTagsGuarded = extractCollaborators(
      {
        title: "【映画風】にじさんじAmong usハロウィンコラボ ～激闘の最終試合～【にじさんじ/切り抜き/あやかき/Speciale/よいゆめ/Among Us】",
        description: "元配信: ルンルン・司賀りこ",
        hostLiverId: "mone-kozue",
      },
      dataset.livers
    );
    expect(clipSlashTagsGuarded.participantIds.sort()).toEqual([
      "lunlun",
      "mone-kozue",
      "riko-shiga",
    ]);

    const yorumiMerchFooterGuarded = extractCollaborators(
      {
        title: "【 アビスの宝石職人 】#04 💎宝石店の店長です。",
        description: "グッズ販売.ᐟ.ᐟ 夜見＆でびちゃんの描き下ろし＆デザインになります。",
        hostLiverId: "rena-yorumi",
      },
      dataset.livers
    );
    expect(yorumiMerchFooterGuarded.participantIds).toEqual(["rena-yorumi"]);

    const maimotoMerchFooterGuarded = extractCollaborators(
      {
        title: "【ラジオ】ジョー・力一の空昼ブランコ #114【にじさんじ】",
        description:
          "MAIMOTO＆RIKIICHIグッズ 新年より発売！ https://shop.nijisanji.jp/TAG_1322 舞元力一グ",
        hostLiverId: "rikiichi-joe",
      },
      dataset.livers
    );
    expect(maimotoMerchFooterGuarded.participantIds).toEqual(["rikiichi-joe"]);

    const realMaimotoRikiichiCollab = extractCollaborators(
      {
        title: "【にじさんじ】ラジオ「舞元力一」#91【舞元啓介/ジョー・力一】",
        description: "舞元啓介 @MaimotoKeisuke ジョー・力一 @JoeRikiichi MAIMOTO＆RIKIICHIグッズ 新年より発売！",
        hostLiverId: "rikiichi-joe",
      },
      dataset.livers
    );
    expect(realMaimotoRikiichiCollab.participantIds.sort()).toEqual([
      "maimoto-keisuke",
      "rikiichi-joe",
    ]);
  });

  it("guards Rin_kk thumbnail credit and ボクラノヨル cover credit while extracting らぶスノ, KNT/ひばり/皇先輩, and ロリコロール DanceMV", () => {
    const rinThumbGuarded = extractCollaborators(
      {
        title: "【絶対遵守】ルールは絶対!! 破ったら…？！？！？！【倉持めると/にじさんじ】",
        description: "☽ 素敵なサムネ ☽ Rin_kk. 様 ⳻ セルフプロデュース企画",
        hostLiverId: "meruto-kuramochi",
      },
      dataset.livers
    );
    expect(rinThumbGuarded.participantIds).toEqual(["meruto-kuramochi"]);

    const loveSnowBokura = extractCollaborators(
      {
        title: "#ボクラノヨル #らぶスノ で #踊ってみた",
        description: "めるとちゃんの曲をらぶスノの二人で踊ってみたよ～",
        hostLiverId: "manami-aizono",
      },
      dataset.livers
    );
    expect(loveSnowBokura.participantIds.sort()).toEqual(["manami-aizono", "tomoe-shirayuki"]);

    const kntAlias = extractCollaborators(
      {
        title: "【APEX】やはり夜ぺ w/KNT【渡会雲雀/にじさんじ】",
        description: "",
        hostLiverId: "hibari-watarai",
      },
      dataset.livers
    );
    expect(kntAlias.participantIds.sort()).toEqual(["hibari-watarai", "kanato-fura"]);

    const hibariAlias = extractCollaborators(
      {
        title: "【APEX】 ひさびさよるぺ w/ ひばり【にじさんじ/風楽奏斗】",
        description: "",
        hostLiverId: "kanato-fura",
      },
      dataset.livers
    );
    expect(hibariAlias.participantIds.sort()).toEqual(["hibari-watarai", "kanato-fura"]);

    const sumeragiSenpaiAlias = extractCollaborators(
      {
        title: "【コラボ】セミの解像度が高すぎる皇先輩にイジられるセミ原大地【#にじさんじ / #塚原大地 】#shorts",
        description: "にじさんじ所属、#Y4T4 の塚原大地です。",
        hostLiverId: "daichi-tsukahara",
      },
      dataset.livers
    );
    expect(sumeragiSenpaiAlias.participantIds.sort()).toEqual(["daichi-tsukahara", "reo-sumeragi"]);

    const lolicorollDanceMv = extractCollaborators(
      {
        title: "【DanceMV】いただきハート×ルート｜ロリコロール",
        description: "ロリコロールの初オリジナル楽曲",
        hostLiverId: "lain-paterson",
      },
      dataset.livers
    );
    expect(lolicorollDanceMv.participantIds.sort()).toEqual([
      "kokoro-amamiya",
      "lain-paterson",
      "luis-cammy",
    ]);

    const lolicorollSoloPractice = extractCollaborators(
      {
        title: "【踊ってみた/練習】いただきハート×ルート/ロリコロール【#shorts ルイス・キャミー】",
        description: "本家MVもみてね",
        hostLiverId: "luis-cammy",
      },
      dataset.livers
    );
    expect(lolicorollSoloPractice.participantIds).toEqual(["luis-cammy"]);
  });

  it("guards @handle staff credits (編集/MIX/Illust) and extracts particle+hiragana honorifics and 4人で+ラストすぷれあ", () => {
    const editorHandleCredit = extractCollaborators(
      {
        title: "もっふんろ〜る / すぷれあ 踊ってみた🩵゛ #shorts #夕陽リリ #にじさんじ",
        description: "編集： @ShiroseIsumi ありがとう✨",
        hostLiverId: "yuhi-riri",
      },
      dataset.livers
    );
    expect(editorHandleCredit.participantIds).toEqual(["yuhi-riri"]);

    const mixAndIllustHandleCredits = extractCollaborators(
      {
        title: "【Dance&Singing Cover】Selfish Princess ♡ Wagamama Hime【Maria Marionette｜Nijisanji EN】",
        description: "♡MIXミックス: @ZealGinjoka ♡Illust: @YangNari",
        hostLiverId: "maria-marionette",
      },
      dataset.livers
    );
    expect(mixAndIllustHandleCredits.participantIds).toEqual(["maria-marionette"]);

    const mvIllustWithRealFeaturedVocal = extractCollaborators(
      {
        title: "『さよならインターバル(Music Video)』弦月藤士郎 feat. 伊波ライ",
        description:
          "▾Music/Lyrics 弦月藤士郎 @GenzukiTojiro ▾Vocal 伊波ライ @InamiRai ▾Illust 轟京子 @TodorokiKyoko https://x.com/KT_seeds",
        hostLiverId: "tojiro-genzuki",
      },
      dataset.livers
    );
    expect(mvIllustWithRealFeaturedVocal.participantIds.sort()).toEqual([
      "rai-inami",
      "tojiro-genzuki",
    ]);

    const chorusPreservedWhileIllustGuarded = extractCollaborators(
      {
        title: "怪獣(Covered by レヴィ・エリファ)",
        description:
          "❏■Illustration➠轟京子 @TodorokiKyoko ❏■chorus ベルモンド・バンデラス @BelmondBanderas 健屋花那 @SukoyaKana オリバー・エバンス @OliverEvans",
        hostLiverId: "levi-elipha",
      },
      dataset.livers
    );
    expect(chorusPreservedWhileIllustGuarded.participantIds.sort()).toEqual([
      "belmond-banderas",
      "kana-sukoya",
      "levi-elipha",
      "oliver-evans",
    ]);

    const particleShortHiraganaHonorific = extractCollaborators(
      {
        title: "りりむ先輩とぷりんちゃんによる🎀ゆめかわ講座【小清水 透 / にじさんじ】#shorts #にじクアドラ",
        description: "編集：@KanoBUCKET",
        hostLiverId: "toru-koshimizu",
      },
      dataset.livers
    );
    expect(particleShortHiraganaHonorific.participantIds.sort()).toEqual([
      "purin-lala-mode",
      "ririmu-makaino",
      "toru-koshimizu",
    ]);

    const splareFourLastUnit = extractCollaborators(
      {
        title: "【 R.E.P.O. 】４人でお年玉かっさらいにいくぞ！！！！【 皇れお / すぷれあ / にじさんじ 】",
        description: "にじさんじ所属🌈🕒高校生アイドルグループ すぷれあ リーダー皇れおです！ 2026ラストすぷれあ",
        hostLiverId: "reo-sumeragi",
      },
      dataset.livers
    );
    expect(splareFourLastUnit.participantIds.sort()).toEqual([
      "isumi-shirose",
      "reo-sumeragi",
      "tsubasa-hanakago",
      "yuno-shinomiya",
    ]);
  });
});

describe("inferGameTag", () => {
  it("preserves trimmed existing override over text match", () => {
    expect(inferGameTag("マイクラ耐久", "  Custom Tag  ")).toBe("Custom Tag");
  });

  it("ignores blank existing override and infers from text", () => {
    expect(inferGameTag("スプラ3 バンカラマッチ", "   ")).toBe("Splatoon");
  });

  it("matches Splatoon", () => {
    expect(inferGameTag("スプラトゥーン3 フェス")).toBe("Splatoon");
    expect(inferGameTag("Splatoon 3 Ranked")).toBe("Splatoon");
    expect(inferGameTag("【#にじイカ祭り2026】本番DAY1")).toBe("Splatoon");
  });

  it("matches GTA V including VCR STORY", () => {
    expect(inferGameTag("【VCR STORY】#6 メカニックの日常")).toBe("GTA V");
    expect(inferGameTag("【#vcrstory】新しい街へ")).toBe("GTA V");
  });

  it("matches newly added frequent game titles without false positives", () => {
    expect(inferGameTag("【ゼルダの伝説 ブレス オブ ザ ワイルド】#1")).toBe("ゼルダの伝説");
    expect(inferGameTag("The Legend of Zelda: Breath of the Wild")).toBe("ゼルダの伝説");
    expect(inferGameTag("【PUKEY GODDESS SHOT TRICK】サシ飲み")).toBe("PUKEY GODDESS SHOT TRICK");
    expect(inferGameTag("【恐応研式 恐怖診断】ホラゲ")).toBe("恐応研式 恐怖診断");
    expect(inferGameTag("【Potato Please】芋を剥く")).toBe("Potato Please");
    expect(inferGameTag("【R.E.P.O.】レベル6から")).toBe("R.E.P.O.");
    expect(inferGameTag("[REPO] Collab Stream")).toBe("R.E.P.O.");
    expect(inferGameTag("github repository check")).toBeUndefined();
    expect(inferGameTag("【DELTARUNE #04】初見")).toBe("DELTARUNE");
    expect(inferGameTag("【バイオハザード RE:4】#2")).toBe("バイオハザード");
    expect(inferGameTag("【あつ森】島クリエイト")).toBe("あつまれ どうぶつの森");
    expect(inferGameTag("【逆転裁判123 成歩堂セレクション】")).toBe("逆転裁判");
    expect(inferGameTag("【魔法少女ノ魔女裁判】初見")).toBe("魔法少女ノ魔女裁判");
    expect(inferGameTag("【FF14】星芒祭2026")).toBe("FINAL FANTASY");
    expect(inferGameTag("【Petit Planet】Christmas Party!!")).toBe("プチプラネット");
    expect(inferGameTag("【 プチプラネット 】#1")).toBe("プチプラネット");
    expect(inferGameTag("POE2 13 | シャドウ | #pathofexile2")).toBe("Path of Exile 2");
    expect(inferGameTag("【 Path of Exile 2 】エンドゲーム")).toBe("Path of Exile 2");
    expect(inferGameTag("【Drunken Goddess Reflux】Maid Drinks")).toBe("Drunken Goddess Reflux");
    expect(inferGameTag("【OUTLIER】NPCのフリして隠れてみた")).toBe("OUTLIER");
    expect(inferGameTag("【#09 ペーパーマリオRPG】大冒険")).toBe("スーパーマリオ");
    expect(inferGameTag("【スーパーマリオワールド】初見")).toBe("スーパーマリオ");
    expect(inferGameTag("【スーパーマリオパーティジャンボリー】")).toBe("マリオパーティ");
    expect(inferGameTag("【パラノマサイト FILE38 伊勢人魚物語】")).toBe("パラノマサイト");
    expect(inferGameTag("#11【メタファー：リファンタジオ】")).toBe("メタファー：リファンタジオ");
    expect(inferGameTag("これは表現のメタファーです")).toBeUndefined();
    expect(inferGameTag("【Wuthering Waves】Merry Krisis")).toBe("鳴潮");
    expect(inferGameTag("【Slay the Spire 2】久々のスレスパ")).toBe("Slay the Spire");
    expect(inferGameTag("【逆転検事】 #12 第5話")).toBe("逆転検事");
    expect(inferGameTag("【Silent Hill f】Pt.4")).toBe("SILENT HILL");
    expect(inferGameTag("【PEAK】山頂登りきるまで")).toBe("PEAK");
    expect(inferGameTag("Throwing BANANAS at 3 PEOPLE #shorts #peak")).toBe("PEAK");
    expect(inferGameTag("DARKTIDE'S SKITARII ARE PEAK SILLY #warhammer40k #darktide")).toBe(
      "Warhammer 40K: Darktide"
    );
    expect(inferGameTag("peak performance chat")).toBeUndefined();
    expect(inferGameTag("『龍が如く 極』ダイジェスト")).toBe("龍が如く");
  });

  it("matches Loop 45 expanded game titles and Japanese full-name variants", () => {
    expect(inferGameTag("『 Grand Theft Auto V 』大型挑戦")).toBe("GTA V");
    expect(inferGameTag("【Grand Theft Auto VI】I loooooooove GTA")).toBe("GTA VI");
    expect(inferGameTag("【ポケットモンスター リーフグリーン】#7")).toBe("ポケモン");
    expect(inferGameTag("【マリオカートワールド】野良orラウンジ")).toBe("Mario Kart");
    expect(inferGameTag("【ストリートファイター6】対戦会")).toBe("Street Fighter 6");
    expect(inferGameTag("【 #白銀の城 】新作ミステリーアクションRPG")).toBe("白銀の城");
    expect(inferGameTag("【Silver Palace】It's launch day!")).toBe("白銀の城");
    expect(inferGameTag("【デュエプレ】7周年！クロニクルパック")).toBe("デュエプレ");
    expect(inferGameTag("【Valheim】IN THE MOUNTAINS")).toBe("Valheim");
    expect(inferGameTag("【ドラゴンボールZ カカロット】#11")).toBe("ドラゴンボール");
    expect(inferGameTag("【デジモンストーリー タイムストレンジャー】＃７")).toBe("デジモンストーリー");
    expect(inferGameTag("【にじさんじDAYZ:ONE LIFE】生き残りたい")).toBe("DayZ");
    expect(inferGameTag("【毎日スイカゲーム】30日目")).toBe("スイカゲーム");
    expect(inferGameTag("【Goose Goose Duck】HBD Lobby!")).toBe("Goose Goose Duck");
    expect(inferGameTag("【GARTIC PHONE】NIJISANJI EN COLLAB")).toBe("Gartic Phone");
    expect(inferGameTag("【Lobotomy Corporation】最終回")).toBe("Lobotomy Corporation");
    expect(inferGameTag("【 Bloodborne 】#17 古都ヤーナム")).toBe("Bloodborne");
    expect(inferGameTag("【アークナイツ：エンドフィールド】#19")).toBe("アークナイツ：エンドフィールド");
    expect(inferGameTag("【Seven Nights Ghost 2】ギャル幽霊と同棲")).toBe("Seven Nights Ghost");
    expect(inferGameTag("SEKIRO: SHADOWS DIE TWICE | 隻狼")).toBe("SEKIRO");
    expect(inferGameTag("【UNDERTALE】FIRST TIME PLAYING")).toBe("UNDERTALE");
    expect(inferGameTag("【ウマ娘プリティーダービー】育成")).toBe("ウマ娘");
    expect(inferGameTag("【トモコレ】みんな友達")).toBe("トモダチコレクション");
    expect(inferGameTag("【The Elder Scrolls V: Skyrim】#13")).toBe("Skyrim");
    expect(inferGameTag("【#にじクラおにごっこ】にじ鯖で鬼ごっこ")).toBe("Minecraft");
    expect(inferGameTag("←エペを二人でやる")).toBe("APEX Legends");
    expect(inferGameTag("オペラ歌枠")).toBeUndefined();
    expect(inferGameTag("【マリオパティージャンボリー】")).toBe("マリオパーティ");
    expect(inferGameTag("【BOMBANANA!】爆弾解除")).toBe("BOMBANANA!");
    expect(inferGameTag("【グランブルーファンタジー】グラフェス2026")).toBe("グランブルーファンタジー");
    expect(inferGameTag("【YAPYAP】Yapping With Friends!")).toBe("YAPYAP");
    expect(inferGameTag("【ほの暮しの庭】#7")).toBe("ほの暮しの庭");
    expect(inferGameTag("【The Plant Shop】深夜の植物店")).toBe("夜の植物店");
    expect(inferGameTag("【Midnight Yakiniku | 深夜焼肉】")).toBe("深夜焼肉");
    expect(inferGameTag("【CHRONO TRIGGER】spoiler warning")).toBe("クロノ・トリガー");
    expect(inferGameTag("【PUBG MOBILE】大運動会")).toBe("PUBG");
    expect(inferGameTag("【WARHAMMER 40K: DARKTIDE】playing with chat")).toBe("Warhammer 40K: Darktide");
    expect(inferGameTag("【Parking Together!】コラボ")).toBe("Parking Together!");
    expect(inferGameTag("【short tetris stream】")).toBe("テトリス");
    expect(inferGameTag("【#にじプロセカ部】同時視聴")).toBe("プロジェクトセカイ");
  });

  it("matches Loop 50 expanded game titles, notation variants, and avoids false positives", () => {
    expect(inferGameTag("【 Mahjong Soul 】 Hana said let's Nihongo")).toBe("雀魂");
    expect(inferGameTag("【恐怖診断】初見プレイ")).toBe("恐応研式 恐怖診断");
    expect(inferGameTag("#にじONELIFE 最高の瞬間")).toBe("DayZ");
    expect(inferGameTag("〖 #にじクアドラ 〗VALO部門 : 本番")).toBe("VALORANT");
    expect(inferGameTag("『雨のちハレ女』【周央サンゴ /にじさんじ】")).toBe("雨のちハレ女");
    expect(inferGameTag("【 MOTHER2 ギーグの逆襲 】#12 最終回")).toBe("MOTHER");
    expect(inferGameTag("【#6】MOTHER3、いろんなところへ")).toBe("MOTHER");
    expect(inferGameTag("Happy Mother's Day zatsu")).toBeUndefined();
    expect(inferGameTag("マザーボード交換雑談")).toBeUndefined();
    expect(inferGameTag("✧︎* 気のせいすぎるＲＰＧ┊気のせい")).toBe("気のせいすぎるRPG");
    expect(inferGameTag("【 🎮絶対遵守 / No exceptions】")).toBe("絶対遵守");
    expect(inferGameTag("【#DistrictV2 #12】The final day")).toBe("Project Zomboid");
    expect(inferGameTag("【Trees Hate You】絶対にキレない女")).toBe("Trees Hate You");
    expect(inferGameTag("『 NowLoadingが終わらない 』やるやよ")).toBe("NowLoadingが終わらない");
    expect(inferGameTag("【ツイステッドワンダーランド】初見5章")).toBe("ツイステッドワンダーランド");
    expect(inferGameTag("【FGO】完全初見のFate/Grand Order！")).toBe("Fate/Grand Order");
    expect(inferGameTag("【페그오】09. 5특이점 수복")).toBe("Fate/Grand Order");
    expect(inferGameTag("絶対に買ってはいけません【呪ショッピング】")).toBe("呪ショッピング");
    expect(inferGameTag("【Trash Day】アライグマちゃりーんでゴミ拾い！")).toBe("Trash Day");
    expect(inferGameTag("【 Reshine 】夜にゆったり骨董品修復ゲー")).toBe("Reshine");
    expect(inferGameTag("【RHYTHM HEAVEN GROOVE】")).toBe("リズム天国");
    expect(inferGameTag("【Everything is Crab】now i am become crab")).toBe("Everything is Crab");
    expect(inferGameTag("【 デジモンアリシオン 】デジカの世界")).toBe("デジモンアリシオン");
    expect(inferGameTag("【Fields of Mistria】harvesting pumpkins")).toBe("Fields of Mistria");
    expect(inferGameTag("【Tricky Madness】Snowboarding")).toBe("Tricky Madness");
    expect(inferGameTag("【最後のエレベーター】人間だけ乗せろ")).toBe("最後のエレベーター");
    expect(inferGameTag("【マビノギモバイル】完全初見")).toBe("マビノギモバイル");
    expect(inferGameTag("【Japanese Ramen Simulator】ラーメン屋、開店")).toBe("Japanese Ramen Simulator");
    expect(inferGameTag("#03【リ・ストーリー: 思い出修理屋-ReStory-】")).toBe("リ・ストーリー: 思い出修理屋-ReStory-");
    expect(inferGameTag("Backup restore tutorial")).toBeUndefined();
    expect(inferGameTag("【 ウィズジェネレーション 】完全初見！")).toBe("ウィズジェネレーション");
    expect(inferGameTag("CHILL NIGHT SHIFT【KuloNiku: Bowl Up!】")).toBe("KuloNiku: Bowl Up!");
    expect(inferGameTag("【Super Battle Golf】")).toBe("Super Battle Golf");
    expect(inferGameTag("#にじさんじ #shorts #たまごっち")).toBe("たまごっち");
    expect(inferGameTag("【Armored Core VI: Fires of Rubicon】")).toBe("Armored Core");
    expect(inferGameTag("【Leaf it Alone】落ち葉拾い")).toBe("Leaf it Alone");
  });

  it("matches Loop 55 expanded game titles and avoids NTE lowercase false positives", () => {
    expect(inferGameTag("【 LOST JUDGMENT 】完全初見｜＃01")).toBe("LOST JUDGMENT");
    expect(inferGameTag("【 レイトン教授と蒸気の新世界 】第3章")).toBe("レイトン教授と蒸気の新世界");
    expect(inferGameTag("【Woodo】Maid Lulls You To Sleep #3")).toBe("Woodo");
    expect(inferGameTag("【DinoBones: Tidy Up the Museum】")).toBe("DinoBones");
    expect(inferGameTag("【#アズールプロミリア】初見プレイ")).toBe("アズールプロミリア");
    expect(inferGameTag("【NTE: Neverness to Everness】ここがヘテロシティか～")).toBe("NTE");
    expect(inferGameTag("完全初見のNTEを楽しむ #NTEネバエバ")).toBe("NTE");
    expect(inferGameTag("enchanter commentary")).toBeUndefined();
    expect(inferGameTag("【空の軌跡 the 1st】#13 完全初見")).toBe("空の軌跡");
    expect(inferGameTag("恐怖の恋愛ゲーム『ドキドキ文芸部』")).toBe("ドキドキ文芸部");
    expect(inferGameTag("【 風燕伝：Where Winds Meet 】大型アプデ")).toBe("風燕伝：Where Winds Meet");
    expect(inferGameTag("【FEARS TO FATHOM | Scratch Creek (Part 1)】")).toBe("Fears to Fathom");
    expect(inferGameTag("[PvZ] ゲームしながらざつだん")).toBe("Plants vs. Zombies");
    expect(inferGameTag("【The Cabin Factory】屋敷の幽霊探索")).toBe("The Cabin Factory");
    expect(inferGameTag("【The Classrooms】おばけ怖すぎる")).toBe("The Classrooms");
    expect(inferGameTag("【RE: 地獄銭湯】お風呂の時間だ")).toBe("地獄銭湯");
    expect(inferGameTag("Jump King┊クリスマス＆動画1000本投稿記念")).toBe("Jump King");
    expect(inferGameTag("【Wish Impossible】クリスマスのゲーム")).toBe("Wish Impossible");
    expect(inferGameTag("【 アビスの宝石職人 】#02")).toBe("アビスの宝石職人");
    expect(inferGameTag("【 THE MIDNIGHT WALK #2 】")).toBe("The Midnight Walk");
    expect(inferGameTag("THE END of ENDACOPIA (part 4)")).toBe("Endacopia");
    expect(inferGameTag("【 Stardew Valley 】スローライフ")).toBe("Stardew Valley");
  });

  it("matches Loop 57 NFKC normalization, variant fixes, and expanded game rules", () => {
    expect(inferGameTag("𝔽𝔽𝟙𝟜 | 星芒祭2026 + メリクリ")).toBe("FINAL FANTASY");
    expect(inferGameTag("【アークナイツ：エンドフィールド】#19")).toBe("アークナイツ：エンドフィールド");
    expect(inferGameTag("【マインクラフト】にじサバ観光")).toBe("Minecraft");
    expect(inferGameTag("【AmongUs】久々の宇宙旅行")).toBe("Among Us");
    expect(inferGameTag("【モンスターハンター ダブルクロス】")).toBe("Monster Hunter");
    expect(inferGameTag("【#VSTCity】院長日記 DAY5")).toBe("GTA V");
    expect(inferGameTag("【TLOZ: OCARINA OF TIME ⑼】")).toBe("ゼルダの伝説");
    expect(inferGameTag("【Phantom Blade Zero】Fifty-nine Days to Live")).toBe("Phantom Blade Zero");
    expect(inferGameTag("【めっちゃカメレオン】初見プレイ")).toBe("めっちゃカメレオン");
    expect(inferGameTag("花畑チャイカとゴースト トリック")).toBe("ゴースト トリック");
    expect(inferGameTag("【アマガミ】最高のクリスマス")).toBe("アマガミ");
    expect(inferGameTag("【ルーンファクトリー4スペシャル】#02")).toBe("ルーンファクトリー");
    expect(inferGameTag("【AION2】シーズン2 新ダンジョン")).toBe("AION2");
    expect(inferGameTag("【Moldwasher】Comfy Moldwashing")).toBe("Moldwasher");
    expect(inferGameTag("【Little Goody Two Shoes】#6")).toBe("Little Goody Two Shoes");
    expect(inferGameTag("【Astrophobia】Cosmic Horror")).toBe("Astrophobia");
    expect(inferGameTag("【Folded Fables】お片付け")).toBe("Folded Fables");
    expect(inferGameTag("【BILLS MUST BE PAID】Time to Win")).toBe("BILLS MUST BE PAID");
    expect(inferGameTag("new game | Incursion Red River")).toBe("Incursion Red River");
    expect(inferGameTag("【VSF BACKROOMS】lets get liminal")).toBe("Backrooms");
    expect(inferGameTag("【宇宙恐竜-ゼットン-に恋して Winter Episode】")).toBe("宇宙恐竜-ゼットン-に恋して");
    expect(inferGameTag("【Don't Drop The Cake】")).toBe("Don't Drop The Cake");
    expect(inferGameTag("【WARHAMMER SURVIVORS】FIRST TIME PLAYING!")).toBe("Warhammer Survivors");
    expect(inferGameTag("Dice Hoarder│いい音チルゲー")).toBe("Dice Hoarder");
    expect(inferGameTag("꒰変なプール / StrangePool꒱")).toBe("StrangePool");
    expect(inferGameTag("【fall guys】1位とったらラーメン")).toBe("Fall Guys");
    expect(inferGameTag("HORROR BALLS [PLAYROOMS]")).toBe("PLAYROOMS");
    expect(inferGameTag("【Santa Claus in Trouble】")).toBe("Santa Claus in Trouble");
    expect(inferGameTag("【LIMINOID】夢のような世界")).toBe("LIMINOID");
    expect(inferGameTag("【BALL PICKER】球拾い")).toBe("BALL PICKER");
    expect(inferGameTag("無限ループするプール【 POOL LOOP 】")).toBe("POOL LOOP");
    expect(inferGameTag("[Double Whammy] ギターショップ")).toBe("Double Whammy");
    expect(inferGameTag("Brick by Brick│レンガのいい音")).toBe("Brick by Brick");
  });

  it("matches Loop 61 expanded game rules, tournament/KR variants, and avoids false positives", () => {
    expect(inferGameTag("【#Peace祭】Peace祭Day2！リング探査隊WIN")).toBe("APEX Legends");
    expect(inferGameTag("【初ビックラン🐟】初めてのクマサン武器")).toBe("Splatoon");
    expect(inferGameTag("【고요한 시골 정원 이야기】24. 신기를.. 마지막 신기를 내놔라")).toBe("ほの暮しの庭");
    expect(inferGameTag("【 これって浮気？判定シート 】浮気撲滅委員会")).toBe("浮気判定シート");
    expect(inferGameTag("【IS IT CHEATING?】LET'S FIND OUT TOGETHER!")).toBe("浮気判定シート");
    expect(inferGameTag("【 🎮Dress maker】楽しくてやめられなくなるドレスやさん")).toBe("Dressmaker");
    expect(inferGameTag("【Big Walk】ふらっふぃい冬休み最終回")).toBe("Big Walk");
    expect(inferGameTag("[vholume] パルクールゲーム🏃")).toBe("vholume");
    expect(inferGameTag("【前編】元魔法少女の初見青鬼実況")).toBe("青鬼");
    expect(inferGameTag("【妹に運転を教える】 免許のなし姐さんです")).toBe("妹に運転を教える");
    expect(inferGameTag("『TANUKI: Pon’s Summer - タヌキ：ポンの夏』")).toBe("TANUKI: Pon’s Summer");
    expect(inferGameTag("【ピクミン４ #4】年末の救助活動")).toBe("ピクミン");
    expect(inferGameTag("[Sloppy Forgeries 名画のつもり！]")).toBe("Sloppy Forgeries");
    expect(inferGameTag("【No Visitors Allowed】廃病院の廊下の異変")).toBe("No Visitors Allowed");
    expect(inferGameTag("【Just Weeding】10万本の草むしり⁉")).toBe("Just Weeding");
    expect(inferGameTag("CODE VEIN II ✦ 100年前の世界に戻って")).toBe("CODE VEIN");
    expect(inferGameTag("【Roll for Order】整理整頓")).toBe("Roll for Order");
    expect(inferGameTag("【DEAD LETTER DEPT.】Data Entry Horror")).toBe("DEAD LETTER DEPT.");
    expect(inferGameTag("【Portal 2】世界を「ポータル」で繋ぐ2人協力パズル")).toBe("Portal");
    expect(inferGameTag("【PS Portal】PS Portalの魅力を教えてもらいました")).toBeUndefined();
    expect(inferGameTag("【UNO】time to make people angy")).toBe("UNO");
    expect(inferGameTag("unofficial fan stream")).toBeUndefined();
    expect(inferGameTag("【リングフィットアドベンチャー / 切り抜き】")).toBe("リングフィット アドベンチャー");
    expect(inferGameTag("【Helldivers 2】 Collab w/ senpais!!")).toBe("Helldivers 2");
    expect(inferGameTag("uhh idk. balls. | Rocket League")).toBe("Rocket League");
    expect(inferGameTag("【子育てクイズ もっとマイエンジェル 】")).toBe("子育てクイズ もっとマイエンジェル");
    expect(inferGameTag("鯖サバイバー【一橋綾人/にじさんじ】")).toBe("鯖サバイバー");
    expect(inferGameTag("ラーメンオーケストラ【一橋綾人/にじさんじ】")).toBe("ラーメンオーケストラ");
    expect(inferGameTag("【ONE PIECEカードゲーム】ワンピカードやろうぜ")).toBe("ONE PIECEカードゲーム");
  });

  it("matches Loop 62 expanded game rules, #にじクアドラ division signals, and NFKC ™ handling", () => {
    expect(inferGameTag("👾ぽこあ～ 【ナリ/にじさんじ】")).toBe("ポケモン");
    expect(inferGameTag("【ポケチャン】大会前日！緊急チーム顔合わせ")).toBe("ポケモン");
    expect(
      inferGameTag("✯┊#にじクアドラ┊大会本番フラッシュ！ - TEAM LAUREN〖 ローレン/麻倉シノコーチ〗")
    ).toBe("VALORANT");
    expect(inferGameTag("【 #にじクアドラ】スクリム！おーめんがんばるぞ～！")).toBe("VALORANT");
    expect(inferGameTag("【#にじクアドラ】TEAM KANAE 本番ヤスオいきます")).toBe("League of Legends");
    expect(inferGameTag("【#にじクアドラ】TEAM KANAE BOTレーンに大変なことが")).toBe(
      "League of Legends"
    );
    expect(inferGameTag("【しゃるる杯】ドラフト同時視聴")).toBe("League of Legends");
    expect(inferGameTag("【#にじクアドラ】大会本番！！目の前全集中！！")).toBeUndefined();
    expect(inferGameTag("浮気判定チェックシートを独自の解釈を交えつつ進める男")).toBe("浮気判定シート");
    expect(inferGameTag("【 ハイシン 】✨初めてのお部屋紹介✨｜ROOM TOUR...？")).toBe("ハイシン");
    expect(inferGameTag("ハイシン꒰ა❤︎໒꒱社会人オタクのお部屋紹介🎀はじめてのルームツアー")).toBe(
      "ハイシン"
    );
    expect(inferGameTag("#02【 進撃の巨人3 】ついに始める！")).toBe("進撃の巨人");
    expect(inferGameTag("【Mega Man 11】Double Gear System")).toBe("ロックマン");
    expect(inferGameTag("【 スーパードンキーコング2 】蜂さんをわからせるだけ")).toBe("ドンキーコング");
    expect(inferGameTag("【Nintendo Switch Sports Resort🎾】")).toBe("Nintendo Switch Sports");
    expect(inferGameTag("【地獄アパート】怨恨の連鎖はここから始まった")).toBe("地獄アパート");
    expect(inferGameTag("【RATSHAKER™】ネズミを掴んで！振れ！！！")).toBe("RATSHAKER");
    expect(inferGameTag("【REC:REWIND】逆ループホラーってなんだ…？")).toBe("REC:REWIND");
    expect(inferGameTag("【13Z-十三座戦記-】俺が13番目の干支ってワケ")).toBe("13Z-十三座戦記-");
    expect(inferGameTag("ORBITALS ✦ オービタルズ┆penguin and freodore")).toBe("ORBITALS");
    expect(inferGameTag("【A Place for Hue】メリークリスマス！！")).toBe("A Place for Hue");
    expect(inferGameTag("【The Library】25^251312000冊の本があります。")).toBe("The Library");
    expect(inferGameTag("【The Pale Demo】Abandoned Island Lighthouse Horror")).toBe("The Pale");
    expect(inferGameTag("【SHRED A BILLION】10億ドルをシュレッダーに")).toBe("SHRED A BILLION");
    expect(inferGameTag("【The Dandelion Endures.】Dandelions Can Parry Too")).toBe(
      "The Dandelion Endures."
    );
    expect(inferGameTag("【#にじパーティランド】サンリオ パーティランド！")).toBe(
      "サンリオ パーティランド"
    );
    expect(inferGameTag("【イナイレクロス】いつでもどこでもイナイレやろうぜ！！")).toBe(
      "イナズマイレブン"
    );
    expect(inferGameTag("【FE 万紫千紅│最終回】夜明けの訪れ")).toBe("ファイアーエムブレム");
    expect(inferGameTag("【 エイトリ 】ついに！夜班メインストーリー１話から！")).toBe("18TRIP");
    expect(inferGameTag("【グランツーリスモ7】ニュルを攻めるぜ")).toBe("グランツーリスモ7");
    expect(inferGameTag("⑧名作オブラ・ディン号の帰還にでびら・でぃんが挑む")).toBe(
      "オブラ・ディン号の帰還"
    );
    expect(inferGameTag("【ネタバレが激しすぎるＲＰＧ―最後の敵の正体は勇者の父―】")).toBe(
      "ネタバレが激しすぎるRPG"
    );
    expect(inferGameTag("【I AM YOUR BEAST】one last job")).toBe("I AM YOUR BEAST");
    expect(inferGameTag("Finally convinced Bluebell to play | Naraka: Bladepoint")).toBe(
      "Naraka: Bladepoint"
    );
    expect(inferGameTag("【RWBY: Grimm Eclipse】I'M GONNA BE A HUNTRESS !")).toBe(
      "RWBY: Grimm Eclipse"
    );
    expect(inferGameTag("【Totally Reliable Delivery Service】きょうだいと配達")).toBe(
      "Totally Reliable Delivery Service"
    );
    expect(inferGameTag("【 SUPERNORMAL 】 IS THIS GAME REALLY NORMAL???")).toBe("SUPERNORMAL");
    expect(inferGameTag("【 PHOTOMALY 】 THESE PICTURES SEEM... WRONG....")).toBe("PHOTOMALY");
    expect(inferGameTag("【GATEHOLT】 🐴")).toBe("GATEHOLT");
    expect(inferGameTag("〖 Find the needle 〗ついに決着！")).toBe("Find the needle");
    expect(inferGameTag("【BOO & BONES】お片付けをしたらかわいいおばけを")).toBe("BOO & BONES");
    expect(inferGameTag("【 DESKTOP EXPLORER 】 HOW SCARY COULD IT BE???")).toBe(
      "DESKTOP EXPLORER"
    );
    expect(inferGameTag("【地獄怨恨】レンコンかと思ったらエンコン…？")).toBe("地獄怨恨");
    expect(inferGameTag("【Stockroom Syndrome Demo】Furniture Store Horror")).toBe(
      "Stockroom Syndrome"
    );
    expect(inferGameTag("【 VILLAGE IN THE SHADE #6 *SPOILERS* 】")).toBe("VILLAGE IN THE SHADE");
  });

  it("matches Loop 64 expanded game rules, notation variants, and avoids false positives", () => {
    expect(
      inferGameTag("happy lil uma stream c: [Umamusume: Pretty Derby]【NIJISANJI EN | Doppio Dropscythe】")
    ).toBe("ウマ娘");
    expect(
      inferGameTag("【地獄怨根】「レンコン」ではなく「エンコン」を食べに行く【北見遊征/にじさんじ】")
    ).toBe("地獄怨恨");
    expect(inferGameTag("【OW】新キャラ来たらしい！！！早朝FPS")).toBe("Overwatch");
    expect(inferGameTag("how now brown cow")).toBeUndefined();
    expect(
      inferGameTag("【BLOODSTAINED: RITUAL OF THE NIGHT】 ZANGETSU GOT HANDS (part 3)")
    ).toBe("Bloodstained");
    expect(
      inferGameTag("【トリッカル】こんばんワッフル…公式PR配信！社築のもちもち大忘年会！")
    ).toBe("トリッカル");
    expect(inferGameTag("【#にじ声優マダミス】M-PLAYER PC1 はるあ視点")).toBe("マーダーミステリー");
    expect(inferGameTag("🐭04 | ねずみの王国をつくります！ | Ratopia【静凛/にじさんじ】")).toBe(
      "Ratopia"
    );
    expect(inferGameTag("【Maplestory】dailies w/ friends !")).toBe("MapleStory");
    expect(inferGameTag("【Leviathan: Rhino】Existential Elderly Horror")).toBe("Leviathan: Rhino");
    expect(
      inferGameTag("【Megastore: Tidy Up Together】ゆる~と深夜のお片付け配信ッ！！！！")
    ).toBe("Megastore: Tidy Up Together");
    expect(inferGameTag("【RATATAN】BEATING THE BEATS WITH @RaiGalilei")).toBe("RATATAN");
    expect(inferGameTag("[DAVE THE DIVER] HI GAME TIME")).toBe("Dave the Diver");
    expect(inferGameTag("[CORAL ISLAND] FARMING NO HUSTLE")).toBe("Coral Island");
    expect(inferGameTag("【UNDERWARD】【にじさんじオカルト研究部／ギルザレンIII世視点】")).toBe(
      "UNDERWARD"
    );
    expect(inferGameTag("夜間警備 ❙ 過去最恐⁉和製サイコロジカルホラー")).toBe("夜間警備");
    expect(inferGameTag("【CHANTS OF SENNAAR】 THE LANGUAGE OF WARRIORS! (part 3)")).toBe(
      "Chants of Sennaar"
    );
    expect(
      inferGameTag("【Cold Shelter】Maid Takes Shelter From A Blizzard With You")
    ).toBe("Cold Shelter");
    expect(inferGameTag("🍓とうやおにーちゃんにけんかうりにきた カニノケンカ・二🍓")).toBe(
      "カニノケンカ"
    );
    expect(inferGameTag("【漢字でGOGO!】")).toBe("漢字でGO!");
    expect(inferGameTag("漢字テスト配信")).toBeUndefined();
    expect(inferGameTag("【 妖怪ウォッチ1 】ついに最終回なのか！？ ボスに挑むぜ #4")).toBe(
      "妖怪ウォッチ"
    );
    expect(inferGameTag("【Aotenjo #2 + FREETALK】Braining While Talking")).toBe("Aotenjo");
    expect(inferGameTag("【ポケコロツイン】「spira ft.うごんば」を紹介するよ！！")).toBe(
      "ポケコロツイン"
    );
  });

  it("matches Loop 65 expanded game rules, notation variants, and avoids false positives", () => {
    expect(inferGameTag("【 時オカリメイク #最終回 】この美しいハイラルを護るために")).toBe(
      "ゼルダの伝説"
    );
    expect(inferGameTag("花畑チャイカと呪ショピング ブラックフライデー")).toBe("呪ショッピング");
    expect(inferGameTag("【BALDUR'S GATE 3 (PART VI)】w/ Wilson, Millie & Elira !!")).toBe(
      "Baldur's Gate 3"
    );
    expect(inferGameTag("【 ステップシアター 】 夜見ステップで物語を進めていくよ☆")).toBe(
      "STEP THEATER"
    );
    expect(inferGameTag("【STEP THEATER】 stepping to the rhythm cutiefully!!!!!")).toBe(
      "STEP THEATER"
    );
    expect(inferGameTag("【Capsule Hotel | カプセルホテル】新人夜勤スタッフです")).toBe(
      "Capsule Hotel"
    );
    expect(inferGameTag("[SANDCASTLE] 砂の城を作るゲーム？！")).toBe("SANDCASTLE");
    expect(inferGameTag("【 AM I NIMA 】 CONVINCE MOM WE'RE REALLY HER DAUGHTER...")).toBe(
      "Am I Nima"
    );
    expect(inferGameTag("【凝視男】深夜バイト、凝視する男から絶対に目を離してはいけない。")).toBe(
      "凝視男"
    );
    expect(inferGameTag("【Rest in Order】やっぱ夜はチルゲーですよね")).toBe("Rest in Order");
    expect(inferGameTag("【Round and Round Inc.】全人類82億人をドアに通してあげるゲーム")).toBe(
      "Round and Round Inc."
    );
    expect(inferGameTag("【Capcom Fighting Collection】ゆる★セイ")).toBe(
      "Capcom Fighting Collection"
    );
    expect(inferGameTag("【Piece and Quiet】ステンドグラスを磨いて修復")).toBe(
      "Piece and Quiet"
    );
    expect(inferGameTag("【Cursed Companions】ちる☆ぼたの三次会")).toBe("Cursed Companions");
    expect(inferGameTag("ANAK KECIL DILARANG NIMBRUNG!!!!【Acts of Blood DEMO】")).toBe(
      "Acts of Blood"
    );
    expect(inferGameTag("【That's Not My Neighbor】 That's DEFINITELY NOT MY MILKMAN")).toBe(
      "That's Not My Neighbor"
    );
    expect(inferGameTag("【インボキア-呪いのダイスゲーム- 】")).toBe("インボキア");
    expect(inferGameTag("【Escape from Playtime】おもちゃになっても生き残れ")).toBe(
      "Escape from Playtime"
    );
    expect(inferGameTag("【 HER TREES : THE PUZZLE HOUSE 】モノクロな世界のチルいパズルゲーム")).toBe(
      "HER TREES: THE PUZZLE HOUSE"
    );
    expect(inferGameTag("うるさい４人の絶対にチルくならない釣りサバイバル【How To Fish】")).toBe(
      "How To Fish"
    );
    expect(inferGameTag("【ピグパーティ】ピグパを征服するのだよ！")).toBe("ピグパーティ");
    expect(inferGameTag("タイムアタック『文字矯正クイズ』【にじさんじ】")).toBe("文字矯正クイズ");
    expect(
      inferGameTag("何回繰り返しても死ぬ配信者を救え【ゆるゆる生配信する推しは100万回死ぬ】")
    ).toBe("ゆるゆる生配信する推しは100万回死ぬ");
  });

  it("matches ポケモン", () => {
    expect(inferGameTag("ポケモンSV 色違い厳選")).toBe("ポケモン");
    expect(inferGameTag("Pokémon Scarlet playthrough")).toBe("ポケモン");
  });

  it("matches ARK", () => {
    expect(inferGameTag("にじARK 拠点作り")).toBe("ARK");
    expect(inferGameTag("ARK Survival Ascended")).toBe("ARK");
    expect(inferGameTag("dark forest stream")).toBeUndefined();
  });

  it("matches Monster Hunter", () => {
    expect(inferGameTag("モンハンワイルズ 参加型")).toBe("Monster Hunter");
    expect(inferGameTag("MHWilds hunt")).toBe("Monster Hunter");
  });

  it("matches 遊戯王マスターデュエル", () => {
    expect(inferGameTag("マスターデュエル ランクマ")).toBe("遊戯王マスターデュエル");
    expect(inferGameTag("遊戯王 Master Duel")).toBe("遊戯王マスターデュエル");
  });

  it("matches TRPG without substring false positives", () => {
    expect(inferGameTag("クトゥルフ神話TRPG セッション")).toBe("TRPG");
    expect(inferGameTag("CoC scenario")).toBe("TRPG");
    expect(inferGameTag("vlog 鎌倉プチここん巡り")).toBeUndefined();
    expect(inferGameTag("chocolate making stream")).toBeUndefined();
  });

  it("guards GTA V and League of Legends boundaries and adds Loop 75 game rules", () => {
    expect(inferGameTag("にじGTA 振り返り")).toBe("GTA V");
    expect(inferGameTag("youtube.com/watch?v=abcgta123")).toBeUndefined();
    expect(inferGameTag("【LTK】同期に気合を入れてもらった酒寄颯馬")).toBe("League of Legends");
    expect(inferGameTag("LTK Season: Spirit Blossom Beyond")).toBe("League of Legends");
    expect(inferGameTag("【 LOL 】ソロQ！")).toBe("League of Legends");
    expect(inferGameTag("クリスマスLOL 配信")).toBe("League of Legends");
    expect(inferGameTag("CLOCKING ANOTHER SHIFT THIS CHRISTMAS LOL")).toBeUndefined();
    expect(inferGameTag("Editor: me lol. Playing with friends")).toBeUndefined();
    expect(inferGameTag("#6【 MiSide：ミサイド 】 ネタバレ注意")).toBe("MiSide：ミサイド");
    expect(inferGameTag("【ダクソ3】IQ500万垓の人のダクソ")).toBe("DARK SOULS");
    expect(inferGameTag("dark souls stream")).toBe("DARK SOULS");
    expect(inferGameTag("【The SIMS4】人生何度でもやり直せる")).toBe("The Sims 4");
    expect(inferGameTag("【世界のアソビ大全51】バチバチ対決")).toBe("世界のアソビ大全51");
    expect(inferGameTag("【Lethal Company】働きます会社のために")).toBe("Lethal Company");
    expect(inferGameTag("【poppy playtime2】おもちゃ工場")).toBe("Poppy Playtime");
    expect(inferGameTag("友情崩壊する可能性のあるovercooked2")).toBe("Overcooked");
    expect(inferGameTag("【Chained Together】初コラボまとめ")).toBe("Chained Together");
    expect(inferGameTag("【Party Animals】本気の決闘")).toBe("Party Animals");
    expect(inferGameTag("【 Fallout4 】初プレイ")).toBe("Fallout");
    expect(inferGameTag("【Outlast Trials】チュートリアル")).toBe("Outlast");
    expect(inferGameTag("【Assetto Corsa】360°VR配信")).toBe("Assetto Corsa");
    expect(inferGameTag("【マインスイーパー】現実逃避")).toBe("マインスイーパー");
    expect(inferGameTag("【Parasocial | パラソーシャル】ホラゲー")).toBe("Parasocial | パラソーシャル");
    expect(inferGameTag("【DON'T SCREAM】絶叫縛りホラーゲーム")).toBe("DON'T SCREAM");
    expect(inferGameTag("#2 キャサリン・フルボディ ¦ 現実と悪夢")).toBe("キャサリン・フルボディ");
    expect(inferGameTag("A CHILD #divinityoriginalsin")).toBe("Divinity: Original Sin");
    expect(inferGameTag("【MV】DEADLOCK / 四季凪アキラ", undefined, "music")).toBeUndefined();
    expect(inferGameTag("テトリス / 柊マグネタイト #踊ってみた", undefined, "music")).toBeUndefined();
    expect(inferGameTag("【歌ってみた】...", "Custom Music Tag", "music")).toBe("Custom Music Tag");
  });

  it("classifies Loop 87 #にじクアドラ division streams via participant cues, host, and schedule window", () => {
    // LoL-only participants & cues (including NFD dakuten and post-Dec-9 LoL Shorts)
    expect(
      inferGameTag("ギャルなセラフィーンとイジワルされたいりりむさん #にじクアドラ【小清水 透 / にじさんじ】#shorts")
    ).toBe("League of Legends");
    expect(
      inferGameTag("危険な状態で大声で誤魔化す小清水透 #にじクアドラ【小清水 透 / にじさんじ】#shorts", undefined, "live", {
        publishedAt: "2026-12-10T11:00:26.000Z",
        hostLiverId: "toru-koshimizu",
      })
    ).toBe("League of Legends");
    expect(
      inferGameTag("【#にじクアドラ】TEAM KANAE 今日も練習します【星導ショウ/にじさんじ】")
    ).toBe("League of Legends");
    expect(
      inferGameTag("✯┊#にじクアドラ┊本番当日！ - 🟦TEAM KUZUHA〖 天宮こころ / 男虎/椎名唯華/アルス・アルマル/葛葉/Recapコーチ 〗")
    ).toBe("League of Legends");
    expect(
      inferGameTag("【#にじクアドラ】TEAM LAUREN 練習", undefined, "live", {
        hostLiverId: "toru-koshimizu",
        publishedAt: "2026-12-04T10:00:00.000Z",
      })
    ).toBe("League of Legends");

    // VALORANT-only participants & cues
    expect(
      inferGameTag("【#にじクアドラ】V最ウェイレイの記憶が初期化された葛葉、再びウェイレイで破壊できるか")
    ).toBe("VALORANT");
    expect(
      inferGameTag("【#にじクアドラ】ツルギの時代錯誤の一言で一気に修羅場と化した練習最終日【葛葉/にじさんじ/切り抜き】")
    ).toBe("VALORANT");
    expect(
      inferGameTag("【#にじクアドラ】スクリム vsイブラヒムチーム！強気なのか弱気なのか分からない伊波ライ【にじさんじ/叶/切り抜き】")
    ).toBe("VALORANT");
    expect(
      inferGameTag("【#にじクアドラ】大会本番！！目の前全集中！！【渡会雲雀/にじさんじ】")
    ).toBe("VALORANT");

    // Dual-division hosts resolved safely via tournament schedule window
    expect(
      inferGameTag("【 #にじクアドラ】ついに本番だ～～～～！！【にじさんじ/獅子堂あかり】", undefined, "event", {
        publishedAt: "2026-12-05T13:15:14.000Z",
        hostLiverId: "akari-shishido",
      })
    ).toBe("League of Legends");
    expect(
      inferGameTag("【 #にじクアドラ】顔合わせ！チームいぶらひむ！【にじさんじ/獅子堂あかり】", undefined, "live", {
        publishedAt: "2026-12-09T18:26:26.000Z",
        hostLiverId: "akari-shishido",
      })
    ).toBe("VALORANT");
    expect(
      inferGameTag("【#にじクアドラ】大会本番でハッシュの神ウルト炸裂！？【にじさんじ/叶/切り抜き】", undefined, "live", {
        publishedAt: "2026-12-13T08:18:15.000Z",
        hostLiverId: "kanae",
      })
    ).toBe("VALORANT");
    expect(
      inferGameTag("【 #にじクアドラ】配信テスト", undefined, "live", {
        publishedAt: "2027-01-15T12:00:00.000Z",
        hostLiverId: "akari-shishido",
      })
    ).toBeUndefined();
  });

  it("classifies hiragana Mahjong Soul (じゃんたま), lowercase #repo, 3D LoL, PowerWash, Buckshot Roulette, PRAGMATA, Touhou, and new titles safely", () => {
    expect(inferGameTag("(じゃんたま) みんな日本語練習したいらしい【にじさんじ・ハナ マキア】")).toBe(
      "雀魂"
    );
    expect(inferGameTag("アンジュに声をかけても聞いてもらえてないベルモンド #shorts #repo")).toBe(
      "R.E.P.O."
    );
    expect(inferGameTag("github repository check")).toBeUndefined();
    expect(inferGameTag("⧛ にじ3D LOL ⧚ アイアン1なのです。〖 にじさんじ / イロハ 〗")).toBe(
      "League of Legends"
    );
    expect(inferGameTag("【Buckshot Roulette】いざ尋常に勝負しようじゃん")).toBe(
      "Buckshot Roulette"
    );
    expect(inferGameTag("【PowerWashSimulator】禊【にじさんじ】")).toBe("PowerWash Simulator");
    expect(inferGameTag("【FIRST CLASS TROUBLE】 sussy????? maybe? LOL")).toBe(
      "First Class Trouble"
    );
    expect(inferGameTag("#1【PRAGMATA】ロボ好きが、プラグマタ 冬休みイッキプレイ！")).toBe(
      "PRAGMATA"
    );
    expect(inferGameTag("(Touhou 6: EOSD New Classic) i probably won't even make it to sakuya")).toBe(
      "東方Project"
    );
    expect(inferGameTag("【WE WERE HERE Too】謎解き協力アドベンチャーゲーム")).toBe(
      "We Were Here"
    );
    expect(inferGameTag("We were here yesterday talking about snacks")).toBeUndefined();
    expect(inferGameTag("【デス桃太郎】何かがおかしい桃太郎が切り開くホラゲー")).toBe(
      "デス桃太郎"
    );
    expect(inferGameTag("【IGNITED ENTRY】Fiery Horror To Start The Year With..")).toBe(
      "IGNITED ENTRY"
    );
    expect(inferGameTag("【Is This Seat Taken?】Maid Tries To Make Logical Decisions!")).toBe(
      "Is This Seat Taken?"
    );
    expect(inferGameTag("【『スクジサマ』を巡る考察】とあるライターの遺作を追う")).toBe(
      "スクジサマ"
    );
  });

  it("classifies Loop 93 expanded game titles safely without false positives", () => {
    expect(
      inferGameTag("年末！ o Detroit: Become Human おデトロイト！クリアまでプレイ")
    ).toBe("Detroit: Become Human");
    expect(
      inferGameTag("【 ムーミン : ムーミン谷の夏まつり 】冬こそ夏祭りなんだよなッ")
    ).toBe("ムーミン谷の夏まつり");
    expect(inferGameTag("ウーコンでうーんこ〖 天宮こころ / #にじさんじ 〗")).toBe(
      "黒神話：悟空"
    );
    expect(inferGameTag("「黒神話：悟空」で激強ボス『亡魂』に挑戦")).toBe("黒神話：悟空");
    expect(inferGameTag("【Pratfall】れおの煌めきを頼りに進みます")).toBe("Pratfall");
    expect(inferGameTag("犬と一緒にカモ狩り生活【One Billion Ducks/ルイス・キャミー】")).toBe(
      "One Billion Ducks"
    );
    expect(inferGameTag("【sobosuba】やりたかった数字一生増やすチルパズル")).toBe("sobosuba");
    expect(inferGameTag("【カサネメ様】VS俺様【北見遊征/にじさんじ】")).toBe("カサネメ様");
    expect(inferGameTag("【HORSEY GAME】 horse")).toBe("HORSEY GAME");
    expect(inferGameTag("【迷宮校舎】ヴォルタで協力ホラゲから脱出…？")).toBe("迷宮校舎");
    expect(inferGameTag("ちぎっては投げ！【What the Buck?!/ルイス・キャミー】")).toBe(
      "What the Buck?!"
    );
    expect(inferGameTag("【デスバーガー】人食いバーガーに食物連鎖をわからせる")).toBe(
      "デスバーガー"
    );
    expect(inferGameTag("【タンポポは耐える。】タンポポになって耐えたい")).toBe(
      "タンポポは耐える。"
    );
    expect(inferGameTag("誰もがノスタルジックになれる名作『ぼくのなつやすみ2』")).toBe(
      "ぼくのなつやすみ"
    );
    expect(inferGameTag("【 ito 】7周年を迎える同期は価値観も合っているのか")).toBe("ito");
    expect(inferGameTag("月ノ美兎のいとこ話")).toBeUndefined();
    expect(inferGameTag("生命を生み出し文明を築くシミュレーションゲーム『Spore』")).toBe(
      "Spore"
    );
    expect(inferGameTag("アイドル事務所を立ち上げる神ゲー『シャインポスト Be Your アイドル！』")).toBe(
      "シャインポスト Be Your アイドル！"
    );
    expect(inferGameTag("【THE HOUSE OF THE DEAD2 Remake】")).toBe("THE HOUSE OF THE DEAD");
    expect(inferGameTag("THIS GAME WAS SO CRAZY!! 【Nuclear Nightmare】")).toBe(
      "Nuclear Nightmare"
    );
    expect(inferGameTag("【3/14 twitchアーカイブ】【A Dance Of Fire and Ice】")).toBe(
      "A Dance of Fire and Ice"
    );
    expect(inferGameTag("【산나비】 사슬팔의 오준장과 엔딩까지 가기")).toBe("SANABI");
    expect(inferGameTag("【IN STARS AND TIME】I'm back in the time loop")).toBe(
      "IN STARS AND TIME"
    );
    expect(inferGameTag("【Survival Quiz CITY｜コラボ後編】")).toBe("Survival Quiz CITY");
    expect(inferGameTag("【コラボ動画】『ライダーズ リパブリック』で遊んでみた")).toBe(
      "Riders Republic"
    );
    expect(inferGameTag("〔ICARUS〕ICESTORM EXPEDITION")).toBe("ICARUS");
    expect(inferGameTag("Icarus song cover")).toBeUndefined();
    expect(inferGameTag("DARQ ¦ 夢を操り少年を救え！")).toBe("DARQ");
    expect(inferGameTag("【泥棒シミュ】泥棒の腕上がるなぁ～！【Thief Simulator】")).toBe(
      "Thief Simulator"
    );
    expect(inferGameTag("【はぁって言うゲーム】関係性を懸けた闇のゲーム")).toBe(
      "はぁって言うゲーム"
    );
    expect(inferGameTag("Mysta Plays The Game of Life 2 w/ Vox |【TGOL2】")).toBe(
      "The Game of Life 2"
    );
    expect(inferGameTag("どうしてもリッカーのプリケツに目が行くアンジュ・カトリーナ")).toBe(
      "バイオハザード"
    );
    expect(inferGameTag("クッキークリッカー耐久配信")).toBeUndefined();
    expect(inferGameTag("ごちゃまぜあもあす女子会")).toBe("Among Us");
  });

  it("classifies Loop 96 expanded game titles safely without false positives", () => {
    expect(inferGameTag("【Night Plane】Air Stewardess Maid!【NIJISANJI EN | Klara Charmwood】")).toBe(
      "Night Plane"
    );
    expect(inferGameTag("3D HANGOUT 🎉┆wii sports session")).toBe("Wii Sports");
    expect(inferGameTag("【BOKURA】 Renkyotto is kyover 【NIJISANJI EN | Kyo Kaneko】")).toBe(
      "違う冬のぼくら"
    );
    expect(inferGameTag("【DanceDanceRevolution】 #にじさんじダンス部 コラボ")).toBe(
      "DanceDanceRevolution"
    );
    expect(inferGameTag("DDR5 メモリ増設雑談")).toBeUndefined();
    expect(inferGameTag("first time fnaf player real #shorts #fnaf")).toBe(
      "Five Nights at Freddy's"
    );
    expect(inferGameTag("【みんなでティア表!】クリスマス直前！")).toBe("みんなでティア表!");
    expect(inferGameTag("【Midnight Rest Stop | 深夜ドライブイン】Alone At Midnight")).toBe(
      "Midnight Rest Stop | 深夜ドライブイン"
    );
    expect(inferGameTag("【夜勤清掃】深夜のオフィス清掃")).toBe("夜勤清掃");
    expect(inferGameTag("【#にじトイ】初見だらけのMIMESISが面白すぎたww #shorts #mimesis")).toBe(
      "MIMESIS"
    );
    expect(inferGameTag("【司書のお仕事：魔導図書館を片付けろ！】#7")).toBe("司書のお仕事");
    expect(inferGameTag("【言い訳キング】Excuse,Me!King!")).toBe("言い訳キング");
    expect(inferGameTag("床一面がお金！！！【One Million Coins】")).toBe("One Million Coins");
    expect(inferGameTag("NIJIEN MEGA HUMUNGOUS MECCHA CHAMELEON (Shu POV)")).toBe(
      "めっちゃカメレオン"
    );
    expect(inferGameTag("【ワンワンバトル】負け犬♡ざ～こざ～こ")).toBe("ワンワンバトル");
    expect(inferGameTag("【ジャンプスケア・スケアジャンプ】【にじさんじ/佐伯イッテツ】")).toBe(
      "ジャンプスケア・スケアジャンプ"
    );
    expect(inferGameTag("【 #ぽちケロ 】ケロロ様方と大出動いたしますわ～！")).toBe(
      "ケロロ軍曹 ぽちっとケロロ"
    );
    expect(inferGameTag("【妹に運転教わる！？】教えるゲームのはずが")).toBe("妹に運転を教える");
  });

  it("classifies Age of Empires II, Moving Out, Project Winter, The Forest, The Escapists 2, Devour, Bird Roll 64, and PlateUp! safely", () => {
    expect(
      inferGameTag(`【Age of Empires II: DE】 Rai Galilei's: "I dont remember how to wololo..."`)
    ).toBe("Age of Empires II");
    expect(inferGameTag("【Moving Out 2】 LAST FIRST YEARS COLLAB!!")).toBe("Moving Out");
    expect(inferGameTag("【ProjectWinterコラボ】この中に二人、裏切り者がおる")).toBe(
      "Project Winter"
    );
    expect(inferGameTag("(The Forest) 여름의 시작을 하리선배와 함께...♥")).toBe("The Forest");
    expect(inferGameTag("【The Escapists 2】脱獄せよ！にじさんじ刑務所！！")).toBe(
      "The Escapists 2"
    );
    expect(inferGameTag("👻【Devour】 Scream Party with Hada Miyu Rai 【Horror Game】")).toBe(
      "Devour"
    );
    expect(inferGameTag("【Bird Roll 64 Demo】Bird Rolling Horror【NIJISANJI EN | Freodore】")).toBe(
      "Bird Roll 64"
    );
    expect(inferGameTag("【PLATE UP - TAG】the beauty and da be(a)st")).toBe("PlateUp!");
  });

  it("classifies インボギア/INVOKYR, MADTOWNβ, and 【誘拐事件】 while guarding generic kidnapping mentions", () => {
    expect(
      inferGameTag("【#たすかみ】1年振りでも緩い空気で殴り合うたすかみインボギア【鷹宮リオン/ましろ/風楽奏斗/倉持めると】")
    ).toBe("インボキア");
    expect(inferGameTag("【INVOKYR】4-player cursed dice survival")).toBe("インボキア");
    expect(
      inferGameTag("【MADTOWNβ】エクスにチェイスの仕方を教わる伊波【にじさんじ/伊波ライ/エクス・アルビオ】")
    ).toBe("GTA V");
    expect(inferGameTag("【誘拐事件】ビックリシーンまとめ")).toBe("誘拐事件");
    expect(inferGameTag("ニュースで見た誘拐事件について話す雑談")).toBeUndefined();
  });

  it("classifies TETRIS99, #pukey, CODENAMES ONLINE, and Tales of series safely", () => {
    expect(
      inferGameTag("【耐久】TETRIS99 平均順位10位以下にならないと配信終われま１０!!【レオス・ヴィンセント/にじさんじ】")
    ).toBe("テトリス");
    expect(
      inferGameTag("勝利し活き活きし過ぎなきいさま #vtuber #にじさんじ #綺沙良 #あやかき #pukey #飲酒配信")
    ).toBe("PUKEY GODDESS SHOT TRICK");
    expect(inferGameTag("【 CODENAMES ONLINE 】 協力連想ワード探し！")).toBe("CODENAMES");
    expect(inferGameTag("コードネームで遊ぼう")).toBe("CODENAMES");
    expect(
      inferGameTag("待望のリメイク発表に一瞬で感情が爆発するエリーラ #テイルズオブジアビス #nijisanji_en")
    ).toBe("テイルズ オブ");
    expect(inferGameTag("Tales of the Abyss blind playthrough")).toBe("テイルズ オブ");
    expect(inferGameTag("Tales of friendship and snacks")).toBeUndefined();
  });

  it("classifies PICO PARK, Voidling Bound, and DrainSim safely", () => {
    expect(
      inferGameTag("[SONIC PICO PARK COLLAB] The Most Stressful Collab Between By The Beat & Krisisis!")
    ).toBe("PICO PARK");
    expect(
      inferGameTag("トロールスイッチが入ってしまったケイリクスに振り回されるBY THE BEAT×Krisisisソニックピコパークコラボ")
    ).toBe("PICO PARK");
    expect(
      inferGameTag(`【Voidling Bound】 Rai Galilei's: "It mi, im the creatura" #1【NIJISANJI】`)
    ).toBe("Voidling Bound");
    expect(inferGameTag("【DrainSim】深夜に街の水を抜きまくる")).toBe("DrainSim");
  });

  it("classifies VCR GTA3, VCRGTA, 帰ってきた 魔界村, Propnight, and SPY PARTY safely", () => {
    expect(
      inferGameTag("【VCR GTA3】後半まとめ！！ぷてちのギャングストーリー【公式切り抜き/ラトナプティ】")
    ).toBe("GTA V");
    expect(
      inferGameTag("【 切り抜き 】VCRGTA 沢山の思い出ができたスト鯖GTAEND！【アルス・アルマル/にじさんじ】")
    ).toBe("GTA V");
    expect(
      inferGameTag("【帰ってきた 魔界村】帰ってきたよ！年越し魔界村ッ！！！【鈴原るる/にじさんじ】")
    ).toBe("魔界村");
    expect(
      inferGameTag("【Propnight】 Being hunted by these people 【NIJISANJI ID】")
    ).toBe("Propnight");
    expect(
      inferGameTag("Mysta x Alban 👀 |【SPY PARTY】|【NIJISANJI EN | Mysta Rias】")
    ).toBe("SpyParty");
  });

  it("classifies ぽこポケ, VCraftENchanted, Bakery Simulator, and unambiguous description cues safely", () => {
    expect(
      inferGameTag("回路解説のための準備がガチすぎる夢追翔【ぽこポケ/公式切り抜き/にじさんじ/夢追翔】")
    ).toBe("ポケモン");
    expect(inferGameTag("【VCraftENchanted】The torches incident")).toBe("Minecraft");
    expect(
      inferGameTag("チルいパン屋経営のはずが毎日大惨事を起こしてしまう七瀬すず菜【Bakery Simulator/七瀬すず菜/切り抜き】")
    ).toBe("Bakery Simulator");
    expect(
      inferGameTag("whatever we want (mahjong probably) 【NIJISANJI EN | Ren Zotto】", undefined, "live", {
        description: "Ren Zotto of NIJISANJI EN's ILUNA Ren Zotto plays Mahjong Soul 『Ren Zotto Music』",
      })
    ).toBe("雀魂");
    expect(
      inferGameTag("戌亥にライン越えの刺し方をされて配信を終わらせるアンジュ・カトリーナ #にじさんじ #切り抜き", undefined, "live", {
        description:
          "プレイ中のゲーム：#違う星のぼくら https://store-jp.nintendo.com/item/software/D70010000102087 #Minecraft",
      })
    ).toBe("違う星のぼくら");
    expect(
      inferGameTag("チャイカの愛してるが刺さらないアンジュ・カトリーナ #にじさんじ #切り抜き", undefined, "live", {
        description: "プレイ中のゲーム：#CursedCompanions https://store.steampowered.com/app/3265230/",
      })
    ).toBe("Cursed Companions");
    expect(
      inferGameTag("⧛ ホラゲー👻 ⧚ にじ３Dでホラゲーしてみる（後ろ姿！）〖 にじさんじ / イロハ 〗", undefined, "live", {
        description: "【Home Sweet Home】 初見です",
      })
    ).toBe("Home Sweet Home");
    expect(
      inferGameTag("🔇音量注意⚠️宇宙もお化けは怖い！/ 【 にじさんじ / イロハ 】 #shorts", undefined, "live", {
        description: "#にじさんじ #にじさんじ切り抜き #shorts #イロハ #にじさんじLOL #にじLOL",
      })
    ).toBe("League of Legends");
    // Generic boilerplate links or pasted origin-stream notes should NOT trigger game tags
    expect(
      inferGameTag("【雑談】Speaking English Practice w/Rai【長尾景/にじさんじ】", undefined, "collab", {
        description: "Last stream: https://youtube.com/live/example PEAK collaboration",
      })
    ).toBeUndefined();
    expect(
      inferGameTag("聖ファビュラス学園の校則とは #にじ甲2026 #にじさんじ #狂蘭メロコ", undefined, "live", {
        description: "元配信： 【DrainSim】Drain 深夜に街の水を抜きまくる",
      })
    ).toBeUndefined();
  });

  it("classifies World of Horror, gogh, Unrailed!, Escape Simulator, Golf With Your Friends, L4D2, Trine, Don't Starve Together, and other co-op/indie titles safely", () => {
    expect(
      inferGameTag(`【World of Horrors】 Rai Galilei's: "Until i pull out my weapon"【NIJISANJI】`)
    ).toBe("World of Horror");
    expect(
      inferGameTag(`【gogh: FWYA】 Rai Galilei's: "I draw thumbnel, n maybe somthin else"【NIJISANJI】`)
    ).toBe("gogh");
    expect(inferGameTag("[ Unrailed! Collab ] with NIJISANJI EN!")).toBe("Unrailed!");
    expect(
      inferGameTag("〖Escape Simulator 2〗『脱出ルームシミュレーター2』")
    ).toBe("Escape Simulator");
    expect(inferGameTag("【GOLF WITH FRIENDS】f*ck it we ball")).toBe("Golf With Your Friends");
    expect(inferGameTag("【爆弾解除 Keep Talking and Nobody Explodes】 頑張る!")).toBe(
      "Keep Talking and Nobody Explodes"
    );
    expect(inferGameTag("【🔴 LIVE 】 with Hana, Zea, Lorou - Left 4 Dead 2")).toBe(
      "Left 4 Dead 2"
    );
    expect(inferGameTag("【Trineコラボ】SF組でもファンタジーしたい")).toBe("Trine");
    expect(inferGameTag("【Neverending Nightmares】悪夢の正体に迫るのだ！！")).toBe(
      "Neverending Nightmares"
    );
    expect(inferGameTag("100% Orange Juice - Kolaborasi")).toBe("100% Orange Juice");
    expect(inferGameTag("Tower of Fantasyとかいうゲームを実況プレイ／幻塔")).toBe(
      "Tower of Fantasy"
    );
    expect(inferGameTag("【Don't Starve Together】 ft. Friends")).toBe("Don't Starve Together");
    expect(inferGameTag("【Biped】Solving Puzzle with @yuya_shin !")).toBe("Biped");
    expect(inferGameTag("【WATERPARK SIMULATOR】 splishin and a splashin 💦")).toBe(
      "Waterpark Simulator"
    );
    expect(inferGameTag("【PANICORE】TASUKETEEEEEEEEEE [Collab]")).toBe("PANICORE");
    expect(inferGameTag("【PUMMEL PARTY】TTT VS KRISIS, WE GOT THIS!")).toBe("Pummel Party");
    expect(inferGameTag("REN & MYSTA COLLAB 【UNRAVEL 2】")).toBe("Unravel Two");
    expect(inferGameTag("【FORTNITE】 Collab w/ Alban")).toBe("Fortnite");
    expect(inferGameTag("【Kemono Friends: Kingdom】Stream Highlights!")).toBe(
      "Kemono Friends: Kingdom"
    );
    expect(inferGameTag("【🔴 LIVE 】 ユヤｖｓナギ 【그림자복도/라이브】")).toBe("Shadow Corridor");
    // Negative guards for bracket-bounded rules
    expect(inferGameTag("Van Gogh museum art zatsu stream")).toBeUndefined();
    expect(inferGameTag("Exploring the shrine and doctrine lore")).toBeUndefined();
    expect(inferGameTag("Bipedal robot modeling stream")).toBeUndefined();
  });

  it("matches Loop 145 game titles, Steam URL fallback, and bracketed 爆弾解除 without false positives", () => {
    expect(inferGameTag("【にじなな開封】2027年最初の運試し！！！")).toBe(
      "NIJISANJI 7 Colors Card Game"
    );
    expect(inferGameTag("【マリオスポーツミックス】ヤシロ&ササキのレバガチャダイパン #56")).toBe(
      "マリオスポーツミックス"
    );
    expect(inferGameTag("【爆弾解除 】ししょーがいれば大体のコトは大丈夫！！")).toBe(
      "Keep Talking and Nobody Explodes"
    );
    expect(inferGameTag("雑談で爆弾解除の話をした")).toBeUndefined();
    expect(inferGameTag("Mage Arena ８人で魔法使いやる。")).toBe("Mage Arena");
    expect(inferGameTag("PHOGS! 協力プレイ")).toBe("PHOGS!");
    expect(
      inferGameTag("I'M BEING TAKEN AWAY I NEED AN ADULT.", undefined, "live", {
        description:
          "That's the thing, I am an adult. Game: https://store.steampowered.com/app/2593900/Chillas_Art_The_Kidnap/ #vtuber",
      })
    ).toBe("誘拐事件");
  });

  it("matches Loop 147 game titles and bulleted ・ゲーム description label without false positives", () => {
    expect(
      inferGameTag("【Rabbit & Steel】LF Week One Clears Need BIS【NIJISANJI EN | Victoria Brightshield】")
    ).toBe("Rabbit and Steel");
    expect(
      inferGameTag("【LOCKDOWN Protocol】THEY'RE STUCK IN THERE.. WITH.. ME!!【NIJISANJI EN】")
    ).toBe("LOCKDOWN Protocol");
    expect(
      inferGameTag("【コラボ】お仕事人狼で先輩達に踏みしめられる大地【塚原大地 / にじさんじ】", undefined, "collab", {
        description: "・ゲーム : LOCKDOWN Protocol 社築先輩 : @YashiroKizuku",
      })
    ).toBe("LOCKDOWN Protocol");
    expect(inferGameTag("【NIJISANJI ID】Trust me not (Deceit)")).toBe("Deceit");
    expect(inferGameTag("〖 凶寓 〗まどちゃとホラゲオフコラボ！")).toBe("凶寓");
    expect(inferGameTag("【The Quarry - PT.3】SUMMER CAMP GONE WRONG WITH KUNAI")).toBe(
      "The Quarry"
    );
    expect(inferGameTag("【Human Fall Flat】ふにゃ×ふにゃ×ふにゃ")).toBe("Human: Fall Flat");
    expect(inferGameTag("the past within w/@EnnaAlouette")).toBe("The Past Within");
    expect(inferGameTag("【チックタック】綺沙良ちゃんとコラボ！")).toBe(
      "Tick Tock: A Tale for Two"
    );
    expect(inferGameTag("✂️ 【사고물건 : 事故物件】with 수하")).toBe("事故物件");
    expect(inferGameTag("実家の事故物件について語る雑談")).toBeUndefined();
    expect(inferGameTag("〖はーとふる彼氏 NIJISANJI KR 吹き替え〗#1")).toBe("はーとふる彼氏");
    expect(inferGameTag("【🔴 LIVE 】 DJ Yuya & Taka『ID』 【NIJISANJI KR】【DJmax】")).toBe(
      "DJMAX"
    );
    expect(inferGameTag("(FOOTSIES) 3-GU MAIN KAKI【NIJISANJI ID】")).toBe("FOOTSIES");
  });

  it("matches Loop 150 game titles and safe description metadata cues without false positives", () => {
    expect(
      inferGameTag("初恋と学園ラブコメと咎人と【にじさんじ /伏見ガク/ネタバレあり】", undefined, "collab", {
        description:
          "プレイしたゲーム ToHeart ゲームURL https://store.steampowered.com/app/3380520/ToHeart/?l=japanese",
      })
    ).toBe("ToHeart");
    expect(
      inferGameTag("宣告、あるいはテスト配信", undefined, "live", {
        description:
          "今回利用させていただいたゲームはこちら 「I'm on Observation Duty」：https://store.steampowered.com/app/1046820/Im_on_Observation_Duty/?l=japanese",
      })
    ).toBe("I'm on Observation Duty");
    expect(
      inferGameTag("攻略するまで帰らない！【#ドキサバきらモインゴ】", undefined, "collab", {
        description: "遊んだゲーム 【ドキドキサバイバル 海辺のsecret】PS2",
      })
    ).toBe("ドキドキサバイバル");
    expect(inferGameTag("【Nintendo Switch Resort】偽物はどっち？ 【にじさんじ/鈴原るる】")).toBe(
      "Nintendo Switch Sports"
    );
    expect(
      inferGameTag("激熱Coolラーメン #shorts #にじさんじ", undefined, "live", {
        description:
          "====================== Japanese Ramen Simulator https://store.steampowered.com/app/4968640/Japanese_Ramen_Simulator/ ======================",
      })
    ).toBe("Japanese Ramen Simulator");
    expect(
      inferGameTag("味玉に何もかもを破壊される加賀美ハヤト", undefined, "live", {
        description: "#japaneseramensimulator #加賀美ハヤト #にじさんじ",
      })
    ).toBe("Japanese Ramen Simulator");
    expect(
      inferGameTag("【 サンタさんの1日 】one day vlog【魔使マオ/にじさんじ】", undefined, "live", {
        description:
          "୨୧┈┈┈┈┈┈┈┈┈୨୧ Santa Simulator : Christmas Factory https://store.steampowered.com/app/4193510/Santa_Simulator_Christmas_Factory/ ୨୧┈┈┈┈┈┈┈┈┈୨୧",
      })
    ).toBe("Santa Simulator");
    expect(
      inferGameTag("深夜のコンビニバイトで暴言と悲鳴が止まらないエリート令嬢の『夜勤事件』まとめ")
    ).toBe("夜勤事件");
    expect(
      inferGameTag("マジの夜勤事件 2026年末 ～みんなの夜勤エピソードを偲ぶ～【にじさんじ/ジョー・力一】")
    ).toBeUndefined();
    expect(
      inferGameTag("10分で分かる梢桃音【にじさんじ / 公式】", undefined, "anniversary", {
        description:
          "＝＝＝ ドキドキAI尋問ゲーム完全版 https://store.steampowered.com/app/2844700/AI/ ＝＝＝＝＝ 『つぐのひ』 https://store.steampowered.com/app/1322300/_/ ＝＝＝",
      })
    ).toBeUndefined();
  });

  it("matches Loop 152 new game titles (1/8192, ウラヤマ, Rust) and safe single Steam URL / pointer fallbacks", () => {
    expect(inferGameTag("【1/8192】あけおめ運試しチャンネル【酒寄颯馬/にじさんじ】")).toBe("1/8192");
    expect(
      inferGameTag("【1/8192】開運できなかったらガチASMR！今年は3時間縛り！！in2027【魁星/にじさんじ】")
    ).toBe("1/8192");
    expect(inferGameTag("【ポケモン】色違い確率1/8192厳選耐久")).toBe("ポケモン");
    expect(
      inferGameTag("ホラーゲームでパラダイス #shorts 【 伊波ライ / にじさんじ 】", undefined, "live", {
        description: "Movie : 細ゆづ 様 ウラヤマ☟ https://store.steampowered.com/app/2939550/_/",
      })
    ).toBe("ウラヤマ");
    expect(
      inferGameTag("【 雑談 】 こんばんは。両足筋肉痛です【 蝸堂みかる / にじさんじ 】", undefined, "live", {
        description: "やるかも↓ sobosuba https://store.steampowered.com/app/1946560/sobosuba/",
      })
    ).toBeUndefined();
    expect(inferGameTag("【切り抜き動画】にじらす でヒーローとヘリ討伐【にじさんじ/桜凛月】")).toBe("Rust");
    expect(inferGameTag("shake off the rust in ranked")).toBeUndefined();
    expect(
      inferGameTag("閉店後にまかないを食べてたら #shorts【鈴木勝/にじさんじ】", undefined, "live", {
        description: "https://store.steampowered.com/app/4968640/",
      })
    ).toBe("Japanese Ramen Simulator");
    expect(
      inferGameTag("運転より大事なことがある兄 #shorts【鈴木勝/にじさんじ】", undefined, "live", {
        description: "https://store.steampowered.com/app/3948460/_/?l=japanese",
      })
    ).toBe("妹に運転を教える");
    expect(
      inferGameTag("【雑談】また今度遊ぶかも枠", undefined, "live", {
        description: "やるかも↓ https://store.steampowered.com/app/4968640/",
      })
    ).toBeUndefined();
  });

  it("matches Loop 169 game titles (Castle Crashers, The Watchers, Super Animal Royale, HORSE MAGNIFIER) safely", () => {
    expect(inferGameTag("【Castle Crashers】4人で姫を救え！")).toBe("Castle Crashers");
    expect(
      inferGameTag("(CloverMcOver Collab) TEMAN-TEMAN REBUTAN PUTRI RADJA!!", undefined, "collab", {
        description: "This afternoon, we will play Castle Crasher #NIJISANJI_ID #CastleCrasher",
      })
    ).toBe("Castle Crashers");
    expect(
      inferGameTag("【The Watchers】悪のカルト教団に乗り込むのだ！！【夢月ロア/ベルモンド・バンデラス】")
    ).toBe("The Watchers");
    expect(inferGameTag("The watchers in the night sky")).toBeUndefined();
    expect(inferGameTag("【SUPER ANIMAL ROYALE】With TTT!")).toBe("Super Animal Royale");
    expect(inferGameTag("IS THIS A HORSE? [HORSE MAGNIFIER]【NIJISANJI EN | Doppio Dropscythe】")).toBe(
      "HORSE MAGNIFIER"
    );
  });

  it("returns undefined for unmatched text", () => {
    expect(inferGameTag("雑談しながらお茶を飲む枠")).toBeUndefined();
  });
});

describe("inferStreamType", () => {
  it("classifies music streams including dance covers and original songs", () => {
    expect(inferStreamType("深夜の歌枠", 1)).toBe("music");
    expect(inferStreamType("Original Cover MV", 3)).toBe("music");
    expect(inferStreamType("【3DMV】デュエット cover", 2)).toBe("music");
    expect(inferStreamType("【踊ってみた】Snow halation #shorts", 1)).toBe("music");
    expect(inferStreamType("#人ってただの筒じゃないですか 踊ってみました！#人筒ダンス", 1)).toBe(
      "music"
    );
    expect(inferStreamType("初めての曲を歌ってみました！", 1)).toBe("music");
    expect(inferStreamType("【オリジナル曲】君を笑顔へ", 1)).toBe("music");
    expect(inferStreamType("にじさんじ歌リレー2026", 4)).toBe("music");
    expect(inferStreamType("アカペラで歌ってみた", 1)).toBe("music");
    expect(
      inferStreamType("【演奏動画】チェロでクリスマスソングに挑戦！", 1)
    ).toBe("music");
    expect(
      inferStreamType("【ミニライブ】一夜限りのアコースティックバンド演奏", 6)
    ).toBe("music");
    expect(inferStreamType("ピアノ初見耳コピ with me #3", 1)).toBe("music");
    expect(inferStreamType("【#歌みた】ヴァンパイア #shorts", 1)).toBe("music");
    expect(inferStreamType("「Our Way」 Solo Ver. (Enna Alouette)", 2)).toBe("music");
    expect(inferStreamType("ROCKSTAR/ロックスター Ado ver. Scarle Yonaguni", 1)).toBe("music");
    expect(inferStreamType("Our Way!! EN全体曲出たうお！！！", 1)).toBe("music");
  });

  it("avoids music false positives on substrings like CROSSING or discover", () => {
    expect(inferStreamType("【ANIMAL CROSSING】 who's surprised", 1)).toBe("live");
    expect(inferStreamType("Let's discover the secret dungeon", 2)).toBe("collab");
    expect(inferStreamType("【雑談】クリスマスにお正月に歌みたに", 1)).toBe("live");
    expect(inferStreamType("【Minecraft】Java Steam ver.", 1)).toBe("live");
    expect(inferStreamType("ホラゲ体験版 Demo Ver. 1.2", 1)).toBe("live");
  });

  it("classifies anniversary streams while avoiding 3Dio ASMR mic false positives", () => {
    expect(inferStreamType("誕生日3Dライブ", 4)).toBe("anniversary");
    expect(inferStreamType("5周年 記念配信", 1)).toBe("anniversary");
    expect(inferStreamType("【にじ3D】新年雑談", 1)).toBe("anniversary");
    expect(inferStreamType("【ASMR┆3Dio】耳かき癒やし配信", 1)).toBe("live");
    expect(inferStreamType("【ASMR 黒3dio】甘やかし編", 1)).toBe("live");
    expect(inferStreamType("【競馬同時視聴】2026年 有馬記念", 1)).toBe("live");
    expect(inferStreamType("【有馬記念】競馬キッズコラボ", 3)).toBe("collab");
    expect(inferStreamType("俺得記念日を考案する雑談", 1)).toBe("live");
  });

  it("classifies event streams while avoiding drinking-toast and horse-race false positives", () => {
    expect(inferStreamType("にじさんじ甲子園 本戦", 2)).toBe("event");
    expect(inferStreamType("カスタム大会", 1)).toBe("event");
    expect(inferStreamType("【#にじさんじ麻雀杯2026】予選", 1)).toBe("event");
    expect(inferStreamType("【競馬同時視聴】2026年 朝日杯FS", 1)).toBe("live");
    expect(inferStreamType("月見で一杯花見で一杯", 1)).toBe("live");
    expect(inferStreamType("クリスマスの乾杯対決", 1)).toBe("live");
    expect(inferStreamType("一杯飲み終わるまでほろ酔いトーク #いっ杯晩酌", 2)).toBe("collab");
  });

  it("classifies collab when participantCount >= 2", () => {
    expect(inferStreamType("雑談コラボ", 2)).toBe("collab");
  });

  it("respects valid fallback when title and count do not override", () => {
    expect(inferStreamType("まったり配信", 1, "music")).toBe("music");
    expect(inferStreamType("まったり配信", 1, "anniversary")).toBe("anniversary");
    expect(inferStreamType("まったり配信", 1, "event")).toBe("event");
    expect(inferStreamType("まったり配信", 1, "collab")).toBe("collab");
  });

  it("defaults to live otherwise", () => {
    expect(inferStreamType("ただの雑談", 1)).toBe("live");
    expect(inferStreamType("ただの雑談", 1, "live")).toBe("live");
    expect(inferStreamType("ただの雑談", 1, "unknown")).toBe("live");
  });
});

describe("inferMediaFormat", () => {
  it("respects explicit mediaFormat first", () => {
    expect(inferMediaFormat({ mediaFormat: "video", title: "#shorts" })).toBe("video");
    expect(inferMediaFormat({ mediaFormat: "short", title: "雑談枠" })).toBe("short");
    expect(inferMediaFormat({ mediaFormat: "stream", url: "https://www.youtube.com/shorts/abc" })).toBe("stream");
  });

  it("detects shorts from url or title tags", () => {
    expect(inferMediaFormat({ url: "https://www.youtube.com/shorts/xyz123" })).toBe("short");
    expect(inferMediaFormat({ title: "踊ってみた #shorts" })).toBe("short");
    expect(inferMediaFormat({ title: "自己紹介 #ショート" })).toBe("short");
    expect(inferMediaFormat({ title: "Clip from YouTube Shorts" })).toBe("short");
  });

  it("detects regular video uploads while keeping live frames as stream", () => {
    expect(inferMediaFormat({ title: "【歌ってみた】群青 / Cover" })).toBe("video");
    expect(inferMediaFormat({ title: "【オリジナル曲】夜明け MV" })).toBe("video");
    expect(inferMediaFormat({ title: "【演奏してみた】ピアノアレンジ" })).toBe("video");
    expect(inferMediaFormat({ title: "【歌枠】深夜の弾き語り live" })).toBe("stream");
    expect(inferMediaFormat({ title: "【雑談枠】告知あり" })).toBe("stream");
    expect(inferMediaFormat({ title: "APEX ランクマ配信" })).toBe("stream");
  });

  it("preserves short > video > stream priority and rescues #shorts when merging formats", () => {
    expect(
      resolveMergedMediaFormat({
        primary: "stream",
        secondary: "video",
        title: "【歌ってみた】群青 / Cover",
      })
    ).toBe("video");
    expect(
      resolveMergedMediaFormat({
        primary: "stream",
        secondary: "short",
        title: "切り抜きクリップ",
      })
    ).toBe("short");
    expect(
      resolveMergedMediaFormat({
        primary: "stream",
        title: "【#VCRSTORY】危険な状態の叢雲カゲツ #にじさんじ #叶 #shorts",
      })
    ).toBe("short");
    expect(
      resolveMergedMediaFormat({
        primary: "video",
        secondary: "stream",
        title: "Original Song MV",
      })
    ).toBe("video");
    expect(
      resolveMergedMediaFormat({
        primary: "stream",
        title: "【雑談】今夜の振り返り",
      })
    ).toBe("stream");
    expect(
      resolveMergedMediaFormat({
        title: "【歌ってみた】カバー動画",
      })
    ).toBe("video");
  });
});

describe("mergeStreamsBalanced", () => {
  it("preserves videos and shorts for livers even when streams outnumber maxTotal", () => {
    const base = {
      description: "",
      participantIds: ["kanae"],
      status: "archive" as const,
      streamType: "live" as const,
      isMembersOnly: false as const,
      addedVia: "auto_sync" as const,
    };

    const manyStreams = Array.from({ length: 12 }, (_, i) => ({
      ...base,
      id: `s-${i}`,
      youtubeVideoId: `streamid0${String(i).padStart(2, "0")}`,
      title: `Stream ${i}`,
      hostLiverId: "kanae",
      mediaFormat: "stream" as const,
      publishedAt: new Date(Date.UTC(2026, 11, 20 - i)).toISOString(),
    }));

    const olderVideo = {
      ...base,
      id: "v-old",
      youtubeVideoId: "videoid0001",
      title: "Cover MV",
      hostLiverId: "kuzuha",
      mediaFormat: "video" as const,
      publishedAt: "2026-01-01T00:00:00.000Z",
    };

    const olderShort = {
      ...base,
      id: "sh-old",
      youtubeVideoId: "shortid0001",
      title: "Dance #shorts",
      hostLiverId: "kuzuha",
      mediaFormat: "short" as const,
      publishedAt: "2025-12-01T00:00:00.000Z",
    };

    const merged = mergeStreamsBalanced([...manyStreams, olderVideo, olderShort], 6, 2);
    expect(merged).toHaveLength(6);
    expect(merged.some((s) => s.youtubeVideoId === "videoid0001")).toBe(true);
    expect(merged.some((s) => s.youtubeVideoId === "shortid0001")).toBe(true);
    // Sorted newest first
    expect(merged[0].publishedAt >= merged[merged.length - 1].publishedAt).toBe(true);
  });
});

describe("amya, riri-senpai, riri-to, and ono-san collaborator extraction", () => {
  const dataset = loadMasterDataset(dataDir);

  it("extracts あみゃ, リリ先輩, リリと踊ったよ, and おのさんも while guarding リリぴ credits", () => {
    const amyaClip = extractCollaborators(
      {
        title: "シェアハウスでも泣かないあみゃ🎐👻【手描き切り抜き】 #vtuber #にじさんじ #切り抜き #shorts",
        description: "",
        hostLiverId: "yuika-shiina",
      },
      dataset.livers
    );
    expect(amyaClip.participantIds.sort()).toEqual(["kokoro-amamiya", "yuika-shiina"]);

    const ririSenpai = extractCollaborators(
      {
        title: "【コラボ】リリ先輩と楽しいゲーム配信【ぷりん・らら・もーど】",
        description: "",
        hostLiverId: "purin-lala-mode",
      },
      dataset.livers
    );
    expect(ririSenpai.participantIds.sort()).toEqual(["purin-lala-mode", "yuhi-riri"]);

    const ririToDance = extractCollaborators(
      {
        title: "プロポーズ/なとり リリと踊ったよ💐🎶【家長むぎ/にじさんじ】 #vtuber #踊ってみた",
        description: "",
        hostLiverId: "mugi-ienaga",
      },
      dataset.livers
    );
    expect(ririToDance.participantIds.sort()).toEqual(["mugi-ienaga", "yuhi-riri"]);

    const riripiCreditGuard = extractCollaborators(
      {
        title: "【MV】ちゅいんくる・ぷりんせす／星川サラ【オリジナル曲】",
        description: "MV：studio Lit. Story＆Supervisor：リリぴ〈studio Lit.〉",
        hostLiverId: "sara-hoshikawa",
      },
      dataset.livers
    );
    expect(riripiCreditGuard.participantIds).toEqual(["sara-hoshikawa"]);

    const onoSanClip = extractCollaborators(
      {
        title: "おのさんもおののいているか #にじさんじ #shorts",
        description: "にじさんじ所属、Y4T4の小々波いるかです",
        hostLiverId: "iruka-kokonami",
      },
      dataset.livers
    );
    expect(onoSanClip.participantIds.sort()).toEqual(["iruka-kokonami", "onotora"]);
  });
});

describe("pre-MV premiere gaming streamType and A Short Hike / A Little to the Left / 日本事故物件監視協会 / Lリーグ gameTag", () => {
  it("classifies pre-MV premiere gaming streams as live and tags Gartic Phone while keeping actual MV uploads as music", () => {
    const preMvTitle =
      "let's play gartic phone before our group song mv premiere yay i hope you're excited as well im vibin";
    const preMvType = inferStreamType(preMvTitle, 1);
    expect(preMvType).toBe("live");
    expect(inferGameTag(preMvTitle, undefined, preMvType)).toBe("Gartic Phone");

    expect(inferStreamType("Our Way / Official MV", 1)).toBe("music");
    expect(inferStreamType("【オリジナル曲】夜明け MV", 1)).toBe("music");
  });

  it("infers 日本事故物件監視協会 from opening '<game>より' description, plus A Short Hike, A Little to the Left, and にじさんじLリーグ", () => {
    expect(
      inferGameTag(
        "【絶叫注意】 ホラゲーにキレ散らかすアイドルがコチラ 【皇れお / にじさんじ】#shorts #にじさんじ",
        undefined,
        "live",
        { description: "日本事故物件監視協会3より 編集 : 皇れお 様" }
      )
    ).toBe("日本事故物件監視協会");

    expect(inferGameTag("【A Short Hike】鳥の少女と忘れられないひと夏の冒険へ")).toBe(
      "A Short Hike"
    );
    expect(inferGameTag("【A Little to the Left】お片付けパズル")).toBe("A Little to the Left");
    expect(inferGameTag("【#にじさんじLリーグ | 本番】楽しむ！")).toBe("雀魂");
  });
});

describe("distinctive hiragana nicknames なちゅめ and えるえる", () => {
  const dataset = loadMasterDataset(dataDir);

  it("extracts なちゅめ and えるえる even when followed by Japanese particles", () => {
    const nachume = extractCollaborators(
      {
        title: "まななつ7周年 - なちゅめからの挑戦状",
        description: "",
        hostLiverId: "mashiro-meme",
      },
      dataset.livers
    );
    expect(nachume.participantIds.sort()).toEqual(["mashiro-meme", "natsume-kurusu"]);

    const erueru = extractCollaborators(
      {
        title: "プロポーズ/なとり えるえるといっしょ🎶 #vtuber #踊ってみた",
        description: "",
        hostLiverId: "mugi-ienaga",
      },
      dataset.livers
    );
    expect(erueru.participantIds.sort()).toEqual(["eru", "mugi-ienaga"]);

    const erueru2 = extractCollaborators(
      {
        title: "ころしちゃった! えるえるといっしょ🎶 【にじさんじ/家長むぎ】 # #vtuber #踊ってみた",
        description: "",
        hostLiverId: "mugi-ienaga",
      },
      dataset.livers
    );
    expect(erueru2.participantIds.sort()).toEqual(["eru", "mugi-ienaga"]);
  });
});

describe("subgroup collab rules for にじさんじバスターズ, Krisisis, and NØVA plays", () => {
  const dataset = loadMasterDataset(dataDir);

  it("extracts fixed subgroup collabs while guarding footer/similar-word false positives", () => {
    const busters = extractCollaborators(
      {
        title: "【にじさんじバスターズ】NGワードを言わずに生き残れ【剣持視点】",
        description: "にじさんじバスターズくん エッセイが出ました",
        hostLiverId: "kenmochi-toya",
      },
      dataset.livers
    );
    expect(busters.participantIds.sort()).toEqual([
      "ange-katrina",
      "chaika-hanabatake",
      "furen-e-lustario",
      "kenmochi-toya",
      "nes-sakaki",
      "rito-usami",
      "saku-sasaki",
      "sango-suo",
    ]);

    // Description-only "にじさんじバスターズくん" in a solo stream must NOT trigger the subgroup rule
    const bustersDescOnlyGuarded = extractCollaborators(
      {
        title: "【雑談】年末振り返り【剣持刀也】",
        description: "にじさんじバスターズくん エッセイが出ました",
        hostLiverId: "kenmochi-toya",
      },
      dataset.livers
    );
    expect(bustersDescOnlyGuarded.participantIds).toEqual(["kenmochi-toya"]);

    const campKrisisis = extractCollaborators(
      {
        title: "camp krisisis",
        description: "",
        hostLiverId: "claude-clawmark",
      },
      dataset.livers
    );
    expect(campKrisisis.participantIds.sort()).toEqual([
      "claude-clawmark",
      "vantacrow-bringer",
      "vezalius-bandage",
      "yu-q-wilson",
    ]);

    // "Krisis" (3-member unit) must NOT trigger "Krisisis" (4-member subgroup)
    const merryKrisisGuarded = extractCollaborators(
      {
        title: "【Wuthering Waves】Merry Krisis Lily【NIJISANJI EN | Vezalius Bandage】",
        description: "",
        hostLiverId: "vezalius-bandage",
      },
      dataset.livers
    );
    expect(merryKrisisGuarded.participantIds).toEqual(["vezalius-bandage"]);

    const novaPlays = extractCollaborators(
      {
        title: "【Shu Yamino POV】 NØVA plays The Legend of Zelda Four Swords!",
        description: "",
        hostLiverId: "shu-yamino",
      },
      dataset.livers
    );
    expect(novaPlays.participantIds.sort()).toEqual([
      "luca-kaneshiro",
      "ren-zotto",
      "shu-yamino",
      "sonny-brisko",
    ]);

    // Unrelated "NØVA DANCED" short keeps its explicit description cast without adding extra subgroup members
    const novaDancedGuarded = extractCollaborators(
      {
        title: "【】#テキトーリョク/葛葉 ✨NØVA DANCED ✨ #shorts #nijisanji",
        description: "Luca Kaneshiro\nShu Yamino\nVox Akuma",
        hostLiverId: "luca-kaneshiro",
      },
      dataset.livers
    );
    expect(novaDancedGuarded.participantIds.sort()).toEqual([
      "luca-kaneshiro",
      "shu-yamino",
      "vox-akuma",
    ]);
  });

  it("guards solo-talk senior praise, analogy, and recommendation shorts while preserving explicit collabs and るべ alias", () => {
    const purinSolo = extractCollaborators(
      {
        title: "【ドカメロ】ぷりんが思うリリ先輩のすっきゃねんななとこ🍮💌#にじさんじ #切り抜き #ぷりんららもーど",
        description: "#にじさんじ #新人ライバー #ぷりんららもーど切り抜き",
        hostLiverId: "purin-lala-mode",
      },
      dataset.livers
    );
    expect(purinSolo.participantIds).toEqual(["purin-lala-mode"]);

    const rayonSolo = extractCollaborators(
      {
        title: "ゲームで出てくるキャラを九里詠太に例えて遊んでたら...?",
        description: "「制作者：nijinonumazoko」・【にじさんじ切り抜き】",
        hostLiverId: "rayon",
      },
      dataset.livers
    );
    expect(rayonSolo.participantIds).toEqual(["rayon"]);

    const kandaSolo = extractCollaborators(
      {
        title: "有名シェフの言うことに間違いはない！五木左京オススメのマックカスタマイズとは！【 にじさんじ / 切り抜き 】 #shorts",
        description: "ミシュランで星を獲得してるシェフの言うことに間違いはない",
        hostLiverId: "shoichi-kanda",
      },
      dataset.livers
    );
    expect(kandaSolo.participantIds).toEqual(["shoichi-kanda"]);

    const explicitCollabAboutThink = extractCollaborators(
      {
        title: "【コラボ】男虎が思う同期のサウナ現象について【#にじさんじ / #塚原大地 】#shorts",
        description: "",
        hostLiverId: "daichi-tsukahara",
      },
      dataset.livers
    );
    expect(explicitCollabAboutThink.participantIds.sort()).toEqual([
      "daichi-tsukahara",
      "onotora",
    ]);

    const rubeCollab = extractCollaborators(
      {
        title: "【APEX】深夜ゲーム部【不破湊/るべ/カゲツ/にじさんじ】",
        description: "",
        hostLiverId: "minato-fuwa",
      },
      dataset.livers
    );
    expect(rubeCollab.participantIds.sort()).toEqual([
      "kagetsu-murakumo",
      "minato-fuwa",
      "sho-hoshirube",
    ]);
  });

  it("strips EN genmate/unitmate link footers while keeping genuine header collabs and infers 経験値トラップ as Minecraft", () => {
    const ryomaCollabWithFooter = extractCollaborators(
      {
        title: "Chopcon takes on PUBG. WINNER WINNER CHICKEN DINNER TIME | [PUBG: BATTLEGROUNDS]",
        description:
          "Chopcon PUBG with @Seible_nijisanji @ClaudeClawmark\n" +
          "【Denauth - Follow my genmates!】\n" +
          "・Klara Charmwood: https://twitter.com/KlaraCharmwood / https://www.youtube.com/@KlaraCharmwood\n" +
          "▪────── ⚔ ──────▪",
        hostLiverId: "ryoma-barrenwort",
      },
      dataset.livers
    );
    expect(ryomaCollabWithFooter.participantIds.sort()).toEqual([
      "claude-clawmark",
      "ryoma-barrenwort",
      "seible",
    ]);

    const kunaiSoloWithFooter = extractCollaborators(
      {
        title: "【TOTK p4】 Legend of zelda and chill :3 【NIJISANJI EN | Kunai Nakasato】",
        description:
          "TTT Genmates\n" +
          "Victoria Brightshield (ヴィクトリア ブライトシールド)\n" +
          "Twitter: https://twitter.com/VBrightshield\n" +
          "YouTube: https://www.youtube.com/@VictoriaBrightshield\n" +
          "Claude Clawmark (クロード クローマーク)\n" +
          "Twitter: https://twitter.com/ClaudeClawmark\n" +
          "YouTube: https://www.youtube.com/@ClaudeClawmark\n" +
          "NIJISANJI Official Website https://www.nijisanji.jp/en",
        hostLiverId: "kunai-nakasato",
      },
      dataset.livers
    );
    expect(kunaiSoloWithFooter.participantIds).toEqual(["kunai-nakasato"]);

    const zealSoloWithFooter = extractCollaborators(
      {
        title: "【Persona 5】 Heist (9) 【NIJISANJI EN | Zeal Ginjoka】",
        description:
          "『BY THE BEAT』\n" +
          "🍸 Zeal Ginjoka (ジール・ギンジョウカ) 🐍\nhttps://x.com/ZealGinjoka/\nhttps://youtube.com/@ZealGinjoka\n" +
          "💿 Freodore (フリオドール) 📌\nhttps://x.com/freo_2434/\nhttps://youtube.com/@Freodore_nijisanji\n" +
          "💎 Seible (セイブル) 👔\nhttps://x.com/Seible_2434/\nhttps://youtube.com/@Seible_nijisanji\n" +
          "🎫 Kaelix Debonair (ケイリクス・デボネア) 🕶\nhttps://x.com/KaelixDebonair/\nhttps://youtube.com/@KaelixDebonair\n" +
          "⁘♪ ━━ · ⁘ · ━━ ♪⁘",
        hostLiverId: "zeal-ginjoka",
      },
      dataset.livers
    );
    expect(zealSoloWithFooter.participantIds).toEqual(["zeal-ginjoka"]);

    expect(inferGameTag("石神のぞみ様に経験値トラップまで案内してもらう鏑木ろこ")).toBe("Minecraft");
    expect(
      inferGameTag("【#ロゼアン】アンジュ先輩とアソビ大会51！！🌹⚖️ COLLAB WITH ANGE-SENPAI")
    ).toBe("世界のアソビ大全51");
    expect(
      inferGameTag("【It Takes Two】#01 一緒にやれば何倍も楽しめるる！？でびるるコラボッッ！！！")
    ).toBe("It Takes Two");
    expect(
      inferGameTag("【 事故物件鑑定士試験 】新年の抱負！何らかの資格をとりたい！ということで【にじさんじ/える】")
    ).toBe("事故物件鑑定士試験");
    expect(
      inferGameTag("【人生ゲーム for Nintendo Switch】パーフェクト人生設計をご覧あれ！！【来栖夏芽/にじさんじ】")
    ).toBe("人生ゲーム");
    expect(
      inferGameTag(
        "ナギのヤバい発言で当たられる方の気持ちに気づくアンジュ・カトリーナ #にじさんじ #切り抜き",
        null,
        "collab",
        {
          description:
            "プレイ中のゲーム：#infliction https://store.steampowered.com/app/4704690/_/?l=japanese",
        }
      )
    ).toBe("Infliction");
    expect(
      inferGameTag("【めっちゃカメレオン】自分を描いて溶け込め！【にじさんじ】")
    ).toBe("めっちゃカメレオン");
    expect(
      inferGameTag("【キーボードパズル】大混乱！？？キーボードパズルでプロフィールを打ったら酷い有様に...")
    ).toBe("キーボードパズル");
    expect(
      inferGameTag("【マリオメーカ２】四人でマリメ【にじさんじ/夢月ロア/三枝明那/アルス・アルマル/葉加瀬冬雪】")
    ).toBe("スーパーマリオメーカー2");
    expect(
      inferGameTag(
        "怖くてかわいい飲みバトル※ネタバレあり #お願いします #shorts #にじさんじ #配信来た民",
        null,
        "live",
        {
          description:
            "ファムちゃーん！！ ＝＝＝ PUKEY GODDESS SHOT TRICK https://alliance-arts.co.jp/products/pukey-goddess-shot-trick/ ＝＝＝",
        }
      )
    ).toBe("PUKEY GODDESS SHOT TRICK");
  });
});
