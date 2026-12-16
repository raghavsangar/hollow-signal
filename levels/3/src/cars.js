// Arcade tuning for the valley's short straights and tight switchbacks, not factory specs.
function model(name, body, color, length, width, height, wheelbase, kmh, acceleration, grip, cgHeight, frontShare) {
  return {name,body,color,length,width,height,wheelbase,topSpeed:kmh/3.6,acceleration,grip,cgHeight,frontShare};
}

export const cars = {
  punto: model('Fiat Punto', 'hatch', 0xd64432, 4.03, 1.72, 1.54, 2.51, 80, 9, 1.02, .54, .61),
  gallardo: model('Lamborghini Gallardo', 'wedge', 0xffa214, 4.34, 1.93, 1.26, 2.56, 190, 15.6, 1.16, .39, .43),
  m4: model('BMW M4 Competition', 'coupe', 0x1e826a, 4.79, 1.89, 1.41, 2.86, 172, 13.8, 1.09, .47, .52),
  hilux: model('Toyota Hilux', 'pickup', 0xd5d4c7, 5.22, 1.88, 1.84, 3.09, 104, 7.7, .82, .79, .56),
  viper: model('Dodge Viper', 'longnose', 0x2157ae, 4.49, 1.95, 1.27, 2.51, 180, 14.4, .91, .43, .49),
  civic: model('Honda Civic Type R', 'liftback', 0xece9df, 4.56, 1.88, 1.44, 2.7, 138, 11.4, 1.08, .49, .61),
  miata: model('Mazda MX-5', 'roadster', 0xb21930, 3.93, 1.74, 1.29, 2.31, 125, 10.6, 1.04, .41, .5),
  supra: model('Toyota GR Supra', 'fastback', 0xefc032, 4.38, 1.87, 1.32, 2.47, 158, 12.8, .99, .44, .51),
  mustang: model('Ford Mustang GT', 'muscle', 0x374650, 4.78, 1.92, 1.39, 2.72, 152, 12.2, .93, .51, .54),
  wrx: model('Subaru WRX STI', 'sedan', 0x2254a3, 4.59, 1.8, 1.48, 2.65, 145, 11.9, 1.15, .48, .58),
  gtr: model('Nissan GT-R', 'coupe', 0x8d959f, 4.71, 1.9, 1.39, 2.78, 176, 14.7, 1.17, .46, .54),
  golf: model('Volkswagen Golf GTI', 'hatch', 0x375566, 4.28, 1.79, 1.47, 2.63, 122, 10.1, 1.05, .51, .6),
  cruiser: model('Toyota Land Cruiser', 'suv', 0xaa936e, 4.94, 1.98, 1.93, 2.85, 112, 8.2, .88, .81, .53),
};

export function stopCar(car) {
  Object.assign(car,{speed:0,sideSpeed:0,steer:0,slip:0,yawRate:0,drift:0,bodyRoll:0,bodyPitch:0,
    braking:false,reverseDelay:0,gear:1,revs:.12});
}

const damp=(from,to,rate,dt)=>to+(from-to)*Math.exp(-rate*dt);
const bounded=(value,limit)=>Math.max(-limit,Math.min(limit,value));

export function impactCar(car,hit,heading,game) {
  // Resolve the impulse in the tyre's direction of travel, including drift and reverse.
  const s=Math.sin(heading),c=Math.cos(heading);
  const forward=-s*hit.x-c*hit.z,side=c*hit.x-s*hit.z;
  const closing=Math.max(0,-car.speed*forward-car.sideSpeed*side);
  const tangent=car.speed*side-car.sideSpeed*forward;
  const scrape=Math.sign(tangent)*Math.max(0,Math.abs(tangent)-closing*.22);
  const rebound=closing>2&&!hit.shoulder ? Math.min(3,closing*(hit.parked ? .12 : .16)) : 0;
  car.speed=forward*rebound+side*scrape;
  car.sideSpeed=side*rebound-forward*scrape;
  car.yawRate=bounded(car.yawRate*.4+hit.offset*side*closing*.18,3);
  if(Math.hypot(car.speed,car.sideSpeed)<.45)stopCar(car);
  if(hit.shoulder||closing<2||game.elapsed<(car.nextImpact||0))return;
  car.nextImpact=game.elapsed+.22;
  const strength=Math.min(1,closing/18);
  car.bodyPitch=forward*strength*.095;
  car.bodyRoll=side*strength*.13;
  if(hit.parked){
    const {yaw}=hit.parked;
    hit.parked.bump={at:game.elapsed,pitch:(Math.sin(yaw)*hit.x+Math.cos(yaw)*hit.z)*strength*.08,
      roll:(Math.sin(yaw)*hit.z-Math.cos(yaw)*hit.x)*strength*.12};
  }
  game.events.push({type:'car-impact',strength,pan:-side});
}

