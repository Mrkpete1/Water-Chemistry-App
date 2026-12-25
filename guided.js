// Guided maintenance uses the existing confirmed log and maintenance save APIs.
const guideSection=document.createElement('section');guideSection.id='guided';guideSection.className='hidden';document.querySelector('main').appendChild(guideSection);
// Move the shared help panel and version below every primary screen.
document.querySelector('main').append(contactCard,$('appVersion'));
let guidePool='',guideSteps=[],guideIndex=0,guideBusy=false,guideReturn='home',guideSingle=false;
function residentialCustomSchedule(){
 // Custom schedules are local customer-link settings, never applied to a shared facility or unrelated pools.
 if(!window.localMode||!cur())return null;
 try{const setup=JSON.parse(appStorage.getItem('customerSetupV535')||'null');if(!setup?.residential||!setup.schedule||!Object.values(setup.poolIds||{}).includes(cur().id))return null;return {...normalizeResidentialSchedule(setup.schedule),start:setup.scheduleStart||maintenanceToday()};}catch(e){return null;}
}
function residentialWeeklyDay(){const equipment=cleaningEquipment(),custom=residentialCustomSchedule(),shared=equipment.weeklyDay;if(custom){return Number.isInteger(shared)&&shared>=0&&shared<=6&&equipment.weeklyDayScheduleBasis===custom.weeklyDay?shared:custom.weeklyDay;}if(Number.isInteger(shared)&&shared>=0&&shared<=6)return shared;const v=window.facilityCare?null:appStorage.getItem('weeklyDay:'+cur()?.id);return v!==null&&/^[0-6]$/.test(v)?Number(v):1;}
// Regular weekly tasks follow a fixed weekday; a missed task stays overdue until saved.
function weeklyMaintenanceDay(){return residentialWeeklyDay();}
function weekdayOnOrAfter(date,day){return addMaintenanceInterval(date,(day-new Date(date+'T12:00:00').getDay()+7)%7);}
function regularWeeklyDueDate(last,today=maintenanceToday()){return last?weekdayOnOrAfter(addMaintenanceInterval(last,1),weeklyMaintenanceDay()):today;}
function regularShockDueDate(last,today=maintenanceToday()){return last?weekdayOnOrAfter(addMaintenanceInterval(last,7),weeklyMaintenanceDay()):today;}
function regularWeeklyTask(task){return task.group==='Weekly'&&task.days===7;}
function regularTaskDueDate(task,last,today=maintenanceToday()){return task.id==='weekly-shock'?regularShockDueDate(last,today):regularWeeklyDueDate(last,today);}
function residentialTestDays(){return residentialCustomSchedule()?.testDays||[1,3,5];}
function residentialTestDayText(){return residentialTestDays().length===7?'every day':residentialTestDays().map(d=>RES_DAY_NAMES[d]).join(', ');}
function residentialShockWeeks(){return residentialCustomSchedule()?.shockWeeks||1;}
function residentialShockDay(){return residentialCustomSchedule()?.shockDay??residentialWeeklyDay();}
function residentialShockDueDate(last,today=maintenanceToday()){
 const day=residentialShockDay(),weekday=date=>new Date(date+'T12:00:00').getDay();
 // Do not round an actual treatment's next reminder back into its minimum interval.
 if(last){const target=addMaintenanceInterval(last,7*residentialShockWeeks());return addMaintenanceInterval(target,(day-weekday(target)+7)%7);}
 const start=residentialCustomSchedule()?.start||today;return addMaintenanceInterval(start,(day-weekday(start)+7)%7);
}
function residentialShockCaption(){const n=residentialShockWeeks();return n===1?'Weekly shock':'Shock every '+n+' weeks';}
let weeklyDaySaving=false;
async function changeResidentialDay(v,enable=false){
 const pool=cur(),equipment=cleaningEquipment();
 if(!pool||weeklyDaySaving||!/^[0-6]$/.test(v)||(enable&&!window.localMode))return;
 const choice=$('weeklyDayChoice');if(choice)choice.disabled=true;
 weeklyDaySaving=true;
 const previous=poolCleaningEquipment,custom=residentialCustomSchedule();
 const entry={...equipment,poolId:pool.id,residential:enable||!!equipment.residential,weeklyDay:Number(v),...(custom?{weeklyDayScheduleBasis:custom.weeklyDay}:{})};
 const next=[...previous.filter(x=>x.poolId!==pool.id),entry];
 try{if(await persistCare('poolCleaningEquipmentV548',next,previous)){
  poolCleaningEquipment=next;notify(window.facilityCare?'Maintenance day saved and shared.':'Maintenance day saved on this device.');
 }}finally{weeklyDaySaving=false;window.waterAppUpdates?.markSaved('#weeklyDayChoice');renderHomeMaintenanceSummary();if(cur()?.id===pool.id&&page==='beginner'&&typeof showBeginner==='function')showBeginner('weekly');}
}
function residentialCalendar(){
 const res=!!cleaningEquipment().residential;
 const names=RES_DAY_NAMES,weekly=weeklyMaintenanceDay(),todayDate=maintenanceToday(),today=new Date(todayDate+'T12:00:00').getDay(),monday=addMaintenanceInterval(todayDate,-((today+6)%7));
 const shockDue=startupShockBlocksRoutine()||latestDailyWater()?.bromine>BROMINE_HIGH?null:(res?residentialShockDueDate:regularShockDueDate)(summaryCompletion({id:'weekly-shock'}),todayDate);
 const tiles=[1,2,3,4,5,6,0].map((d,i)=>{
  const date=addMaintenanceInterval(monday,i),shock=!!shockDue&&(date===shockDue||(date===todayDate&&shockDue<todayDate)),test=!res||residentialTestDays().includes(d),full=d===weekly;
  const tasks=[full?'Full':'',test?'Test':'',shock?'Shock':''].filter(Boolean);
  return '<button type="button" aria-pressed="'+full+'" aria-label="'+names[d]+(full?', selected for weekly maintenance':' for weekly maintenance')+'" onclick="changeResidentialDay('+d+')" style="text-align:center;min-width:0;margin:0;padding:8px 2px;border-radius:8px;background:'+(full?'#24688e;color:white':'#e7eff4;color:#123a56')+';'+(d===today?'outline:2px solid #163b58;outline-offset:1px':'')+'"><b>'+names[d].slice(0,3)+'</b><br><small>'+ (tasks.join('<br>')||'—')+'</small></button>';
 }).join('');
 return '<fieldset id="weeklyDayChoice" style="border:0;padding:0;margin:12px 0;min-width:0"><legend><b>Weekly maintenance day: '+names[weekly]+'</b></legend><p class="muted">Tap a day to change it.</p><div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px">'+tiles+'</div></fieldset><p class="muted">Full = weekly maintenance · Test = pH and bromine · Shock = check whether treatment is due</p>' + (!res&&window.localMode?'<details><summary>Use a residential maintenance schedule</summary><p>For a home pool, choose residential test reminders instead of daily reminders.</p><button type="button" onclick="changeResidentialDay('+weekly+',true)">Use residential schedule</button></details>':'');
}
const guideNames={weekly:'Calcium hardness & alkalinity',daily:'pH & bromine',pressure:'Check filter pressure',shock:'Shock treatment'};
function guideOutOfRange(type,r){return type==='weekly'?(r.calcium<calciumTarget().min||r.calcium>calciumTarget().max||r.ta<80||r.ta>120):(r.pH<7.2||r.pH>7.8||r.bromine<3||r.bromine>BROMINE_HIGH);}
function guideLatestNeedsCorrection(type){
 const rows=(type==='weekly'?WEEKLY:DAILY).filter(r=>r.poolId===cur()?.id&&
 (type==='weekly'?valid(r.calcium)&&valid(r.ta):valid(r.pH,true)&&valid(r.bromine)));
 const latest=rows.sort((a,b)=>(String(b.date)+' '+(b.time||'')).localeCompare(String(a.date)+' '+(a.time||'')))[0];
 return !!latest&&guideOutOfRange(type,latest);
}
function guidePlan(preuse=false){const today=maintenanceToday(),res=cleaningEquipment().residential,day=new Date(today+'T12:00:00').getDay(),last=id=>summaryCompletion({id}),scheduled=(days)=>{for(let i=0;i<7;i++){const d=addMaintenanceInterval(today,-i);if(days.includes(new Date(d+'T12:00:00').getDay()))return d;}},due=(id,days)=>last(id)?last(id)<scheduled(days):days.includes(day);const list=[];if(preuse)return ['daily'];if(guideLatestNeedsCorrection('weekly')||(res?due('weekly-water',[residentialWeeklyDay()]):regularWeeklyDueDate(last('weekly-water'),today)<=today))list.push('weekly');const shockDue=!startupShockBlocksRoutine()&&!(latestDailyWater()?.bromine>BROMINE_HIGH)&&(res?residentialShockDueDate(last('weekly-shock'),today)<=today:regularShockDueDate(last('weekly-shock'),today)<=today);if(guideLatestNeedsCorrection('daily')||(res?(residentialTestDays().includes(day)&&last('daily-water')!==today)||(shockDue&&last('daily-water')!==today):last('daily-water')!==today))list.push('daily');const items=homeMaintenanceItems();for(const t of [...items.due,...items.attention,...items.unrecorded]){if(['daily-water','weekly-water','weekly-shock','monthly-filter','filter-pressure'].includes(t.id))continue;if(res&&['daily-water-level','daily-trainer'].includes(t.id)&&!list.includes('daily'))continue;list.push(t.id);}if(res&&due('weekly-tabs',[residentialWeeklyDay()])&&!list.includes('weekly-tabs'))list.push('weekly-tabs');const {reading:pressure,cleaning}=currentFilterReview();const lastPressureOrClean=[pressure?.date,cleaning?.date].filter(Boolean).sort().at(-1);if(!lastPressureOrClean||lastPressureOrClean<(res?scheduled([residentialWeeklyDay()]):today))list.push('pressure');if(items.attention.some(t=>t.id==='filter-pressure')||(!res&&[...items.due,...items.attention].some(t=>t.id==='monthly-filter')))list.push('monthly-filter');if(shockDue&&summaryCompletion({id:'weekly-shock'})!==today)list.push('shock');if(guideLatestNeedsCorrection('daily')&&list.includes('daily'))list.unshift('daily');return [...new Set(list)];}
function guideLabel(id){return guideNames[id]||maintenanceTasks().find(t=>t.id===id)?.name||id;}
function startGuide(preuse=false){if(guideBusy)return;if(preuse)return startGuideTask('daily');if(!cur())return notify('Select a pool first.');guidePool=cur().id;guideReturn='home';guideSingle=false;guideSteps=guidePlan(preuse);guideIndex=0;if(!guideSteps.length){show('home');return;}show('guided');drawGuide();}
function startGuideTask(type,returnPage='home'){if(!cur()||!['daily','weekly'].includes(type)||guideBusy)return;guidePool=cur().id;guideReturn=returnPage;guideSingle=true;guideSteps=[type];guideIndex=0;show('guided');drawGuide();}
function drawGuide(){if(cur()?.id!==guidePool)return show('home');const id=guideSteps[guideIndex];if(!id){if(guideSingle){guideSection.replaceChildren();show(guideReturn);notify('Readings saved in Logs. Maintenance task updated automatically.');return;}guideSection.innerHTML='<div class="card"><h2>Maintenance session complete</h2><p>Completed entries have been saved.</p>'+(guideSteps.includes('shock')?'<p><b>Shock recorded. Defer pH testing.</b> Keep the pool closed. Check sanitizer after the label-directed wait with an appropriate test if needed. Resume normal testing before the next use when both results are reliable.</p>':'<p>Check current chemistry and all product re-entry requirements before use.</p>')+'<button onclick="show(\'home\')">Return home</button></div>';return;}guideSection.innerHTML='<div class="card"><p class="muted">Step '+(guideIndex+1)+' of '+guideSteps.length+' · '+esc(cur().n)+'</p><h2>'+esc(guideLabel(id))+'</h2><div id="guideBody"></div><button class="secondary" onclick="show(\'home\')">Exit — saved steps stay logged</button></div>';const body=$('guideBody');if(['weekly','daily'].includes(id)){drawGuideChemistry(id,body);return;}if(id==='pressure'){const p=currentFilterReview().reading;body.innerHTML='<p>Measure at the same pump speed and valve settings. Clean at 8–10 PSI above baseline or sooner if needed.</p><label>Latest clean-filter baseline (PSI)</label><input id="guideBase" type="number" step="any" value="'+(p?.baseline??'')+'"><label>Current PSI</label><input id="guidePSI" type="number" step="any">'+cartridgeInputs("guide")+'<button onclick="guideSave()">Save & continue</button>';return;}if(id==='shock'){body.innerHTML=('<p><b>What is shock?</b> A separate water treatment that helps break down waste left by pool use. It is not the same as adding water or refilling the tablet feeder. Follow your shock reminder or treat sooner as the product label and water conditions require. Do it after your last use. Use only the product approved for your pool. If you are not sure which product you have, contact Mark before adding anything.</p>')+'<p>Shock after the last use of the day when possible. Choose one compatible shock and follow its label. Non-chlorinated shock is an option for an established bromine system. Do not immediately retest pH after shocking. A sanitizer check is optional when the label and test method permit.</p><button onclick="guideOpenShock()">View shock dose &amp; instructions</button>';return;}const t=maintenanceTasks().find(t=>t.id===id);body.innerHTML='<p>'+esc(t?.description||'Follow the equipment maintenance instructions.')+'</p><button onclick="openMaintenanceTask('+JSON.stringify(t?.action||'filter').replaceAll('"','&quot;')+')">View instructions</button>'+(id==='weekly-tabs'?'<details><summary>Feeder notes (optional)</summary>'+feederNoteFields('guideFeeder')+'</details>':['cleaning','stainless'].includes(t?.action)?'<button class="secondary" onclick="openSurfaceCareGuide()">Surface Cleaning &amp; Care</button>':'')+'<button id="guideSaveButton" onclick="guideSave()">I completed this task — save & continue</button>';}
// Reuse the same chemistry functions and result renderer as Fresh Fill/Routine.
let guideLastPH=null;
function drawGuideChemistry(id,body){
 const type=id==='weekly'?'weekly':'daily';
 guideLastPH=null;
 body.innerHTML=(type==='daily'?'<p>Use your test kit, tap or type both readings below, then tap Save. Enter bromine first. We’ll tell you exactly what to do next.</p>':'<p class="muted">Enter your test results. Recommended adjustments appear automatically. Saving updates the '+(type==='weekly'?'Weekly':'Daily')+' Log.</p>')+'<p class="muted">'+esc(cur().n)+' · '+f(cur().g)+' gallons</p>'+
 '<p class="warning">Make one correction at a time. Follow the exact product label; never mix chemicals. Retest before the next adjustment. If shock is used, defer pH testing until oxidizer interference has subsided. Check sanitizer when the label and test method permit.</p>'+
 fields[type].filter(([k])=>k!=='temp').map(([k,l])=>
 '<label for="guide_'+k+'">'+esc(l)+' — '+(k==='calcium'?calciumRange():k==='ta'?'80–120 ppm':k==='pH'?'7.2–7.8':'3–5 ppm, aim 4')+'</label>'+
 smartReading('guide_'+k,k,'guideChemistryChanged()')+
 (k==='ta'?'<div id="guideTApHWrap" class="hidden"><p class="muted">Measure current pH before decreasing alkalinity.</p><label for="guideTApH">Current pH</label>'+smartReading('guideTApH','pH','guideChemistryChanged()')+'</div>':'')+
 (k==='pH'?'<div id="guideDemand" class="hidden">'+demandSelect('guideDrops','guideChemistryChanged()')+'</div>':'')+
 '<div id="guideResult_'+k+'" class="guide-result" aria-live="polite"></div>'+quickAid(k)).join('')+
 '<div id="guideSaveArea"><button id="guideSaveButton" onclick="guideSave()">'+(guideSingle?'Save Readings to Log':'Save Readings &amp; Continue')+'</button></div>';
 guideChemistryChanged();
}
function guideChemistryChanged(){
 if(cur()?.id!==guidePool)return;
 const weekly=!!$('guide_calcium'),keys=weekly?['calcium','ta']:['pH','bromine'],g=cur().g;
 if(!$('guide_'+keys[0]))return;
 let blocked=false;
 const bromine=weekly?latestDailyWater()?.bromine:value('guide_bromine');
 const high=valid(bromine)&&bromine>BROMINE_HIGH;
 const heldMessage=bromine>BROMINE_PH_HOLD?highSanitizerPHMessage():'Bromine is above target. Correct this first, then retest before adding balance chemicals.';
 for(const k of keys){
  const n=value('guide_'+k),target=$('guideResult_'+k),isPH=k==='pH';
  const waiting=typeof treatmentWaitHold==='function'&&treatmentWaitHold();
  if(k==='ta'){
   const needed=!waiting&&!high&&!blocked&&valid(n)&&n>120;
   $('guideTApHWrap').classList.toggle('hidden',!needed);
   if(!needed)$('guideTApH').value='';
  }
  if(isPH){
   if(n!==guideLastPH){$('guideDrops').value='0';guideLastPH=n;}
   setDemand(n,'guideDemand','guideDrops');
   if(waiting||high||!valid(bromine)){$('guideDemand').classList.add('hidden');$('guideDrops').value='0';}
  }
  if(waiting&&!(k==='bromine'&&valid(n)&&n>BROMINE_HIGH)){
   target.innerHTML='<p class="warning">Treatment follow-up is pending. Do not add another chemical. Follow the product label, wait until tests are reliable, and review the retest reminder.</p>';blocked=true;continue;
  }
  if((isPH||weekly)&&high){
   target.innerHTML='<p class="warning">'+esc(heldMessage)+' Record the observed reading for reference only.</p>';blocked=true;continue;
  }
  if(isPH&&!valid(bromine)){target.innerHTML='<p class="muted">Enter bromine first to check whether the pH result can be used.</p>';blocked=true;continue;}
  if(!valid(n,isPH)){
   target.innerHTML=n===null?'':'<p class="bad">Enter a valid reading.</p>';
   blocked=true;continue;
  }
  const r=k==='calcium'?ca(n,g):k==='ta'?ta(n,g,value('guideTApH')):isPH?ph(n,g,+$('guideDrops').value):br(n,g,'SpaGuard');
  const ok=['IN RANGE','MINIMUM MET'].includes(r.status);
  if(k==='bromine'){
   target.innerHTML=bromineGuidance(n,g,!blocked);
  }else if(blocked&&!ok){
   target.innerHTML='<p class="bad">'+esc(r.status)+'</p><p>Complete the preceding water correction or obtain guidance, then retest before calculating this adjustment.</p>'+ (k==='bromine'&&n>5?'<p>Do not add bromine or shock while bromine is high.</p>':'');
  }else{
   target.innerHTML=out(r);
  }
  if(!ok)blocked=true;
 }
}
function guideRetest(){
 if(guideBusy||cur()?.id!==guidePool)return;
 drawGuide();scrollTo(0,0);
}
function guideNeedsCorrection(){
 // Disable all reading shortcuts, but leave pH demand/current-pH controls available.
 for(const k of ['calcium','ta','pH','bromine']){
  const el=$('guide_'+k);if(el)el.closest('.smart-reading').querySelectorAll('input,button').forEach(control=>control.disabled=true);
 }
 const b=$('guide_bromine')?value('guide_bromine'):null;
 if(valid(b)&&b>BROMINE_HIGH){$('guideSaveArea').innerHTML='<div class="warning" role="status"><b>Readings saved — bromine is high.</b><p>Do not add shock or tablets. Keep circulation running. Retest later, before use. '+'Wait to adjust pH until bromine is back in range. '+'Return home and your readings will remain saved.</p></div><button onclick="show(\'home\')">Return home</button><button class="secondary" onclick="guideRetest()">Enter New Retest Readings</button><button class="secondary" onclick="showBeginner(\'reminder\')">Set Retest Reminder</button>';return;}
 $('guideSaveArea').innerHTML='<div class="warning" role="status"><b>Readings saved — correction required.</b><p>Use the recommendations above and follow the product label. If shock is used to correct low bromine, check sanitizer after the label wait with the appropriate test method. Defer pH testing until oxidizer interference has subsided. Confirm acceptable chemistry before use or any further shock. Saving a reading does not record a chemical addition.</p></div><button onclick="guideRetest()">Enter New Retest Readings</button><button class="secondary" onclick="showBeginner(\'reminder\')">Set Retest Reminder</button><button class="secondary" onclick="show(\'home\')">Return home</button>';
}
async function guideSave(){if(guideBusy||cur()?.id!==guidePool)return;guideBusy=true;const saveButton=$('guideSaveButton');if(saveButton)saveButton.disabled=true;try{const id=guideSteps[guideIndex],pool=cur(),dt=localDT(),base={id:uid(),poolId:pool.id,pool:pool.n,gallons:pool.g,...dt,initials:appStorage.getItem('guideInitials')||'Operator',notes:'Guided maintenance'};if(['weekly','daily'].includes(id)){const type=id==='weekly'?'weekly':'daily',r={...base};for(const [k] of fields[type].filter(([k])=>k!=='temp')){const el=$('guide_'+k),n=Number(el.value);if(!el.value||!valid(n,k==='pH'))return notify('Enter a valid '+k+' reading.');r[k]=n;}if(type==='daily'&&r.bromine>BROMINE_PH_HOLD)r.notes+='; pH recorded for reference only — verify after bromine is in range.';const form=$('guideBody'),controls=[...form.querySelectorAll('input,select,button')].filter(el=>!el.disabled);let saved=false;controls.forEach(el=>el.disabled=true);try{saved=await window.facilityLogs.append(type,r);}finally{controls.forEach(el=>el.disabled=false);}if(!saved){notify('Reading not saved. Check the connection and try again.');return;}window.waterAppUpdates?.markSaved(form);if(page!=='guided'||cur()?.id!==guidePool||$('guideBody')!==form)return;const bad=guideOutOfRange(type,r);if(bad){guideNeedsCorrection();notify('Reading saved. Correct out-of-range chemistry and retest before use or shock.');return;}}else if(id==='pressure'){const a=$('guideBase').value,b=$('guidePSI').value,reset=$('guideCleaned').checked||$('guideReplaced').checked,current=Number(b),baseline=reset?current:Number(a);if((!reset&&!a)||!b||![baseline,current].every(n=>Number.isFinite(n)&&n>=0&&n<=100))return notify('Enter valid pressures.');let details;try{details=cartridgeReading("guide",baseline,current,base.date)}catch(e){return notify(e.message)}const threshold=currentFilterReview().reading?.threshold??8,next=[...filterReadings,{...base,...details,current,threshold,recorded:new Date().toISOString()}];if(!await persistCare('poolFilterV547',next,filterReadings))return;filterReadings=next;window.poolCareRewards?.careSaved(pool.id,base.date,"pressure");window.waterAppUpdates?.markSaved($('guideBody'));const review=cartridgeReview(details.baseline,details.originalPressure);if(selectedCareModel(cur())==="RISE"&&["deep","replace"].includes(review.level))notify(review.message);const filterStillDue=guidePlan().includes('monthly-filter');if(filterStillDue&&!guideSteps.slice(guideIndex+1).includes('monthly-filter'))guideSteps.splice(guideIndex+1,0,'monthly-filter');if(!filterStillDue)guideSteps=guideSteps.filter((step,i)=>i<=guideIndex||step!=='monthly-filter');}else{const t=maintenanceTasks().find(t=>t.id===id);if(!t)return;let note='Guided maintenance';if(id==='weekly-tabs'){try{const details=readFeederNote('guideFeeder');if(details)note=details;}catch(e){return notify(e.message);}}const next=[...maintenanceRecords,{...base,task:id,label:t.name,note,equipmentType:t.equipmentType||'',equipmentSnapshot:t.equipmentSnapshot||'',recorded:new Date().toISOString()}];const form=$('guideBody'),controls=id==='weekly-tabs'?[...form.querySelectorAll('input,textarea,button')].filter(el=>!el.disabled):[];controls.forEach(el=>el.disabled=true);let saved=false;try{saved=await persistCare('poolMaintenanceV547',next,maintenanceRecords);}finally{controls.forEach(el=>{if(el.isConnected)el.disabled=false;});}if(!saved)return;maintenanceRecords=next;window.poolCareRewards?.careSaved(pool.id,base.date,id);if(id==='weekly-tabs'){window.waterAppUpdates?.markSaved(form);if(page!=='guided'||cur()?.id!==guidePool||$('guideBody')!==form)return;}}guideIndex++;drawGuide();}finally{guideBusy=false;if(saveButton?.isConnected)saveButton.disabled=false;}}
function guideOpenShock(){if(startupShockBlocksRoutine())return shockStartupBlock();const hold=routineShockHold();if(hold){notify(hold);return show('home');}openShock('weekly',false,true);}
function guideResumeShock(){if(!shockRecorded)return notify('Record the actual shock addition first.');guideIndex++;show('guided');drawGuide();}
// A single reminder checklist is the entry point for daily and weekly chemistry.
function guideReminderMarkup(list,res){
 const shockLabel=res&&residentialShockWeeks()>1?'Shock treatment — every '+residentialShockWeeks()+' weeks':'Weekly shock treatment';
 const shockDone=summaryCompletion({id:'weekly-shock'}),today=maintenanceToday();
 const shockStatus=latestDailyWater()?.bromine>BROMINE_HIGH?'Postponed — bromine above target':startupShockBlocksRoutine()?'Startup shock recorded; no repeat dose':res?'Next due '+residentialShockDueDate(shockDone,today)+(shockDone?' · Last recorded '+shockDone:''):'Next due '+regularShockDueDate(shockDone,today)+(shockDone?' · Last recorded '+shockDone:'');
 const row=id=>{
  if(id==='shock')return '<li><b>'+esc(shockLabel)+'</b> <span class="reminder-due">'+esc(routineShockHold()||'Due today — included in maintenance')+'</span></li>';
  if(['daily','weekly'].includes(id))return '<li>'+esc(guideLabel(id))+' — '+(guideLatestNeedsCorrection(id)?'correction / retest needed':'due today')+'</li>';
  return '<li>'+esc(guideLabel(id))+'</li>';
 };
 const due=list.map(row).join('');
 return (list.length?'<button type="button" style="font-size:1.4rem;padding:24px" onclick="startGuide()">START TODAY’S MAINTENANCE</button><p class="muted">'+list.length+' steps due</p><ol class="reminder-list">'+due+'</ol>':'<p class="ok">No scheduled maintenance left today.</p>')+
 (!list.includes('shock')?'<p class="muted"><b>'+esc(shockLabel)+'</b> · '+esc(shockStatus)+'</p>':'');
}
function homeWaterStatus(){
 const last=latestDailyWater();
 if(!last)return '<div class="statusline"><b>Start here: test bromine and pH.</b><p class="muted">No daily readings saved for this pool yet.</p></div>';
 const b=last.bromine,p=last.pH,high=b>BROMINE_HIGH,low=b<3,phBad=p<7.2||p>7.8,stale=last.date!==maintenanceToday();
 const state=high?'Bromine high — wait to add chemicals':low?'Bromine low — corrective treatment needed':phBad?'pH needs attention':stale?'New test needed':'Last daily readings in target';
 const next=high?'Keep circulation running, keep the pool out of use, and do not add shock or tablets.'+(b>BROMINE_PH_HOLD?' Retest pH when bromine returns to target.':''):low?'Keep the pool out of use. Confirm the reading and follow Daily Tests for corrective treatment.':phBad?'Open Daily Tests to verify and review pH.':'Test before each use and follow product re-entry requirements.';
 return '<div class="'+(high||low||phBad?'warning':'statusline')+'" role="status"><b>'+esc(state)+'</b><p>Last saved: '+esc(last.date)+' '+esc(last.time||'')+' · Bromine '+f(b)+' ppm · pH '+f(p)+(b>BROMINE_PH_HOLD?' (unverified)':'')+'</p><p>'+esc(next)+'</p></div>';
}
function homeWaterTestButtons(res,list){
 const today=maintenanceToday();
 const labels={daily:'Daily: pH & bromine',weekly:'Weekly: calcium hardness & alkalinity'};
 const row=type=>{
  const last=summaryCompletion({id:type+'-water'});
  const state=guideLatestNeedsCorrection(type)?'Last reading needs correction':last===today?'Saved today · Retest anytime':list.includes(type)?'Due today':last?'Last saved '+last:'No readings saved yet';
  const day=type==='weekly'?'Maintenance day: '+RES_DAY_NAMES[residentialWeeklyDay()]+' · ':'';
  return '<div><button type="button" class="secondary" id="home-test-'+type+'" aria-describedby="home-test-'+type+'-status" style="width:100%;font-size:1.1rem;padding:13px 12px" onclick="startGuideTask(\''+type+'\')">'+esc(labels[type])+'</button><p class="muted" id="home-test-'+type+'-status">'+esc(day+state)+'</p></div>';
 };
 return '<div role="group" aria-label="Water tests">'+row('daily')+row('weekly')+'</div>';
}
const guideRenderSummary=renderHomeMaintenanceSummary;
renderHomeMaintenanceSummary=function(){
 guideRenderSummary();if(!cur())return;
 const list=guidePlan(),res=cleaningEquipment().residential;
 homeSummary.innerHTML='<h3>Today’s maintenance — '+esc(cur().n)+'</h3><p>'+esc(new Date().toLocaleDateString(undefined,{weekday:'long'}))+'</p>'+homeWaterStatus()+homeWaterTestButtons(res,list)+residentialCalendar()+(pendingStartupShock()?'<p class="warning"><b>Fresh Fill in progress.</b> Initial shock is recorded. Follow the label wait; do not shock again.</p><button type="button" onclick="fresh()">Resume Fresh Fill</button>':'') +guideReminderMarkup(list,res)+(currentFilterReview().recheck?'<p class="muted">Filter cleaning logged. Verify pressure after service.</p><button type="button" class="secondary" onclick="openFilterPressureEntry()">Record post-clean pressure</button>':'')+(res?'<p class="muted">Test before each use and at least daily (preferably twice daily). Test reminders: '+esc(residentialTestDayText())+'.</p><p><b>Added water?</b> A normal top-up is not a fresh fill or an automatic reason to shock. Circulate and check pH and bromine before use. After a large water addition, check calcium and alkalinity too. Follow the separate shock reminder.</p>':'<p>Test pH and bromine before each use.</p>')+'<button class="secondary reminder-checklist-link" onclick="show(\'maintenanceTracker\')">Full maintenance checklist &amp; feeder notes</button>';
};
const guideRender=render;render=function(){if(!sid&&all().length===1){sid=all()[0].id;save();}guideRender();};
// No parallel test menu: Fresh Fill stays in navigation, tests and shock stay in the reminder workflow.
const actionHost=homeActions||null;
if(actionHost)actionHost.remove();
for(const b of [...$('home').children])if(b.tagName==='BUTTON'&&b.textContent.trim()==='Bromine Feeder & Filter Care')b.remove();
// Reference is for learning and operational guidance; not an alternate all-four-readings test.
const extraReference=document.createElement('div');extraReference.className='card';
extraReference.innerHTML='<h3>Test instructions</h3><button class="secondary" onclick="show(\'videos\')">Test instruction videos</button>';
$('ref').prepend(extraReference);
// Consolidate the existing stainless and feeder references into one care group.
maintenanceReference.prepend(Object.assign(document.createElement('h3'),{textContent:'Pool care instructions'}));
for(const b of [...stainlessReference.children])maintenanceReference.append(b);stainlessReference.remove();
// Collapse existing model resources without changing their contents or manual access.
const poolResourcesDetails=document.createElement('details');poolResourcesDetails.id='poolResourcesDetails';
poolResourcesDetails.innerHTML='<summary>Pool manual & care instructions</summary>';
customerResourcesCard.before(poolResourcesDetails);poolResourcesDetails.append(customerResourcesCard);
function updateResourceVisibility(){poolResourcesDetails.classList.toggle('hidden',!cur());}
const cleanHomeRender=render;render=function(){cleanHomeRender();updateResourceVisibility();};
render();
