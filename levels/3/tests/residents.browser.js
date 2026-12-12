import { test, expect } from '@playwright/test';

test('only Town Life reveals its district; the same scene reflects shop shifts, trains and the garden',async({page})=>{
  await page.goto('/');
  const result=await page.evaluate(async()=>{
    const [{buildResidents},{TOWN_PLACES},{frame}]=await Promise.all([
      import('/levels/3/src/residents-world.js'),import('/levels/3/src/residents.js'),import('/levels/3/src/landmark-mesh.js'),
    ]);
    const scene=frame({add(){}}),game={player:TOWN_PLACES.station,life:{helpedDay:null,festivalDay:null}};
    const tick=buildResidents(scene,null,{}),time=hour=>({hour,minuteOfDay:hour*60,day:2,season:'summer',weather:'sunny',festival:true});
    const get=name=>scene.getObjectByName(name);
    tick(0,game,null);const landmarksStay=!!get('stillwater-civic-landmarks')?.visible&&!get('town-life-districts').visible;
    tick(1,game,time(12+27/60));
    const train=get('quay-timetable-shuttle'),counter=get('town-bakery-open'),flower=get('hana-windowbox-blooms');
    const platform=train.position.clone(),breadOnSale=counter.visible&&!get('town-bakery-shutters').visible,beforeFlowers=flower.visible;
    game.life.helpedDay=2;tick(2,game,time(18+12/60));
    const atNight={closed:!counter.visible&&get('town-bakery-shutters').visible,moved:platform.distanceTo(train.position)>30,
      flowers:flower.visible,lanterns:get('square-lantern-string').visible};
    tick(3,game,null);const hidden=!get('town-life-districts').visible&&!!get('stillwater-civic-landmarks')?.visible;
    tick(4,game,time(7));const reused=get('quay-timetable-shuttle')===train&&counter.visible;
    return {landmarksStay,breadOnSale,beforeFlowers,...atNight,hidden,reused};
  });
  expect(result).toEqual({landmarksStay:true,breadOnSale:true,beforeFlowers:false,closed:true,moved:true,
    flowers:true,lanterns:true,hidden:true,reused:true});
});
