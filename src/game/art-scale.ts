// Ground and actors use world units independent of screen density. One adult ≈ 78 visible units.
// Each texture contains many motifs; these are the spans of the whole image, not a single shingle.
export const terrainPatch = [[408,408],[396,396],[224,184]] as const;
export const heroFrameSize={dave:114,flora:100,rusty:104} as const;
// A sprite's transparent margins do not count toward its standing height.
export const enemyArt:Record<string,readonly [height:number,opaqueFraction:number]>={
 zombie:[72,.77],door:[73,.77],cone:[80,.78],bucket:[80,.77],newspaper:[70,.86],football:[83,.86],
 digger:[66,.86],dancer:[76,.86],wizard:[78,.86],imp:[37,.77],balloon:[91,.78],jetpack:[79,.86],
 'boss-trim':[122,.67],'boss-captain':[115,.78],'boss-marsh':[111,.78],'boss-mech':[129,.76]
};
export function enemyFrameSize(kind:string,elite=false,boss=false){const [height,fill]=enemyArt[kind]??enemyArt.zombie;return Math.round((elite&&!boss?height*1.39:height)/fill);}

// Measurements are in the 390-unit short axis. The 128px cells include empty
// margins and asymmetrical painted trails. Anchor the solid head at the hit point.
export const projectileArt:Record<string,{height:number;ink:number;head:number}>={
 pea:{height:16,ink:40,head:91},ice:{height:16,ink:40,head:85},
 fire:{height:18,ink:44,head:94},boomerang:{height:32,ink:83,head:69},
 mushroom:{height:18,ink:56,head:84},starfruit:{height:20,ink:62,head:84},
 cactus:{height:12,ink:31,head:85},bamboo:{height:17,ink:62,head:83},
 cabbage:{height:24,ink:60,head:83},cabbagevolt:{height:26,ink:60,head:83},
 kernel:{height:18,ink:44,head:85},butter:{height:19,ink:46,head:82},
 melon:{height:30,ink:60,head:79},coconut:{height:32,ink:63,head:80},
 hostile:{height:22,ink:59,head:86},
};
export const pickupSize:Record<string,number>={sun:18,coin:23,gem:25,heal:28};
export const plantedSize:Record<string,number>={cherry:39,potato:37,squash:54};
export const orbitSize=(id:string)=>['pea','ice','boomerang','mushroom'].includes(id)?35:38;
