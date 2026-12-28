import { FIELD_OPTIONS, FIELD_RECOGNITION, crossFamilies, fieldMasteryUnlocked, frameworkDistinction, frameworkUnlocked, type CareerKind, type PetFrameworkRole } from "../data/fieldMastery";
import { masteryDef, masteryRecord, type PackMastery } from "../data/packMastery";
import { VETERAN_OPTIONS } from "../data/veteran";

export type CareerPage = "foundation" | "veteran" | "field";

/** Label a receipt's accepted companion identity only; never consult the current loadout. */
export function masteryReceiptLabel(change: {unitId?: unknown; kind?: unknown}): CareerKind | null {
  const id = change?.unitId;
  if (typeof id !== "string" || !(id === "ally-02" || id === "ally-03" || /^pet:[^\s]+$/.test(id))) return null;
  const name = masteryDef(id)?.name;
  if (name !== "CNC" && name !== "SHADOW" && name !== "PET") return null;
  if ((change.kind === "CNC" || change.kind === "SHADOW" || change.kind === "PET") && change.kind !== name) return null;
  return name;
}

/**
 * Shared view of already-confirmed companion records, not a progression rule.
 * Career V3 has exactly three chapters. Permanent Service is recognition
 * outside that sequence, and saved choices need not be effective in a run.
 * Use only a frozen PackMastery record when presenting an accepted attempt.
 */
export function masteryJourney(pack: PackMastery | undefined, unitId: string, petRole?: PetFrameworkRole) {
  const definition = masteryDef(unitId);
  if (!definition) return null; // Alpha has Commander progression, not a companion track.
  const kind = definition.name as CareerKind, record = masteryRecord(pack, unitId);
  const career = record.fieldMastery, framework = career?.framework;
  const role = kind === "PET" ? petRole : undefined;
  const petCareer = role ? career?.petFramework?.[role] : undefined;
  const repertoire = role ? petCareer : kind === "PET" ? undefined : framework;
  const breadth = career?.missionIds.length || 0, service = career?.rotations || 0;
  const cross = crossFamilies(career, kind), careerUnlocked = fieldMasteryUnlocked(career, kind);
  const proofUnlocked = frameworkUnlocked(repertoire), distinction = frameworkDistinction(repertoire);
  const fieldComplete = breadth === 6 && ((kind === "PET" && !role) || distinction === "MASTER");
  const currentChapter: CareerPage = record.stage < 3 ? "foundation" : record.stage < 4 ? "veteran" : "field";
  const chapters: {key:CareerPage;name:string;what:string;value:string;done:boolean;current:boolean}[] = [
    {key:"foundation",name:"Foundation",what:"Core abilities",value:record.progress+"/8",done:record.progress===8,current:currentChapter==="foundation"},
    {key:"veteran",name:"Veteran",what:"Role mastery",value:record.progress===8&&record.veteran?record.veteran.credits+"/12":"Later",done:record.stage===4,current:currentChapter==="veteran"},
    {key:"field",name:"Field",what:"New tactics",value:record.stage===4?(breadth<6?breadth+"/6 ops":(kind!=="PET"||role)&&distinction!=="MASTER"?(repertoire?.proofs.length??0)+"/6 proofs":"6/6 ops"):"Later",done:fieldComplete,current:currentChapter==="field"&&!fieldComplete}
  ];
  const frameworkName = role==="feral"?"Pack Brace":role==="trickster"?"Scatter Snare":role==="mystic"?"Fracture":kind==="CNC"?"Close Watch":"Remote Shelter";
  const savedAdvanced = petCareer?.selected ? frameworkName : kind!=="PET"&&framework?.selected ? frameworkName :
    career?.enabled ? FIELD_OPTIONS[kind].name : record.veteran?.enabled ? VETERAN_OPTIONS[kind].name : null;
  const trained = record.stage >= 2 ? definition.trained.name : null;
  const specialization = record.stage >= 3 && record.selected ? definition.options[record.selected].name : null;
  const early = record.progress < 8, firstUpgrade = record.progress < 3;
  const nextMilestone = firstUpgrade ? 3 : 8;
  const milestoneTitle = firstUpgrade ? definition.trained.name : "Choose a specialization";
  const pendingMilestone = record.stage < 4 ? VETERAN_OPTIONS[kind].name : !careerUnlocked ? FIELD_OPTIONS[kind].name :
    breadth < 6 ? "Field Master recognition" : !fieldComplete&&!proofUnlocked ? frameworkName : !fieldComplete ? "Career distinction" : "Service honors";
  return {record,definition,kind,career,framework,petCareer,repertoire,breadth,service,cross,careerUnlocked,proofUnlocked,distinction,fieldComplete,currentChapter,chapters,frameworkName,savedAdvanced,trained,specialization,early,firstUpgrade,nextMilestone,milestoneTitle,pendingMilestone,
    nextRecognition:FIELD_RECOGNITION.find(n=>n>service),recognition:FIELD_RECOGNITION.filter(n=>n<=service).at(-1)};
}

/** Effective advanced choice is read from the already composed loadout, not the saved unlock. */
export function effectiveAdvancedMastery(unitId:string, skillIds:readonly string[], commandOption?:string):string|null {
  if(unitId==="alpha")return commandOption==="directed-signal-v1"?"Directed Signal":null;
  const def=masteryDef(unitId);if(!def)return null;
  const kind=def.name as CareerKind;
  const variants: Record<string,string>={"close-watch-v1":"Close Watch","remote-shelter-v1":"Remote Shelter","pack-brace-v1":"Pack Brace","scatter-snare-v1":"Scatter Snare","fracture-v1":"Fracture"};
  const suffixes=skillIds.flatMap(id=>id.split(":").slice(1));
  for(const [suffix,name] of Object.entries(variants))if(suffixes.includes(suffix))return name;
  if(suffixes.includes("field"))return FIELD_OPTIONS[kind].name;
  if(suffixes.includes("veteran"))return VETERAN_OPTIONS[kind].name;
  return null;
}
