import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const jiti = createJiti(import.meta.url);

const conjugationMod = await jiti.import(path.join(rootDir, 'src/utils/conjugation.ts'));
const {
  VERBS_LIST,
  CONJUGATION_FORMS,
  conjugateVerb,
  getUnlockedConjugationForms,
  generateConjugationDistractors,
  generateConjugationQuestions,
  isNaturalConjugationPair,
} = conjugationMod;

let passed = 0;
function checkVerb(verb, form, expectedJp, expectedFu) {
  const res = conjugateVerb(verb, form);
  assert.equal(
    res.japanese,
    expectedJp,
    `[${verb.japanese} -> ${form}] japanese expected ${expectedJp}, got ${res.japanese}`,
  );
  assert.equal(
    res.furigana,
    expectedFu,
    `[${verb.japanese} -> ${form}] furigana expected ${expectedFu}, got ${res.furigana}`,
  );
  assert.ok(res.explanation.length > 0, 'Expected Indonesian rule explanation');
  passed++;
}

// 1. Group 1 standard endings across all 10 forms
const kaimasu = { japanese: '買います', furigana: 'かいます', group: 1 };
checkVerb(kaimasu, 'te', '買って', 'かって');
checkVerb(kaimasu, 'nai', '買わない', 'かわない');
checkVerb(kaimasu, 'ta', '買った', 'かった');
checkVerb(kaimasu, 'jisho', '買う', 'かう');
checkVerb(kaimasu, 'potential', '買える', 'かえる');
checkVerb(kaimasu, 'volitional', '買おう', 'かおう');
checkVerb(kaimasu, 'imperative', '買え', 'かえ');
checkVerb(kaimasu, 'conditional', '買えば', 'かえば');
checkVerb(kaimasu, 'passive', '買われる', 'かわれる');
checkVerb(kaimasu, 'causative', '買わせる', 'かわせる');

const machimasu = { japanese: '待ちます', furigana: 'まちます', group: 1 };
checkVerb(machimasu, 'te', '待って', 'まって');
checkVerb(machimasu, 'ta', '待った', 'まった');
checkVerb(machimasu, 'nai', '待たない', 'またない');

const kaerimasu = { japanese: '帰ります', furigana: 'かえります', group: 1 };
checkVerb(kaerimasu, 'te', '帰って', 'かえって');
checkVerb(kaerimasu, 'ta', '帰った', 'かえった');
checkVerb(kaerimasu, 'potential', '帰れる', 'かえれる');

const nomimasu = { japanese: '飲みます', furigana: 'のみます', group: 1 };
checkVerb(nomimasu, 'te', '飲んで', 'のんで');
checkVerb(nomimasu, 'ta', '飲んだ', 'のんだ');
checkVerb(nomimasu, 'nai', '飲まない', 'のまない');
checkVerb(nomimasu, 'volitional', '飲もう', 'のもう');

const asobimasu = { japanese: '遊びます', furigana: 'あそびます', group: 1 };
checkVerb(asobimasu, 'te', '遊んで', 'あそんで');
checkVerb(asobimasu, 'ta', '遊んだ', 'あそんだ');

const shinimasu = { japanese: '死にます', furigana: 'しにます', group: 1 };
checkVerb(shinimasu, 'te', '死んで', 'しんで');
checkVerb(shinimasu, 'ta', '死んだ', 'しんだ');
checkVerb(shinimasu, 'jisho', '死ぬ', 'しぬ');

const kakimasu = { japanese: '書きます', furigana: 'かきます', group: 1 };
checkVerb(kakimasu, 'te', '書いて', 'かいて');
checkVerb(kakimasu, 'ta', '書いた', 'かいた');
checkVerb(kakimasu, 'nai', '書かない', 'かかない');
checkVerb(kakimasu, 'jisho', '書く', 'かく');
checkVerb(kakimasu, 'potential', '書ける', 'かける');
checkVerb(kakimasu, 'volitional', '書こう', 'かこう');
checkVerb(kakimasu, 'imperative', '書け', 'かけ');
checkVerb(kakimasu, 'conditional', '書けば', 'かけば');
checkVerb(kakimasu, 'passive', '書かれる', 'かかれる');
checkVerb(kakimasu, 'causative', '書かせる', 'かかせる');

