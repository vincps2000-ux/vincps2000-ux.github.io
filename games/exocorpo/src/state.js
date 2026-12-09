import { STARTER, DEFAULT_LOADOUT, TECH_BY_ID, SLOT_BRANCH, MISSIONS, ENEMIES, CORPS, REQUIREMENTS, TOGGLE_EFFECTS, EXTRA_SLOTS, MAX_THREAT, RENAMED_TECH, slotBranch, modernLoadout, generateContracts } from './data.js';
export const SAVE_KEY='exocorpo-save-v1';
export function freshState() {
  return {version:2,credits:1200,research:8,cycle:0,unlocked:[...STARTER],loadout:modernLoadout(DEFAULT_LOADOUT),contracts:generateContracts(),rep:[0,0,0,0],history:[],enemyRecords:{},settings:{sound:true,music:true,musicVolume:.35}};
}
export function validateState(raw) {
  if(!raw||![1,2].includes(raw.version)||!Array.isArray(raw.unlocked)||!Array.isArray(raw.contracts)||raw.contracts.length!==4||!Array.isArray(raw.history)||!Array.isArray(raw.rep)||raw.rep.length!==4)throw new Error('Save data is incompatible or incomplete.');
  raw.unlocked=[...new Set(raw.unlocked.map(id=>RENAMED_TECH[id]||id))];
  for(const key of ['credits','research','cycle'])if(!Number.isFinite(raw[key])||raw[key]<0)throw new Error(`Invalid saved ${key}.`);
  if(raw.unlocked.some(id=>!TECH_BY_ID[id])||STARTER.some(id=>!raw.unlocked.includes(id)))throw new Error('Save contains invalid research.');
  for(const [slot,branch] of Object.entries(SLOT_BRANCH))if(!raw.loadout||TECH_BY_ID[raw.loadout[slot]]?.branch!==branch||!raw.unlocked.includes(raw.loadout[slot]))throw new Error(`Invalid saved ${slot}.`);
  if(raw.loadout.underbarrel!=null&&(TECH_BY_ID[raw.loadout.underbarrel]?.branch!=='attachments'||!raw.unlocked.includes(raw.loadout.underbarrel)))throw new Error('Invalid saved underbarrel.');
  if(raw.loadout.melee!=null&&(TECH_BY_ID[raw.loadout.melee]?.branch!=='melee'||TECH_BY_ID[raw.loadout.melee].mode!=='option'||!raw.unlocked.includes(raw.loadout.melee)))throw new Error('Invalid saved melee weapon.');
  for(const slot of Object.keys(EXTRA_SLOTS)) {
    const id=raw.loadout[slot],tech=TECH_BY_ID[id];
    if(id!=null&&(tech?.branch!==slotBranch(slot)||tech.mode!=='option'||!raw.unlocked.includes(id)||!raw.unlocked.includes(EXTRA_SLOTS[slot][1])))throw new Error(`Invalid saved ${slot}.`);
  }
  if(raw.loadout.toggles!=null) {
    if(typeof raw.loadout.toggles!=='object'||Array.isArray(raw.loadout.toggles))throw new Error('Invalid wearable modules.');
    for(const [id,enabled] of Object.entries(raw.loadout.toggles))if(!TOGGLE_EFFECTS[id]||typeof enabled!=='boolean'||enabled&&!raw.unlocked.includes(id))throw new Error('Invalid wearable module.');
  }
  for(const c of raw.contracts) {
    const type=MISSIONS.find(m=>m.id===c.id);
    if(!type||!/^EC-[0-9]+$/.test(c.contractId)||!Number.isInteger(c.seed)||!Array.isArray(c.requires)||c.requires.some(r=>!REQUIREMENTS[r])||!Array.isArray(c.enemies)||c.enemies.some(e=>!ENEMIES[e])||!Number.isFinite(c.reward)||c.reward<0||!Number.isInteger(c.research)||c.research<0||!Number.isInteger(c.difficulty)||c.difficulty<1||c.difficulty>MAX_THREAT||!Number.isInteger(c.corp)||c.corp<0||c.corp>=CORPS.length||!['DAY','NIGHT','RAIN'].includes(c.time)||typeof c.district!=='string'||!/^[A-Z0-9 -]{1,50}$/.test(c.district))throw new Error('Invalid saved contract.');
    Object.assign(c,{...type,enemies:c.enemies});
  }
  if(raw.rep.some(n=>!Number.isFinite(n)||n<0))throw new Error('Invalid saved reputation.');
  const enemyRecords=raw.enemyRecords===undefined?{}:raw.enemyRecords;
  if(!enemyRecords||typeof enemyRecords!=='object'||Array.isArray(enemyRecords)||Object.entries(enemyRecords).some(([id,r])=>!Object.hasOwn(ENEMIES,id)||!r||!Number.isSafeInteger(r.kills)||r.kills<0||!Number.isSafeInteger(r.captures)||r.captures<0||r.kills+r.captures<1))throw new Error('Invalid saved enemy records.');
  for(const h of raw.history) {
    if(!MISSIONS.some(m=>m.name===h.name)||typeof h.reason!=='string'||!/^EC-[0-9]+$/.test(h.id)||!Number.isInteger(h.corp)||h.corp<0||h.corp>=CORPS.length||typeof h.success!=='boolean'||['reward','intel','time','kills','captures'].some(k=>!Number.isFinite(h[k])||h[k]<0))throw new Error('Invalid service record.');
  }
  const settings={sound:true,music:true,musicVolume:.35,...raw.settings};
  if(typeof settings.sound!=='boolean'||typeof settings.music!=='boolean'||!Number.isFinite(settings.musicVolume)||settings.musicVolume<0||settings.musicVolume>1)throw new Error('Invalid audio preferences.');
  const {satellite,carts,...rest}=raw;
  return {...rest,version:2,loadout:modernLoadout(raw.loadout),enemyRecords,settings};
}
export function recordEnemyDefeat(state,{type,knocked}) {
  if(!Object.hasOwn(ENEMIES,type)||typeof knocked!=='boolean')throw new Error('Invalid enemy defeat.');
  const record=state.enemyRecords[type]||={kills:0,captures:0};
  record[knocked?'captures':'kills']++;
}
export function researchTech(state,id) {
  const tech=TECH_BY_ID[id];
  if(!tech)throw new Error('Unknown technology.');
  if(state.unlocked.includes(id))throw new Error('Capability already licensed.');
  if(tech.requires.some(r=>!state.unlocked.includes(r)))throw new Error('License the prerequisite first.');
  if(state.research<tech.cost)throw new Error('Insufficient research intel.');
  const credits=tech.cost*150;
  if(state.credits<credits)throw new Error('Insufficient credits for licensing.');
  state.research-=tech.cost;state.credits-=credits;state.unlocked.push(id);
  return tech;
}
export function settleContract(state,contract,result) {
  if(result.simulation)throw new Error('Simulations cannot settle real contracts.');
  const earned=result.earnedCredits||0;
  const reward=(result.success?Math.max(0,contract.reward-(result.buyoutCost||0)):0)+earned;
  const intel=(result.success?contract.research:1)+(result.bonusIntel||0);
  state.credits+=reward;state.research+=intel;state.rep[contract.corp]=Math.max(0,state.rep[contract.corp]+(result.success?8:-3));
  state.history.unshift({name:contract.name,corp:contract.corp,id:contract.contractId,success:result.success,reason:result.reason,reward,intel,time:Math.round(result.time),kills:result.kills,captures:result.captures});
  state.history=state.history.slice(0,40);state.cycle++;
  state.contracts=generateContracts(state.cycle);
  return {reward,intel};
}
