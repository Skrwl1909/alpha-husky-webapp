import { readFileSync } from "node:fs";
import { stepColdApproach } from "../tactical-ops-src/combat/coldApproachAuthority";
const {encounter,snapshot,command}=JSON.parse(readFileSync(0,"utf8"));
process.stdout.write(JSON.stringify(stepColdApproach(encounter,snapshot??undefined,command??undefined)));
