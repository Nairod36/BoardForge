import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type {Kind} from '@tableverse/game-schema'

const gold='#f4b841', bronze='#955322', dark='#2a2736', ivory='#fff1d6', white='#fff9ec', leather='#73412a'
const tint=(s:string,x:number)=>new T.Color(s).multiplyScalar(x).getStyle()
export function model(kind:Kind,c:string,face=5,sides=6,front=false){
 const parts:T.BufferGeometry[]=[]
 function put(g:T.BufferGeometry,col:string,x:number,y:number,z:number,rx=0,ry=0,rz=0){
   const geo=g.index?g.toNonIndexed():g
   if(geo!==g)g.dispose()
   geo.deleteAttribute('uv')
   geo.rotateX(rx);geo.rotateY(ry);geo.rotateZ(rz);geo.translate(x,y,z)
   const data=new Float32Array(geo.attributes.position.count*3)
   const color=new T.Color(col)
   for(let i=0;i<data.length;i+=3)color.toArray(data,i)
   geo.setAttribute('color',new T.BufferAttribute(data,3))
   parts.push(geo)
 }
 const box=(col:string,x:number,y:number,z:number,w:number,h:number,d:number,ry=0,rz=0,r=.015)=>put(new RoundedBoxGeometry(w,h,d,1,r),col,x,y,z,0,ry,rz)
 const cyl=(col:string,x:number,y:number,z:number,top:number,base:number,h:number,n=24,rz=0)=>put(new T.CylinderGeometry(top,base,h,n),col,x,y,z,0,0,rz)
 const orb=(col:string,x:number,y:number,z:number,r:number,sy=1,sz=1)=>put(new T.SphereGeometry(r,18,14).scale(1,sy,sz),col,x,y,z)
 const gem=(col:string,x:number,y:number,z:number,r:number,h:number,rot=0)=>put(new T.OctahedronGeometry(r).scale(.85,h,.85),col,x,y,z,0,.35,rot)
 function base(){
   cyl(dark,0,.045,0,.395,.38,.09);cyl(gold,0,.106,0,.39,.4,.055)
   cyl(tint(c,.67),0,.16,0,.34,.384,.06);cyl(c,0,.2,0,.34,.34,.025)
 }
 function banner(x:number,y:number,z:number){
   cyl(leather,x,y+.365,z,.023,.023,.73,10);orb(gold,x,y+.75,z,.048)
   box(c,x+.16,y+.56,z,.31,.21,.034)
   box(tint(c,.7),x+.35,y+.51,z-.02,.14,.18,.035,.24)
   gem(gold,x+.15,y+.56,z+.022,.06,1.3)
 }
 switch(kind){
 case 'wizard':
   base()
   cyl(c,0,.52,0,.16,.34,.65,12);cyl(gold,0,.27,0,.32,.34,.044,12)
   box(gold,0,.48,.27,.055,.42,.04)
   cyl(leather,0,.57,0,.235,.25,.082);orb(gold,0,.57,.248,.05)
   for(const i of [-1,1]){
     cyl(tint(c,.77),i*.24,.696,.04,.128,.137,.32,12,i*.64)
     orb('#efae6c',i*.349,.652,.14,.088)
   }
   orb('#edac71',0,.968,0,.252);orb(white,0,.87,.16,.206,1.03,.7)
   cyl(ivory,0,.716,.267,.138,.01,.226,8)
   for(const i of [-1,1]){
     orb(dark,i*.091,1.008,.225,.026,1.45)
     orb(white,i*.118,1.064,.192,.078,.37,.57)
     orb(ivory,i*.075,.908,.285,.09,.66,.48)
   }
   orb('#f1925b',0,.951,.265,.056)
   cyl(tint(c,.65),0,1.122,0,.42,.39,.064,22,-.08)
   cyl(c,0,1.313,0,.127,.321,.37,18,-.095)
   cyl(gold,-.004,1.196,0,.279,.31,.074,18,-.095)
   gem('#46e5ff',0,1.2,.297,.068,1.3)
   cyl(c,.087,1.566,0,.017,.136,.225,14,-.66)
   orb(gold,.163,1.644,0,.042)
   cyl(leather,.387,.69,.144,.035,.035,1.15)
   cyl(gold,.387,1.224,.144,.093,.041,.112)
   gem('#58e5fa',.387,1.385,.144,.124,1.44)
   break
 case 'knight':
   base()
   for(const i of [-1,1]){box('#464354',i*.123,.338,0,.193,.269,.276);orb('#cad2df',i*.245,.749,.008,.147)}
   cyl('#a5afbf',0,.617,0,.259,.2,.39,12)
   cyl(c,0,.726,-.136,.23,.33,.8,12)
   cyl(gold,0,.825,0,.25,.238,.071)
   orb('#bbccda',0,1.038,0,.29,1.07);box(dark,0,1.065,.23,.366,.113,.082)
   box('#f0e1c4',0,1.05,.278,.044,.255,.034)
   orb(c,0,1.384,-.088,.127,1.14,1.56)
   box(gold,0,1.286,.165,.081,.151,.079)
   cyl(gold,-.247,.659,.225,.246,.246,.081,8,Math.PI/2)
   orb(gold,-.227,.652,.253,.235,1.17,.32);orb(c,-.227,.652,.27,.208,1.15,.35)
   gem(ivory,-.227,.654,.34,.113,1.41)
   cyl(leather,.359,.653,.08,.032,.032,.67);banner(.359,.782,.08)
   break
 case 'pawn':
   base();cyl(c,0,.45,0,.132,.301,.508);cyl(c,0,.685,0,.2,.132,.12)
   cyl(gold,0,.724,0,.23,.24,.046);orb(c,0,.949,0,.254)
   break
 case 'tree':
   cyl(leather,0,.29,0,.09,.135,.58,9)
   for(let i=0;i<3;i++)cyl(tint(c,[.68,1,1.44][i]),0,.64+i*.326,0,0,.488-i*.082,.763,8)
   break
 case 'rock':case 'mountain':
   for(const [x,z,r,h] of [[.23,.12,.378,.78],[-.065,-.06,.557,1.32],[-.37,.22,.278,.583]]){
    if(kind==='rock')put(new T.DodecahedronGeometry(r*.7),c,x*.58,.079,z)
    else{
     cyl(c,x,h*.328,z,r*.348,r,h*.66,7)
     cyl('#edf2fc',x,h*.819,z,0,r*.36,h*.36,7)
    }
   }
   break
 case 'crystal':
   cyl('#4d465f',0,.09,0,.325,.413,.18,7)
   for(const [x,y,z,r,a] of [[-.212,.412,.013,.16,.383],[.106,.585,-.08,.246,-.172],[.23,.286,.145,.143,-.63],[0,.297,.23,.116,.1]]){
     gem(tint(c,1+z*2),x,y,z,r,2.5,a)
   }
   break
 case 'castle':case 'house':{
   const keep=(x:number,y:number,z:number,r:number)=>{
    cyl('#ece1c6',x,y/2,z,r,r*1.08,y,12)
    cyl('#9c8e82',x,.09,z,r*1.08,r*1.16,.18,12)
    cyl('#cabba2',x,y-.121,z,r*1.15,r,.106,12)
    cyl(c,x,y+r*.808,z,.015,r*1.35,r*1.82,12)
    box('#514254',x,y*.641,z+r,.065,.177,.022)
   }
   box('#ebdcbf',0,.345,0,.81,.687,.734)
   box(leather,0,.208,.373,.218,.392,.04);orb(leather,0,.389,.367,.108,1,.38)
   if(kind==='castle'){
    keep(0,1.16,-.077,.275)
    for(const i of [-1,1])for(const j of [-1,1])keep(i*.363,j===-1?.86:.667,j*.31,.163)
    banner(0,1.438,-.077)
   }else{
    cyl(c,0,.897,0,0,.716,.535,4)
    box(leather,.27,.982,0,.12,.362,.122)
   }
   break
 }
 case 'bridge':
   for(let i=-5;i<=5;i++)box(i%2?c:tint(c,1.18),.236*i,.158+.004*(25-i*i),0,.228,.128,.8,0,-i*.032)
   for(const i of [-1,1]){
    for(const j of [-1,0,1])cyl(leather,j*1.05,.306,i*.356,.053,.062,.567,9)
    box(c,0,.523,i*.359,2.247,.062,.063)
   }
   break
 case 'chest':
   box(c,0,.324,0,.88,.604,.575,0,0,.081);box('#4a3429',0,.367,0,.891,.045,.587)
   for(const i of [-1,1])box(gold,i*.286,.324,0,.082,.624,.597,0,0,.04)
   box(gold,0,.342,.299,.139,.175,.063);orb(dark,0,.343,.333,.025)
   break
 case 'die':{
   box(c,0,.4,0,.8,.8,.8,0,0,.095)
   const dot=(new T.Color(c).getHSL({h:0,s:0,l:0}).l>.52)?dark:white
   function pips(n:number,f:number){
    const points=[[0,0],[-1,1],[1,-1],[1,1],[-1,-1],[-1,0],[1,0]]
    for(let i=n%2?0:1;i<=(n%2?n-1:n);i++){
      const [x,y]=points[i]
      orb(dot,f===2?.39:x*.215,f===0?.79:.4+y*.215,f===0?y*.215:f===1?.39:x*.215,.063)
    }
   }
   if(sides===6){pips(face,0);pips([2,3,1,1,3,2][face-1],1);pips([3,1,2,2,1,3][face-1],2)}
   else gem(dot,0,.804,0,.186,.072)
   break
 }
 case 'deck':case 'card':{
   const h=kind==='deck'?.27:.028
   box(ivory,0,h/2,0,.772,h,1.107)
   if(kind==='deck')for(let i=1;i<7;i++)box('#b1a393',0,i*.04,0,.776,.01,1.107)
   box(c,0,h+.01,0,.78,.025,1.111)
   box(gold,0,h+.026,0,.68,.01,1.013)
   box(front?ivory:c,0,h+.035,0,.641,.01,.973)
   box(gold,0,h+.05,0,.278,.021,.278,.785)
   gem(front?c:ivory,0,h+.058,0,.135,.19)
   break
 }
 case 'flag':cyl(dark,0,.07,0,.21,.288,.14);banner(0,.128,0);break
 case 'token':cyl(c,0,.077,0,.39,.398,.154);cyl(gold,0,.14,0,.369,.381,.04);cyl(c,0,.167,0,.329,.329,.022);gem(gold,0,.19,0,.184,.139);break
 case 'cube':box(c,0,.4,0,.8,.8,.8,0,0,.047);break
 case 'sphere':orb(c,0,.429,0,.429);break
 case 'cylinder':cyl(c,0,.41,0,.367,.367,.82)
 }
 const merged=mergeGeometries(parts)
 parts.forEach(p=>p.dispose())
 return merged
}

