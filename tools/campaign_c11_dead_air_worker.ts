import { readFileSync } from "node:fs";
import { stepDeadAir } from "../tactical-ops-src/combat/deadAirAuthority";
const {encounter,snapshot,command}=JSON.parse(readFileSync(0,"utf8"));
process.stdout.write(JSON.stringify(stepDeadAir(encounter,snapshot??undefined,command??undefined)));
