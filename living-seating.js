export function buildLivingSeating() {
  const parts=[],materials={
    copper:{color:'#a95e42',roughness:.92},walnut:{color:'#684835',roughness:.65},
  };
  const box=(name,x,z,y,w,d,h,material='copper',bevel=.025)=>parts.push({name,type:'box',position:[x+w/2,z+d/2,y+h/2],size:[w,d,h],material,bevel,category:'furniture'});
  const x=6.30,z=9.60,floor=.013;
  for(const [name,xx,w,d] of [['three_seater',x,2.02,.88],['open_corner',x+2.02,.90,2.10]]) {
    for(const [i,fx] of [xx+.08,xx+w-.13].entries())for(const [j,fz] of [z+.08,z+d-.13].entries())
      box(`copenhagen_${name}_leg_${i}_${j}`,fx,fz,floor,.05,.05,.145,'walnut',.006);
    box(`copenhagen_${name}_base`,xx,z,floor+.145,w,d,.18);
    box(`copenhagen_${name}_back`,xx,z,floor+.325,w,.18,.525);
  }
  box('copenhagen_left_arm',x,z+.18,floor+.325,.22,.70,.30);
  for(let i=0;i<3;i++){
    box(`copenhagen_seat_${i}`,x+.23+i*.595,z+.19,floor+.325,.585,.68,.14);
    box(`copenhagen_back_cushion_${i}`,x+.23+i*.595,z+.13,floor+.465,.585,.12,.37);
  }
  box('copenhagen_corner_seat',x+2.03,z+.19,floor+.325,.88,1.90,.14);
  box('copenhagen_corner_side_back',x+2.74,z+.18,floor+.325,.18,1.02,.525);
  for(const [i,pz] of [10.85,11.30].entries()){
    box(`cocoon_${i}_base`,9.24,pz,floor,.38,.38,.26,'copper',.065);
    box(`cocoon_${i}_cushion`,9.24,pz,floor+.26,.38,.38,.09,'copper',.065);
  }
  return {name:'Copenhagen seating',parts,materials,lights:[],floorHeight:0,notes:[
    'Ordered Copenhagen modules: 202 × 88 × 85 cm and 90 × 210 × 85 cm, left arm 22 cm, walnut legs 14.5 cm. Combined 292 × 210 cm footprint is derived from the module sizes.',
    'Two Cocoon poufs: 38 × 38 × 35 cm. Adore Copper 126 colour, cushion contours and internal construction are visual approximations.'
  ]};
}