let renderer:T.WebGLRenderer|undefined
const icons=new Map<string,string>()
export function thumbnail(kind:Kind,color:string){
 const key=kind+color
 if(icons.has(key))return icons.get(key)!
 if(!renderer){renderer=new T.WebGLRenderer({antialias:true,alpha:true});renderer.setSize(160,144)}
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1.1,1.1,1,-1,.01,50)
 const g=model(kind,color),m=new T.MeshStandardMaterial({vertexColors:true,roughness:.58})
 const object=new T.Mesh(g,m);scene.add(object)
 const box=new T.Box3().setFromObject(object)
 const center=box.getCenter(new T.Vector3())
 object.position.copy(center.negate())
 camera.position.set(2.8,kind==='deck'||kind==='card'?6:2.8,5);camera.lookAt(0,0,0)
 const size=box.getSize(new T.Vector3())
 camera.zoom=1.71/Math.max(size.x*.93+size.z*.41,size.y*.88+size.z*.46)
 camera.updateProjectionMatrix()
 const light=new T.DirectionalLight('#fff2de',2.6);light.position.set(-3,6,4)
 scene.add(light,new T.HemisphereLight('#fffcff','#deb9ef',1.76))
 renderer.render(scene,camera)
 const url=renderer.domElement.toDataURL()
 icons.set(key,url);g.dispose();m.dispose()
 return url
}
