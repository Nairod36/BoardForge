import {Canvas,useThree} from '@react-three/fiber'
import {Grid} from '@react-three/drei'
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import * as T from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type {Board,Entity,Kind,Vec} from '@tableverse/game-schema'
import {cell,dimensions,place,round} from '@tableverse/shared'
import {model} from './models'

export type Tool='select'|'move'|'rotate'|'scale'|'paint'
type Transform=Entity['components']['Transform']
export type SceneProps={
 board:Board,entities:Entity[],selection:string[],tool:Tool,snap:boolean,grid:boolean,
 onPick:(id:string,shift:boolean)=>void,onTransform:(id:string,t:Transform)=>void,
 onDrop:(kind:Kind,p:Vec)=>void,onPaint:(p:Vec)=>void,onMenu:(x:number,y:number,id:string)=>void,
 onView:(angle:number,zoom:number)=>void,command:{name:string},playing:boolean,canMove:boolean
}
function terrain(b:Board,grid:boolean){
 const tiles:T.BufferGeometry[]=[]
 const decorated=Object.keys(b.terrain).length>0
 const hex=b.grid==='hex', r=b.cellSize,s=grid?.978:1.001
 function add(g:T.BufferGeometry,color:string,p:Vec){
  const geom=g.index?g.toNonIndexed():g
  if(g!==geom)g.dispose()
  geom.translate(...p)
  geom.deleteAttribute('uv')
  const data=new Float32Array(geom.attributes.position.count*3)
  const tint=new T.Color(color)
  for(let i=0;i<data.length;i+=3)tint.toArray(data,i)
  geom.setAttribute('color',new T.BufferAttribute(data,3))
  tiles.push(geom)
 }
 for(let i=0;i<b.cols;i++)for(let j=0;j<b.rows;j++){
  const [x,h,z]=cell(b,i,j),c=b.terrain[i+','+j]?.color??b.color
  const layer=(y:number,height:number,scale:number,color:string)=>{
    const size=r*s*scale,rad=size/Math.sqrt(3)
    add(hex?new T.CylinderGeometry(rad,rad,height,6):new T.BoxGeometry(size,height,size),color,[x,y-height/2,z])
  }
  layer(h-.065,b.thickness+h-.065,1,'#775442')
  layer(h-.038,.084,1,new T.Color(c).multiplyScalar(.6).getStyle())
  layer(h,.044,.994,c)
  if(decorated&&b.grid==='hex'){
    const water=new T.Color(c).b>new T.Color(c).g
    for(let n=0;n<3;n++){
     const a=7*i+j*4+n*2.1
     const pos:Vec=[x+Math.sin(a)*.31*r,h+.005,z+Math.cos(a)*.31*r]
     if(water)add(new T.BoxGeometry(.093*r,.011,.022*r),'#96dddf',pos)
     else if(h>.12)add(new T.ConeGeometry(.031*r,.083*r,4),n===2?'#d1db78':'#669554',pos)
    }
  }
 }
 const g=mergeGeometries(tiles)
 tiles.forEach(t=>t.dispose());return g
}
function Table({b,grid}:{b:Board,grid:boolean}){
 const [w,d]=dimensions(b),t=b.thickness
 const surface=useMemo(()=>terrain(b,grid&&b.grid!=='none'),[b,grid])
 const plinth=useMemo(()=>new RoundedBoxGeometry(w+.38,.27,d+.38,3,.103),[w,d])
 useEffect(()=>()=>surface.dispose(),[surface])
 useEffect(()=>()=>plinth.dispose(),[plinth])
 return <>
  <Grid position={[0,-t-.51,0]} args={[200,200]} cellSize={1} sectionSize={5} cellThickness={.65} sectionThickness={.86} fadeDistance={55} fadeStrength={1.45} cellColor="#404153" sectionColor="#49495f" infiniteGrid/>
  {[-1,1].flatMap(a=>[-1,1].map(c=><group key={a+','+c} position={[a*(w/2-.07),-t+.013,c*(d/2-.065)]}>
 <mesh><cylinderGeometry args={[.12,.143,.075,8]}/><meshStandardMaterial color="#d2a063" metalness={.31}/></mesh>
 <mesh position={[0,.04,0]}><cylinderGeometry args={[.04,.045,.02,6]}/><meshStandardMaterial color="#644231"/></mesh>
 </group>))}
 <mesh geometry={plinth} position={[0,-t-.241,0]} receiveShadow><meshStandardMaterial color="#543833"/></mesh>
  <mesh position={[0,-t-.127,0]}><boxGeometry args={[w+.29,.05,d+.29]}/><meshStandardMaterial color="#d69752" metalness={.5}/></mesh>
  <mesh position={[0,-t-.058,0]} receiveShadow><boxGeometry args={[w+.24,.116,d+.24]}/><meshStandardMaterial color="#52392c"/></mesh>
  <mesh geometry={surface} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={.88}/></mesh>
 </>
}
function Axis({color,rot,axis}:{color:string,rot:Vec,axis:string}){
 return <group rotation={rot}>
  <mesh position={[0,.58,0]} renderOrder={10} userData={{axis}}><cylinderGeometry args={[.019,.019,1.16,10]}/><meshBasicMaterial color={color} transparent depthTest={false}/></mesh>
  <mesh position={[0,1.22,0]} renderOrder={11} userData={{axis}}><coneGeometry args={[.077,.213,12]}/><meshBasicMaterial color={color} transparent depthTest={false}/></mesh>
 </group>
}
const shadeData=new Uint8Array(64*64*4)
for(let i=0;i<64*64;i++){
 const distance=Math.hypot(i%64-31.5,Math.floor(i/64)-31.5)/32
 shadeData[4*i+3]=Math.round(170*Math.max(0,1-distance**1.38)**2)
}
const shadow=new T.DataTexture(shadeData,64,64)
shadow.magFilter=T.LinearFilter;shadow.needsUpdate=true
function Piece({e,selected,tool,preview}:{e:Entity,selected:boolean,tool:Tool,preview?:Transform}){
 const {Mesh:m,Dice:d,Card:c}=e.components
 const t=preview??e.components.Transform
 const geo=useMemo(()=>model(m.kind,m.color,d?.value,d?.sides,c?.faceUp),[m.kind,m.color,d?.value,d?.sides,c?.faceUp])
 useEffect(()=>()=>geo.dispose(),[geo])
 const size=Math.max(t.scale[0],t.scale[2])
 return <group position={t.position}>
 <mesh rotation={[-Math.PI/2,0,0]} position={[0,.014,0]}>
 <planeGeometry args={[1.63*size,1.63*size]}/><meshBasicMaterial map={shadow} transparent depthWrite={false} opacity={.8}/>
 </mesh>
 <mesh rotation={t.rotation.map(T.MathUtils.degToRad) as Vec} scale={t.scale} userData={{id:e.id}} castShadow receiveShadow geometry={geo}>
   <meshStandardMaterial vertexColors roughness={m.material==='matte'?.97:.46} metalness={m.material==='metal'?.6:.06} transparent={m.opacity<1} opacity={m.opacity}/>
 </mesh>
 {selected&&<>
 <mesh rotation={[-Math.PI/2,0,0]} position={[0,.036,0]}><ringGeometry args={[.47*size,.53*size,64]}/><meshBasicMaterial color="#eee0ff" side={T.DoubleSide}/></mesh>
 <mesh rotation={[-Math.PI/2,0,0]} position={[0,.03,0]}><ringGeometry args={[.413*size,.585*size,64]}/><meshBasicMaterial color="#9e5cff" transparent opacity={.85}/></mesh>
 {tool==='move'&&!e.locked&&<group position={[0,.29,0]}><Axis color="#ff526b" axis="x" rot={[0,0,-Math.PI/2]}/><Axis color="#61dc95" axis="y" rot={[0,0,0]}/><Axis color="#5096ff" axis="z" rot={[Math.PI/2,0,0]}/></group>}
 </>}
 </group>
}
function World(props:SceneProps){
 const {camera,gl,size,invalidate,scene}=useThree()
 const controls=useMemo(()=>new OrbitControls(camera,gl.domElement),[camera,gl])
 const latest=useRef(props); latest.current=props
 const [drag,setDrag]=useState<{id:string,t:Transform}>()
 const [width,depth]=dimensions(props.board)
 const distance=useRef(15)
 const command=props.command
 useLayoutEffect(()=>{
  const cam=camera as T.PerspectiveCamera
  const fit=Math.max((width*.94+depth*.39+.8)/cam.aspect,(width*.36+depth*.94)*.84+1.42)
  distance.current=fit/(2*Math.tan(cam.fov*Math.PI/360))*1.13
  const name=command.name
  if(['zoomIn','zoomOut'].includes(name)){
   camera.position.sub(controls.target).multiplyScalar(name==='zoomIn'?.82:1.22).add(controls.target)
  }else if(name==='focus'){
   const p=latest.current.entities.find(e=>latest.current.selection.includes(e.id))?.components.Transform.position
   if(p){camera.position.sub(controls.target);controls.target.set(...p);camera.position.add(controls.target)}
  }else{
   controls.target.set(0,-.05,0)
   const dir=name==='top'?[0,1,.001]:name==='iso'?[1,1.18,1]:[.39,1.03,1]
   camera.position.set(...dir as Vec).normalize().multiplyScalar(distance.current).add(controls.target)
  }
  controls.update();invalidate()
  latest.current.onView(controls.getAzimuthalAngle(),Math.round(100*distance.current/controls.getDistance()))
 },[command,width,depth,size.width,size.height,controls,camera,invalidate])
 useEffect(()=>{
  controls.mouseButtons={LEFT:null,MIDDLE:T.MOUSE.PAN,RIGHT:T.MOUSE.ROTATE}
  controls.touches={ONE:null,TWO:T.TOUCH.DOLLY_ROTATE}
  controls.maxPolarAngle=1.475;controls.minDistance=2;controls.maxDistance=180
  const update=()=>{invalidate();latest.current.onView(controls.getAzimuthalAngle(),Math.round(100*distance.current/controls.getDistance()))}
  controls.addEventListener('change',update)
  const el=gl.domElement,ray=new T.Raycaster()
  function coords(ev:{clientX:number,clientY:number}){
    const rect=el.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2((ev.clientX-rect.left)/rect.width*2-1,1-(ev.clientY-rect.top)/rect.height*2),camera)
  }
  function plane(y=0){
   return ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-y),new T.Vector3())??new T.Vector3()
  }
  let gesture:{x:number,y:number,id:string,axis?:string,start:T.Vector3,initial?:Transform,next?:Transform,button:number}|undefined
  function down(ev:PointerEvent){
   if(ev.button===1)return
   if(!ev.isPrimary){cancel();return}
   coords(ev)
   const p=latest.current,hit=ray.intersectObjects(scene.children,true).find(h=>h.object.userData.axis||h.object.userData.id)
   const axis=hit?.object.userData.axis
   const id=axis?p.selection[0]:hit?.object.userData.id??''
   const e=p.entities.find(e=>e.id===id),initial=e?.components.Transform
   gesture={x:ev.clientX,y:ev.clientY,id,axis,start:plane(initial?.position[1]),initial,button:ev.button}
   if(ev.button!==0)return
   el.setPointerCapture(ev.pointerId)
   if(p.tool==='paint'){const q=plane();p.onPaint([q.x,0,q.z]);gesture=undefined;return}
   if(!axis)p.onPick(id,ev.shiftKey)
   if(!e||e.locked||ev.shiftKey||!p.canMove||(p.playing&&!e.components.Draggable))gesture=undefined
  }
  function move(ev:PointerEvent){
    const g=gesture,p=latest.current
    if(!g||!g.initial||g.button!==0)return
    const dx=ev.clientX-g.x,dy=ev.clientY-g.y
    if(Math.hypot(dx,dy)<3&&!g.next)return
    coords(ev)
    const t=structuredClone(g.initial)
    if(p.tool==='rotate')t.rotation[1]=round(t.rotation[1]+dx*1.15)
    else if(p.tool==='scale')t.scale=t.scale.map(x=>round(T.MathUtils.clamp(x*Math.exp((dx-dy)/150),.1,8))) as Vec
    else if(g.axis==='y')t.position[1]=round(T.MathUtils.clamp(t.position[1]-dy*controls.getDistance()/el.clientHeight,0,20))
    else{
     const delta=plane(t.position[1]).sub(g.start)
     const [x,,z]=t.position
     t.position=place(p.board,x+(g.axis==='z'?0:delta.x),z+(g.axis==='x'?0:delta.z),p.snap)
    }
    g.next=t;setDrag({id:g.id,t})
  }
  function cancel(){gesture=undefined;setDrag(undefined)}
  function key(e:KeyboardEvent){if(e.key==='Escape')cancel()}
  function up(ev:PointerEvent){
   const g=gesture
   if(g?.button===2&&Math.hypot(ev.clientX-g.x,ev.clientY-g.y)<5)latest.current.onMenu(ev.clientX,ev.clientY,g.id)
   if(g?.next)latest.current.onTransform(g.id,g.next)
   cancel()
  }
  function over(e:DragEvent){e.preventDefault()}
  function drop(e:DragEvent){
    e.preventDefault();coords(e);const q=plane(),p=latest.current,kind=e.dataTransfer?.getData('application/tableverse')
    if(kind&&!p.playing)p.onDrop(kind as Kind,place(p.board,q.x,q.z,p.snap))
  }
  el.addEventListener('pointerdown',down);el.addEventListener('pointermove',move);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',cancel);el.addEventListener('dragover',over);el.addEventListener('drop',drop);window.addEventListener('keydown',key)
  return ()=>{el.removeEventListener('pointerdown',down);el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',up);el.removeEventListener('pointercancel',cancel);el.removeEventListener('dragover',over);el.removeEventListener('drop',drop);window.removeEventListener('keydown',key);controls.removeEventListener('change',update);controls.dispose()}
 },[controls,gl,camera,scene,invalidate])
 const span=Math.max(8,width,depth)
 return <>
  <hemisphereLight args={['#fffaff','#d4c2ec',1.38]}/>
  <directionalLight position={[-span*.44,span*1.26,span*.53]} intensity={2.31} color="#fff1d7" castShadow shadow-mapSize={[2048,2048]} shadow-bias={-.00032} shadow-normalBias={.018} shadow-camera-left={-span*.76} shadow-camera-right={span*.76} shadow-camera-top={span*.76} shadow-camera-bottom={-span*.76} shadow-camera-far={span*4}/>
  <directionalLight position={[3,4,-5]} intensity={.73} color="#c6d5ff"/>
  <Table b={props.board} grid={props.grid}/>
  {props.entities.filter(e=>!e.hidden).map(e=><Piece key={e.id} e={e} selected={props.selection.includes(e.id)} tool={props.tool} preview={drag?.id===e.id?drag.t:undefined}/>)}
 </>
}
export function Scene(props:SceneProps){
 return <Canvas frameloop="demand" shadows="percentage" dpr={[1,2]} camera={{fov:32,near:.05,far:400}} gl={{antialias:true,toneMapping:T.NoToneMapping,alpha:true}} fallback={<p>WebGL 2 indisponible. Activez l’accélération graphique.</p>}>
 <World {...props}/>
 </Canvas>
}
