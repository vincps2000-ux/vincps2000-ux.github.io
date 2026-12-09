export const CORPS = [
  { name: 'HELIX DYNAMICS', color: '#71d9d6', motto: 'A better species. A better margin.' },
  { name: 'KESSLER ARMS', color: '#e4ad6b', motto: 'Peace through superior procurement.' },
  { name: 'NOCTURNE SYSTEMS', color: '#bb9be7', motto: 'Privacy is a legacy vulnerability.' },
  { name: 'VERDANT INDUSTRIES', color: '#d6ef68', motto: 'Nothing wasted. Nobody remembered.' },
];
export const BRANCHES = [
  ['weapons','Weapon patterns','01','Change how you fight.'],
  ['ammo','Exotic ballistics','02','Change what a bullet can do.'],
  ['chassis','Body architecture','03','Become something else.'],
  ['optics','Perception systems','04','Rewrite what you can see.'],
  ['gadget','Tactical devices','05','Tools for impossible contracts.'],
  ['grenade','Area denial','06','Control the battlefield.'],
  ['support','Corporate assets','07','You are not alone.'],
  ['training','Neural doctrine','08','New instincts. New options.'],
  ['attachments','Underbarrel systems','09','A second tool on your weapon.'],
  ['melee','Close combat','10','Settle it at arm\'s length.'],
  ['economy','Revenue operations','11','Monetize the mission. Mind the consequences.'],
];

