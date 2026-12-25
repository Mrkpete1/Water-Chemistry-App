// Presentation-only rewards. Never write, infer, or mark completion in the maintenance logs.
(() => {
  'use strict';
  const root=document.createElement('aside');
  root.id='completionReward';
  root.className='care-reward';
  root.hidden=true;
  root.innerHTML='<div class="care-reward-symbol" aria-hidden="true"><span class="care-reward-ripple"></span><span class="care-reward-drop"><span>✓</span></span></div><div class="care-reward-copy" role="status" aria-live="polite" aria-atomic="true"><strong></strong><span></span></div><button type="button" class="care-reward-close" aria-label="Dismiss completion message">×</button>';
  document.body.append(root);
  let timer, activePriority=0;
  const seen=new Set();
  const dismiss=()=>{clearTimeout(timer);root.hidden=true;activePriority=0;};
  root.querySelector('button').onclick=dismiss;
  function weekStart(today=maintenanceToday()){
    const day=new Date(today+'T12:00:00').getDay();
    return addMaintenanceInterval(today,-((day-weeklyMaintenanceDay()+7)%7));
  }
  function stamp(poolId,kind,period){
    const key='careCelebrationV1:'+encodeURIComponent(poolId)+':'+kind;
    const memory=key+':'+period;
    try{if(appStorage.getItem(key)===period||seen.has(memory))return false;appStorage.setItem(key,period);}catch{if(seen.has(memory))return false;}
    seen.add(memory);return true;
  }
  function showReward(kind,title,description){
    const priority={action:4,full:3,weekly:2,daily:1}[kind];
    if(!root.hidden&&activePriority>priority)return;
    clearTimeout(timer);
    root.dataset.kind=kind;activePriority=priority;
    root.querySelector('.care-reward-drop span').textContent=kind==='action'?'!':'✓';
    root.querySelector('strong').textContent=title;
    root.querySelector('.care-reward-copy > span').textContent=description;
    root.hidden=false;
    root.classList.remove('care-reward-enter');void root.offsetWidth;root.classList.add('care-reward-enter');
    timer=setTimeout(dismiss,kind==='action'?4500:3500);
  }
  const active=(poolId,date)=>cur()?.id===poolId&&date===maintenanceToday()&&document.body.classList.contains('facility-open')&&!document.hidden;
  const validPair=(kind,row)=>!!row&&(kind==='daily'?[row.pH,row.bromine]:[row.calcium,row.ta]).every(n=>typeof n==='number'&&Number.isFinite(n));
  const actionNeeded=()=>guideLatestNeedsCorrection('daily')||guideLatestNeedsCorrection('weekly');
  function weeklyIds(){
    return new Set(['weekly','shock','weekly-water','weekly-shock',...maintenanceTasks().filter(t=>t.group==='Weekly'||t.group==='Scheduled shock').map(t=>t.id),...(cleaningEquipment().residential?['pressure','filter-pressure']:[])]);
  }
  function weeklyPending(){
    const ids=weeklyIds(),today=maintenanceToday(),last=summaryCompletion({id:'weekly-shock'});
    const pending=guidePlan().filter(id=>ids.has(id));
    // A deferred shock is not "completed" simply because the guide hides it.
    const shockDue=(cleaningEquipment().residential?residentialShockDueDate:regularShockDueDate)(last,today)<=today&&last!==today;
    if(shockDue&&!pending.includes('shock'))pending.push('shock');
    return pending;
  }
  function weeklyComplete(){
    if(!cur()||startupShockBlocksRoutine()||actionNeeded())return false;
    // Require a saved weekly chemistry record for this maintenance cycle, not merely an empty schedule.
    const completed=summaryCompletion({id:'weekly-water'});
    return !!completed&&completed>=weekStart()&&completed<=maintenanceToday()&&weeklyPending().length===0;
  }
  function maybeWeekly(poolId,date){
    if(!active(poolId,date)||!weeklyComplete())return false;
    if(stamp(poolId,'full',weekStart(date)))showReward('full','Weekly maintenance complete!','Scheduled weekly tasks recorded. Follow any treatment and retest instructions.');
    return true;
  }
  function checkWeekly(poolId,date){
    // Shared log saves can be confirmed just before their record reaches the live listener.
    // Recheck briefly; never manufacture a completion or celebrate a remote-only update.
    for(const delay of [0,500,1500,3500])setTimeout(()=>{try{maybeWeekly(poolId,date);}catch(e){console.warn('Completion check skipped:',e);}},delay);
  }
  function onConfirmedLog(kind,row){
    if(!row||!active(row.poolId,kind==='history'?maintenanceToday():row.date))return;
    if(kind==='history'){
      if(row.mode==='Weekly / As-needed Shock')checkWeekly(row.poolId,maintenanceToday());
      return;
    }
    if(!['daily','weekly'].includes(kind)||!validPair(kind,row))return;
    const otherCorrection=kind==='weekly'&&guideLatestNeedsCorrection('daily');
    const blocked=guideOutOfRange(kind,row)||otherCorrection||treatmentWaitHold()||startupShockBlocksRoutine();
    if(blocked){
      showReward('action','Readings saved — action needed','Review the correction or retest guidance before use.');
      return;
    }
    if(kind==='weekly'&&maybeWeekly(row.poolId,row.date))return;
    const period=kind==='daily'?row.date:weekStart(row.date);
    if(stamp(row.poolId,kind,period)){
      if(kind==='daily')showReward('daily','Daily tests complete!','Your pH and bromine readings are saved.');
      else showReward('weekly','Weekly tests complete!','Your calcium and alkalinity readings are saved.');
    }
    if(kind==='weekly')checkWeekly(row.poolId,row.date);
  }
  // Called only by the actual confirmed maintenance/pressure save handlers.
  window.poolCareRewards={careSaved(poolId,date,task){
    try{if(active(poolId,date)&&weeklyIds().has(task))checkWeekly(poolId,date);}catch(e){console.warn('Completion check skipped:',e);}
  }};
  const logs=window.facilityLogs,append=logs.append;
  logs.append=async function(kind,record){
    const result=await append.call(this,kind,record);
    if(result)setTimeout(()=>{try{onConfirmedLog(kind,record);}catch(e){console.warn('Completion message skipped:',e);}},0);
    return result;
  };
  // A quiet, persistent check beside saved test status, including Beginner Mode.
  const beforeHome=renderHomeMaintenanceSummary;
  renderHomeMaintenanceSummary=function(){
    const result=beforeHome.apply(this,arguments);
    try{
      if(!cur())return result;
      const today=maintenanceToday(),daily=summaryCompletion({id:'daily-water'})===today&&!guideLatestNeedsCorrection('daily')&&!treatmentWaitHold()&&!startupShockBlocksRoutine();
      const week=summaryCompletion({id:'weekly-water'}),weekly=!!week&&week>=weekStart(today)&&!guideLatestNeedsCorrection('weekly')&&!treatmentWaitHold()&&!startupShockBlocksRoutine();
      for(const [type,done] of [['daily',daily],['weekly',weekly]]){
        const status=$('home-test-'+type+'-status');
        if(status&&done){status.classList.add('care-reward-saved');status.textContent='✓ '+status.textContent;}
      }
      if(weeklyComplete()||(!($('home-test-daily-status'))&&(daily||weekly))){
        const line=document.createElement('p');line.className='care-reward-saved care-reward-home';
        line.textContent=weeklyComplete()?'✓ Scheduled weekly maintenance recorded':[daily?'✓ Daily tests saved':'',weekly?'✓ Weekly tests saved':''].filter(Boolean).join(' · ');
        homeSummary.append(line);
      }
    }catch(e){console.warn('Completion status skipped:',e);}
    return result;
  };
  renderHomeMaintenanceSummary();
})();