const isogimasu = { japanese: '急ぎます', furigana: 'いそぎます', group: 1 };
checkVerb(isogimasu, 'te', '急いで', 'いそいで');
checkVerb(isogimasu, 'ta', '急いだ', 'いそいだ');
checkVerb(isogimasu, 'imperative', '急げ', 'いそげ');

const hanashimasu = { japanese: '話します', furigana: 'はなします', group: 1 };
checkVerb(hanashimasu, 'te', '話して', 'はなして');
checkVerb(hanashimasu, 'ta', '話した', 'はなした');
checkVerb(hanashimasu, 'nai', '話さない', 'はなさない');
checkVerb(hanashimasu, 'jisho', '話す', 'はなす');

// 2. Group 1 exceptions: 行きます (and compounds), あります, -aru keigo
const ikimasu = { japanese: '行きます', furigana: 'いきます', group: 1 };
checkVerb(ikimasu, 'te', '行って', 'いって');
checkVerb(ikimasu, 'ta', '行った', 'いった');
checkVerb(ikimasu, 'nai', '行かない', 'いかない');
checkVerb(ikimasu, 'jisho', '行く', 'いく');
checkVerb(ikimasu, 'conditional', '行けば', 'いけば');

const motteIkimasu = { japanese: '持って行きます', furigana: 'もっていきます', group: 1 };
checkVerb(motteIkimasu, 'te', '持って行って', 'もっていって');
checkVerb(motteIkimasu, 'ta', '持って行った', 'もっていった');

const arimasu = { japanese: 'あります', furigana: 'あります', group: 1 };
checkVerb(arimasu, 'nai', 'ない', 'ない');
checkVerb(arimasu, 'te', 'あって', 'あって');
checkVerb(arimasu, 'jisho', 'ある', 'ある');

const kudasaimasu = { japanese: 'くださいます', furigana: 'くださいます', group: 1 };
checkVerb(kudasaimasu, 'te', 'くださって', 'くださって');
checkVerb(kudasaimasu, 'jisho', 'くださる', 'くださる');
checkVerb(kudasaimasu, 'imperative', 'ください', 'ください');

// 3. Group 2 (Ichidan) including i-row ichidan
const tabemasu = { japanese: '食べます', furigana: 'たべます', group: 2 };
checkVerb(tabemasu, 'te', '食べて', 'たべて');
checkVerb(tabemasu, 'nai', '食べない', 'たべない');
checkVerb(tabemasu, 'ta', '食べた', 'たべた');
checkVerb(tabemasu, 'jisho', '食べる', 'たべる');
checkVerb(tabemasu, 'potential', '食べられる', 'たべられる');
checkVerb(tabemasu, 'volitional', '食べよう', 'たべよう');
checkVerb(tabemasu, 'imperative', '食べろ', 'たべろ');
checkVerb(tabemasu, 'conditional', '食べれば', 'たべれば');
checkVerb(tabemasu, 'passive', '食べられる', 'たべられる');
checkVerb(tabemasu, 'causative', '食べさせる', 'たべさせる');

const okimasu = { japanese: '起きます', furigana: 'おきます', group: 2 };
checkVerb(okimasu, 'te', '起きて', 'おきて');
checkVerb(okimasu, 'nai', '起きない', 'おきない');
checkVerb(okimasu, 'jisho', '起きる', 'おきる');

const orimasu = { japanese: '降ります', furigana: 'おります', group: 2 };
checkVerb(orimasu, 'te', '降りて', 'おりて');
checkVerb(orimasu, 'nai', '降りない', 'おりない');

// 4. Group 3 (来ます, compounds, します, 〜します)
const kimasu = { japanese: '来ます', furigana: 'きます', group: 3 };
checkVerb(kimasu, 'te', '来て', 'きて');
checkVerb(kimasu, 'nai', '来ない', 'こない');
checkVerb(kimasu, 'ta', '来た', 'きた');
checkVerb(kimasu, 'jisho', '来る', 'くる');
checkVerb(kimasu, 'potential', '来られる', 'こられる');
checkVerb(kimasu, 'volitional', '来よう', 'こよう');
checkVerb(kimasu, 'imperative', '来い', 'こい');
checkVerb(kimasu, 'conditional', '来れば', 'くれば');
checkVerb(kimasu, 'passive', '来られる', 'こられる');
checkVerb(kimasu, 'causative', '来させる', 'こさせる');