// Four parallel research lines per branch; each line has three capability tiers.
const rows = {
  weapons: [
    ['pistol','Service pistol','[!]', 'Reliable semi-automatic corporate sidearm.', 'Click to fire precise kinetic shots.', {rate:.28,damage:24,speed:600,spread:.025,range:650}],
    ['smg','Vector SMG',':::','A compact pattern for moving gunfights.', 'Automatic fire; full movement while firing.', {rate:.09,damage:12,speed:620,spread:.14,range:460}],
    ['shotgun','Breach shotgun','>><','A room-clearing scatter pattern.', 'Fires seven pellets; knocks back nearby enemies.', {rate:.65,damage:12,speed:520,spread:.32,pellets:7,knockback:40,range:300}],
    ['marksman','Marksman pattern','--+', 'Slow, deliberate fire across the entire sector.', 'Long-range precision; reveals struck targets.', {rate:.75,damage:64,speed:1000,spread:0,range:1100,mark:true}],
    ['rifle','Assault rifle','///','Sustained fire with a heavier receiver.', 'Automatic bursts; slower aim tracking while firing.', {rate:.115,damage:23,speed:720,spread:.065,range:730,turn:3}],
    ['needler','Flechette caster','>>>','A rotating swarm of micro-projectiles.', 'Three-round fans that pass through soft targets.', {rate:.16,damage:14,speed:800,spread:.13,pellets:3,pierce:true,range:550}],
    ['autoshot','Auto shotgun','###','Turn a doorway into a liability.', 'Automatic scatter fire; kicks enemies out of cover.', {rate:.3,damage:10,speed:570,spread:.3,pellets:6,knockback:60,range:340}],
    ['railgun','Rail accelerator','=+>', 'Magnetic lances turn geometry into a suggestion.', 'Hold fire to charge; pierces walls and armor.', {rate:1,damage:135,speed:1500,spread:0,range:1400,charge:true,wall:true,pierce:true,antiArmor:true}],
    ['minigun','Rotary platform','(@)','An exoskeleton-compatible spinning barrel.', 'Spins up into continuous suppressive fire.', {rate:.045,damage:19,speed:800,spread:.18,range:800,heavy:true,spin:true}],
    ['arcgun','Tesla emitter','~Z~','An electrical bridge between bad decisions.', 'Shots chain to nearby targets; disrupts robots.', {rate:.5,damage:38,speed:700,spread:0,range:440,chain:true,emp:true}],
    ['flamer','Thermite projector','***','An industrial tool with a new job description.', 'Short-range flame cones leave burning ground.', {rate:.12,damage:10,speed:360,spread:.3,pellets:3,range:200,fire:true}],
    ['siege','Siege launcher','[=>','A portable demolition tube.', 'Explosive rockets destroy cover and armored units.', {rate:1.2,damage:100,speed:420,spread:.02,range:1000,explosive:true,heavy:true,breach:true}],
  ],
  ammo: [
    ['kinetic','Kinetic rounds','o','Standard full-metal corporate liability.', 'Physical damage; works against unarmored targets.', {}],
    ['rubber','Impact rubber','(o)','Recover a person instead of a body.', 'All weapon damage becomes non-lethal.', {nonlethal:true,damageMult:.7}],
    ['ap','Tungsten penetrators','/|','Needles designed for armored opposition.', 'Ignores plating; punches through human targets.', {antiArmor:true,pierce:true}],
    ['incendiary','Incendiary capsules','^','A fire that follows its target.', 'Ignites enemies; creates a burning impact zone.', {fire:true}],
    ['acid','Acid blobs','%','A chemically enthusiastic projectile.', 'Corrosive pools dissolve armor and poison occupants.', {acid:true,speedMult:.6}],
    ['shock','Shock darts','Z','Conductive darts turn machines into dead weight.', 'EMP impact; chain shock between robotic targets.', {emp:true,chain:true,nonlethal:true}],
    ['plasma','Plasma spheres','O','Bottle a star. Send it to middle management.', 'Charged spheres; massive damage and wall penetration.', {charge:true,wall:true,pierce:true,antiArmor:true,damageMult:3,speedMult:.65}],
    ['cryo','Cryogenic rounds','<>','Flash-freeze the opposition.', 'Freezes targets and extinguishes burning ground.', {cryo:true}],
    ['nanite','Nanite colonies','..:','A self-propagating hostile acquisition.', 'Corrosion spreads from infected enemies to neighbors.', {acid:true,spreadInfection:true}],
    ['phase','Phase ammunition','( )','A projectile in two places until it matters.', 'Passes through cover; hits reveal targets in fog.', {wall:true,mark:true}],
    ['leech','Siphon needles','+o','Recover resources from hostile organic assets.', 'Human hits restore health; machine hits restore armor.', {leech:true}],
    ['smart','Smart munitions','?>','Delegate the aiming to an algorithm.', 'Projectiles curve toward the nearest visible enemy.', {homing:true}],
  ],
  chassis: [
    ['vest','Ballistic vest','[+]','Your first layer of plausible deniability.', 'Adds 60 separate armor points to 100 health.', {armor:60}],
    ['runner','Runner rig','//','Move between opportunities before they close.', 'Faster movement; double-tap Space for a short dash.', {armor:20,speed:1.25,dash:true}],
    ['hazmat','Sealed hazmat','[%]','A self-contained atmosphere for toxic assignments.', 'Immune to poison and fire; survives contaminated sectors.', {armor:40,hazmat:true}],
    ['riot','Riot carapace','|#|','A wearable barricade.', 'Separate 600-point frontal shield soaks hits from the 120° arc you face; overflow reaches armor. Recharges 20/s after 6 s without a frontal hit.', {armor:80,frontShield:600,speed:.9}],
    ['exo','Exoskeleton','[O]','Lease a larger body.', 'Larger silhouette; 180 armor; operates heavy weapons.', {armor:180,heavy:true,radius:14,speed:.9}],
    ['medic','Trauma harness','+[]','Death is a breach of service agreement.', 'Revives once per mission and heals outside combat.', {armor:40,revive:true,regen:true}],
    ['ghost','Phase harness','{ }','Walk where walls used to matter.', 'Space phases through nearby walls; leaves a decoy.', {armor:30,phaseDash:true}],
    ['magnetic','Magnetic shell','U','A personal field for hostile metal.', 'Periodically deflects incoming bullets back at enemies.', {armor:90,reflect:true}],
    ['juggernaut','Siege exoframe','[##]','Turn yourself into a heavy breaching vehicle.', 'Heavy weapons; contact crushes robots and breakable cover.', {armor:250,heavy:true,crush:true,radius:17,speed:.72}],
    ['symbiote','Bio-symbiote','{+}','A second organism with a vested interest in survival.', 'Kills grow healing pickups; poison heals instead of harms.', {armor:50,symbiote:true,hazmat:true}],
    ['blink','Displacement rig','< >','Reject the shortest path.', 'Space teleports toward the cursor, through obstacles.', {armor:35,blink:true}],
    ['aegis','Aegis shell','[=]','Put a pause on incoming liabilities.', 'Space projects a temporary damage-absorbing dome.', {armor:120,dome:true,speed:.85}],
  ],
  optics: [
    ['standard','Optical baseline','v','Factory-installed eyes.', 'Daytime vision cone and short peripheral awareness.', {}],
    ['nvg','Night-vision goggles','oo','Make the graveyard shift visible.', 'Full daytime vision range at night.', {night:true}],
    ['thermal','Thermal array','o^','Find heat signatures behind corporate architecture.', 'Reveals humans through walls within 230 units.', {thermal:true}],
    ['cybereyes','Cyber eyes','<o>','A wider field of acquisition.', 'Wide 240-degree vision cone.', {wide:true}],
    ['radar','Pulse radar','(+)','Read the motion nobody can hide.', 'Moving enemies appear through walls within 380 units.', {radar:true}],
    ['targeting','Threat classifier','[x]','Know your target before the target knows you.', 'Shows armor, enemy roles, and vulnerability labels.', {classify:true}],
    ['sonar','Acoustic mapping',')))','Gunfire is an excellent source of cartography.', 'Firing enemies are revealed anywhere for five seconds.', {sonar:true}],
    ['omni','Omnidirectional eyes','(@)','The back of your head is no longer an exploit.', 'Full 360-degree line-of-sight vision.', {omni:true}],
    ['oracle','Predictive overlay','?!','Tomorrow, rendered a little early.', 'Incoming projectiles show their predicted paths.', {predict:true}],
    ['xray','Matter tomography','[#]','Industrial inspection, personal edition.', 'All targets visible through walls within 330 units.', {xray:true}],
    ['network','Network vision','o-o','See through other assets.', 'Drones and turrets reveal their surrounding area.', {network:true}],
    ['cartographer','Live cartography','[M]','Every door is a potential new route.', 'Entire map explored; breakable walls are highlighted.', {map:true}],
  ],
  gadget: [
    ['hack','Intrusion deck','</>','A certified unauthorized-access terminal.', 'Hold E at terminals to extract data and disable security.', {hack:true}],
    ['silencer','Suppressor kit','-o-','Keep hostile attention off your balance sheet.', 'No muzzle flash or gunshot alerts.', {silent:true}],
    ['cloak','Active cloak','{.}','Temporarily discontinue your public presence.', 'Q: invisible for 6 seconds; attacking breaks cloak.', {cloak:true}],
    ['breacher','Breach charges','[X]','Doors are a request, not a requirement.', 'Q: destroy nearby cover and sabotage hard targets.', {breach:true}],
    ['advancedHack','Remote intrusion','<~>','The wire is optional.', 'Hack from 150 units; captured turrets become friendly.', {hack:true,remote:true,capture:true}],
    ['decoy','Hologram decoy','(i)','Deploy a more expendable version of yourself.', 'Q: enemies attack a false operator for 10 seconds.', {decoy:true}],
    ['grapple','Grapple spool','--J','Acquire a better position.', 'Q: rapidly pull toward the cursor, around open routes.', {grapple:true}],
    ['medkit','Autodoc injector','[+]','Emergency healthcare billed to the mission.', 'Q: recover 55 health and clear status effects.', {medkit:true}],
    ['masterHack','Ghost protocol','<{>','Everything connected is already yours.', 'Instant objective hacks; remote conversion of robots.', {hack:true,remote:true,capture:true,instant:true}],
    ['timewarp','Reflex accelerator','<<','Buy a few seconds of someone else\'s time.', 'Q: slows enemies and projectiles for 6 seconds.', {timewarp:true}],
    ['portal','Transit anchors','()','Infrastructure for your own extraction.', 'Q: place an anchor; Q again teleports back to it.', {portal:true}],
    ['dronehack','Machine puppeteer','[~]','Make their hardware your subcontractor.', 'Q: permanently convert the nearest robot to your side.', {convert:true}],
  ],
  grenade: [
    ['frag','Fragmentation','*','A traditional punctuation mark.', 'G: blast damages enemies and breaks nearby light cover.', {blast:true}],
    ['emp','EMP grenade','Z!','Negotiate with machines in their native language.', 'G: massive robot damage; disables shields and turrets.', {emp:true}],
    ['smoke','Smoke canister','~~','Create a temporary absence of witnesses.', 'G: smoke blocks enemy sight and hides your position.', {smoke:true}],
    ['flash','Flashbang','!*','Non-lethal interruption of organic workflows.', 'G: stuns humans; enables safe CQC captures.', {flash:true}],
    ['gas','Neurogas','%~','A humane-ish mass incapacitation solution.', 'G: non-lethal gas knocks out humans over time.', {gas:true,nonlethal:true}],
    ['thermite','Thermite charge','^^','A permanent change to temporary cover.', 'G: burning field destroys walls and machines.', {fire:true,breach:true}],
    ['cryoBomb','Cryo bomb','<*>','Put a whole room on ice.', 'G: freezes enemies; extinguishes hazardous ground.', {cryo:true}],
    ['mine','Proximity mines','_X_','Arrange a future meeting with your enemies.', 'G: place a mine at your feet; triggers on hostiles.', {mine:true}],
    ['gravity','Gravity well','(@)','A hostile reorganization of local space.', 'G: pulls enemies into a dense, vulnerable cluster.', {gravity:true}],
    ['swarm','Hunter swarm',':::','A grenade that keeps working after detonation.', 'G: spawns three autonomous combat microdrones.', {swarm:true}],
    ['stasis','Stasis field','[||]','Freeze the terms of engagement.', 'G: stops enemies and projectiles in a field.', {stasis:true}],
    ['blackout','Blackout pulse','[Z]','A sector-wide unscheduled maintenance window.', 'G: disables every robot for 10 seconds.', {blackout:true}],
  ],
  support: [
    ['none','Solo operator','/','Keep the subcontracting budget at zero.', 'No support asset; nothing to micromanage.', {}],
    ['surveillance','Surveillance retainer','[o]','A line into the city\'s camera network.', '50% chance to choose mission time before deployment.', {surveillance:true}],
    ['satellite','Satellite uplink','+o+','A small patch of sky belongs to you.', 'Choose one map sector to permanently reveal.', {satellite:true}],
    ['drone','Assault drone','-o-','A loyal, airborne liability.', 'Following drone shoots nearby hostiles.', {drone:true}],
    ['turret','Sentry delivery','_|_','Set up a new line of business.', 'F: deploy a friendly sentry that guards your position.', {turret:true}],
    ['supply','Supply pod','[v]','Corporate logistics remembers you exist.', 'F: airdrop health, armor, and grenade resupply.', {supply:true}],
    ['recon','Recon swarm','o.o','Surveillance with wings.', 'Three scouts circle you and reveal enemies.', {recon:true}],
    ['airstrike','Orbital designation','+X+','Some problems benefit from outside perspective.', 'F: delayed heavy strike at the cursor; destroys cover.', {airstrike:true}],
    ['wingman','Drone wing','o-o-o','Escalate the subcontract.', 'Three assault drones; one intercepts incoming rockets.', {drone:true,wing:true}],
    ['overwatch','Persistent overwatch','[oo]','The city is your sensor.', 'Always choose time of day; satellite reveal included.', {surveillance:true,alwaysTime:true,satellite:true}],
    ['evac','Extraction insurance','[>>]','A plan for when plans are no longer useful.', 'F: relocate extraction to your position once per mission.', {evac:true}],
    ['artillery','Walking barrage','|||','Re-zone the area in three installments.', 'F: three sequential orbital strikes across the cursor area.', {airstrike:true,barrage:true}],
  ],
  training: [
    ['cqc','CQC certification','><','Acquire people without deleting them.', 'R: non-lethal melee takedown within 55 units.', {cqc:true}],
    ['roll','Combat evasion','//','A rapid rejection of your current position.', 'Space: invulnerable dodge roll.', {roll:true}],
    ['escort','Asset protection','+i','Getting someone out is a separate skill.', 'E recruits hostages; escorted assets take half damage.', {escort:true}],
    ['scavenger','Field reclamation','[s]','Treat enemy hardware as an expense account.', 'E at defeated robots salvages armor and grenades.', {scavenge:true}],
    ['execution','Weak-point study','x!','Find a better way through heavy machinery.', 'Shots into enemies\' backs bypass armor and shields.', {flank:true}],
    ['combatHack','Combat intrusion','<x>','Disable devices in the middle of a firefight.', 'R: EMP melee strike against robots.', {cqc:true,empMelee:true}],
    ['bodyguard','Guardian reflex','i|','Be where the bullet was going.', 'Nearby hostages are immune while you still have armor.', {escort:true,guardian:true}],
    ['sapper','Sapper doctrine','_x','Put recovered parts to work.', 'E salvages robots; defeated machines leave friendly mines.', {scavenge:true,sapper:true}],
    ['shadow','Shadow discipline','...','The moment before a fight is also a weapon.', 'First undetected hit incapacitates humans instantly.', {ambush:true,cqc:true}],
    ['berserk','Adrenal protocol','!!','Danger grants a temporary exemption from reality.', 'Below 30 health: brief time slowdown and damage immunity.', {adrenal:true}],
    ['commander','Machine doctrine','o>o','Coordinate every subcontractor.', 'F also orders friendly units to the cursor; allies reveal fog.', {command:true}],
    ['negotiator','Hostile acquisition','i>','Some targets can be convinced to change employers.', 'R: recruit a stunned human as a permanent ally.', {cqc:true,recruit:true}],
  ],
};
const links = {
  weapons: {rifle:['smg'],needler:['smg'],autoshot:['shotgun'],railgun:['marksman'],minigun:['rifle','needler'],arcgun:['needler','shock'],flamer:['autoshot','incendiary'],siege:['railgun','exo']},
  ammo: {acid:['incendiary'],shock:['rubber'],plasma:['ap'],cryo:['rubber'],nanite:['acid','shock'],phase:['plasma'],leech:['acid'],smart:['cryo','targeting']},
  chassis: {exo:['riot'],medic:['runner'],ghost:['runner','cloak'],magnetic:['riot'],juggernaut:['exo','magnetic'],symbiote:['medic','hazmat'],blink:['ghost'],aegis:['magnetic']},
  optics: {radar:['nvg'],targeting:['cybereyes'],sonar:['thermal'],omni:['cybereyes'],oracle:['targeting','radar'],xray:['thermal','sonar'],network:['radar','drone'],cartographer:['omni','sonar']},
  gadget: {advancedHack:['hack','thermal'],decoy:['cloak'],grapple:['breacher'],medkit:['hack'],masterHack:['advancedHack','radar'],timewarp:['decoy','targeting'],portal:['grapple','ghost'],dronehack:['advancedHack','emp']},
  grenade: {gas:['flash'],thermite:['frag'],cryoBomb:['smoke'],mine:['frag'],gravity:['cryoBomb','mine'],swarm:['emp','drone'],stasis:['gravity'],blackout:['emp','radar']},
  support: {turret:['drone'],supply:['surveillance'],recon:['satellite'],airstrike:['satellite'],wingman:['drone','recon'],overwatch:['surveillance','satellite'],evac:['supply'],artillery:['airstrike','turret']},
  training: {execution:['cqc'],combatHack:['cqc','hack'],bodyguard:['escort'],sapper:['scavenger'],shadow:['execution','silencer'],berserk:['roll','execution'],commander:['sapper','network'],negotiator:['bodyguard','flash']},
};
const passiveIds = new Set(['cqc','roll','escort','scavenger','execution','combatHack','bodyguard','sapper','shadow','berserk','commander','negotiator','cybereyes','targeting','omni','oracle','network','cartographer','surveillance','overwatch']);
const toggleIds = new Set(['vest','hazmat','nvg','thermal','radar','sonar','xray','silencer','satellite']);
export const TECH = BRANCHES.filter(([branch])=>rows[branch]).flatMap(([branch]) => rows[branch].map((r,i) => ({
  id:r[0],name:r[1],icon:r[2],description:r[3],effect:r[4],stats:r[5],branch,
  mode:passiveIds.has(r[0])?'passive':toggleIds.has(r[0])?'toggle':'option',
  tier:Math.floor(i/4),requires:links[branch]?.[r[0]]||(i===0?[]:[rows[branch][0][0]]),
  cost:i===0?0:Math.floor(i/4)===0?1:Math.floor(i/4)===1?2:3,
})));
TECH.push(
  {id:'underLauncher',name:'40 mm launcher',branch:'attachments',mode:'option',tier:0,cost:1,requires:['pistol'],description:'A separate launcher mounted beneath the barrel.',effect:'T: launch an impact grenade that breaches reactor plating. Three independent shells.',stats:{launcher:true}},
  {id:'underShotgun',name:'Masterkey shotgun',branch:'attachments',mode:'option',tier:0,cost:1,requires:['shotgun'],description:'A compact shotgun for close contact.',effect:'T: a non-lethal scatter blast with strong knockback. Six shells.',stats:{shotgun:true}},
  {id:'underEMP',name:'EMP projector',branch:'attachments',mode:'option',tier:1,cost:2,requires:['underLauncher','emp'],description:'A directed pulse for shielded machines.',effect:'T: a short-range EMP cone. Four capacitor charges.',stats:{emp:true}},
  {id:'underGrapple',name:'Line launcher',branch:'attachments',mode:'option',tier:1,cost:2,requires:['underLauncher','grapple'],description:'A fast tether that leaves your device slot free.',effect:'T: pull toward the cursor up to 260 units. Six seconds to rewind.',stats:{grapple:true}},
  {id:'underShield',name:'Folding gun shield',branch:'attachments',mode:'option',tier:1,cost:2,requires:['underShotgun','riot'],description:'A shield that deploys around the receiver.',effect:'T: toggle frontal bullet protection. Deployed shield slows movement by 30%.',stats:{shield:true}},
  {id:'underFlame',name:'Thermite sprayer',branch:'attachments',mode:'option',tier:1,cost:2,requires:['underShotgun','incendiary'],description:'A short-lived flame jet for clearing a doorway.',effect:'T: lay a burning strip in front of you. Five fuel charges.',stats:{flame:true}},
);
// Expansion: [id, name, branch, mode, cost, requires, description, effect, stats]
const expansion = [
  ['ricochet','Ricochet carbine','weapons','option',2,['smg'],'Geometry-aware automatic fire.','Rounds bounce off walls twice, so you can shoot around corners.',{rate:.12,damage:15,speed:680,spread:.06,range:900,bounce:2}],
  ['glaive','Return glaive','weapons','option',2,['needler'],'A spinning blade on a programmed flight path.','A blade flies to full range, then returns, cutting everything on both legs.',{rate:.7,damage:34,speed:520,spread:0,range:520,returning:true,pierce:true}],
  ['harpoon','Harpoon gun','weapons','option',2,['shotgun'],'A tether with opinions about personal space.','Hits drag targets toward you, out of cover and into melee range.',{rate:.9,damage:30,speed:820,spread:0,range:520,pull:true}],
  ['mortar','Pocket mortar','weapons','option',3,['autoshot','frag'],'Indirect fire from a weapon you can carry.','Click lobs explosive shells over walls onto the cursor. 1.3 s between shells.',{rate:1.3,damage:90,range:750,mortar:true}],
  ['cutter','Cutting beam','weapons','option',3,['railgun','laser'],'An industrial laser with the safety removed.','Hold for a continuous instant beam that slices through breakable walls.',{rate:.06,damage:9,range:520,spread:0,laser:true,cutter:true}],
  ['laser','Laser projection','ammo','option',2,['ap'],'Light does not need to be led.','No travel time: every shot hits instantly along a visible beam.',{laser:true,damageMult:.85}],
  ['tracker','Tracker darts','ammo','option',1,['rubber'],'Tag them once, find them forever.','Hit targets stay visible for the rest of the mission, through walls and fog.',{track:true,damageMult:.8}],
  ['tranq','Tranquilizer darts','ammo','option',2,['rubber'],'A delayed but very persuasive argument.','Any human hit falls unconscious three seconds later. Robots ignore it.',{tranq:true,nonlethal:true,damageMult:.2}],
  ['explosiveSlug','Explosive slugs','ammo','option',2,['incendiary'],'Every bullet is a small demolition contract.','Each impact detonates in a 50-unit blast that also cracks light cover.',{blastRound:true,damageMult:.8}],
  ['graviton','Graviton slugs','ammo','option',2,['cryo'],'Rounds with their own gravitational policy.','Impacts pull nearby enemies into a tight cluster for one second.',{graviton:true}],
  ['splitter','Splitter shells','ammo','option',3,['ap','explosiveSlug'],'Shells that refuse to stop at walls.','On wall impact, shells burst into five ricocheting fragments.',{split:true}],
  ['jumpjet','Jump jets','chassis','option',2,['runner'],'Vertical solutions to horizontal problems.','Space: leap over walls toward the cursor; landing staggers nearby enemies.',{armor:25,jump:true}],
  ['hover','Hover skirt','chassis','option',2,['runner','hazmat'],'Never touch the ground again.','Glide over fire, acid and napalm unharmed; sprinting makes no noise.',{armor:30,hover:true,speed:1.1}],
  ['reactive','Reactive plating','chassis','option',2,['riot'],'Armor that punches back.','Melee attackers are blasted away and stunned; rocket damage halved.',{armor:90,reactive:true,speed:.92}],
  ['mimic','Mimic skin','chassis','option',3,['ghost'],'Become part of the wall.','Stand still for 1.5 seconds to become invisible until you move or fire.',{armor:20,mimic:true}],
  ['ram','Breaching ram','chassis','option',3,['exo'],'A frame built for doors that are not doors.','Sprinting into enemies knocks them down; sprinting through breakable cover demolishes it.',{armor:150,ram:true,radius:13,speed:.95}],
  ['sight','Laser sight','optics','toggle',1,['standard'],'A red line that tells the truth.','Shows the exact line of fire to the first wall and halves weapon spread.',{sight:true}],
  ['overview','Overhead feed','optics','passive',2,['cybereyes'],'A drone camera permanently above your head.','The tactical camera zooms out 35%, showing far more of the battlefield.',{overview:true}],
  ['seismic','Seismic sensor','optics','toggle',2,['radar'],'Footsteps are data.','Moving enemies within 650 units ripple on screen and minimap, even cloaked ninjas.',{seismic:true}],
  ['echo','Echo pulse','optics','option',2,['sonar'],'Shout at the walls and listen.','Every four seconds, reveal everything within 320 units for a moment, including ninjas.',{echo:true}],
  ['compass','Threat compass','optics','passive',2,['targeting'],'Know who is aiming at you.','Screen-edge arrows point to every hostile that can currently see you.',{compass:true}],
  ['scanner','Ping scanner','gadget','option',1,['hack'],'A loud question with useful answers.','Q: tag every enemy within 900 units for five seconds.',{scanner:true}],
  ['barrier','Barrier projector','gadget','option',2,['breacher'],'Cover on demand.','Q: raise a bulletproof wall across your aim for eight seconds.',{barrier:true}],
  ['disguise','Holo disguise','gadget','option',2,['decoy'],'Wear their uniform. Literally.','Q: for 10 seconds enemies ignore you unless you shoot or come within 60 units.',{disguise:true}],
  ['hackDrone','Intrusion drone','gadget','option',3,['advancedHack'],'Delegate the hacking.','Q: send a drone to the cursor. It hacks any terminal there while you fight elsewhere.',{hack:true,hackDrone:true}],
  ['mindjack','Neural hijack','gadget','option',3,['advancedHack','cqc'],'Rent someone else\'s nervous system.','Q: the nearest human within 240 fights for you for 10 seconds, then collapses.',{mindjack:true}],
  ['camera','Camera grenade','grenade','option',1,['smoke'],'An eye you can throw.','G: sticks where it lands and shares vision within 260 units for 40 seconds.',{camera:true}],
  ['noise','Noise maker','grenade','option',1,['flash'],'A very convincing distraction.','G: every enemy within 600 units leaves its post to investigate the landing point.',{noise:true}],
  ['sticky','Sticky charge','grenade','option',2,['frag'],'Personal delivery.','G: attaches to the nearest enemy where it lands; detonates 1.5 s later for 260 damage.',{sticky:true}],
  ['tesla','Tesla coil','grenade','option',2,['emp'],'A small thunderstorm in a can.','G: zaps the nearest enemy within 170 units every half second for eight seconds.',{tesla:true}],
  ['foam','Foam barricade','grenade','option',2,['cryoBomb'],'Instant architecture.','G: hardens into bulletproof cover where it lands for 25 seconds.',{foam:true}],
  ['cluster','Cluster bomb','grenade','option',3,['frag','mine'],'One throw, six problems.','G: bursts into six bomblets that scatter across a wide area.',{cluster:true}],
  ['dropPod','Drop pod','support','toggle',2,['supply'],'Arrive from orbit, on your terms.','Choose any landing point during preparation. Landing stuns nearby enemies.',{dropPod:true}],
  ['intel','Pre-operation intel','support','passive',1,['surveillance'],'Know the guard rotation before you arrive.','Enemy starting positions and types are shown on the preparation map.',{intel:true}],
  ['exfil','Exfil planner','support','passive',2,['supply'],'Pick your exit before you pick a fight.','Choose one of three extraction zones during preparation.',{exfil:true}],
  ['forwardCache','Forward sentry cache','support','passive',2,['turret'],'A sentry, waiting where you said.','Place a friendly sentry anywhere on the map during preparation.',{cache:true}],
  ['gridCut','Grid sabotage','support','toggle',2,['recon','emp'],'Pull the plug on a district.','Choose a 420-unit area in preparation; its robots start offline for 25 seconds.',{gridCut:true}],
  ['salvo','Opening salvo','support','option',3,['airstrike'],'Start the mission with an announcement.','Mark a target in preparation; an orbital strike hits it four seconds after landing.',{salvo:true}],
  ['sniperTeam','Overwatch sniper','support','option',3,['overwatch','marksman'],'A friend on the rooftop.','Position a sniper in preparation. They shoot enemies you can see within 900 units.',{sniperTeam:true}],
  ['interrogate','Field interrogation','training','passive',1,['cqc'],'Unconscious guards know things.','E on an incapacitated human reveals every hostile for 12 seconds.',{interrogate:true}],
  ['lightstep','Light step','training','passive',1,['roll'],'Run like nobody is listening.','Sprinting no longer alerts nearby enemies.',{lightstep:true}],
  ['packmule','Pack discipline','training','passive',1,['scavenger'],'Pockets inside pockets.','Each grenade type on your belt carries two extra charges.',{packmule:true}],
  ['deadeye','Deadeye stance','training','passive',2,['execution'],'Stillness is accuracy.','While standing still: zero spread and +50% weapon damage.',{deadeye:true}],
  ['rhythm','Killing rhythm','training','passive',2,['execution'],'Momentum as a weapon.','Each kill doubles your fire rate for three seconds.',{rhythm:true}],
  ['bayonet','Bayonet lunge','attachments','option',1,['pistol'],'The oldest underbarrel attachment.','T: lunge 140 units at the cursor, stabbing everything in the path. Unlimited.',{bayonet:true}],
  ['underSmoke','Smoke mortar','attachments','option',1,['underLauncher'],'Concealment at range.','T: launch an impact smoke shell. Four shells.',{smokeShell:true}],
  ['underTaser','Tether taser','attachments','option',2,['underShotgun','shock'],'A long-distance handshake.','T: stun one human up to 260 units away for five seconds. Five cartridges.',{taser:true}],
  ['underCamera','Camera dart launcher','attachments','option',2,['underLauncher','camera'],'Plant eyes from across the room.','T: fire a camera dart that shares vision within 220 units for 30 seconds. Four darts.',{cameraDart:true}],
  ['baton','Shock baton','melee','option',1,['cqc'],'Policing, but portable.','R: stun humans and robots for three seconds. Non-lethal; no CQC needed.',{kind:'baton',damage:35,reach:60,arc:.9,stun:3,nonlethal:true,cooldown:.7}],
  ['katana','Mono-katana','melee','option',2,['baton'],'An edge one molecule wide.','R: lethal 140° sweep that hits every enemy within 75 units.',{kind:'katana',damage:110,reach:75,arc:1.22,cooldown:.8}],
  ['hammer','Kinetic hammer','melee','option',2,['baton'],'Construction equipment, repurposed.','R: ground slam knocks back everything within 110 and shatters breakable cover.',{kind:'hammer',damage:50,reach:110,arc:Math.PI,knockback:120,cooldown:1.6}],
  ['backstab','Assassin\'s angle','melee','passive',2,['baton'],'Everyone has a blind spot.','Melee strikes from behind an unaware enemy are instant takedowns.',{backstab:true}],
  ['footwork','Lunge footwork','melee','passive',1,['baton'],'Close the distance before they notice.','Melee reach +30 units; swings recover 40% faster.',{reachBonus:true}],
  ['mantis','Mantis blades','melee','option',3,['katana'],'Forearm-mounted bad news.','R: lunge up to 160 units onto the nearest target in front of you and strike for 140.',{kind:'mantis',damage:140,reach:160,arc:.8,antiArmor:true,cooldown:2.2}],
  ['monowire','Monowire whip','melee','option',3,['katana'],'Invisible until it is too late.','R: a 170-unit whip cuts every enemy along its line, ignoring shields.',{kind:'wire',damage:90,reach:170,arc:.05,antiArmor:true,cooldown:1.2}],
  ['parry','Bullet parry','melee','passive',2,['katana'],'Return to sender.','Melee swings reflect enemy bullets in the arc back at their shooters.',{parry:true}],
  ['thunder','Thunder gauntlet','melee','option',3,['hammer','shock'],'A punch with a power bill.','R: a strike that arcs lightning to five nearby enemies. Shocks machines.',{kind:'thunder',damage:60,reach:65,arc:1,emp:true,cooldown:2}],
  ['livestream','Combat livestream','economy','toggle',1,['pistol'],'Your violence, now with an audience.','Earn 25 credits per kill or takedown, but enemy sight grows 80% and your broadcast alerts guards within 700 units every six seconds.',{livestream:true}],
  ['sponsorship','Sponsor overlays','economy','passive',2,['livestream'],'Sell the empty space around your crosshair.','While livestreaming, each kill or takedown earns another 10 credits.',{sponsorship:true}],
  ['humaneBounty','Live acquisition bounties','economy','passive',1,['cqc'],'Living assets retain resale value.','Each non-lethal takedown earns 30 credits, even on failed contracts.',{humaneBounty:true}],
  ['scrapBroker','Scrap brokerage','economy','passive',2,['scavenger'],'Arrange collection before making the wreck.','Each defeated robot earns 20 credits automatically. Revived units never pay twice.',{scrapBroker:true}],
  ['eliteBounty','High-value warrants','economy','passive',3,['scrapBroker','sponsorship'],'Premium rates for premium opposition.','Each defeated elite earns 60 extra credits, even if extraction fails.',{eliteBounty:true}],
  ['completionBond','Completion bonds','economy','passive',2,['humaneBounty'],'A small position in your own survival.','Successful extraction earns 100 extra credits in addition to the contract reward.',{completionBond:true}],
  ['researchDividend','Research dividends','economy','passive',3,['completionBond','surveillance'],'License the telemetry as well as the footage.','Successful extraction awards one additional research intel point.',{researchDividend:true}],
  ['speedDividend','Express settlement','economy','passive',3,['completionBond','roll'],'The faster the delivery, the lower the overhead.','Complete and extract within 180 seconds for a bonus worth 15% of the base contract reward.',{speedDividend:true}],
  ['lossInsurance','Failure insurance','economy','passive',2,['scrapBroker'],'Even failure can be a billable event.','A failed real contract pays 120 emergency credits. Simulations never pay.',{lossInsurance:true}],
  ['missionSimulation','Mission simulation','support','passive',2,['surveillance'],'Rent a future before committing to it.','Preparation: play a rehearsal with the same seed, kit and placements. No rewards, discoveries, service record or contract consumption.',{simulation:true}],
  ['microMissiles','Micro-missile satellite','support','toggle',3,['satellite','airstrike'],'An orbital platform with a very small ammunition budget.','Satellite coverage launches a telegraphed 10-damage missile every two seconds at a visible hostile. Survivors flee coverage. Jammers and blindness block targeting.',{microMissiles:true}],
  ['missileGuidance','Precision missile bus','support','passive',3,['microMissiles','targeting'],'Less waste per orbital delivery.','Satellite micro-missiles deal 16 damage instead of 10; plating still reduces damage.',{missileGuidance:true}],
  ['signalScrambler','Squad-band scrambler','support','toggle',2,['surveillance','emp'],'Fill the guards\' radio band with corporate hold music.','Humanoid squad alerts reach only 180 units instead of 360. Spotter drones retain their dedicated network.',{signalScrambler:true}],
  ['patrolAnalysis','Exfil threat analysis','optics','passive',2,['targeting','surveillance'],'Predict the welcome committee.','When an extraction interception begins, mark its participating hostiles for eight seconds.',{patrolAnalysis:true}],
  ['combatTriage','Acquisition triage','training','passive',2,['escort','cqc'],'A clean arrest leaves time to patch yourself up.','Every non-lethal takedown restores eight health, up to your maximum.',{combatTriage:true}],
  ['fastExtraction','Hot extraction drill','training','passive',2,['escort','roll'],'Practice getting aboard before anyone objects.','Extraction requires only 0.8 seconds holding E instead of 1.2 seconds.',{fastExtraction:true}],
];
for(const [id,name,branch,mode,cost,requires,description,effect,stats] of expansion)TECH.push({id,name,branch,mode,cost,tier:cost-1,requires,description,effect,stats});
// Capstones: one per combat branch. [id, name, branch, requires, description, effect]
const capstones = [
  ['afterimage','Afterimage echo','weapons',['minigun','arcgun'],'You were standing there a second ago. So was your gun.','A hologram trails one second behind you and repeats every shot you fire from where you stood. Step out, shoot, duck back: your echo keeps the fight going in the open.'],
  ['hangfire','Hangfire rounds','ammo',['nanite','smart'],'A miss is only a delay.','Rounds that miss stop in mid-air instead of hitting walls or fading out. Press V to send every hanging round at the cursor at once. Up to 60 rounds; rockets and special effects included.'],
  ['hardpoints','Ablative hardpoints','chassis',['juggernaut','aegis'],'Wear one frame over another.','Mount a second, outer frame over your powered frame. When its armor breaks, it detonates and falls away, and you fight on in the inner frame with fresh armor.'],
  ['panopticon','Panopticon uplink','optics',['oracle','xray'],'The city has cameras. Now they are yours.','Every hostile is visible at all times, through walls, fog and cloaks, with its detection radius drawn around it. Every starting position is shown on the preparation map.'],
  ['cortical','Cortical relay','gadget',['masterHack','portal'],'Your body is a leased asset.','C: jump your mind into the human nearest the cursor, up to 450 units away. You wake in their body at full health; your old body stays behind as a decoy. If you die, you jump once automatically.'],
  ['fractal','Fractal payload','grenade',['stasis','blackout'],'Every grenade contains three smaller grenades.','Every grenade you throw or launch splits on detonation into three copies of itself that scatter and go off again: three smoke clouds, three gravity wells, three minefields.'],
  ['takeover','Hostile takeover','support',['artillery','overwatch'],'Everyone has a price. You have a budget.','B: buy out every regular hostile within 240 units of the cursor. They follow you and fight for you for the rest of the mission. Each contract bought costs ₡60 from the payout. 60 s cooldown.'],
  ['dejavu','Déjà vu protocol','training',['berserk','shadow'],'You have done this before. It went worse.','Z: snap back to where you were three seconds ago and recover any health and armor lost since then. Enemies keep everything you did to them. 18 s cooldown.'],
  ['gravsled','Grav-sled receiver','attachments',['underEMP','underTaser'],'The gun can work without you.','Y: launch your primary weapon on its underbarrel sled to the cursor. It hovers there, firing your weapon and ammunition at every hostile it can see for 15 seconds, while you fight with a sidearm. Y again recalls it.'],
  ['severance','Severance','melee',['mantis','monowire'],'Time stops. You do not.','Hold R: time slows to a crawl while you mark up to eight visible hostiles within 450 units. Release to blink through all of them in sequence, striking each at triple melee damage. 15 s cooldown.'],
];
// Saves from before the capstone redesign keep the research points they spent.
export const RENAMED_TECH = {twinLink:'afterimage',hybridMag:'hangfire',dualCore:'cortical',bandolier:'fractal',priority:'takeover',flowState:'dejavu',twinRail:'gravsled',bladeDance:'severance'};
export const CAPSTONE_KEYS = {afterimage:null,hangfire:'V',hardpoints:null,panopticon:null,cortical:'C',fractal:null,takeover:'B',dejavu:'Z',gravsled:'Y',severance:'Hold R'};
for(const [id,name,branch,requires,description,effect] of capstones)TECH.push({id,name,branch,mode:'passive',cost:4,tier:3,requires,description,effect,stats:{},capstone:true});
export const TECH_BY_ID = Object.fromEntries(TECH.map(t=>[t.id,t]));
export const STARTER = ['pistol','kinetic','vest','standard','hack','frag','none','cqc'];
export const SLOT_BRANCH = {weapon:'weapons',ammo:'ammo',chassis:'chassis',optics:'optics',gadget:'gadget',grenade:'grenade',support:'support',training:'training'};
export const DEFAULT_LOADOUT = {weapon:'pistol',ammo:'kinetic',chassis:'vest',optics:'standard',gadget:'hack',grenade:'frag',support:'none',training:'cqc'};
export const TOGGLE_EFFECTS = {
  vest:{armor:60,speed:.9},hazmat:{hazmat:true,armor:20,speed:.94},nvg:{night:true},
  thermal:{thermal:true},radar:{radar:true},sonar:{sonar:true},xray:{xray:true},
  silencer:{silent:true},satellite:{satellite:true},
  sight:{sight:true},seismic:{seismic:true},dropPod:{dropPod:true},gridCut:{gridCut:true},
  livestream:{livestream:true},microMissiles:{microMissiles:true},signalScrambler:{signalScrambler:true},
};
export const TOGGLE_NOTES = {
  vest:'+60 armor; movement -10%. Can be worn over a frame.',
  hazmat:'Sealed against toxins and fire; +20 armor; movement -6%.',
  nvg:'Restores vision range at night. No movement penalty.',
  thermal:'Human heat signatures through walls within 230 units.',
  radar:'Moving targets through walls within 380 units.',
  sonar:'Gunfire reveals its source for five seconds.',
  xray:'All targets through walls within 330 units.',
  silencer:'No muzzle flash or gunshot alert. Works with any weapon.',
  satellite:'Aim a permanent 340-unit reveal circle during preparation.',
  sight:'Red line of fire to the first wall; weapon spread halved.',
  seismic:'Ripples show moving enemies within 650 units through walls.',
  dropPod:'Pick your landing point during preparation.',
  gridCut:'Pick a district during preparation; its robots start offline.',
  livestream:'+25 credits per defeat; +80% enemy sight and a 700-unit broadcast alert every six seconds.',
  microMissiles:'Satellite targets one hostile every two seconds. Weak missiles warn before impact; survivors flee coverage.',
  signalScrambler:'Halves humanoid squad-radio reach to 180 units.',
};
// Capstone-granted extra slots: slot -> [primary slot, capstone id]
export const EXTRA_SLOTS = {chassis2:['chassis','hardpoints']};
const LEGACY_SLOTS = ['weapon2','ammo2','gadget2','support2','underbarrel2'];
export function slotBranch(slot) {
  const base=EXTRA_SLOTS[slot]?.[0]||slot;
  return base==='underbarrel'?'attachments':base==='melee'?'melee':SLOT_BRANCH[base];
}
export function modernLoadout(loadout) {
  const result={...loadout,underbarrel:loadout.underbarrel||null,melee:loadout.melee||null,toggles:{...loadout.toggles}};
  for(const slot of Object.keys(EXTRA_SLOTS))result[slot]=loadout[slot]||null;
  for(const slot of LEGACY_SLOTS)delete result[slot];
  if(!loadout.toggles)for(const [slot,id] of Object.entries(loadout))if(TECH_BY_ID[id]?.mode==='toggle') {
    result.toggles[id]=true;
    result[slot]=DEFAULT_LOADOUT[slot];
  }
  for(const [slot,id] of Object.entries(result))if(TECH_BY_ID[id]?.mode==='passive')result[slot]=DEFAULT_LOADOUT[slot];
  return result;
}
function mergeStats(target,stats) {
  for(const [key,value] of Object.entries(stats)) {
    if(key==='armor')target.armor=(target.armor||0)+value;
    else if(key==='speed')target.speed=(target.speed||1)*value;
    else if(typeof value==='boolean')target[key]=!!(target[key]||value);
    else target[key]=value;
  }
}
export function composeGear(loadout,{unlocked=[]}={}) {
  const gear={cap:{},shell:null,economy:{}};
  for(const tech of TECH)if(tech.capstone&&unlocked.includes(tech.id))gear.cap[tech.id]=true;
  for(const slot of [...Object.keys(SLOT_BRANCH),'underbarrel','melee']) {
    const tech=TECH_BY_ID[loadout[slot]];
    gear[slot]={...(loadout.toggles&&tech?.mode==='toggle'?{}:tech?.stats||{})};
  }
  const second=slot=>{
    const [,cap]=EXTRA_SLOTS[slot],tech=TECH_BY_ID[loadout[slot]];
    return gear.cap[cap]&&tech&&tech.branch===slotBranch(slot)&&tech.mode==='option'&&unlocked.includes(tech.id)?tech.stats:null;
  };
  // The outer frame is a complete chassis of its own, worn until its armor breaks.
  if(second('chassis2'))gear.shell=composeGear({...loadout,chassis:loadout.chassis2,chassis2:null},{unlocked}).chassis;
  for(const tech of TECH)if(tech.mode==='passive'&&!tech.capstone&&unlocked.includes(tech.id))mergeStats(gear[['training','optics','support','melee','economy'].includes(tech.branch)?tech.branch:'chassis'],tech.stats);
  for(const [id,enabled] of Object.entries(loadout.toggles||{}))if(enabled&&TOGGLE_EFFECTS[id]) {
    const branch=TECH_BY_ID[id].branch;
    mergeStats(gear[['chassis','optics','support','economy'].includes(branch)?branch:'gadget'],TOGGLE_EFFECTS[id]);
  }
  if(gear.cap.panopticon)gear.support.intel=true;
  return gear;
}
export const ENEMIES = {
  gunner:{name:'Gunner',hp:65,speed:62,damage:10,rate:1.4,range:330,color:'#e88d78',radius:10,icon:'G'},
  drone:{name:'Drone',hp:45,speed:110,damage:7,rate:1,range:240,color:'#d9a0e5',radius:8,robot:true,icon:'D'},
  rocketeer:{name:'Rocketeer',hp:75,speed:44,damage:32,rate:3.8,range:480,color:'#efb271',radius:11,rocket:true,icon:'R'},
  mech:{name:'Mech',hp:240,speed:32,damage:18,rate:.85,range:360,color:'#d29dd9',radius:18,robot:true,armor:true,icon:'M'},
  shield:{name:'Shield bearer',hp:100,speed:45,damage:13,rate:1.8,range:200,color:'#efcb82',radius:13,armor:true,shield:true,icon:'S'},
  sniper:{name:'Sniper',hp:50,speed:28,damage:28,rate:3,range:650,color:'#ee857d',radius:9,icon:'N'},
  stalker:{name:'Cloaked stalker',hp:55,speed:120,damage:18,rate:1.5,range:55,color:'#9eabd0',radius:9,cloak:true,icon:'C'},
  hound:{name:'Cyberhound',hp:65,speed:145,damage:12,rate:1,range:35,color:'#b19dde',radius:9,robot:true,icon:'H'},
  turret:{name:'Security turret',hp:95,speed:0,damage:12,rate:.8,range:360,color:'#c6a3df',radius:12,robot:true,armor:true,icon:'T'},
  medic:{name:'Combat medic',hp:60,speed:60,damage:7,rate:2,range:260,color:'#a7c894',radius:10,heal:true,icon:'+'},
  jammer:{name:'Jammer drone',hp:80,speed:50,damage:6,rate:2,range:200,color:'#b993e0',radius:11,robot:true,jammer:true,icon:'J'},
  vip:{name:'Executive',hp:100,speed:85,damage:8,rate:2,range:180,color:'#faf09d',radius:11,icon:'V'},
  ninja:{name:'Ninja',hp:70,speed:165,damage:24,rate:.8,range:38,color:'#7ad1c6',radius:9,ninja:true,melee:true,icon:'K',shape:'diamond'},
  swarmer:{name:'Swarm carrier',hp:120,speed:38,damage:0,rate:3.5,range:560,color:'#e7a85a',radius:14,robot:true,carrier:true,icon:'W',shape:'hex'},
  fpv:{name:'FPV drone',hp:12,speed:230,damage:26,rate:1,range:22,color:'#ffcf5a',radius:5,robot:true,kamikaze:true,blast:70,minion:true,icon:'f',shape:'tri'},
  flamer:{name:'Flamethrower',hp:90,speed:52,damage:4,rate:.12,range:170,color:'#ff7a3d',radius:11,flamer:true,icon:'F'},
  grenadier:{name:'Grenadier',hp:70,speed:50,damage:30,rate:3.2,range:420,color:'#d8c25a',radius:10,lobber:true,icon:'B'},
  charger:{name:'Charger',hp:150,speed:58,damage:30,rate:1,range:40,color:'#e66363',radius:14,armor:true,shield:true,charger:true,icon:'!',shape:'square'},
  heavy:{name:'Heavy gunner',hp:220,speed:30,damage:5,rate:.12,range:380,color:'#c98a6b',radius:15,armor:true,minigun:true,icon:'H',shape:'square'},
  spider:{name:'Spider mine',hp:30,speed:120,damage:40,rate:1,range:24,color:'#8fd16b',radius:7,robot:true,cloak:true,kamikaze:true,blast:90,icon:'s',shape:'x'},
  emptech:{name:'EMP technician',hp:60,speed:58,damage:6,rate:2.2,range:320,color:'#5fb8ff',radius:10,empShot:true,icon:'E'},
  netrunner:{name:'Netrunner',hp:50,speed:48,damage:0,rate:6,range:420,color:'#4fe0c0',radius:10,netrunner:true,icon:'N',shape:'hex'},
  aegis:{name:'Aegis drone',hp:70,speed:95,damage:0,rate:9,range:0,color:'#8fb4ff',radius:9,robot:true,aegis:true,icon:'A',shape:'hex'},
  phantom:{name:'Phantom sniper',hp:55,speed:40,damage:40,rate:3.4,range:900,color:'#c9d4ea',radius:9,cloak:true,phantom:true,icon:'P',shape:'diamond'},
  spotter:{name:'Spotter drone',hp:40,speed:80,damage:0,rate:5,range:500,color:'#ffe27a',radius:8,robot:true,spotter:true,icon:'O',shape:'tri'},
  mortarTeam:{name:'Mortar team',hp:80,speed:26,damage:34,rate:4.2,range:1100,color:'#b6a070',radius:12,mortar:true,icon:'M',shape:'square'},
  // Elite opposition: appears from threat 6 upward.
  juggernaut:{name:'Juggernaut',hp:650,speed:28,damage:7,rate:.09,range:400,color:'#ff6a4a',radius:19,armor:true,minigun:true,unstoppable:true,elite:true,icon:'J',shape:'square'},
  riotCaptain:{name:'Riot captain',hp:300,speed:48,damage:16,rate:1.2,range:240,color:'#ffd36a',radius:15,armor:true,shield:true,ward:true,elite:true,icon:'C',shape:'hex'},
  assassinDrone:{name:'Assassin drone',hp:70,speed:215,damage:34,rate:.7,range:30,color:'#c78cff',radius:7,robot:true,cloak:true,melee:true,elite:true,icon:'a',shape:'tri'},
  titan:{name:'Titan mech',hp:950,speed:24,damage:38,rate:2.6,range:560,color:'#ff7bd5',radius:25,robot:true,armor:true,rocket:true,volley:3,unstoppable:true,elite:true,icon:'T',shape:'hex'},
  warden:{name:'Revival warden',hp:180,speed:55,damage:9,rate:1.6,range:280,color:'#7dffb0',radius:12,heal:true,reviver:true,elite:true,icon:'W',shape:'diamond'},
  hunter:{name:'Hunter-killer',hp:200,speed:150,damage:14,rate:.45,range:280,color:'#ff4f6e',radius:11,robot:true,hunter:true,elite:true,icon:'H',shape:'tri'},
  shieldbreaker:{name:'Shieldbreaker',hp:120,speed:36,damage:30,rate:3,range:950,color:'#58d8ff',radius:10,cloak:true,phantom:true,armorBreak:true,elite:true,icon:'B',shape:'diamond'},
  berserker:{name:'Berserker',hp:320,speed:70,damage:42,rate:1,range:40,color:'#ff3d3d',radius:15,armor:true,charger:true,frenzy:true,elite:true,icon:'!',shape:'square'},
  hiveQueen:{name:'Hive queen',hp:480,speed:30,damage:0,rate:3,range:620,color:'#ffb000',radius:18,robot:true,armor:true,carrier:true,brood:5,elite:true,icon:'Q',shape:'hex'},
  samurai:{name:'Cyber samurai',hp:240,speed:175,damage:48,rate:.75,range:42,color:'#ff9ae0',radius:11,melee:true,deflect:true,elite:true,icon:'S',shape:'diamond'},
};
export const ENEMY_COLORS={human:'#e88d78',robot:'#b19dde',armor:'#efcb82'};
const dossiers={
  gunner:['The cheapest name on a corporate security invoice.','Closes to rifle range and fires measured shots.'],
  drone:['An airborne camera with an ammunition allowance.','Fast ranged machine; EMP disables it effectively.'],
  rocketeer:['Demolition personnel reassigned to personnel demolition.','Fires slow explosive rockets from long range. Keep moving.'],
  mech:['A factory loader leased to the security division.','Slow armored machine with sustained fire; use EMP or penetrators.'],
  shield:['Every corridor is a potential picket line.','Armor and a frontal shield resist bullets. Flank, stun or bypass plating.'],
  sniper:['Paid to wait, rewarded when you stop moving.','Engages at 650 units; fragile when approached.'],
  stalker:['A nondisclosure agreement with legs.','Cloaked close-range attacker; thermal sensors reveal it.'],
  hound:['The loyalty firmware is not available for purchase.','Fast robotic quadruped that rushes into biting range.'],
  turret:['A fixed-term employee in the most literal sense.','Immobile armored gun platform. Break line of sight or use EMP.'],
  medic:['Corporate healthcare is available to approved personnel only.','Heals nearby hostiles while contributing light gunfire.'],
  jammer:['Your subscription to reality has been interrupted.','Suppresses nearby electronics and satellite targeting; prioritize it.'],
  vip:['An executive whose exit package includes armed escorts.','Flees toward a private exit on assassination jobs. Capture contracts require a living takedown.'],
  ninja:['Their personnel file is mostly redacted invoices.','Very fast melee human, hard to see beyond 110 units; can dodge ranged hits.'],
  swarmer:['A mobile warehouse for disposable aggression.','Launches packs of explosive FPV drones; destroy the carrier early.'],
  fpv:['A camera, a motor, and a single-use employment contract.','Very fast flying suicide drone; shoot it before contact.'],
  flamer:['The fire-safety seminar was interpreted creatively.','Short-range flame shots leave dangerous burning ground.'],
  grenadier:['Specializes in delivering problems over walls.','Lobs telegraphed explosives; leave the marked impact area.'],
  charger:['A door-opening specialist without a door-opening tool.','Winds up a shielded charge. Bait it into cover to stun it.'],
  heavy:['A support weapon with a person attached.','Armored minigunner spins up before sustained fire. Flank or use armor-piercing attacks.'],
  spider:['Pest control has been outsourced to the pests.','Cloaked crawling mine that detonates on contact. Detect and shoot at range.'],
  emptech:['Responsible for involuntary hardware refreshes.','EMP projectiles disrupt your electronics; fight away from other threats.'],
  netrunner:['A hostile administrator of your personal space.','Hijacks nearby friendly machines or temporarily blinds your optics.'],
  aegis:['Asset protection, without the asset consent.','Follows and wards other hostiles, heavily reducing their incoming damage.'],
  phantom:['The last thing on the skyline is usually not a bird.','Cloaked marksman with a visible aiming windup and very long reach.'],
  spotter:['One small sensor, an entire response department.','Signals your position to hostiles within 700 units. Its dedicated network resists squad scrambling.'],
  mortarTeam:['They do not need to see the quarterly damage.','Bombards last-known positions from extreme range; move after being spotted.'],
  juggernaut:['A pension fund converted into walking armor.','Elite plated minigunner; stuns last at most half a second.'],
  riotCaptain:['Authorized to protect the people protecting the property.','Shielded elite wards nearby squad members. Separate it from the group.'],
  assassinDrone:['The assassination budget no longer includes a pilot.','Extremely fast cloaked melee machine; EMP buys breathing room.'],
  titan:['The building permit listed it as mobile infrastructure.','Massive armored mech launches three-rocket volleys and shrugs off long stuns.'],
  warden:['Death is not an approved reason to miss a shift.','Heals allies and revives nearby dead regulars. Takedowns cannot be revived.'],
  hunter:['Your location was included in the licensing agreement.','Fast machine that always knows your position, even while you are cloaked.'],
  shieldbreaker:['Designed by someone who hated defensive procurement.','Cloaked precision elite; charged shots strip your armor. Break its aiming line.'],
  berserker:['The risk assessment was filed as a challenge.','Armored elite chains frequent, punishing charges. Bait it into cover.'],
  hiveQueen:['An entire drone department in one chassis.','Armored elite carrier releases five explosive drones per brood.'],
  samurai:['An antique honor code running on current-generation hardware.','Fast human duelist deflects frontal projectiles. Attack from behind or use explosives and stuns.'],
};
for(const [id,e] of Object.entries(ENEMIES)) {
  e.color=e.robot?ENEMY_COLORS.robot:ENEMY_COLORS.human;
  e.shape=!e.robot?'circle':id==='hound'?'ellipse':id==='spider'?'x':id==='turret'?'square':e.carrier||e.armor||e.aegis?'hex':e.shape==='tri'?'tri':'diamond';
  [e.lore,e.behaviour]=dossiers[id];
}
export const ELITES = Object.keys(ENEMIES).filter(id=>ENEMIES[id].elite);
export const MAX_THREAT = 15;
export const MISSIONS = [
  {id:'capture',name:'Non-lethal acquisition',verb:'Capture the executive',desc:'The board wants an interview, not a funeral. Incapacitate the executive and bring them to extraction.',requires:['nonlethal'],enemies:['gunner','shield','charger'],objective:'capture',base:600},
  {id:'assassinate',name:'Executive termination',verb:'Eliminate the executive',desc:'A hostile executive has outlived their usefulness. Confirm the kill, then leave the sector.',requires:[],enemies:['gunner','sniper','shield','phantom','spotter'],objective:'vip',base:650},
  {id:'purge',name:'Hostile liquidation',verb:'Neutralize every hostile',desc:'Clear the facility of rival security assets. Non-lethal methods are accepted; armed resistance is not.',requires:[],enemies:['gunner','drone','grenadier'],objective:'purge',base:550},
  {id:'rescue',name:'Asset recovery',verb:'Rescue the hostage',desc:'A valuable analyst is being held off-network. Release them and escort them alive to extraction.',requires:[],enemies:['gunner','stalker','ninja'],objective:'rescue',base:700},
  {id:'data',name:'Data extraction',verb:'Download the research archive',desc:'Steal a rival\'s research without corrupting it. A live intrusion deck is mandatory.',requires:['hack'],enemies:['gunner','drone','turret','netrunner','spotter'],objective:'hack',base:750},
  {id:'defend',name:'Perimeter retention',verb:'Defend the uplink for 60 seconds',desc:'Keep the corporate uplink online against reinforcement waves. Hold nearby to transmit.',requires:[],enemies:['gunner','hound','rocketeer','swarmer','charger'],objective:'defend',base:800},
  {id:'sabotage',name:'Industrial sabotage',verb:'Destroy two armored reactors',desc:'Permanently discontinue the rival\'s production line. Reactors resist ordinary ammunition.',requires:['breach'],enemies:['gunner','mech','heavy','aegis'],objective:'sabotage',base:950},
  {id:'courier',name:'Dead-drop interception',verb:'Collect the courier package',desc:'Beat rival security to a time-sensitive dead drop. Retrieve the case and extract within three minutes.',requires:[],enemies:['drone','stalker','gunner','ninja','spider'],objective:'courier',base:650,timer:180},
  {id:'blacksite',name:'Blacksite infiltration',verb:'Hack two isolated terminals',desc:'A research complex contains two separated data vaults. Both need live intrusion before extraction.',requires:['hack'],enemies:['sniper','turret','shield','phantom','emptech'],objective:'doubleHack',base:1000},
  {id:'jammer',name:'Signal restoration',verb:'Destroy the jammer array',desc:'Jammer drones are suppressing corporate communications. Destroy every jammer to re-open extraction.',requires:['antiRobot'],enemies:['jammer','mech','hound','swarmer','spider'],objective:'jammer',base:1100},
  {id:'convoy',name:'Convoy escort',verb:'Escort the cargo rover',desc:'A fragile autonomous rover must cross hostile territory. Stay close to guide it to the exit.',requires:[],enemies:['rocketeer','gunner','drone','mortarTeam','grenadier'],objective:'convoy',base:1000},
  {id:'contamination',name:'Hazardous reclamation',verb:'Retrieve the contaminated sample',desc:'A leaking bio-lab has become a toxic exclusion zone. A sealed chassis is required to handle the sample.',requires:['hazmat'],enemies:['hound','mech','gunner','flamer','spider'],objective:'sample',base:1100},
];
export const REQUIREMENTS = {
  nonlethal:['NON-LETHAL CAPTURE','CQC training, rubber/shock rounds, or neurogas. Killing the executive fails the contract.'],
  hack:['INTRUSION CAPABILITY','Equip an intrusion deck, remote intrusion, or ghost protocol.'],
  breach:['DEMOLITION CAPABILITY','Equip breach charges, thermite, a siege launcher, orbital support, or plasma rounds.'],
  antiRobot:['ANTI-MACHINE CAPABILITY','EMP, armor-piercing ammo, plasma, railgun, Tesla emitter, or combat intrusion.'],
  hazmat:['SEALED CHASSIS','Equip sealed hazmat or a bio-symbiote to collect the toxic sample.'],
};
export function capabilities(loadout,options={}) {
  const g=composeGear(loadout,options),s=g;
  return {
    nonlethal:!!(s.training.cqc||s.ammo.nonlethal||s.grenade.gas||s.melee.nonlethal||s.underbarrel.taser||s.gadget.mindjack),
    hack:!!s.gadget.hack,
    breach:!!(s.gadget.breach||s.grenade.breach||s.weapon.breach||s.support.airstrike||s.ammo.wall||s.underbarrel.launcher||s.weapon.mortar||s.weapon.cutter||s.ammo.blastRound||s.melee.kind==='hammer'||s.melee.kind==='thunder'||s.grenade.sticky||s.grenade.cluster),
    antiRobot:!!(s.ammo.emp||s.ammo.antiArmor||s.ammo.wall||s.weapon.emp||s.weapon.antiArmor||s.weapon.breach||s.grenade.emp||s.grenade.blackout||s.training.empMelee||s.gadget.convert||s.underbarrel.emp||s.grenade.tesla||s.melee.emp||s.melee.antiArmor||s.weapon.cutter),
    hazmat:!!(s.chassis.hazmat||g.shell?.hazmat),
    heavy:!!(s.chassis.heavy||g.shell?.heavy),
  };
}
export function rng(seed) {
  let a=seed>>>0;
  return ()=>{a+=0x6D2B79F5;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
}
export function generateContracts(cycle=0,seed=Date.now()) {
  const random=rng(seed);const pick=a=>a[Math.floor(random()*a.length)];
  const pool=cycle===0?['purge','data','capture','rescue']:null;
  return Array.from({length:4},(_,i)=>{
    const type=pool?MISSIONS.find(m=>m.id===pool[i]):pick(MISSIONS);
    const difficulty=Math.min(MAX_THREAT,1+Math.floor(cycle/2)+Math.floor(random()*2)+(i===3&&cycle>0?3:0));
    const time=pick(['DAY','NIGHT','RAIN']);
    const districts=['KABUKI TRANSIT','FOUNDRY NINE','GLASS MARKET','LOWER SPRAWL','DOCK 47','CINDER BLOCK'];
    const enemies=difficulty>=2?[...new Set([...type.enemies,pick(['medic','shield','sniper','rocketeer','drone','ninja','swarmer','flamer','grenadier','heavy','emptech','aegis','spotter','netrunner'])])]:[...type.enemies];
    const eliteCount=difficulty>=6?1+Math.floor((difficulty-6)/3):0,elites=[...ELITES];
    for(let k=0;k<eliteCount&&elites.length;k++)enemies.push(elites.splice(Math.floor(random()*elites.length),1)[0]);
    return {...type,enemies,contractId:`EC-${String(cycle+1).padStart(2,'0')}${i+1}${Math.floor(random()*90+10)}`,seed:Math.floor(random()*2**31),corp:Math.floor(random()*CORPS.length),district:pick(districts),difficulty,time,
      reward:type.base+difficulty*140+Math.max(0,difficulty-5)*160,research:2+difficulty+Math.max(0,difficulty-5),chooseTime:random()<.5,
      armored:difficulty>=3,night:time==='NIGHT'};
  });
}
export function readiness(contract,loadout,options={}) {
  const caps=capabilities(loadout,options),gear=composeGear(loadout,options);
  const missing=contract.requires.filter(r=>!caps[r]);
  if(TECH_BY_ID[loadout.weapon].stats.heavy&&!caps.heavy)missing.push('heavy');
  const warnings=[];
  if(gear.support.microMissiles&&!gear.support.satellite)warnings.push('Micro-missiles are offline: enable satellite coverage or research Persistent overwatch.');
  if(gear.economy.livestream)warnings.push('Livestream active: hostile sight +80%; your broadcast alerts guards within 700 units every six seconds.');
  if(contract.time==='NIGHT'&&!gear.optics.night&&!gear.optics.xray&&!gear.optics.thermal)warnings.push('Night operation: baseline optics severely limit vision.');
  if((contract.armored||contract.enemies.some(e=>ENEMIES[e]?.armor))&&!caps.antiRobot)warnings.push('Armored opposition: standard rounds are heavily resisted. Flank or bring a counter.');
  if(contract.enemies.includes('samurai'))warnings.push('Cyber samurai reported: they deflect bullets from the front. Use melee, explosives, fields, or shoot them from behind.');
  if(contract.enemies.includes('warden'))warnings.push('Revival warden reported: it raises fallen guards. Kill it first, or knock targets out instead.');
  if(contract.enemies.includes('hunter'))warnings.push('Hunter-killer reported: it always knows where you are. Stealth will not hide you from it.');
  if(contract.enemies.includes('shieldbreaker')&&gear.chassis.armor)warnings.push('Shieldbreaker reported: its shots strip all of your armor.');
  if(contract.enemies.includes('ninja')&&!(gear.optics.echo||gear.optics.seismic||gear.ammo.track||gear.optics.xray||gear.optics.thermal))warnings.push('Ninjas reported: they are invisible beyond arm\'s reach. Seismic, echo, tracker darts or thermal help.');
  if(contract.enemies.includes('swarmer')&&!(gear.weapon.pellets||gear.weapon.flame||gear.weapon.tesla||gear.grenade.emp||gear.grenade.tesla||gear.ammo.blastRound||gear.optics.autoTarget))warnings.push('Drone swarms reported: fast exploding drones punish single-target weapons. Bring area damage or EMP.');
  if(contract.enemies.includes('netrunner')&&(gear.support.drone||gear.support.turret))warnings.push('Netrunner present: your drones and sentries can be hijacked. Kill the netrunner first.');
  if(contract.objective==='capture'&&!TECH_BY_ID[loadout.ammo].stats.nonlethal)warnings.push('Lethal ammunition equipped. Use R for CQC on the executive; do not shoot them.');
  return {missing,warnings,caps};
}
