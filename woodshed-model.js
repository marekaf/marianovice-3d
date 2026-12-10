const WoodshedModel = (() => {
  function build(garden, groundHeight, landingHeight) {
    return garden.elements.filter(e => e.id === 'dryWood' || e.id === 'freshWood').map(element => {
      const r = element.parts[0], dry = element.id === 'dryWood';
      const floorHeight = dry ? landingHeight : Math.max(...[r.x,r.x+r.w].flatMap(x => [r.y,r.y+r.d].map(z => groundHeight(x,z))));
      const h = element.meta.height, parts = [];
      const box = (name, x, z, y, w, d, height, material) =>
        parts.push({name, type:'box', position:[x+w/2,z+d/2,y+height/2], size:[w,d,height], material});
      for (const [i,x] of [.08,r.w-.14].entries()) for (const [j,z] of [.07,r.d-.13].entries()) {
        const base = dry ? 0 : groundHeight(r.x+x,r.y+z)-floorHeight-.04;
        const roofUnderside = h - .045 - .08*z/r.d;
        box('post_'+i+'_'+j,r.x+x,r.y+z,base,.06,.06,roofUnderside-base,'timber');
      }
      box('rack_floor',r.x+.06,r.y+.06,.13,r.w-.12,r.d-.12,.06,'timber');
      for (let i=0;i<5;i++) {
        const y=.32+i*.22;
        if (dry) box('back_rail_'+i,r.x+.08,r.y+.07,y,.04,r.d-.14,.065,'timber');
        else box('back_rail_'+i,r.x+.08,r.y+.07,y,r.w-.16,.04,.065,'timber');
      }
      const length = dry ? r.d : r.w, depth = dry ? r.w : r.d;
      for(let row=0;row<8;row++) for(let i=0;.18+i*.155+(row%2)*.0775<length-.13;i++){
        const along=.18+i*.155+(row%2)*.0775, across=depth/2;
        parts.push({name:'log_'+row+'_'+i,type:'cylinder',axis:dry?'x':'y',segments:7,
          position:[r.x+(dry?across:along),r.y+(dry?along:across),.265+row*.126],
          radiusTop:.076,radiusBottom:.077,height:Math.min(depth-.15,.42),material:(i+row)%3?'wood':'heartwood'});
      }
      const corners=[[r.x,r.y],[r.x+r.w,r.y],[r.x+r.w,r.y+r.d],[r.x,r.y+r.d]];
      parts.push({name:'shed_roof',type:'mesh',material:'metal',vertices:[-.045,0].flatMap(dy=>corners.map(([x,z])=>[x,z,h+dy-.08*(z-r.y)/r.d])),
        faces:[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]});
      return {name:element.id,floorHeight,parts,lights:[],materials:{timber:{color:'#896a4d',roughness:.85},wood:{color:'#9b7552',roughness:.92},heartwood:{color:'#be9262',roughness:.92},metal:{color:'#444749',roughness:.65,metalness:.4}}};
    });
  }
  return {build};
})();
if (typeof module !== 'undefined') module.exports = {WoodshedModel};
