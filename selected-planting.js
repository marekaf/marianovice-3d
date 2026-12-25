const SelectedPlanting = (() => {
  function createMaple(THREE, TreeModel, element, heightAt, overlapsStructureAccess=()=>false) {
    const c=element.parts.find(p=>p.kind==='circle');
    if(overlapsStructureAccess(c.cx,c.cy,.7))throw new Error('Specimen maple planting pocket intersects access');
    const tree=TreeModel.create(THREE,{x:c.cx,z:c.cy,groundY:heightAt(c.cx,c.cy),height:5,form:'broad',leafHabit:'deciduous',overlapsStructureAccess});
    const bounds=new THREE.Box3().setFromObject(tree);
    const radius=Math.hypot(Math.max(c.cx-bounds.min.x,bounds.max.x-c.cx),Math.max(c.cy-bounds.min.z,bounds.max.z-c.cy));
    const scale=Math.min(1,c.canopyRadius/radius);tree.scale.set(scale,1,scale);
    tree.name='Specimen Freeman maple';
    Object.assign(tree.userData,{species:'Acer × freemanii',height:5,canopyRadius:c.canopyRadius});
    tree.traverse(mesh=>{if(mesh.userData.leafHabit)mesh.userData.autumnColor='#cd5830';});
    return tree;
  }
  return {createMaple};
})();
if(typeof module!=='undefined')module.exports={SelectedPlanting};
