/** Exact RC build portability: reproduce authored Windows raw-CSS strings in
 * memory. Working-tree files, original RC, workers and runtime contracts stay
 * untouched. Every input is pinned; unknown inputs fail closed.
 */
import {readFileSync} from 'node:fs';
import {relative,resolve} from 'node:path';
import {createHash} from 'node:crypto';
const sha=b=>createHash('sha256').update(b).digest('hex');
const PROFILE={
  "tactical-ops-src/ui/masteryRenaissance.css":{"sha256":"483e44ef6b06a5d207460f14ede1068c12d6482d63c906c056c6e021144a054d","eol":"LF"},
  "tactical-ops-src/ui/defenseResultsExperience.css":{"sha256":"29b6e48dcc3ad192caf7b0048c2f448c13782c72706cf367510042fae79eeaf5","eol":"LF"},
  "tactical-ops-src/ui/signalAtlas/specializationAtlas.css":{"sha256":"8376002c8f30f59d05af55b507f15f5e18d7ecf11103c0cff93bdd6d1ce07799","eol":"LF"},
  "tactical-ops-src/ui/canonicalSquadManagement.css":{"sha256":"a6c501972eaff2e4848fdd4bde9198bb3d8718edb8102ee1a53e863aa14b27bd","eol":"LF"},
  "tactical-ops-src/ui/combatFxV2/tacticalFxV2.css":{"sha256":"1d730832630da7c5c512dca74fd4f62eb01d132b6e379ce1f4482e6352120be9","eol":"LF"},
  "tactical-ops-src/ui/battlefieldPresence.css": {"sha256":"17a50bb7f32d7bf3da4407cf5ab8085ee782ff06ae2a211e2a80baafc6350175","eol":"LF"},
  "tactical-ops-src/ui/intentCounterChoice.css": {"sha256":"0a0c195e4b8587ca9056cc40881111b08cd43ad3f38acd1e2f28e52bf1a29484","eol":"LF"},
  "tactical-ops-src/ui/deadRelayArt.css": {"sha256":"3e4b11fc9392f5cfcc95a599b73c25a7953b73696b8f108d9c083756ef01353a","eol":"LF"},
  "tactical-ops-src/ui/tacticalHybrid.css": {"sha256":"8cfca878351a71320c4e9b8298c266907a18feeab04a1b5db641736934aa4300","eol":"LF"},
  "tactical-ops-src/ui/tacticalVisualEvolution.css": {"sha256":"dff6b48e1713b50c478086856fd0b3b1b3e978202c6afb3b64ee2101538eea06","eol":"LF"},
  "tactical-ops-src/ui/livingCombat.css": {"sha256":"4f09c409bb61a2345444ea0b4590952e3320c08e39fda10d438486d9b8b9c7cf","eol":"LF"},
  "tactical-ops-src/ui/howlPressure.css": {"sha256":"1a06d3a7bce9ad9f31d786e397ebe0e29da0b79c1ee462ddf09f31baacc68630","eol":"LF"},
  "tactical-ops-src/ui/confirmedSkillFx.css": {"sha256":"8056b569775701e294b2800c039da06e48d41396435b0bca85309b9f05ef761e","eol":"LF"},
  "tactical-ops-src/ui/combatPresentation/deadAirFeel.css": {"sha256":"067145d920ce8b263ed5dcde5d7ea59d1707faa065539e31d4fa42b3ba1fa8b1","eol":"LF"},
  "tactical-ops-src/ui/combatPresentation/unitPresentation.css": {"sha256":"e5c52c2a88e84767280077f805185900272763772243c229ed061d188c729bc9","eol":"LF"},
  "tactical-ops-src/ui/combatHudV3.css": {"sha256":"95d8dd9804451a43d4ca4607f62d90d10f1943946c505ee42b72bf66e30c4dcf","eol":"LF"},
  "tactical-ops-src/ui/operationV3.css": {"sha256":"e70e393f6ba049c59bfca65f2332f70bc68def2b8f6049df519ab11e9f68e02a","eol":"LF"},
  "tactical-ops-src/ui/campaignReplay.css": {"sha256":"0f6bfc4fbdaab543d1136ab3c63c7780ef421bcd61edb5ec4546abd813c6f957","eol":"LF"},
  "tactical-ops-src/ui/campaignLadder.css": {"sha256":"f5e4cbea1cbcef3a32b1f84931a92427af6ed4d12879656fa5e79aa1ac3ca421","eol":"LF"},
  "tactical-ops-src/ui/campaignTransmission.css": {"sha256":"08f84336c8b4a2e677ed4855748031b9ea26c1a0e080dc72b254210f0c974da0","eol":"LF"},
  "tactical-ops-src/ui/op03Cinematic.css": {"sha256":"20759a34767b1da987c45af63efac9c929b500e6559e222cc9e9d6ef4be50358","eol":"LF"},
  "tactical-ops-src/ui/campaignC1Visual.css": {"sha256":"3cf73499afe7b5ee03dd11fc82dd646ff578847aae4d2027865c1f0f0d78b41c","eol":"LF"},
  "tactical-ops-src/ui/signalAtlas/signalAtlasV3.css": {"sha256": "1f33a203ce26a02b757d6065648adbca2ac28688738613861f2ecc0750b30739", "eol":"LF"},
  "tactical-ops-src/ui/unitMotion.css": {"sha256": "a24510bdb9156d3ef907143c3cb4b87e722528bc7b2884ccaf27c22fe03be3d5", "eol": "LF"},
  "tactical-ops-src/tactical.css": {
    "sha256": "ad812d111d952e03fd8801f08a0912755f5eb2d14f74e59040b774420e363aaf",
    "eol": "PRESERVE"
  },
  "tactical-ops-src/ui/signalAtlas/signalAtlas.css": {
    "sha256": "689f80b5de0bee0b78c002461f103c98c215caeebb3d43d31d6741f9f206abf5",
    "eol": "CRLF"
  },
  "tactical-ops-src/ui/signalAtlas/signalAtlasPremium.css": {
    "sha256": "9161e3c90dad9b8706eb6d41141f49c4b5ee99cd2cb5c882f9884a435e2ac9e0",
    "eol": "CRLF"
  },
  "tactical-ops-src/ui/combatCohesion.css": {
    "sha256": "e9cf54d476fd17ef89e57ca9d18a1322128d4bb20d43059bcf8309c407c1b7f9",
    "eol": "CRLF"
  },
  "tactical-ops-src/ui/tacticalCampaignOrders.css": {
    "sha256": "5275ceffbd9d2a61aa4d3812bf32538670d1fa8c43ccfe451dad9520b9f03175",
    "eol": "CRLF"
  },
  "tactical-ops-src/ui/campaignChapter.css": {
    "sha256": "441465fc7492b15576f3040c46bd5cd7dbdad157484e1c6ce7d55b3dc183c8c1",
    "eol": "CRLF"
  },
  "tactical-ops-src/ui/missionClarity.css": {
    "sha256": "2d5515b036ac231929db898dbc320c3f1a56885bebbc9d26c370018c64e07abb",
    "eol": "CRLF"
  },
  "tactical-ops-src/ui/realDevicePremium.css": {
    "sha256": "75ab84057ba8f9971cfc9f05e05139628537c5c8932b5d34b24593ec45402986",
    "eol": "CRLF"
  },
  "tactical-ops-src/ui/fieldOpResults.css": {
    "sha256": "2537ef5964f2645f32997065be5bcfa335976194b8959b8485a09a2fbae8d148",
    "eol": "CRLF"
  },
  "tactical-ops-src/ui/commandDeck.css": {
    "sha256": "6a764fbf580bf95012915a347d28a4acd237e0383dff8a46e56fe3d71c2985f9",
    "eol": "CRLF"
  },
  "tactical-ops-src/ui/overheadProjection.css": {
    "sha256": "7abf745bb01b636382cc310a93db89fcaecacbe4fdcde10acf440b18dc08402c",
    "eol": "CRLF"
  },
  "tactical-ops-src/ui/houndDirectional.css": {
    "sha256": "5b722e4dc2d1204bd8bde92deb15cbb784ac78831934d0265f40714a5aa6ed06",
    "eol": "CRLF"
  },
  "tactical-ops-src/ui/lastHowl.css": {
    "sha256": "bed1bc6f4d2066609997305d2bd76a6d591268855160fe9d090b285c8f81e58d",
    "eol": "CRLF"
  },
  "tactical-ops-src/ui/counterstrikeStory.css": {
    "sha256": "5b416118e74a88d77e9e3b8ed2429ebf9d7621c3512b1b3076d7c6c17378da0e",
    "eol": "CRLF"
  },
  "tactical-ops-src/ui/storyResult.css": {
    "sha256": "84410068fdfaba9e9e480d3d1caf84abe165740df542ba119c854705b9170813",
    "eol": "CRLF"
  },
  "tactical-ops-src/ui/tacticalLootHonors.css": {
    "sha256": "5250938eee4ae8dad203207b6424475cdc7a8f3f4cba88540c8254af42f9b79b",
    "eol": "CRLF"
  },
  "tactical-ops-src/ui/battlefieldClarityP2.css": {
    "sha256": "23dec149b1b71075515834a3de016cbad978f8070ab02530d6dd24c2a4d4878e",
    "eol": "CRLF"
  },
  "tactical-ops-src/ui/warTableVisual.css": {
    "sha256": "0f5fa5250382b911dc0775e95809d3165969b6408e4b696af1790f3af4a982e5",
    "eol": "LF"
  }
};
export function finalRcCssPlugin(root){
 return {name:'alpha-final-rc-exact-raw-css',enforce:'pre',load(id){
  if(!id.endsWith('.css?raw'))return null;
  const absolute=id.slice(0,-4),path=relative(root,absolute).replaceAll('\\','/');
  const row=PROFILE[path];if(!row)throw Error('STOP: unreviewed raw CSS input '+path);
  const raw=readFileSync(resolve(root,path));
  const canonical=row.eol!=='PRESERVE'?Buffer.from(raw.toString('utf8').replaceAll('\r\n','\n')):raw;
  if(sha(canonical)!==row.sha256)throw Error('STOP: changed raw CSS input '+path);
  const exported=row.eol==='CRLF'?canonical.toString('utf8').replaceAll('\n','\r\n'):canonical.toString('utf8');
  return {code:'export default '+JSON.stringify(exported)+';',map:null};
 }};
}
export function verifyFinalRcRuntime(root){
 for(const [path,hash] of Object.entries({
  'js/tactical_ops.js':'c42bf5ac1abaec6c4a14f3a87c8fa8775cc5378064d4e5d29a30930f2bb59cd2',
  'js/boot_loaders.js':'e061da82b689791b2714da3803888c2158e9701e98a09d6d8892bed9c083b26f'
 }))if(sha(readFileSync(resolve(root,path)))!==hash)throw Error('STOP: runtime differs from reviewed production acceptance '+path);
}