export function handleCar(car, forward, backward, steer, brake, optics, weather, dt) {
  const {topSpeed,acceleration,grip,wheelbase,width,cgHeight,frontShare}=car.model;
  const surface=weather==='snowy' ? .69 : weather==='rainy' ? .85 : 1;
  car.sideSpeed*=Math.exp(-5*surface*grip*dt);
  if(Math.abs(car.sideSpeed)<.03)car.sideSpeed=0;
  const speed=Math.abs(car.speed), load=speed/topSpeed,previous=car.speed;
  // In a turn S releases rear grip without cutting the engine. Elsewhere it brakes before reversing.
  const slide=!optics&&!brake&&backward>.2&&car.speed>6&&Math.abs(steer)>.22;
  if(backward&&car.speed>0)car.reverseDelay=.24;
  else car.reverseDelay=backward?Math.max(0,car.reverseDelay-dt):0;
  const throttle=backward?(forward?0:-backward):forward;
  car.braking=!!(brake||optics||car.reverseDelay||backward&&forward||throttle*car.speed<0);
  car.drift=damp(car.drift,slide?1:0,slide?16:5.5,dt);
  const drive=acceleration*(1-.32*load*load)*Math.sqrt(surface);
  if(slide){
    const drag=(6.8+speed*.09)*surface;
    car.speed=Math.min(topSpeed,car.speed+(forward*drive*.74-drag*(1-.52*forward))*dt);
  }else{
    const target=car.braking ? 0 : throttle*(throttle<0?4:topSpeed);
    const rate=optics ? 35 : car.braking ? 18*surface :
      !throttle ? 1.45+speed*speed*.003 : Math.abs(target)<speed ? 5 : drive;
    car.speed+=Math.sign(target-car.speed)*Math.min(Math.abs(target-car.speed),rate*dt);
  }
  car.steer=damp(car.steer,steer,steer*car.steer>0?17:26,dt);

  // Load transfer as a fraction of axle/track load. Limit it for arcade braking and cornering.
  const pace=Math.abs(car.speed);
  const transfer=bounded((previous-car.speed)/Math.max(dt,.0001)*cgHeight/(9.81*wheelbase),.26);
  const lateral=bounded(car.yawRate*car.speed*cgHeight/(9.81*width),.62);
  const balance=1+transfer*.39-(frontShare-.5)*.28;
  const cornerGrip=grip*Math.sqrt(surface)*(1-.42*lateral*lateral);
  const angle=car.steer*.48/(1+(pace/23)**2);
  const turn=car.speed*Math.tan(angle)/wheelbase*cornerGrip*balance;
  const counter=car.slip*steer<0;
  const yaw=turn*(1+car.drift*.52);
  car.yawRate=damp(car.yawRate,yaw,counter?25:11/cgHeight,dt);
  const rearGrip=surface*grip*(1-Math.max(0,transfer)/(1-frontShare)*.48);
  const slipTarget=bounded(car.yawRate*(.045+car.drift*.29)/rearGrip,.68);
  // The body can rotate away from the velocity vector, but not push the car into the opposite lane.
  const slip=damp(car.slip,slipTarget,counter?16:slide?7:10,dt);
  car.slip=Math.abs(slip)>Math.abs(car.slip)?car.slip+bounded(slip-car.slip,Math.abs(car.yawRate)*dt):slip;
  car.bodyRoll=damp(car.bodyRoll,-lateral*(.045+.11*cgHeight),10,dt);
  car.bodyPitch=damp(car.bodyPitch,-transfer*.15,12,dt);
  if(pace<.5){car.slip=0;car.drift=0;car.yawRate=0;}

  // Progressively longer gears with separate up/down thresholds to avoid shift chatter.
  const ratio=pace/topSpeed;
  if(car.gear<6&&ratio>car.gear/6)car.gear++;
  if(car.gear>1&&ratio<(car.gear-1)/6-.04)car.gear--;
  car.revs=Math.min(1,.12+.86*ratio*6/car.gear);
  return car.yawRate;
}