const kaetteKimasu = { japanese: '帰ってきます', furigana: 'かえってきます', group: 3 };
checkVerb(kaetteKimasu, 'te', '帰ってきて', 'かえってきて');
checkVerb(kaetteKimasu, 'nai', '帰ってこない', 'かえってこない');
checkVerb(kaetteKimasu, 'jisho', '帰ってくる', 'かえってくる');
checkVerb(kaetteKimasu, 'imperative', '帰ってこい', 'かえってこい');

const shimasu = { japanese: 'します', furigana: 'します', group: 3 };
checkVerb(shimasu, 'te', 'して', 'して');
checkVerb(shimasu, 'nai', 'しない', 'しない');
checkVerb(shimasu, 'ta', 'した', 'した');
checkVerb(shimasu, 'jisho', 'する', 'する');
checkVerb(shimasu, 'potential', 'できる', 'できる');
checkVerb(shimasu, 'volitional', 'しよう', 'しよう');
checkVerb(shimasu, 'imperative', 'しろ', 'しろ');
checkVerb(shimasu, 'conditional', 'すれば', 'すれば');
checkVerb(shimasu, 'passive', 'される', 'される');
checkVerb(shimasu, 'causative', 'させる', 'させる');

const benkyou = { japanese: '勉強します', furigana: 'べんきょうします', group: 3 };
checkVerb(benkyou, 'potential', '勉強できる', 'べんきょうできる');
checkVerb(benkyou, 'passive', '勉強される', 'べんきょうされる');
checkVerb(benkyou, 'causative', '勉強させる', 'べんきょうさせる');
checkVerb(benkyou, 'imperative', '勉強しろ', 'べんきょうしろ');

// 5. Chapter unlock progression
assert.deepEqual(getUnlockedConjugationForms(13), []);
assert.deepEqual(getUnlockedConjugationForms(14), ['te']);
assert.deepEqual(getUnlockedConjugationForms(17), ['te', 'nai']);
assert.deepEqual(getUnlockedConjugationForms(18), ['te', 'nai', 'jisho']);
assert.deepEqual(getUnlockedConjugationForms(19), ['te', 'nai', 'jisho', 'ta']);
assert.equal(getUnlockedConjugationForms(27).includes('potential'), true);
assert.equal(getUnlockedConjugationForms(31).includes('volitional'), true);
assert.equal(getUnlockedConjugationForms(33).includes('imperative'), true);
assert.equal(getUnlockedConjugationForms(35).includes('conditional'), true);
assert.equal(getUnlockedConjugationForms(37).includes('passive'), true);
assert.equal(getUnlockedConjugationForms(50).length, 10);
passed += 11;

// 6. Distractors & full dataset smoke test
assert.ok(VERBS_LIST.length >= 400, `Expected >=400 verbs in verbs.json, got ${VERBS_LIST.length}`);
for (const verb of VERBS_LIST) {
  for (const meta of CONJUGATION_FORMS) {
    if (!isNaturalConjugationPair(verb, meta.id)) continue;
    const ans = conjugateVerb(verb, meta.id);
    assert.ok(ans.japanese.length > 0 && ans.furigana.length > 0);
    assert.ok(!ans.japanese.includes('ます'), `Conjugated ${verb.japanese} (${meta.id}) still ends with ます: ${ans.japanese}`);
    const dist = generateConjugationDistractors(verb, meta.id, ans);
    assert.equal(dist.length, 3, `Expected 3 distractors for ${verb.japanese} (${meta.id})`);
    const uniqueFu = new Set([ans.furigana, ...dist.map((d) => d.furigana)]);
    assert.equal(uniqueFu.size, 4, `Duplicate furigana option for ${verb.japanese} (${meta.id})`);
  }
}

const sampleQs = generateConjugationQuestions({
  forms: ['te', 'nai', 'ta', 'jisho'],
  groupFilter: 'ALL',
  minnaScope: 'all',
  count: 25,
});
assert.equal(sampleQs.length, 25);
passed += 2;

console.log(
  `PASS: ${passed} unit assertions + full smoke test across ${VERBS_LIST.length} verbs x 10 forms.`,
);
